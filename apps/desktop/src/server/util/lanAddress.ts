import os from 'node:os';

/**
 * Best-effort LAN IPv4 address. Picks the first non-internal IPv4 from
 * a known-good interface name. Falls back to 127.0.0.1 if none found.
 */
export function getLanAddress(): string {
  const ifaces = os.networkInterfaces();
  const candidates: string[] = [];
  for (const [, infos] of Object.entries(ifaces)) {
    if (!infos) continue;
    for (const info of infos) {
      if (info.family !== 'IPv4') continue;
      if (info.internal) continue;
      candidates.push(info.address);
    }
  }
  // Prefer private LAN ranges.
  const preferred = candidates.find(isPrivateIPv4);
  return preferred ?? candidates[0] ?? '127.0.0.1';
}

function isPrivateIPv4(addr: string): boolean {
  const parts = addr.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts as [number, number, number, number];
  if (a === 10) return true;
  if (a === 192 && b === 168) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  return false;
}
