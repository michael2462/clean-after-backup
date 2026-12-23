import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { SessionStore } from './storage/sessionStore.js';
import { healthRouter } from './routes/health.js';
import { sessionRouter } from './routes/session.js';
import { pairingRouter } from './routes/pairing.js';
import { uploadRouter } from './routes/upload.js';
import { completeRouter } from './routes/complete.js';
import { sendApiError } from './routes/errors.js';
import { getLanAddress } from './util/lanAddress.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main(): Promise<void> {
  const config = loadConfig();
  const store = new SessionStore(config.sessionsDir);
  await store.init();

  const app = express();
  app.disable('x-powered-by');

  // Dev-only CORS — production iOS native client does not need CORS.
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin) return cb(null, true); // curl, native, server-to-server
        if (config.devCorsOrigins.includes(origin)) return cb(null, true);
        return cb(new Error(`origin not allowed: ${origin}`));
      },
      credentials: false,
      allowedHeaders: ['Content-Type', 'x-session-token'],
    }),
  );

  app.use(express.json({ limit: '256kb' }));

  const api = express.Router();
  api.use(healthRouter(config));
  api.use(sessionRouter(config, store));
  api.use(pairingRouter(config, store));
  api.use(uploadRouter(store));
  api.use(completeRouter(store));
  app.use('/api', api);

  // Serve built React client when present.
  const clientDist = path.resolve(__dirname, '../../dist/client');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (_req, res, next) => {
      const indexHtml = path.join(clientDist, 'index.html');
      if (fs.existsSync(indexHtml)) res.sendFile(indexHtml);
      else next();
    });
  }

  // Error handler must be last.
  app.use(
    (
      err: Error,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction,
    ) => {
      // eslint-disable-next-line no-console
      console.error('[api error]', err);
      if (res.headersSent) return;
      sendApiError(res, 500, 'IO_ERROR', err.message);
    },
  );

  app.listen(config.port, '0.0.0.0', () => {
    const lan = getLanAddress();
    // eslint-disable-next-line no-console
    console.log(`Clean After Backup receiver`);
    // eslint-disable-next-line no-console
    console.log(`  local:    http://localhost:${config.port}`);
    // eslint-disable-next-line no-console
    console.log(`  LAN:      http://${lan}:${config.port}`);
    // eslint-disable-next-line no-console
    console.log(`  sessions: ${config.sessionsDir}`);
    // eslint-disable-next-line no-console
    console.log(`  backups:  ${config.defaultDestination}`);
    // eslint-disable-next-line no-console
    console.log(`Open UI:    http://localhost:5173 (dev) or http://localhost:${config.port} (prod build)`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('[fatal]', err);
  process.exit(1);
});
