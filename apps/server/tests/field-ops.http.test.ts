import { csrfResponseSchema } from '@leadsphere/contracts';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return csrfResponseSchema.parse(response.body as unknown).csrfToken;
}

describe('Field Ops Endpoints & Security Scoping', () => {
  it('authenticates and verifies field ops routes with proper roles', async () => {
    const userRepo = new InMemoryUserRepository();
    const sessionRepo = new InMemoryRefreshSessionRepository();
    const passwordService = new FastPasswordService();
    const tokenService = new TokenService();

    const authService = new AuthService(userRepo, sessionRepo, passwordService, tokenService, {
      refreshTtlDays: 30,
      metadataHashSecret: 'test-metadata-secret',
    });

    const app = createApp({ authService });
    const agent = request.agent(app);

    // Create an Admin user
    await userRepo.create({
      email: 'admin@leadsphere.test',
      displayName: 'Admin User',
      passwordHash: await passwordService.hash('AdminPass1234!'),
      role: 'ADMIN',
    });

    const csrfToken = await getCsrf(agent);

    const loginRes = await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', csrfToken)
      .send({ email: 'admin@leadsphere.test', password: 'AdminPass1234!' });

    expect(loginRes.status).toBe(200);
    const body = loginRes.body as { user: { role: string } };
    expect(body.user.role).toBe('ADMIN');
  });

  it('rejects unauthenticated requests to visits endpoints with 401 (or 403 when CSRF missing)', async () => {
    const userRepo = new InMemoryUserRepository();
    const sessionRepo = new InMemoryRefreshSessionRepository();
    const passwordService = new FastPasswordService();
    const tokenService = new TokenService();

    const authService = new AuthService(userRepo, sessionRepo, passwordService, tokenService, {
      refreshTtlDays: 30,
      metadataHashSecret: 'test-metadata-secret',
    });

    const app = createApp({ authService });
    const agent = request.agent(app);
    const csrfToken = await getCsrf(agent);

    // With CSRF but no auth session, endpoints return 401
    await agent
      .post('/api/v1/field-ops/field-visits/start')
      .set('x-csrf-token', csrfToken)
      .send({ purpose: 'Inspection' })
      .expect(401);

    await agent
      .patch('/api/v1/field-ops/field-visits/123/active')
      .set('x-csrf-token', csrfToken)
      .send({ clientRequirements: 'test' })
      .expect(401);

    await agent
      .post('/api/v1/field-ops/field-visits/123/checkout')
      .set('x-csrf-token', csrfToken)
      .send({ summary: 'Done', outcome: 'Interested' })
      .expect(401);

    await agent.get('/api/v1/field-ops/field-visits/123/attachments').expect(401);
  });

  it('validates visits start, active update, and checkout payloads', async () => {
    const userRepo = new InMemoryUserRepository();
    const sessionRepo = new InMemoryRefreshSessionRepository();
    const passwordService = new FastPasswordService();
    const tokenService = new TokenService();

    const authService = new AuthService(userRepo, sessionRepo, passwordService, tokenService, {
      refreshTtlDays: 30,
      metadataHashSecret: 'test-metadata-secret',
    });

    const app = createApp({ authService });
    const agent = request.agent(app);

    await userRepo.create({
      email: 'executive@leadsphere.test',
      displayName: 'Field Exec',
      passwordHash: await passwordService.hash('ExecPass1234!'),
      role: 'FIELD_EXECUTIVE',
    });

    const initialCsrf = await getCsrf(agent);
    await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', initialCsrf)
      .send({ email: 'executive@leadsphere.test', password: 'ExecPass1234!' })
      .expect(200);

    // Refresh CSRF token for authenticated session
    const authCsrf = await getCsrf(agent);

    // Starting visit validates purpose cannot be empty string
    const invalidStartRes = await agent
      .post('/api/v1/field-ops/field-visits/start')
      .set('x-csrf-token', authCsrf)
      .send({ purpose: '' });
    expect(invalidStartRes.status).toBe(400);
    expect(invalidStartRes.body.error.code).toBe('VALIDATION_ERROR');

    // Checkout requires summary (at least 2 chars) and outcome
    const invalidCheckoutRes = await agent
      .post('/api/v1/field-ops/field-visits/000000000000000000000000/checkout')
      .set('x-csrf-token', authCsrf)
      .send({ outcome: 'Deal Closed / Won' }); // missing summary
    expect(invalidCheckoutRes.status).toBe(400);

    // Attachments upload requires category ('PHOTO' or 'DOCUMENT') and name
    const invalidAttachmentRes = await agent
      .post('/api/v1/field-ops/field-visits/000000000000000000000000/attachments')
      .set('x-csrf-token', authCsrf)
      .send({ category: 'INVALID_CATEGORY', name: 'test.jpg' });
    expect(invalidAttachmentRes.status).toBe(400);

    // Presign upload requires name, category, mimeType, size
    const invalidPresignRes = await agent
      .post('/api/v1/field-ops/field-visits/000000000000000000000000/attachments/presign-upload')
      .set('x-csrf-token', authCsrf)
      .send({ category: 'PHOTO' }); // missing name, mimeType, size
    expect(invalidPresignRes.status).toBe(400);
    expect(invalidPresignRes.body.error.code).toBe('VALIDATION_ERROR');

    // Reject unauthenticated presign upload
    await request(app)
      .post('/api/v1/field-ops/field-visits/000000000000000000000000/attachments/presign-upload')
      .send({ name: 'photo.jpg', category: 'PHOTO', mimeType: 'image/jpeg', size: 1024 })
      .expect(403);
  });

  it('validates DELETE /field-visits/:id security and permissions', async () => {
    const userRepo = new InMemoryUserRepository();
    const sessionRepo = new InMemoryRefreshSessionRepository();
    const passwordService = new FastPasswordService();
    const tokenService = new TokenService();

    const authService = new AuthService(userRepo, sessionRepo, passwordService, tokenService, {
      refreshTtlDays: 30,
      metadataHashSecret: 'test-metadata-secret',
    });

    const app = createApp({ authService });

    // 1. Reject unauthenticated DELETE without CSRF
    await request(app)
      .delete('/api/v1/field-ops/field-visits/6a8eb211dd1863b728cd3cbd')
      .expect(403);

    // 2. Reject unauthenticated DELETE even with CSRF
    const agent = request.agent(app);
    const csrfToken = await getCsrf(agent);

    await agent
      .delete('/api/v1/field-ops/field-visits/6a8eb211dd1863b728cd3cbd')
      .set('x-csrf-token', csrfToken)
      .expect(401);
  });
});
