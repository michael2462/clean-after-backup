import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Request } from 'express';
import Busboy from 'busboy';
import { API_ERROR_CODES, type UploadMetadata, isMediaCategory } from '@cab/shared';
import { resolveDestinationFolder, tempFolderFor } from './organizer.js';
import { resolveNonCollidingPath } from './dedupe.js';
import { hexEqual, sha256File } from './verifier.js';
import { newFileId } from '../util/token.js';

export interface ReceiveContext {
  sessionId: string;
  destinationRoot: string;
  folderStructure: 'year-month-category' | 'flat-category';
}

export interface ReceiveOk {
  ok: true;
  fileId: string;
  metadata: UploadMetadata;
  finalPath: string;
  finalFilename: string;
  wasRenamed: boolean;
  receivedBytes: number;
  serverChecksum: string;
  finalRehashChecksum: string;
}

export interface ReceiveFailure {
  ok: false;
  code: keyof typeof API_ERROR_CODES;
  message: string;
  /** Metadata if we managed to parse it, else null. */
  metadata: UploadMetadata | null;
  fileId: string;
  receivedBytes: number;
}

export type ReceiveResult = ReceiveOk | ReceiveFailure;

/**
 * Stream a single multipart upload through:
 *   metadata (json) part -> parsed
 *   file part -> tmp file + sha256 hash + byte count
 * Then run the 5-step verification chain and move the file to its final
 * destination, deduping the name if necessary.
 *
 * Does NOT touch the session store; the caller persists the result.
 */
export async function receiveOneUpload(
  req: Request,
  ctx: ReceiveContext,
): Promise<ReceiveResult> {
  const fileId = newFileId();
  const tempDir = tempFolderFor(ctx.destinationRoot, ctx.sessionId);
  await fsp.mkdir(tempDir, { recursive: true });
  const tempPath = path.join(tempDir, fileId);

  let metadata: UploadMetadata | null = null;
  let receivedBytes = 0;
  let serverChecksum = '';
  let fileSeen = false;

  const result = await new Promise<ReceiveResult>((resolve) => {
    const bb = Busboy({ headers: req.headers });
    const hash = crypto.createHash('sha256');
    let writeStream: fs.WriteStream | null = null;
    let failed = false;
    let bbClosed = false;
    let writeFinished = false;
    let fileStreamEnded = false;

    const fail = (code: keyof typeof API_ERROR_CODES, message: string) => {
      if (failed) return;
      failed = true;
      try {
        writeStream?.destroy();
      } catch {
        /* ignore */
      }
      fsp.rm(tempPath, { force: true }).catch(() => {
        /* ignore */
      });
      resolve({ ok: false, code, message, metadata, fileId, receivedBytes });
    };

    const finalizeIfReady = () => {
      if (failed) return;
      if (!bbClosed) return;
      // If a file part was seen, both the input stream end and the write
      // stream finish must have fired before we can verify.
      if (fileSeen && (!fileStreamEnded || !writeFinished)) return;
      if (!metadata) {
        fail('BAD_METADATA', 'metadata part missing');
        return;
      }
      if (!fileSeen) {
        fail('IO_ERROR', 'file part missing');
        return;
      }
      // Step 1: byte count must match metadata.size.
      // Step 2: server-computed checksum must match metadata.checksum.
      // Step 3: explicit size check (redundant but required by the protocol).
      if (receivedBytes !== metadata.size) {
        fail(
          'SIZE_MISMATCH',
          `expected ${metadata.size} bytes, got ${receivedBytes}`,
        );
        return;
      }
      if (!hexEqual(serverChecksum, metadata.checksum.toLowerCase())) {
        fail(
          'CHECKSUM_MISMATCH',
          `server hash ${serverChecksum} != client ${metadata.checksum}`,
        );
        return;
      }
      // Steps 4 + 5 happen in async code below.
      resolve({
        ok: true,
        fileId,
        metadata,
        finalPath: '', // filled in after move
        finalFilename: '',
        wasRenamed: false,
        receivedBytes,
        serverChecksum,
        finalRehashChecksum: '',
      });
    };

    bb.on('field', (name, value) => {
      if (name !== 'metadata') return;
      try {
        const parsed = JSON.parse(value) as unknown;
        const validated = validateMetadata(parsed);
        metadata = validated;
      } catch (err) {
        fail('BAD_METADATA', (err as Error).message);
      }
    });

    bb.on('file', (name, stream, _info) => {
      if (name !== 'file') {
        stream.resume();
        return;
      }
      fileSeen = true;
      writeStream = fs.createWriteStream(tempPath);
      stream.on('data', (chunk: Buffer) => {
        receivedBytes += chunk.length;
        hash.update(chunk);
      });
      stream.on('end', () => {
        fileStreamEnded = true;
        // The hash is fully fed once the input stream ends.
        serverChecksum = hash.digest('hex');
        finalizeIfReady();
      });
      stream.on('error', (err) => fail('IO_ERROR', err.message));
      writeStream.on('error', (err) => fail('IO_ERROR', err.message));
      writeStream.on('finish', () => {
        writeFinished = true;
        finalizeIfReady();
      });
      stream.pipe(writeStream);
    });

    bb.on('error', (err) => fail('IO_ERROR', (err as Error).message));

    bb.on('close', () => {
      bbClosed = true;
      finalizeIfReady();
    });

    req.pipe(bb);
  });

  if (!result.ok) return result;

  // We have a verified-in-flight file at tempPath. Now move it.
  const meta = result.metadata;
  const capturedAt = meta.originalCreatedAt
    ? new Date(meta.originalCreatedAt)
    : new Date();
  const destinationFolder = resolveDestinationFolder({
    destinationRoot: ctx.destinationRoot,
    category: meta.mediaCategory,
    capturedAt: Number.isNaN(capturedAt.getTime()) ? new Date() : capturedAt,
    structure: ctx.folderStructure,
  });
  await fsp.mkdir(destinationFolder, { recursive: true });

  const dedupe = await resolveNonCollidingPath(
    destinationFolder,
    meta.originalFilename,
  );

  try {
    await fsp.rename(tempPath, dedupe.finalPath);
  } catch (err) {
    // Cross-device move: fall back to copy + unlink.
    try {
      await fsp.copyFile(tempPath, dedupe.finalPath);
      await fsp.unlink(tempPath);
    } catch (err2) {
      const msg = `move failed: ${(err as Error).message}; copy fallback: ${(err2 as Error).message}`;
      await fsp.rm(tempPath, { force: true }).catch(() => {});
      await fsp.rm(dedupe.finalPath, { force: true }).catch(() => {});
      return {
        ok: false,
        code: 'IO_ERROR',
        message: msg,
        metadata: meta,
        fileId,
        receivedBytes,
      };
    }
  }

  // Step 5: re-hash the file at its final location.
  let finalRehash: string;
  try {
    finalRehash = await sha256File(dedupe.finalPath);
  } catch (err) {
    await fsp.rm(dedupe.finalPath, { force: true }).catch(() => {});
    return {
      ok: false,
      code: 'IO_ERROR',
      message: `re-hash failed: ${(err as Error).message}`,
      metadata: meta,
      fileId,
      receivedBytes,
    };
  }
  if (!hexEqual(finalRehash, meta.checksum.toLowerCase())) {
    await fsp.rm(dedupe.finalPath, { force: true }).catch(() => {});
    return {
      ok: false,
      code: 'FINAL_REHASH_MISMATCH',
      message: `final on-disk hash ${finalRehash} != ${meta.checksum}`,
      metadata: meta,
      fileId,
      receivedBytes,
    };
  }

  return {
    ok: true,
    fileId,
    metadata: meta,
    finalPath: dedupe.finalPath,
    finalFilename: dedupe.finalFilename,
    wasRenamed: dedupe.wasRenamed,
    receivedBytes,
    serverChecksum,
    finalRehashChecksum: finalRehash,
  };
}

function validateMetadata(value: unknown): UploadMetadata {
  if (typeof value !== 'object' || value === null) {
    throw new Error('metadata must be a JSON object');
  }
  const obj = value as Record<string, unknown>;
  const originalFilename = obj['originalFilename'];
  const mediaCategory = obj['mediaCategory'];
  const size = obj['size'];
  const checksum = obj['checksum'];
  const originalCreatedAt = obj['originalCreatedAt'];
  const mimeType = obj['mimeType'];

  if (typeof originalFilename !== 'string' || originalFilename.length === 0) {
    throw new Error('metadata.originalFilename must be a non-empty string');
  }
  if (!isMediaCategory(mediaCategory)) {
    throw new Error(`metadata.mediaCategory invalid: ${String(mediaCategory)}`);
  }
  if (typeof size !== 'number' || !Number.isFinite(size) || size < 0) {
    throw new Error('metadata.size must be a non-negative number');
  }
  if (typeof checksum !== 'string' || !/^[a-f0-9]{64}$/i.test(checksum)) {
    throw new Error('metadata.checksum must be a 64-char hex SHA-256');
  }
  if (
    originalCreatedAt !== undefined &&
    typeof originalCreatedAt !== 'string'
  ) {
    throw new Error('metadata.originalCreatedAt must be a string when present');
  }
  if (mimeType !== undefined && typeof mimeType !== 'string') {
    throw new Error('metadata.mimeType must be a string when present');
  }
  return {
    originalFilename: sanitizeFilename(originalFilename),
    mediaCategory,
    size,
    checksum,
    ...(originalCreatedAt !== undefined ? { originalCreatedAt } : {}),
    ...(mimeType !== undefined ? { mimeType } : {}),
  };
}

/**
 * Strip path separators and unsafe characters from a client-supplied filename.
 * This is the *only* place filenames cross the trust boundary.
 */
function sanitizeFilename(name: string): string {
  // Remove any path components, drive letters, control chars, and reserved chars.
  let clean = name.replace(/[\\/]/g, '_');
  // Trim leading dots so files can't hide on Unix-y disks.
  clean = clean.replace(/^\.+/, '');
  // Control + reserved Windows chars.
  // eslint-disable-next-line no-control-regex
  clean = clean.replace(/[\x00-\x1f<>:"|?*]/g, '_');
  clean = clean.trim();
  if (clean.length === 0) clean = 'file';
  if (clean.length > 240) clean = clean.slice(0, 240);
  return clean;
}
