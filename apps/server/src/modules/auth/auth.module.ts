import { env } from '../../config/env.js';
import { MongooseUserRepository } from '../users/user.repository.js';
import { createAuthRouter } from './auth.routes.js';
import { AuthService } from './auth.service.js';
import { ArgonPasswordService } from './password.service.js';
import { MongooseRefreshSessionRepository } from './refresh-session.repository.js';
import { TokenService } from './token.service.js';
import type { GoogleOAuthOperations } from './google-oauth.service.js';

export function createAuthModule(
  providedAuthService?: AuthService,
  providedGoogleOAuth?: GoogleOAuthOperations,
) {
  const authService =
    providedAuthService ??
    new AuthService(
      new MongooseUserRepository(),
      new MongooseRefreshSessionRepository(),
      new ArgonPasswordService(),
      new TokenService(),
      {
        refreshTtlDays: env.JWT_REFRESH_TTL_DAYS,
        metadataHashSecret: env.JWT_REFRESH_SECRET,
      },
    );

  return {
    authService,
    router: createAuthRouter(authService, providedGoogleOAuth),
  };
}
