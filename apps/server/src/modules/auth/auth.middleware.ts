import type { RequestHandler } from 'express';
import { AppError } from '../../shared/errors/app-error.js';
import { ACCESS_COOKIE, readCookie } from './auth-cookies.js';
import type { AuthService } from './auth.service.js';

import { normalizeUserRole } from '@leadsphere/contracts';

export function createRequireAuth(authService: AuthService): RequestHandler {
  return async (request, _response, next) => {
    try {
      const authHeader = request.header('authorization');
      const bearerToken = authHeader?.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : undefined;
      const accessToken = bearerToken || readCookie(request, ACCESS_COOKIE);
      if (!accessToken) {
        throw new AppError(401, 'AUTHENTICATION_REQUIRED', 'Please log in to continue.');
      }

      request.authUser = await authService.authenticateAccess(accessToken);
      next();
    } catch (error: unknown) {
      next(error);
    }
  };
}

export type SupportedRole =
  | 'ADMIN'
  | 'MANAGER'
  | 'MEMBER'
  | 'USER'
  | 'EXECUTIVE'
  | 'LEAD_EXECUTIVE_MANAGER'
  | 'FIELD_EXECUTIVE';

export function requireRole(...roles: SupportedRole[]): RequestHandler {
  return (request, _response, next) => {
    if (!request.authUser) {
      next(new AppError(401, 'AUTHENTICATION_REQUIRED', 'Please log in to continue.'));
      return;
    }

    const canonicalCurrent = normalizeUserRole(request.authUser.role);
    const hasRole = roles.some((r) => {
      if (r === request.authUser?.role) return true;
      const canonicalReq = normalizeUserRole(r);
      return canonicalReq === canonicalCurrent;
    });

    if (!hasRole) {
      next(new AppError(403, 'INSUFFICIENT_PERMISSIONS', 'You do not have permission to do that.'));
      return;
    }

    next();
  };
}
