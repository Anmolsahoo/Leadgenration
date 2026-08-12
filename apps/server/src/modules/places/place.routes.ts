import { enrichmentRequestSchema } from '@leadsphere/contracts';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { validateBody } from '../../shared/middleware/validate.js';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { requireCsrf } from '../auth/csrf.middleware.js';
import { PlaceEnrichmentService } from './place-enrichment.service.js';

const detailsQuerySchema = z.object({ searchId: z.string().min(1).max(100) });
const providerIdSchema = z.string().min(1).max(200);

export function createPlaceRouter(
  authService: AuthService,
  service: PlaceEnrichmentService = new PlaceEnrichmentService(),
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));
  const enrichmentLimit = rateLimit({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
  });
  router.get('/:providerId/details', enrichmentLimit, async (request, response) => {
    const query = detailsQuerySchema.parse(request.query);
    response.json({
      business: await service.details(
        request.authUser!.id,
        query.searchId,
        providerIdSchema.parse(request.params.providerId),
      ),
    });
  });
  router.post(
    '/enrich',
    enrichmentLimit,
    requireCsrf,
    validateBody(enrichmentRequestSchema),
    async (request, response) => {
      const input = enrichmentRequestSchema.parse(request.validatedBody);
      response.json(await service.enrich(request.authUser!.id, input.searchId, input.providerIds));
    },
  );
  return router;
}
