import type { Request, Response, NextFunction } from 'express';
import type { Session } from '@cab/shared';
import { tokensEqual } from '../util/token.js';
import { sendApiError } from './errors.js';
import type { SessionStore } from '../storage/sessionStore.js';

declare module 'express-serve-static-core' {
  // Extend Request with the loaded session for downstream handlers.
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  interface Request {
    session?: Session;
  }
}

/**
 * Loads the session referenced by `:sessionId` (or `?sessionId=` for /upload),
 * checks the token, and attaches the session to `req.session`.
 */
export function withSessionAuth(store: SessionStore) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sessionId =
        (req.params['sessionId'] as string | undefined) ??
        (req.query['sessionId'] as string | undefined);
      const token =
        ((req.headers['x-session-token'] ?? '') as string) ||
        ((req.query['token'] ?? '') as string);

      if (!sessionId || typeof sessionId !== 'string') {
        sendApiError(res, 400, 'BAD_SESSION', 'sessionId is required');
        return;
      }
      if (!token) {
        sendApiError(res, 401, 'BAD_TOKEN', 'token is required');
        return;
      }
      const session = await store.getSession(sessionId);
      if (!session) {
        sendApiError(res, 404, 'BAD_SESSION', `unknown sessionId ${sessionId}`);
        return;
      }
      if (!tokensEqual(token, session.token)) {
        sendApiError(res, 401, 'BAD_TOKEN', 'token does not match session');
        return;
      }
      req.session = session;
      next();
    } catch (err) {
      next(err);
    }
  };
}
