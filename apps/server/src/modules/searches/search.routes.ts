import { createSearchRequestSchema } from '@leadsphere/contracts';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validateBody } from '../../shared/middleware/validate.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { SearchService } from './search.service.js';

const terminalStatuses = new Set(['COMPLETED', 'PARTIAL', 'FAILED', 'CANCELLED']);

const identifierSchema = z.string().min(1).max(100);
const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  name: z.string().trim().max(200).optional(),
  category: z.string().trim().max(120).optional(),
  type: z.string().trim().max(120).optional(),
  scale: z.string().trim().max(40).optional(),
  city: z.string().trim().max(120).optional(),
  district: z.string().trim().max(120).optional(),
  state: z.string().trim().max(120).optional(),
  pincode: z.string().trim().max(20).optional(),
  maxDistanceMeters: z.coerce.number().int().min(100).max(10_000).optional(),
  minLeadScore: z.coerce.number().int().min(0).max(100).optional(),
  minDataQuality: z.coerce.number().int().min(0).max(100).optional(),
  contact: z.enum(['all', 'phone', 'noPhone', 'email']).default('all'),
  website: z.enum(['all', 'present', 'missing']).default('all'),
  addressQuality: z.enum(['all', 'full', 'partial']).default('all'),
  crmStatus: z
    .enum(['all', 'NEW', 'CONTACTED', 'INTERESTED', 'FOLLOW_UP', 'PROPOSAL', 'WON', 'LOST'])
    .default('all'),
  sortBy: z
    .enum([
      'distance',
      'leadScore',
      'dataQuality',
      'businessName',
      'category',
      'type',
      'scale',
      'city',
    ])
    .default('distance'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export function createSearchRouter(
  authService: AuthService,
  service = new SearchService(),
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));
  router.post(
    '/',
    rateLimit({ windowMs: 60_000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false }),
    requireCsrf,
    validateBody(createSearchRequestSchema),
    async (request, response) => {
      response
        .status(202)
        .json(
          await service.create(
            request.authUser!.id,
            createSearchRequestSchema.parse(request.validatedBody),
          ),
        );
    },
  );
  router.get('/', async (request, response) =>
    response.json({ searches: await service.list(request.authUser!.id) }),
  );
  router.get('/:id/events', async (request, response) => {
    const id = identifierSchema.parse(request.params.id);
    const userId = request.authUser!.id;
    const initial = await service.getProgress(userId, id);
    response.status(200);
    response.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    response.flushHeaders();
    let closed = false;
    let polling = false;
    const send = (event: typeof initial): void => {
      response.write(`event: progress\ndata: ${JSON.stringify(event)}\n\n`);
      if (terminalStatuses.has(event.status)) {
        closed = true;
        clearInterval(interval);
        response.end();
      }
    };
    const interval = setInterval(() => {
      if (closed || polling) return;
      polling = true;
      void service
        .getProgress(userId, id)
        .then(send)
        .catch(() => {
          closed = true;
          clearInterval(interval);
          response.end();
        })
        .finally(() => {
          polling = false;
        });
    }, 750);
    request.on('close', () => {
      closed = true;
      clearInterval(interval);
    });
    send(initial);
  });
  router.get('/:id', async (request, response) => {
    const id = identifierSchema.parse(request.params.id);
    const pagination = paginationSchema.parse(request.query);
    response.json(await service.get(request.authUser!.id, id, pagination));
  });
  router.post('/:id/cancel', requireCsrf, async (request, response) => {
    await service.cancel(request.authUser!.id, identifierSchema.parse(request.params.id));
    response.status(202).json({ status: 'CANCELLATION_REQUESTED' });
  });
  return router;
}
