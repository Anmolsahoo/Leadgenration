import { Router } from 'express';
import type { HealthService } from './health.service.js';

export function createHealthRouter(healthService: HealthService): Router {
  const router = Router();

  router.get('/', (_request, response) => {
    const health = healthService.getHealth();
    response.status(health.status === 'ok' ? 200 : 503).json(health);
  });

  return router;
}
