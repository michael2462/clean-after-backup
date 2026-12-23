import { Router } from 'express';
import type { UploadResponse } from '@cab/shared';
import type { SessionStore } from '../storage/sessionStore.js';
import { withSessionAuth } from './auth.js';
import { sendApiError } from './errors.js';
import { receiveOneUpload } from '../transfer/receiver.js';

export function uploadRouter(store: SessionStore): Router {
  const router = Router();

  router.post('/upload', withSessionAuth(store), async (req, res, next) => {
    try {
      const session = req.session;
      if (!session) {
        sendApiError(res, 500, 'BAD_SESSION', 'session missing from request');
        return;
      }
      if (session.status === 'completed' || session.status === 'failed') {
        sendApiError(
          res,
          409,
          'SESSION_NOT_ACTIVE',
          `session is ${session.status}`,
        );
        return;
      }

      // Flip session into receiving on the first upload.
      await store.updateSession(session.sessionId, (s) => {
        if (s.status === 'created') s.status = 'receiving';
      });

      const result = await receiveOneUpload(req, {
        sessionId: session.sessionId,
        destinationRoot: session.destinationPath,
        folderStructure: session.folderStructure,
      });

      if (!result.ok) {
        await store.updateSession(session.sessionId, (s) => {
          s.files.push({
            fileId: result.fileId,
            originalFilename: result.metadata?.originalFilename ?? 'unknown',
            savedFilename: null,
            destinationPath: null,
            mediaCategory: result.metadata?.mediaCategory ?? 'unknown',
            declaredSize: result.metadata?.size ?? 0,
            receivedBytes: result.receivedBytes,
            declaredChecksum: result.metadata?.checksum ?? '',
            serverChecksum: null,
            finalRehashChecksum: null,
            mimeType: result.metadata?.mimeType ?? null,
            originalCreatedAt: result.metadata?.originalCreatedAt ?? null,
            wasRenamed: false,
            status: 'failed',
            error: { code: result.code, message: result.message },
            receivedAt: new Date().toISOString(),
            verifiedAt: null,
          });
        });
        const body: UploadResponse = {
          fileId: result.fileId,
          savedFilename: '',
          destinationPath: '',
          verificationStatus: 'failed',
          error: { code: result.code, message: result.message },
        };
        res.status(400).json(body);
        return;
      }

      const now = new Date().toISOString();
      await store.updateSession(session.sessionId, (s) => {
        s.files.push({
          fileId: result.fileId,
          originalFilename: result.metadata.originalFilename,
          savedFilename: result.finalFilename,
          destinationPath: result.finalPath,
          mediaCategory: result.metadata.mediaCategory,
          declaredSize: result.metadata.size,
          receivedBytes: result.receivedBytes,
          declaredChecksum: result.metadata.checksum.toLowerCase(),
          serverChecksum: result.serverChecksum,
          finalRehashChecksum: result.finalRehashChecksum,
          mimeType: result.metadata.mimeType ?? null,
          originalCreatedAt: result.metadata.originalCreatedAt ?? null,
          wasRenamed: result.wasRenamed,
          status: 'verified',
          error: null,
          receivedAt: now,
          verifiedAt: now,
        });
      });

      const body: UploadResponse = {
        fileId: result.fileId,
        savedFilename: result.finalFilename,
        destinationPath: result.finalPath,
        verificationStatus: 'verified',
      };
      res.status(201).json(body);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
