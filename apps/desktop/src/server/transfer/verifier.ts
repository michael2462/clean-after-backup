import crypto from 'node:crypto';
import fs from 'node:fs';

/**
 * Stream `filePath` through SHA-256 and return the lowercase hex digest.
 * Used as the fifth verification step: re-hash the file at its final on-disk
 * location, after move/rename, to detect post-write corruption.
 */
export function sha256File(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('error', reject);
    hash.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
}

/**
 * Constant-time comparison of two hex strings. Lengths must match.
 */
export function hexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const ab = Buffer.from(a, 'utf8');
  const bb = Buffer.from(b, 'utf8');
  return crypto.timingSafeEqual(ab, bb);
}
