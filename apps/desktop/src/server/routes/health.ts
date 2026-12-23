import { Router } from 'express';
import os from 'node:os';
import type { HealthResponse } from '@cab/shared';
import type { ServerConfig } from '../config.js';

export function healthRouter(config: ServerConfig): Router {
  const router = Router();
  router.get('/health', (_req, res) => {
    const body: HealthResponse = {
      ok: true,
      version: config.version,
      hostname: os.hostname(),
    };
    res.json(body);
  });
  return router;
}
