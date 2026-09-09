import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import { type DashboardOperations } from '../src/modules/dashboard/dashboard.routes.js';
import { type DashboardSummary } from '@leadsphere/contracts';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

class InMemoryDashboardService implements DashboardOperations {
  async summary(): Promise<DashboardSummary> {
    return {
      searchesThisMonth: 5,
      businessesDiscovered: 42,
      savedLeads: 12,
      hotLeads: 3,
      scheduledMeetings: 4,
      scaleBreakdown: {
        micro: 20,
        small: 15,
        medium: 5,
        large: 2,
      },
    };
  }
}

function createTestApp() {
  const users = new InMemoryUserRepository();
  const passwords = new FastPasswordService();
  const tokens = new TokenService();
  const sessions = new InMemoryRefreshSessionRepository();
  const authService = new AuthService(users, sessions, passwords, tokens, {
    metadataHashSecret: 'test-hash-secret',
    refreshTtlDays: 30,
  });
  const dashboardService = new InMemoryDashboardService();

  return createApp({
    authService,
    dashboardService,
  });
}

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return (response.body as { csrfToken: string }).csrfToken;
}

async function register(agent: request.Agent, email: string): Promise<string> {
  const csrf = await getCsrf(agent);
  await agent
    .post('/api/v1/auth/register')
    .set('x-csrf-token', csrf)
    .send({
      email,
      password: 'Password123!',
      displayName: 'Test User',
    })
    .expect(201);
  return csrf;
}

describe('dashboard HTTP API', () => {
  it('rejects unauthenticated requests to /summary with 401', async () => {
    const app = createTestApp();
    const res = await request(app).get('/api/v1/dashboard/summary').expect(401);
    expect(res.body.error.code).toBe('AUTHENTICATION_REQUIRED');
  });

  it('serves dashboard summary for authenticated users without throwing 500', async () => {
    const app = createTestApp();
    const userAgent = request.agent(app);
    await register(userAgent, 'dash-user@example.com');

    const res = await userAgent.get('/api/v1/dashboard/summary').expect(200);
    expect(res.body).toHaveProperty('searchesThisMonth');
    expect(res.body).toHaveProperty('businessesDiscovered');
    expect(res.body).toHaveProperty('savedLeads');
    expect(res.body).toHaveProperty('hotLeads');
    expect(res.body).toHaveProperty('scheduledMeetings');
    expect(res.body).toHaveProperty('scaleBreakdown');
    expect(res.body.scaleBreakdown).toHaveProperty('micro');
    expect(res.body.scaleBreakdown).toHaveProperty('small');
    expect(res.body.scaleBreakdown).toHaveProperty('medium');
    expect(res.body.scaleBreakdown).toHaveProperty('large');
  });
});
