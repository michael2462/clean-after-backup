import type { Response } from 'express';
import type { ApiErrorCode } from '@cab/shared';

export function sendApiError(
  res: Response,
  status: number,
  code: ApiErrorCode,
  message: string,
): void {
  res.status(status).json({ error: { code, message } });
}
