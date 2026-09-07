import request from 'supertest';
import { apiErrorSchema, authResponseSchema, csrfResponseSchema } from '@leadsphere/contracts';
import { describe, expect, it } from 'vitest';
import { env } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

function createTestApp() {
  const service = new AuthService(
    new InMemoryUserRepository(),
    new InMemoryRefreshSessionRepository(),
    new FastPasswordService(),
    new TokenService(),
    { refreshTtlDays: 30, metadataHashSecret: 'test-metadata-secret' },
  );
  return createApp({ authService: service });
}

function createGoogleTestApp() {
  const service = new AuthService(
    new InMemoryUserRepository(),
    new InMemoryRefreshSessionRepository(),
    new FastPasswordService(),
    new TokenService(),
    { refreshTtlDays: 30, metadataHashSecret: 'test-metadata-secret' },
  );
  return createApp({
    authService: service,
    googleOAuth: {
      enabled: true,
      createAuthorizationUrl: (state, nonce) =>
        `https://accounts.google.test/auth?state=${encodeURIComponent(state)}&nonce=${encodeURIComponent(nonce)}`,
      exchangeCode: () =>
        Promise.resolve({
          subject: 'google-subject-1',
          email: 'google@example.com',
          displayName: 'Google User',
        }),
    },
  });
}

async function getCsrf(agent: ReturnType<typeof request.agent>): Promise<string> {
  const response = await agent.get('/api/v1/auth/csrf').expect(200);
  return csrfResponseSchema.parse(response.body as unknown).csrfToken;
}

describe('authentication HTTP flow', () => {
  it('advertises and completes Google OAuth with state protection and LeadSphere cookies', async () => {
    const agent = request.agent(createGoogleTestApp());
    await agent.get('/api/v1/auth/providers').expect(200, { google: true });
    const start = await agent.get('/api/v1/auth/google').expect(302);
    const authorizationUrl = new URL(start.headers.location as string);
    const state = authorizationUrl.searchParams.get('state');
    expect(state).toBeTruthy();
    const callback = await agent
      .get(
        `/api/v1/auth/google/callback?code=one-time-code&state=${encodeURIComponent(state ?? '')}`,
      )
      .expect(302);
    expect(callback.headers.location).toBe(`${env.APP_URL}/dashboard`);
    const cookies = callback.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((cookie) => cookie.startsWith('ls_access='))).toBe(true);
    expect(cookies.some((cookie) => cookie.startsWith('ls_refresh='))).toBe(true);
    await agent.get('/api/v1/auth/me').expect(200);
  });

  it('rejects a Google callback whose state does not match', async () => {
    const agent = request.agent(createGoogleTestApp());
    await agent.get('/api/v1/auth/google').expect(302);
    await agent
      .get('/api/v1/auth/google/callback?code=one-time-code&state=forged')
      .expect(302)
      .expect('location', `${env.APP_URL}/login?oauthError=invalid_state`);
  });

  it('requires a matching CSRF cookie and header', async () => {
    await request(createTestApp())
      .post('/api/v1/auth/register')
      .send({
        email: 'person@example.com',
        displayName: 'Test Person',
        password: 'StrongPassword123',
      })
      .expect(403)
      .expect(({ body }) => {
        expect(apiErrorSchema.parse(body as unknown).error.code).toBe('CSRF_TOKEN_INVALID');
      });
  });

  it('registers, restores, refreshes, logs out, and logs in again using cookies', async () => {
    const agent = request.agent(createTestApp());
    let csrf = await getCsrf(agent);

    const registration = await agent
      .post('/api/v1/auth/register')
      .set('x-csrf-token', csrf)
      .send({
        email: 'person@example.com',
        displayName: 'Test Person',
        password: 'StrongPassword123',
      })
      .expect(201);

    expect(authResponseSchema.parse(registration.body as unknown).user).toMatchObject({
      email: 'person@example.com',
      displayName: 'Test Person',
      role: 'USER',
    });
    const cookies = registration.headers['set-cookie'] as unknown as string[];
    expect(
      cookies.some((cookie) => cookie.startsWith('ls_access=') && cookie.includes('HttpOnly')),
    ).toBe(true);
    expect(
      cookies.some((cookie) => cookie.startsWith('ls_refresh=') && cookie.includes('HttpOnly')),
    ).toBe(true);

    await agent.get('/api/v1/auth/me').expect(200);

    csrf = await getCsrf(agent);
    await agent.post('/api/v1/auth/refresh').set('x-csrf-token', csrf).expect(200);

    csrf = await getCsrf(agent);
    await agent.post('/api/v1/auth/logout').set('x-csrf-token', csrf).expect(204);
    await agent.get('/api/v1/auth/me').expect(401);

    csrf = await getCsrf(agent);
    await agent
      .post('/api/v1/auth/login')
      .set('x-csrf-token', csrf)
      .send({ email: 'person@example.com', password: 'StrongPassword123' })
      .expect(200);
    await agent.get('/api/v1/auth/me').expect(200);
  });
});
