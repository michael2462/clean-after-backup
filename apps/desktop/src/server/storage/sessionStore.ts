import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  BackupReport,
  FolderStructure,
  Session,
  SessionFile,
  SessionStatus,
  SessionTotals,
} from '@cab/shared';
import { newSessionId, newSessionToken } from '../util/token.js';

/**
 * The single point through which session JSON is read and written.
 * No route or UI component touches the files directly.
 *
 * Storage layout:
 *   <sessionsDir>/<sessionId>.json   - live session state
 *   <sessionsDir>/<sessionId>.report.json - final backup report (written on complete)
 *
 * Writes are atomic: serialize -> write *.tmp -> rename.
 */

export interface CreateSessionInput {
  deviceName: string | null;
  destinationPath: string;
  folderStructure: FolderStructure;
}

export class SessionStore {
  constructor(private readonly sessionsDir: string) {}

  async init(): Promise<void> {
    await fs.mkdir(this.sessionsDir, { recursive: true });
  }

  async createSession(input: CreateSessionInput): Promise<Session> {
    const now = new Date().toISOString();
    const session: Session = {
      sessionId: newSessionId(),
      token: newSessionToken(),
      deviceName: input.deviceName,
      createdAt: now,
      updatedAt: now,
      destinationPath: input.destinationPath,
      folderStructure: input.folderStructure,
      status: 'created',
      totals: emptyTotals(),
      files: [],
    };
    await this.writeSession(session);
    return session;
  }

  async getSession(sessionId: string): Promise<Session | null> {
    const filePath = this.sessionPath(sessionId);
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(raw) as Session;
      return parsed;
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  async listSessions(): Promise<Session[]> {
    let names: string[];
    try {
      names = await fs.readdir(this.sessionsDir);
    } catch (err) {
      if (isNotFound(err)) return [];
      throw err;
    }
    const sessions: Session[] = [];
    for (const name of names) {
      if (!name.endsWith('.json') || name.endsWith('.report.json')) continue;
      const id = name.slice(0, -'.json'.length);
      const s = await this.getSession(id);
      if (s) sessions.push(s);
    }
    return sessions;
  }

  /**
   * Atomically mutate a session under a per-session lock.
   * All status/totals/files mutations happen inside `mutator`.
   */
  async updateSession(
    sessionId: string,
    mutator: (s: Session) => void | Promise<void>,
  ): Promise<Session> {
    return this.withLock(sessionId, async () => {
      const current = await this.getSession(sessionId);
      if (!current) {
        throw new Error(`Session not found: ${sessionId}`);
      }
      await mutator(current);
      current.updatedAt = new Date().toISOString();
      current.totals = recomputeTotals(current.files);
      await this.writeSession(current);
      return current;
    });
  }

  async saveBackupReport(report: BackupReport): Promise<void> {
    const target = this.reportPath(report.sessionId);
    await atomicWriteJson(target, report);
  }

  async getBackupReport(sessionId: string): Promise<BackupReport | null> {
    try {
      const raw = await fs.readFile(this.reportPath(sessionId), 'utf8');
      return JSON.parse(raw) as BackupReport;
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  // --- internals ---

  private sessionPath(sessionId: string): string {
    return path.join(this.sessionsDir, `${sessionId}.json`);
  }

  private reportPath(sessionId: string): string {
    return path.join(this.sessionsDir, `${sessionId}.report.json`);
  }

  private async writeSession(session: Session): Promise<void> {
    await fs.mkdir(this.sessionsDir, { recursive: true });
    await atomicWriteJson(this.sessionPath(session.sessionId), session);
  }

  private locks = new Map<string, Promise<unknown>>();

  private async withLock<T>(
    key: string,
    fn: () => Promise<T>,
  ): Promise<T> {
    const prev = this.locks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.locks.set(key, prev.then(() => next));
    try {
      await prev;
      return await fn();
    } finally {
      release();
      if (this.locks.get(key) === next) this.locks.delete(key);
    }
  }
}

export function emptyTotals(): SessionTotals {
  return {
    files: 0,
    bytes: 0,
    received: 0,
    verified: 0,
    failed: 0,
    duplicatesRenamed: 0,
  };
}

export function recomputeTotals(files: SessionFile[]): SessionTotals {
  const t = emptyTotals();
  for (const f of files) {
    t.files++;
    t.bytes += f.receivedBytes;
    if (f.status === 'received' || f.status === 'verified') t.received++;
    if (f.status === 'verified') t.verified++;
    if (f.status === 'failed') t.failed++;
    if (f.wasRenamed) t.duplicatesRenamed++;
  }
  return t;
}

export function nextSessionStatus(files: SessionFile[]): SessionStatus {
  if (files.length === 0) return 'created';
  if (files.some((f) => f.status === 'receiving' || f.status === 'verifying'))
    return 'receiving';
  return 'receiving';
}

async function atomicWriteJson(target: string, data: unknown): Promise<void> {
  const tmp = `${target}.tmp`;
  const body = JSON.stringify(data, null, 2);
  await fs.writeFile(tmp, body, 'utf8');
  await fs.rename(tmp, target);
}

function isNotFound(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: unknown }).code === 'ENOENT'
  );
}
