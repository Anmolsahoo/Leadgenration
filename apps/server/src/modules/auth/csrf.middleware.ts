import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { CookieOptions, RequestHandler, Response } from 'express';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import { CSRF_COOKIE, readCookie } from './auth-cookies.js';

const csrfHeader = 'x-csrf-token';

function csrfCookieOptions(): CookieOptions {
  return {
    secure: env.NODE_ENV === 'test' ? false : env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    httpOnly: false,
    path: '/',
    maxAge: 2 * 60 * 60 * 1_000,
    ...(env.COOKIE_DOMAIN === undefined ? {} : { domain: env.COOKIE_DOMAIN }),
  };
}

export function issueCsrfToken(response: Response): string {
  const token = randomBytes(32).toString('base64url');
  response.cookie(CSRF_COOKIE, token, csrfCookieOptions());
  return token;
}

function tokensMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export const requireCsrf: RequestHandler = (request, _response, next) => {
  const authHeader = request.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    next();
    return;
  }

  const cookieToken = readCookie(request, CSRF_COOKIE);
  const headerToken = request.header(csrfHeader);

  if (!cookieToken || !headerToken || !tokensMatch(cookieToken, headerToken)) {
    next(new AppError(403, 'CSRF_TOKEN_INVALID', 'The security token is missing or invalid.'));
    return;
  }

  next();
};
