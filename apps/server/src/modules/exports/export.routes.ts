import {
  exportRequestSchema,
  type ExportHistoryItem,
  type ExportRequest,
} from '@leadsphere/contracts';
import { Router, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { validateBody } from '../../shared/middleware/validate.js';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import { ExportService, type ExportDownload } from './export.service.js';

const idSchema = z.string().min(1).max(100);

export interface ExportOperations {
  createXlsx(userId: string, input: ExportRequest): Promise<ExportDownload & { id: string }>;
  list(userId: string): Promise<ExportHistoryItem[]>;
  get(userId: string, id: string): Promise<ExportHistoryItem>;
  download(userId: string, id: string): Promise<ExportDownload>;
}

function sendDownload(response: Response, result: ExportDownload): void {
  response.setHeader('content-type', result.mimeType);
  response.setHeader('content-disposition', `attachment; filename="${result.filename}"`);
  response.setHeader('cache-control', 'private, no-store');
  response.send(result.buffer);
}

export function createExportRouter(
  authService: AuthService,
  injectedService?: ExportOperations,
): Router {
  const service = injectedService ?? new ExportService();
  const router = Router();
  router.use(createRequireAuth(authService));
  router.get('/', async (request, response) =>
    response.json({ exports: await service.list(request.authUser!.id) }),
  );
  router.get('/:id/download', async (request, response) => {
    const result = await service.download(
      request.authUser!.id,
      idSchema.parse(request.params.id),
    );
    sendDownload(response, result);
  });
  router.get('/:id', async (request, response) =>
    response.json({
      export: await service.get(request.authUser!.id, idSchema.parse(request.params.id)),
    }),
  );
  router.post(
    '/xlsx',
    rateLimit({
      windowMs: 60_000,
      limit: env.EXPORT_RATE_LIMIT_PER_MINUTE,
      keyGenerator: (request) => request.authUser!.id,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
    }),
    requireCsrf,
    validateBody(exportRequestSchema),
    async (request, response) => {
      const result = await service.createXlsx(
        request.authUser!.id,
        exportRequestSchema.parse(request.validatedBody),
      );
      response.setHeader('x-export-id', result.id);
      sendDownload(response, result);
    },
  );
  return router;
}
