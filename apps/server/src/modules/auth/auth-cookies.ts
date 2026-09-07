import type { CookieOptions, Request, Response } from 'express';
import { env } from '../../config/env.js';
import type { AuthTokens } from './auth.types.js';

export const ACCESS_COOKIE = 'ls_access';
export const REFRESH_COOKIE = 'ls_refresh';
export const CSRF_COOKIE = 'ls_csrf';

function sharedCookieOptions(): CookieOptions {
  return {
    secure: env.NODE_ENV === 'test' ? false : env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    ...(env.COOKIE_DOMAIN === undefined ? {} : { domain: env.COOKIE_DOMAIN }),
  };
}

export function setAuthCookies(response: Response, tokens: AuthTokens): void {
  response.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: '/',
    maxAge: 15 * 60 * 1_000,
  });
  response.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: '/api/v1/auth',
    expires: tokens.refreshClaims.expiresAt,
  });
}

export function clearAuthCookies(response: Response): void {
  response.clearCookie(ACCESS_COOKIE, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: '/',
  });
  response.clearCookie(REFRESH_COOKIE, {
    ...sharedCookieOptions(),
    httpOnly: true,
    path: '/api/v1/auth',
  });
}

export function readCookie(request: Request, name: string): string | undefined {
  const cookies = request.cookies as Record<string, unknown> | undefined;
  const value = cookies?.[name];
  return typeof value === 'string' ? value : undefined;
}
