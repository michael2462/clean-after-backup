import fsp from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import type {
  CreateSessionRequest,
  CreateSessionResponse,
  GetReportResponse,
  GetSessionResponse,
} from '@cab/shared';
import type { ServerConfig } from '../config.js';
import type { SessionStore } from '../storage/sessionStore.js';
import { withSessionAuth } from './auth.js';
import { sendApiError } from './errors.js';
import { getLanAddress } from '../util/lanAddress.js';
import { buildBackupReport } from '../reporting/report.js';

export function sessionRouter(
  config: ServerConfig,
  store: SessionStore,
): Router {
  const router = Router();

  router.post('/session', async (req, res, next) => {
    try {
      const body = (req.body ?? {}) as CreateSessionRequest;
      const destinationPath = await resolveDestination(
        body.destinationOverride ?? config.defaultDestination,
      );
      const deviceName =
        typeof body.deviceName === 'string' && body.deviceName.trim().length > 0
          ? body.deviceName.trim()
          : null;

      const session = await store.createSession({
        deviceName,
        destinationPath,
        folderStructure: 'year-month-category',
      });

      const serverUrl = `http://${getLanAddress()}:${config.port}`;
      const response: CreateSessionResponse = {
        sessionId: session.sessionId,
        token: session.token,
        serverUrl,
      };
      res.status(201).json(response);
    } catch (err) {
      next(err);
    }
  });

  router.get(
    '/session/:sessionId',
    withSessionAuth(store),
    (req, res) => {
      // req.session is guaranteed by withSessionAuth.
      const session = req.session;
      if (!session) {
        sendApiError(res, 500, 'BAD_SESSION', 'session missing from request');
        return;
      }
      const body: GetSessionResponse = session;
      res.json(body);
    },
  );

  router.get(
    '/session/:sessionId/report',
    withSessionAuth(store),
    async (req, res, next) => {
      try {
        const session = req.session;
        if (!session) {
          sendApiError(res, 500, 'BAD_SESSION', 'session missing from request');
          return;
        }
        // Prefer the persisted report (frozen at completion). Fall back to
        // a fresh one built from the live session for in-progress UIs.
        const persisted = await store.getBackupReport(session.sessionId);
        const body: GetReportResponse = persisted ?? buildBackupReport(session);
        res.json(body);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}

async function resolveDestination(input: string): Promise<string> {
  const abs = path.resolve(input);
  await fsp.mkdir(abs, { recursive: true });
  return abs;
}
