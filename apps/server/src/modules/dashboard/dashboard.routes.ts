import { Router } from 'express';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { DashboardService } from './dashboard.service.js';

export function createDashboardRouter(
  authService: AuthService,
  service = new DashboardService(),
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));
  router.get('/summary', async (request, response) => {
    response.json(await service.summary(request.authUser!.id));
  });
  return router;
}
