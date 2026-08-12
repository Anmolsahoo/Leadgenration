import { describe, expect, it } from 'vitest';
import { AppError } from '../src/shared/errors/app-error.js';
import { AuthService } from '../src/modules/auth/auth.service.js';
import { TokenService } from '../src/modules/auth/token.service.js';
import {
  FastPasswordService,
  InMemoryRefreshSessionRepository,
  InMemoryUserRepository,
} from './auth-fakes.js';

function createService() {
  const users = new InMemoryUserRepository();
  const sessions = new InMemoryRefreshSessionRepository();
  const service = new AuthService(users, sessions, new FastPasswordService(), new TokenService(), {
    refreshTtlDays: 30,
    metadataHashSecret: 'test-metadata-secret',
  });
  return { service, sessions };
}

const registration = {
  email: 'owner@example.com',
  displayName: 'Lead Owner',
  password: 'StrongPassword123',
};

describe('AuthService', () => {
  it('registers and authenticates a user with a signed access token', async () => {
    const { service } = createService();
    const result = await service.register(registration, {});

    await expect(service.authenticateAccess(result.tokens.accessToken)).resolves.toEqual(
      result.user,
    );
  });

  it('uses a generic error for invalid login credentials', async () => {
    const { service } = createService();

    await expect(
      service.login({ email: 'missing@example.com', password: 'not-the-password' }, {}),
    ).rejects.toMatchObject({ statusCode: 401, code: 'INVALID_CREDENTIALS' });
  });

  it('rotates refresh tokens and revokes the family when an old token is reused', async () => {
    const { service, sessions } = createService();
    const registered = await service.register(registration, {});
    const rotated = await service.refresh(registered.tokens.refreshToken, {});

    expect(rotated.tokens.refreshToken).not.toBe(registered.tokens.refreshToken);
    await expect(service.refresh(registered.tokens.refreshToken, {})).rejects.toMatchObject({
      statusCode: 401,
      code: 'REFRESH_TOKEN_REUSED',
    });
    expect(
      [...sessions.sessions.values()].every((session) => session.revokedAt instanceof Date),
    ).toBe(true);
  });

  it('rejects duplicate email registration without exposing database errors', async () => {
    const { service } = createService();
    await service.register(registration, {});

    const duplicate = service.register(registration, {});
    await expect(duplicate).rejects.toBeInstanceOf(AppError);
    await expect(duplicate).rejects.toMatchObject({ code: 'EMAIL_ALREADY_REGISTERED' });
  });

  it('creates a normal LeadSphere session from a verified Google identity', async () => {
    const { service } = createService();
    const result = await service.loginWithGoogle(
      { subject: 'google-user-123', email: 'google@example.com', displayName: 'Google User' },
      {},
    );
    expect(result.user).toMatchObject({
      email: 'google@example.com',
      displayName: 'Google User',
      role: 'USER',
    });
    await expect(service.authenticateAccess(result.tokens.accessToken)).resolves.toEqual(
      result.user,
    );
  });
});
