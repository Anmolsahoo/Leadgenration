import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { HealthService } from '../src/modules/health/health.service.js';

describe('GET /health', () => {
  it('reports healthy dependencies', async () => {
    const healthService = new HealthService({
      isDatabaseConnected: () => true,
      isRedisConnected: () => true,
    });

    const response = await request(createApp({ healthService })).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'ok',
      database: 'connected',
      redis: 'connected',
    });
  });

  it('reports degraded state when a dependency is unavailable', async () => {
    const healthService = new HealthService({
      isDatabaseConnected: () => true,
      isRedisConnected: () => false,
    });

    const response = await request(createApp({ healthService })).get('/health');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({
      status: 'degraded',
      database: 'connected',
      redis: 'disconnected',
    });
  });
});
