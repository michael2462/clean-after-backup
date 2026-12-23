import type { UploadMetadata, UploadResponse } from '@cab/shared';
import { inferCategory } from '@cab/shared';
import { sha256Hex } from './hash.js';

export interface PairingInfo {
  serverUrl: string;
  sessionId: string;
  token: string;
}

export type FileUiStatus =
  | 'pending'
  | 'hashing'
  | 'uploading'
  | 'uploaded'
  | 'verified'
  | 'failed';

export interface FileUploadEvents {
  onStatus(status: FileUiStatus, error?: string): void;
  /**
   * Only emitted when `showPercent === true`. Driven by real XHR
   * `upload.progress` events.
   */
  onPercent?: (percent: number) => void;
}

export async function buildMetadata(file: File): Promise<UploadMetadata> {
  const checksum = await sha256Hex(file);
  const category = inferCategory({
    filename: file.name,
    mimeType: file.type || undefined,
    size: file.size,
  });
  const md: UploadMetadata = {
    originalFilename: file.name,
    mediaCategory: category,
    size: file.size,
    checksum,
    ...(file.lastModified
      ? { originalCreatedAt: new Date(file.lastModified).toISOString() }
      : {}),
    ...(file.type ? { mimeType: file.type } : {}),
  };
  return md;
}

export async function uploadFile(
  pairing: PairingInfo,
  file: File,
  metadata: UploadMetadata,
  showPercent: boolean,
  events: FileUploadEvents,
): Promise<UploadResponse> {
  events.onStatus('uploading');
  const url = `${pairing.serverUrl}/api/upload?sessionId=${encodeURIComponent(
    pairing.sessionId,
  )}&token=${encodeURIComponent(pairing.token)}`;

  const form = new FormData();
  form.append('metadata', JSON.stringify(metadata));
  form.append('file', file, metadata.originalFilename);

  if (showPercent) {
    return uploadViaXhr(url, form, events);
  }
  return uploadViaFetch(url, form, events);
}

async function uploadViaFetch(
  url: string,
  form: FormData,
  events: FileUploadEvents,
): Promise<UploadResponse> {
  const res = await fetch(url, { method: 'POST', body: form });
  events.onStatus('uploaded');
  const data = (await res.json()) as UploadResponse | { error: { code: string; message: string } };
  if (!res.ok) {
    const err = (data as { error: { code: string; message: string } }).error;
    events.onStatus('failed', `${err.code}: ${err.message}`);
    return {
      fileId: '',
      savedFilename: '',
      destinationPath: '',
      verificationStatus: 'failed',
      error: err,
    };
  }
  return data as UploadResponse;
}

function uploadViaXhr(
  url: string,
  form: FormData,
  events: FileUploadEvents,
): Promise<UploadResponse> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable && events.onPercent) {
        const pct = Math.round((e.loaded / e.total) * 100);
        events.onPercent(pct);
      }
    });
    xhr.upload.addEventListener('load', () => events.onStatus('uploaded'));
    xhr.addEventListener('error', () => {
      events.onStatus('failed', 'network error');
      resolve({
        fileId: '',
        savedFilename: '',
        destinationPath: '',
        verificationStatus: 'failed',
        error: { code: 'IO_ERROR', message: 'network error' },
      });
    });
    xhr.addEventListener('load', () => {
      let data: UploadResponse | { error: { code: string; message: string } };
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        events.onStatus('failed', 'bad response');
        resolve({
          fileId: '',
          savedFilename: '',
          destinationPath: '',
          verificationStatus: 'failed',
          error: { code: 'IO_ERROR', message: 'bad response' },
        });
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as UploadResponse);
      } else {
        const err = (data as { error: { code: string; message: string } }).error;
        events.onStatus('failed', `${err.code}: ${err.message}`);
        resolve({
          fileId: '',
          savedFilename: '',
          destinationPath: '',
          verificationStatus: 'failed',
          error: err,
        });
      }
    });
    xhr.open('POST', url);
    xhr.send(form);
  });
}

export async function completeSession(pairing: PairingInfo): Promise<void> {
  const url = `${pairing.serverUrl}/api/session/${encodeURIComponent(
    pairing.sessionId,
  )}/complete?token=${encodeURIComponent(pairing.token)}`;
  await fetch(url, { method: 'POST' });
}

export async function checkHealth(serverUrl: string): Promise<string> {
  const res = await fetch(`${serverUrl}/api/health`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as { hostname: string; version: string };
  return `OK — ${data.hostname} (v${data.version})`;
}
