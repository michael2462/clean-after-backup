import type {
  CreateSessionRequest,
  CreateSessionResponse,
  GetReportResponse,
  GetSessionResponse,
  HealthResponse,
  PairingPayload,
} from '@cab/shared';

const BASE = '/api';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(
  url: string,
  init?: RequestInit & { token?: string },
): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.token) headers.set('x-session-token', init.token);
  if (init?.body && !headers.has('Content-Type'))
    headers.set('Content-Type', 'application/json');
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  const data: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const code =
      (data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof (data as { error?: { code?: string } }).error?.code === 'string'
        ? (data as { error: { code: string } }).error.code
        : 'HTTP_' + res.status);
    const message =
      (data &&
      typeof data === 'object' &&
      'error' in data &&
      typeof (data as { error?: { message?: string } }).error?.message === 'string'
        ? (data as { error: { message: string } }).error.message
        : res.statusText) || 'Request failed';
    throw new ApiError(res.status, code, message);
  }
  return data as T;
}

export function getHealth(): Promise<HealthResponse> {
  return request<HealthResponse>(`${BASE}/health`);
}

export function createSession(
  body: CreateSessionRequest,
): Promise<CreateSessionResponse> {
  return request<CreateSessionResponse>(`${BASE}/session`, {
    method: 'POST',
    body: JSON.stringify(body ?? {}),
  });
}

export function getPairing(
  sessionId: string,
  token: string,
): Promise<PairingPayload> {
  return request<PairingPayload>(
    `${BASE}/pairing/${encodeURIComponent(sessionId)}?token=${encodeURIComponent(token)}`,
  );
}

export function pairingPngUrl(sessionId: string, token: string): string {
  return `${BASE}/pairing/${encodeURIComponent(sessionId)}.png?token=${encodeURIComponent(token)}`;
}

export function getSession(
  sessionId: string,
  token: string,
): Promise<GetSessionResponse> {
  return request<GetSessionResponse>(
    `${BASE}/session/${encodeURIComponent(sessionId)}?token=${encodeURIComponent(token)}`,
  );
}

export function getReport(
  sessionId: string,
  token: string,
): Promise<GetReportResponse> {
  return request<GetReportResponse>(
    `${BASE}/session/${encodeURIComponent(sessionId)}/report?token=${encodeURIComponent(token)}`,
  );
}
