import { randomUUID } from 'node:crypto';
import type { UserRole } from '@leadsphere/contracts';
import { SignJWT, jwtVerify, errors as joseErrors } from 'jose';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import type { RefreshClaims } from './auth.types.js';

const issuer = 'leadsphere-api';
const audience = 'leadsphere-web';

export interface AccessClaims {
  userId: string;
  role: UserRole;
}

export class TokenService {
  private readonly accessSecret = new TextEncoder().encode(env.JWT_ACCESS_SECRET);
  private readonly refreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);

  public async createAccessToken(userId: string, role: UserRole): Promise<string> {
    return new SignJWT({ type: 'access', role })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(issuer)
      .setAudience(audience)
      .setSubject(userId)
      .setJti(randomUUID())
      .setIssuedAt()
      .setExpirationTime(env.JWT_ACCESS_TTL)
      .sign(this.accessSecret);
  }

  public async createRefreshToken(input: {
    sessionId: string;
    familyId: string;
    userId: string;
    expiresAt: Date;
  }): Promise<{ token: string; claims: RefreshClaims }> {
    const tokenId = randomUUID();
    const token = await new SignJWT({
      type: 'refresh',
      sid: input.sessionId,
      fid: input.familyId,
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setIssuer(issuer)
      .setAudience(audience)
      .setSubject(input.userId)
      .setJti(tokenId)
      .setIssuedAt()
      .setExpirationTime(Math.floor(input.expiresAt.getTime() / 1_000))
      .sign(this.refreshSecret);

    return {
      token,
      claims: { ...input, tokenId },
    };
  }

  public async verifyAccessToken(token: string): Promise<AccessClaims> {
    try {
      const { payload } = await jwtVerify(token, this.accessSecret, { issuer, audience });
      const allowedRoles = [
        'ADMIN',
        'MANAGER',
        'MEMBER',
        'USER',
        'EXECUTIVE',
        'LEAD_EXECUTIVE_MANAGER',
        'FIELD_EXECUTIVE',
      ];
      if (
        payload.type !== 'access' ||
        typeof payload.sub !== 'string' ||
        !allowedRoles.includes(payload.role as string)
      ) {
        throw new Error('Invalid access claims');
      }

      return { userId: payload.sub, role: payload.role as UserRole };
    } catch (error: unknown) {
      if (error instanceof joseErrors.JOSEError || error instanceof Error) {
        throw new AppError(401, 'INVALID_ACCESS_TOKEN', 'Your session is invalid or has expired.');
      }
      throw error;
    }
  }

  public async verifyRefreshToken(token: string): Promise<RefreshClaims> {
    try {
      const { payload } = await jwtVerify(token, this.refreshSecret, { issuer, audience });
      if (
        payload.type !== 'refresh' ||
        typeof payload.sub !== 'string' ||
        typeof payload.sid !== 'string' ||
        typeof payload.fid !== 'string' ||
        typeof payload.jti !== 'string' ||
        typeof payload.exp !== 'number'
      ) {
        throw new Error('Invalid refresh claims');
      }

      return {
        sessionId: payload.sid,
        familyId: payload.fid,
        userId: payload.sub,
        tokenId: payload.jti,
        expiresAt: new Date(payload.exp * 1_000),
      };
    } catch (error: unknown) {
      if (error instanceof joseErrors.JOSEError || error instanceof Error) {
        throw new AppError(
          401,
          'INVALID_REFRESH_TOKEN',
          'Your session has expired. Please log in again.',
        );
      }
      throw error;
    }
  }
}
