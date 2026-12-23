import crypto from 'node:crypto';

export function newSessionId(): string {
  // 12 bytes → 16 char base32-ish. Use base64url for simplicity.
  return crypto.randomBytes(12).toString('base64url');
}

export function newSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function newFileId(): string {
  return 'f_' + crypto.randomBytes(8).toString('base64url');
}

/** Constant-time string comparison for tokens. */
export function tokensEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}
