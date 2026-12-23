import { Router } from 'express';
import type { PairingPayload } from '@cab/shared';
import type { ServerConfig } from '../config.js';
import type { SessionStore } from '../storage/sessionStore.js';
import { withSessionAuth } from './auth.js';
import { sendApiError } from './errors.js';
import { renderPairingQrPng } from '../pairing/qr.js';
import { getLanAddress } from '../util/lanAddress.js';

export function pairingRouter(
  config: ServerConfig,
  store: SessionStore,
): Router {
  const router = Router();
  const lanUrl = () => `http://${getLanAddress()}:${config.port}`;

  router.get(
    '/pairing/:sessionId',
    withSessionAuth(store),
    (req, res) => {
      const session = req.session;
      if (!session) {
        sendApiError(res, 500, 'BAD_SESSION', 'session missing from request');
        return;
      }
      const payload: PairingPayload = {
        serverUrl: lanUrl(),
        sessionId: session.sessionId,
        token: session.token,
      };
      res.json(payload);
    },
  );

  router.get(
    '/pairing/:sessionId.png',
    withSessionAuth(store),
    async (req, res, next) => {
      try {
        const session = req.session;
        if (!session) {
          sendApiError(res, 500, 'BAD_SESSION', 'session missing from request');
          return;
        }
        const payload: PairingPayload = {
          serverUrl: lanUrl(),
          sessionId: session.sessionId,
          token: session.token,
        };
        const png = await renderPairingQrPng(payload);
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'no-store');
        res.send(png);
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
