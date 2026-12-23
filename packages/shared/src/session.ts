import type { MediaCategory } from './categories.js';

export type SessionStatus =
  | 'created'
  | 'receiving'
  | 'verifying'
  | 'completed'
  | 'failed';

export type FileStatus =
  | 'pending'
  | 'receiving'
  | 'received'
  | 'verifying'
  | 'verified'
  | 'failed';

export type FolderStructure = 'year-month-category' | 'flat-category';

export interface SessionFile {
  fileId: string;
  originalFilename: string;
  savedFilename: string | null;
  destinationPath: string | null;
  mediaCategory: MediaCategory;
  declaredSize: number;
  receivedBytes: number;
  declaredChecksum: string;
  serverChecksum: string | null;
  finalRehashChecksum: string | null;
  mimeType: string | null;
  originalCreatedAt: string | null;
  wasRenamed: boolean;
  status: FileStatus;
  error: { code: string; message: string } | null;
  receivedAt: string | null;
  verifiedAt: string | null;
}

export interface SessionTotals {
  files: number;
  bytes: number;
  received: number;
  verified: number;
  failed: number;
  duplicatesRenamed: number;
}

export interface Session {
  sessionId: string;
  token: string;
  deviceName: string | null;
  createdAt: string;
  updatedAt: string;
  destinationPath: string;
  folderStructure: FolderStructure;
  status: SessionStatus;
  totals: SessionTotals;
  files: SessionFile[];
}

export interface BackupReport {
  sessionId: string;
  deviceName: string | null;
  backupDate: string;
  destinationPath: string;
  folderStructure: FolderStructure;
  totals: SessionTotals;
  files: SessionFile[];
}
