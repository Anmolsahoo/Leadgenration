import type { DashboardSummary } from '@leadsphere/contracts';
import { Router } from 'express';
import { createRequireAuth } from '../auth/auth.middleware.js';
import type { AuthService } from '../auth/auth.service.js';
import { DashboardService } from './dashboard.service.js';

export interface DashboardOperations {
  summary(userId: string, role?: string): Promise<DashboardSummary>;
}

export function createDashboardRouter(
  authService: AuthService,
  service: DashboardOperations = new DashboardService(),
): Router {
  const router = Router();
  router.use(createRequireAuth(authService));
  router.get('/summary', async (request, response, next) => {
    try {
      response.json(await service.summary(request.authUser!.id, request.authUser!.role));
    } catch (error) {
      next(error);
    }
  });
  return router;
}
