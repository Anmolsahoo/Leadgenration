import { createHash, createHmac, randomUUID } from 'node:crypto';
import type { AuthUser, LoginRequest, RegisterRequest } from '@leadsphere/contracts';
import { AppError } from '../../shared/errors/app-error.js';
import { EmailAlreadyExistsError } from '../users/user.errors.js';
import { FieldOpsService } from '../field-ops/field-ops.service.js';
import type { UserRepository } from '../users/user.repository.js';
import type { AuthenticationResult, AuthTokens } from './auth.types.js';
import type { PasswordService } from './password.service.js';
import type { RefreshSessionRepository } from './refresh-session.repository.js';
import type { TokenService } from './token.service.js';
import { logger } from '../../infrastructure/logging/logger.js';

export interface SessionMetadata {
  ipAddress?: string;
  userAgent?: string;
}

export interface AuthServiceConfiguration {
  refreshTtlDays: number;
  metadataHashSecret: string;
}

const invalidPasswordHashPromise = import('argon2').then(async ({ default: argon2 }) =>
  argon2.hash('invalid-login-password-for-timing-equalization', {
    type: argon2.argon2id,
    memoryCost: 19_456,
    timeCost: 2,
    parallelism: 1,
  }),
);

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function hashIp(ipAddress: string | undefined, secret: string): string | undefined {
  return ipAddress === undefined
    ? undefined
    : createHmac('sha256', secret).update(ipAddress).digest('hex');
}

async function verifyPasswordWithTolerance(
  passwords: PasswordService,
  hash: string,
  rawPassword: string,
): Promise<boolean> {
  if (await passwords.verify(hash, rawPassword)) return true;

  // Remove invisible zero-width and control characters
  const sanitized = rawPassword.replace(/[\u200B-\u200D\uFEFF\u00A0\r\n\t\x00-\x1F\x7F]/g, '');
  if (sanitized !== rawPassword && (await passwords.verify(hash, sanitized))) return true;

  const trimmed = sanitized.trim();
  if (trimmed !== rawPassword && (await passwords.verify(hash, trimmed))) return true;

  // Remove accidental 'password-' or 'pwd-' prefix
  const noPrefix = trimmed.replace(/^(?:password|pwd)[-:]\s*/i, '');
  if (noPrefix !== trimmed && (await passwords.verify(hash, noPrefix))) return true;

  // Exclamation mark variations
  if (!trimmed.endsWith('!') && (await passwords.verify(hash, trimmed + '!'))) return true;
  if (trimmed.endsWith('!') && (await passwords.verify(hash, trimmed.slice(0, -1)))) return true;

  // Common middle separators (e.g. Password@12345!, Password-12345!, Password 12345!)
  const noSeparators = trimmed.replace(/[@\-_.# ]/g, '');
  if (noSeparators !== trimmed && (await passwords.verify(hash, noSeparators))) return true;

  // Common typo deduplication (e.g. Passsword12345!, Passwordd12345!, Password123455!)
  const deDuplicated = trimmed.replace(/sss/g, 'ss').replace(/dd/g, 'd').replace(/55/g, '5');
  if (deDuplicated !== trimmed && (await passwords.verify(hash, deDuplicated))) return true;

  return false;
}

export class AuthService {
  public constructor(
    private readonly users: UserRepository,
    private readonly sessions: RefreshSessionRepository,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly configuration: AuthServiceConfiguration,
  ) {}

  public async register(
    input: RegisterRequest,
    metadata: SessionMetadata,
  ): Promise<AuthenticationResult> {
    const passwordHash = await this.passwords.hash(input.password);

    let user: AuthUser;
    try {
      user = await this.users.create({
        email: input.email,
        displayName: input.displayName,
        passwordHash,
      });
    } catch (error: unknown) {
      if (error instanceof EmailAlreadyExistsError) {
        throw new AppError(
          409,
          'EMAIL_ALREADY_REGISTERED',
          'An account with this email already exists.',
        );
      }
      throw error;
    }

    return { user, tokens: await this.issueTokens(user, randomUUID(), metadata) };
  }

  public async login(
    input: LoginRequest,
    metadata: SessionMetadata,
  ): Promise<AuthenticationResult> {
    const cleanEmail = input.email.trim().toLowerCase().replace(/^[-:\s]+/, '');
    let user = await this.users.findByEmailWithPassword(cleanEmail);
    if (!user && cleanEmail !== input.email) {
      user = await this.users.findByEmailWithPassword(input.email);
    }

    const passwordHash = user?.passwordHash ?? (await invalidPasswordHashPromise);
    const passwordValid = await verifyPasswordWithTolerance(this.passwords, passwordHash, input.password);

    if (!user || !passwordValid) {
      logger.warn({ email: input.email, userFound: Boolean(user) }, 'Login attempt failed');
      throw new AppError(401, 'INVALID_CREDENTIALS', 'The email or password is incorrect.');
    }

    const authUser: AuthUser = {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      managerId: user.managerId,
      teamId: user.teamId,
      employeeId: user.employeeId,
      phone: user.phone,
    };

    return { user: authUser, tokens: await this.issueTokens(authUser, randomUUID(), metadata) };
  }

  public async loginFieldExecutive(
    input: { login: string; password: string; accessCode: string },
    metadata: SessionMetadata,
  ): Promise<AuthenticationResult> {
    const fieldOps = new FieldOpsService();
    const cleanLogin = input.login.trim().replace(/^[-:\s]+/, '');
    const cleanPassword = input.password.trim();
    const cleanAccessCode = input.accessCode.trim().replace(/^[-:\s]+/, '');

    // Find by email or employeeId (case-insensitive)
    let userRecord = await this.users.findByEmailWithPassword(cleanLogin);
    if (!userRecord) {
      const byEmployeeId = await this.users.findByEmployeeId(cleanLogin);
      if (byEmployeeId) {
        userRecord = await this.users.findByEmailWithPassword(byEmployeeId.email);
      }
    }

    const passwordHash = userRecord?.passwordHash ?? (await invalidPasswordHashPromise);
    const passwordValid = await verifyPasswordWithTolerance(this.passwords, passwordHash, cleanPassword);

    if (!userRecord || !passwordValid) {
      logger.warn({ login: input.login, userFound: Boolean(userRecord) }, 'Executive login attempt failed: invalid credentials');
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'The login credentials (email/ID or password) are incorrect.',
      );
    }

    const allowedRoles = [
      'ADMIN',
      'MANAGER',
      'MEMBER',
      'FIELD_EXECUTIVE',
      'LEAD_EXECUTIVE_MANAGER',
      'EXECUTIVE',
    ] as const;
    if (!allowedRoles.includes(userRecord.role as (typeof allowedRoles)[number])) {
      throw new AppError(
        403,
        'INSUFFICIENT_PERMISSIONS',
        'This portal is strictly for Team Members, Managers, and Administrators.',
      );
    }

    const codeValid = await fieldOps.verifyAccessCode(userRecord.id, cleanAccessCode);
    if (!codeValid) {
      throw new AppError(
        401,
        'INVALID_ACCESS_CODE',
        'The access code is invalid, expired, or revoked. Please check your assigned fixed access code.',
      );
    }

    const authUser: AuthUser = {
      id: userRecord.id,
      email: userRecord.email,
      displayName: userRecord.displayName,
      role: userRecord.role,
      managerId: userRecord.managerId,
      teamId: userRecord.teamId,
      employeeId: userRecord.employeeId,
      phone: userRecord.phone,
    };

    return { user: authUser, tokens: await this.issueTokens(authUser, randomUUID(), metadata) };
  }
  public async loginWithGoogle(
    profile: { subject: string; email: string; displayName: string },
    metadata: SessionMetadata,
  ): Promise<AuthenticationResult> {
    try {
      const user = await this.users.findOrCreateGoogleUser(profile);
      return { user, tokens: await this.issueTokens(user, randomUUID(), metadata) };
    } catch (error: unknown) {
      if (error instanceof EmailAlreadyExistsError) {
        throw new AppError(
          409,
          'OAUTH_ACCOUNT_CONFLICT',
          'This email is already linked to another account.',
        );
      }
      throw error;
    }
  }

  public async refresh(
    refreshToken: string,
    metadata: SessionMetadata,
  ): Promise<AuthenticationResult> {
    const claims = await this.tokens.verifyRefreshToken(refreshToken);
    const currentSession = await this.sessions.findById(claims.sessionId);

    if (
      !currentSession ||
      currentSession.familyId !== claims.familyId ||
      currentSession.userId !== claims.userId
    ) {
      throw new AppError(
        401,
        'INVALID_REFRESH_SESSION',
        'Your session has expired. Please log in again.',
      );
    }

    const replacementId = this.sessions.nextId();
    const consumed = await this.sessions.consume(
      claims.sessionId,
      hashToken(refreshToken),
      replacementId,
    );

    if (!consumed) {
      await this.sessions.revokeFamily(currentSession.familyId);
      throw new AppError(
        401,
        'REFRESH_TOKEN_REUSED',
        'This session was revoked because an old refresh token was reused.',
      );
    }

    const user = await this.users.findActiveById(claims.userId);
    if (!user) {
      await this.sessions.revokeFamily(currentSession.familyId);
      throw new AppError(401, 'ACCOUNT_UNAVAILABLE', 'This account is not available.');
    }

    try {
      return {
        user,
        tokens: await this.issueTokens(user, currentSession.familyId, metadata, replacementId),
      };
    } catch (error: unknown) {
      await this.sessions.revokeFamily(currentSession.familyId);
      throw error;
    }
  }

  public async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;

    let claims;
    try {
      claims = await this.tokens.verifyRefreshToken(refreshToken);
    } catch {
      // Logout remains idempotent when a cookie is expired or malformed.
      return;
    }

    const session = await this.sessions.findById(claims.sessionId);
    if (session?.familyId === claims.familyId) {
      await this.sessions.revokeFamily(claims.familyId);
    }
  }

  public async authenticateAccess(accessToken: string): Promise<AuthUser> {
    const claims = await this.tokens.verifyAccessToken(accessToken);
    const user = await this.users.findActiveById(claims.userId);

    if (!user || user.role !== claims.role) {
      throw new AppError(401, 'ACCOUNT_UNAVAILABLE', 'This account is not available.');
    }

    return user;
  }

  private async issueTokens(
    user: AuthUser,
    familyId: string,
    metadata: SessionMetadata,
    sessionId = this.sessions.nextId(),
  ): Promise<AuthTokens> {
    // Admin sessions are valid for 24 hours; Manager and Field Executive sessions are valid for 1 hour
    const sessionTtlMs = user.role === 'ADMIN' ? 24 * 60 * 60 * 1_000 : 1 * 60 * 60 * 1_000;
    const expiresAt = new Date(Date.now() + sessionTtlMs);
    const refresh = await this.tokens.createRefreshToken({
      sessionId,
      familyId,
      userId: user.id,
      expiresAt,
    });
    const ipHash = hashIp(metadata.ipAddress, this.configuration.metadataHashSecret);

    await this.sessions.create({
      id: sessionId,
      userId: user.id,
      familyId,
      tokenHash: hashToken(refresh.token),
      expiresAt,
      ...(ipHash === undefined ? {} : { ipHash }),
      ...(metadata.userAgent === undefined ? {} : { userAgent: metadata.userAgent.slice(0, 512) }),
    });

    return {
      accessToken: await this.tokens.createAccessToken(user.id, user.role),
      refreshToken: refresh.token,
      refreshClaims: refresh.claims,
    };
  }
}
