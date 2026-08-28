import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { AuthService } from '../auth/auth.service.js';
import { createRequireAuth } from '../auth/auth.middleware.js';
import { LocationService } from './location.service.js';

const querySchema = z.object({ q: z.string().trim().min(3).max(200) });

export function createLocationRouter(
  authService: AuthService,
  service = new LocationService(),
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));
  router.get(
    '/search',
    rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }),
    async (request, response) => {
      const query = querySchema.parse(request.query);
      response.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      response.setHeader('Pragma', 'no-cache');
      response.setHeader('Expires', '0');
      response.json({
        results: await service.search(query.q),
        attribution: 'Powered by Google Maps / OpenStreetMap',
      });
    },
  );
  return router;
}
