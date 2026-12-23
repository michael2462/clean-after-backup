import { Router } from 'express';
import type { CompleteSessionResponse } from '@cab/shared';
import type { SessionStore } from '../storage/sessionStore.js';
import { withSessionAuth } from './auth.js';
import { sendApiError } from './errors.js';
import { buildBackupReport } from '../reporting/report.js';

export function completeRouter(store: SessionStore): Router {
  const router = Router();

  router.post(
    '/session/:sessionId/complete',
    withSessionAuth(store),
    async (req, res, next) => {
      try {
        const session = req.session;
        if (!session) {
          sendApiError(res, 500, 'BAD_SESSION', 'session missing from request');
          return;
        }
        const updated = await store.updateSession(session.sessionId, (s) => {
          const anyFailed = s.totals.failed > 0 || s.files.some((f) => f.status === 'failed');
          s.status = anyFailed && s.totals.verified === 0 ? 'failed' : 'completed';
        });

        const report = buildBackupReport(updated);
        await store.saveBackupReport(report);

        const body: CompleteSessionResponse = {
          status: updated.status,
          totals: updated.totals,
        };
        res.json(body);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
