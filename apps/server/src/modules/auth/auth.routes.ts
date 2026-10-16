import {
  fieldExecutiveLoginRequestSchema,
  loginRequestSchema,
  registerRequestSchema,
} from '@leadsphere/contracts';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { Router, type CookieOptions, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';
import { validateBody } from '../../shared/middleware/validate.js';
import { REFRESH_COOKIE, clearAuthCookies, readCookie, setAuthCookies } from './auth-cookies.js';
import { createRequireAuth } from './auth.middleware.js';
import type { AuthService } from './auth.service.js';
import { issueCsrfToken, requireCsrf } from './csrf.middleware.js';
import { GoogleOAuthService, type GoogleOAuthOperations } from './google-oauth.service.js';

const googleStateCookie = 'ls_google_oauth_state';
const googleNonceCookie = 'ls_google_oauth_nonce';

function oauthCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'test' ? false : env.COOKIE_SECURE,
    sameSite: 'lax',
    maxAge: 10 * 60 * 1_000,
    path: '/api/v1/auth/google',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

function clearOAuthCookies(response: Response): void {
  const options = oauthCookieOptions();
  response.clearCookie(googleStateCookie, options);
  response.clearCookie(googleNonceCookie, options);
}

function valuesMatch(left: string | undefined, right: string | undefined): boolean {
  if (!left || !right) return false;
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function createAuthRateLimit(limit: number, message: string) {
  return rateLimit({
    windowMs: 60_000,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    handler(request, response) {
      response.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
          requestId: request.id,
        },
      });
    },
  });
}

function sessionMetadata(request: Request) {
  const userAgent = request.get('user-agent');
  return {
    ...(request.ip === undefined ? {} : { ipAddress: request.ip }),
    ...(userAgent === undefined ? {} : { userAgent }),
  };
}

export function createAuthRouter(
  authService: AuthService,
  googleOAuth: GoogleOAuthOperations = new GoogleOAuthService(),
): Router {
  const router = Router();
  const requireAuth = createRequireAuth(authService);
  const loginRateLimit = createAuthRateLimit(
    env.LOGIN_RATE_LIMIT_PER_MINUTE,
    'Too many login attempts. Please wait a minute and try again.',
  );
  const registerRateLimit = createAuthRateLimit(
    env.REGISTER_RATE_LIMIT_PER_MINUTE,
    'Too many registration attempts. Please wait a minute and try again.',
  );

  router.get('/csrf', (_request, response) => {
    response.json({ csrfToken: issueCsrfToken(response) });
  });

  router.get('/providers', (_request, response) => {
    response.json({ google: googleOAuth.enabled });
  });

  router.get('/google', loginRateLimit, (_request, response) => {
    const state = randomBytes(32).toString('base64url');
    const nonce = randomBytes(32).toString('base64url');
    const options = oauthCookieOptions();
    response.cookie(googleStateCookie, state, options);
    response.cookie(googleNonceCookie, nonce, options);
    response.redirect(googleOAuth.createAuthorizationUrl(state, nonce));
  });

  router.get('/google/callback', loginRateLimit, async (request, response) => {
    const state = typeof request.query.state === 'string' ? request.query.state : undefined;
    const code = typeof request.query.code === 'string' ? request.query.code : undefined;
    const cookies = request.cookies as Record<string, unknown> | undefined;
    const storedState =
      typeof cookies?.[googleStateCookie] === 'string' ? cookies[googleStateCookie] : undefined;
    const nonce =
      typeof cookies?.[googleNonceCookie] === 'string' ? cookies[googleNonceCookie] : undefined;
    clearOAuthCookies(response);
    if (!code || !nonce || !valuesMatch(state, storedState)) {
      response.redirect(`${env.APP_URL}/login?oauthError=invalid_state`);
      return;
    }
    try {
      const profile = await googleOAuth.exchangeCode(code, nonce);
      const result = await authService.loginWithGoogle(profile, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.redirect(`${env.APP_URL}/dashboard`);
    } catch {
      response.redirect(`${env.APP_URL}/login?oauthError=google_failed`);
    }
  });

  router.post(
    '/register',
    registerRateLimit,
    requireCsrf,
    validateBody(registerRequestSchema),
    async (request, response) => {
      const input = registerRequestSchema.parse(request.validatedBody);
      const result = await authService.register(input, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.status(201).json({ user: result.user, token: result.tokens.accessToken });
    },
  );

  router.post(
    '/login',
    loginRateLimit,
    validateBody(loginRequestSchema),
    async (request, response) => {
      const input = loginRequestSchema.parse(request.validatedBody);
      const result = await authService.login(input, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.json({ user: result.user, token: result.tokens.accessToken });
    },
  );

  router.post('/refresh', async (request, response) => {
    const refreshToken = readCookie(request, REFRESH_COOKIE);
    if (!refreshToken) {
      throw new AppError(
        401,
        'REFRESH_TOKEN_REQUIRED',
        'Your session has expired. Please log in again.',
      );
    }

    const result = await authService.refresh(refreshToken, sessionMetadata(request));
    setAuthCookies(response, result.tokens);
    issueCsrfToken(response);
    response.json({ user: result.user, token: result.tokens.accessToken });
  });

  router.post('/logout', async (request, response) => {
    await authService.logout(readCookie(request, REFRESH_COOKIE));
    clearAuthCookies(response);
    issueCsrfToken(response);
    response.status(204).send();
  });

  router.get('/me', requireAuth, (request, response) => {
    response.json({ user: request.authUser });
  });

  router.post(
    '/login/executive',
    loginRateLimit,
    validateBody(fieldExecutiveLoginRequestSchema),
    async (request, response) => {
      const input = fieldExecutiveLoginRequestSchema.parse(request.validatedBody);
      const result = await authService.loginFieldExecutive(input, sessionMetadata(request));
      setAuthCookies(response, result.tokens);
      issueCsrfToken(response);
      response.json({ user: result.user, token: result.tokens.accessToken });
    },
  );

  return router;
}
