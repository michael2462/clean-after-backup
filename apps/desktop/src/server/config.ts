import os from 'node:os';
import path from 'node:path';

export interface ServerConfig {
  port: number;
  /** Where session JSON files live. */
  sessionsDir: string;
  /** Default backup destination if the user doesn't override per-session. */
  defaultDestination: string;
  /** Origins permitted by dev CORS. Empty array in production. */
  devCorsOrigins: string[];
  /** Package version. */
  version: string;
}

export function loadConfig(): ServerConfig {
  const homeDir = os.homedir();
  return {
    port: parsePort(process.env.CAB_PORT) ?? 8787,
    sessionsDir: path.join(homeDir, '.clean-after-backup', 'sessions'),
    defaultDestination: path.join(homeDir, 'CleanAfterBackup'),
    devCorsOrigins: ['http://localhost:5173', 'http://localhost:5174'],
    version: '0.1.0',
  };
}

function parsePort(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n) || n < 1 || n > 65535) return null;
  return n;
}
