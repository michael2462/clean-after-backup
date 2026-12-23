import fs from 'node:fs/promises';
import path from 'node:path';

export interface DedupeResult {
  finalPath: string;
  finalFilename: string;
  wasRenamed: boolean;
}

/**
 * Resolve a non-clobbering destination path within `folder`.
 * If `folder/originalFilename` exists, returns `folder/name (1).ext`,
 * `folder/name (2).ext`, etc., up to a safety cap.
 *
 * Pure-ish: it does stat the filesystem, but it does not create files.
 */
export async function resolveNonCollidingPath(
  folder: string,
  originalFilename: string,
): Promise<DedupeResult> {
  const { base, ext } = splitName(originalFilename);
  const first = path.join(folder, originalFilename);
  if (!(await exists(first))) {
    return {
      finalPath: first,
      finalFilename: originalFilename,
      wasRenamed: false,
    };
  }
  const cap = 9999;
  for (let i = 1; i <= cap; i++) {
    const candidateName = `${base} (${i})${ext}`;
    const candidatePath = path.join(folder, candidateName);
    if (!(await exists(candidatePath))) {
      return {
        finalPath: candidatePath,
        finalFilename: candidateName,
        wasRenamed: true,
      };
    }
  }
  throw new Error(`Too many collisions for "${originalFilename}" in ${folder}`);
}

function splitName(filename: string): { base: string; ext: string } {
  const ext = path.extname(filename);
  const base = ext ? filename.slice(0, -ext.length) : filename;
  return { base, ext };
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}
