import type { MediaCategory } from './categories.js';
import type {
  BackupReport,
  Session,
  SessionStatus,
  SessionTotals,
} from './session.js';

export interface HealthResponse {
  ok: true;
  version: string;
  hostname: string;
}

export interface CreateSessionRequest {
  deviceName?: string;
  destinationOverride?: string;
}

export interface CreateSessionResponse {
  sessionId: string;
  token: string;
  serverUrl: string;
}

export interface PairingPayload {
  serverUrl: string;
  sessionId: string;
  token: string;
}

export interface UploadMetadata {
  originalFilename: string;
  mediaCategory: MediaCategory;
  size: number;
  checksum: string;
  originalCreatedAt?: string;
  mimeType?: string;
}

export interface UploadResponse {
  fileId: string;
  savedFilename: string;
  destinationPath: string;
  verificationStatus: 'verified' | 'failed';
  error?: { code: string; message: string };
}

export interface CompleteSessionResponse {
  status: SessionStatus;
  totals: SessionTotals;
}

export type GetSessionResponse = Session;
export type GetReportResponse = BackupReport;

export interface ApiErrorBody {
  error: { code: string; message: string };
}

export const API_ERROR_CODES = {
  BAD_SESSION: 'BAD_SESSION',
  BAD_TOKEN: 'BAD_TOKEN',
  BAD_METADATA: 'BAD_METADATA',
  CHECKSUM_MISMATCH: 'CHECKSUM_MISMATCH',
  SIZE_MISMATCH: 'SIZE_MISMATCH',
  FINAL_REHASH_MISMATCH: 'FINAL_REHASH_MISMATCH',
  IO_ERROR: 'IO_ERROR',
  SESSION_NOT_ACTIVE: 'SESSION_NOT_ACTIVE',
} as const;

export type ApiErrorCode =
  (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];
