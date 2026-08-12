import { OAuth2Client } from 'google-auth-library';
import { env } from '../../config/env.js';
import { AppError } from '../../shared/errors/app-error.js';

export interface GoogleIdentityProfile {
  subject: string;
  email: string;
  displayName: string;
}

export interface GoogleOAuthOperations {
  readonly enabled: boolean;
  createAuthorizationUrl(state: string, nonce: string): string;
  exchangeCode(code: string, expectedNonce: string): Promise<GoogleIdentityProfile>;
}

export class GoogleOAuthService implements GoogleOAuthOperations {
  public readonly enabled = env.googleOAuthEnabled;
  private readonly clientId = env.GOOGLE_OAUTH_CLIENT_ID ?? '';
  private readonly client = new OAuth2Client({
    clientId: this.clientId,
    clientSecret: env.GOOGLE_OAUTH_CLIENT_SECRET ?? '',
    redirectUri: env.GOOGLE_OAUTH_REDIRECT_URI,
  });

  public createAuthorizationUrl(state: string, nonce: string): string {
    this.assertEnabled();
    return this.client.generateAuthUrl({
      access_type: 'online',
      scope: ['openid', 'email', 'profile'],
      state,
      nonce,
      prompt: 'select_account',
      include_granted_scopes: true,
    });
  }

  public async exchangeCode(code: string, expectedNonce: string): Promise<GoogleIdentityProfile> {
    this.assertEnabled();
    try {
      const { tokens } = await this.client.getToken(code);
      if (!tokens.id_token) throw new Error('Google did not return an ID token.');
      const ticket = await this.client.verifyIdToken({
        idToken: tokens.id_token,
        audience: this.clientId,
      });
      const payload = ticket.getPayload();
      if (
        !payload?.sub ||
        !payload.email ||
        payload.email_verified !== true ||
        payload.nonce !== expectedNonce
      ) {
        throw new Error('Google identity claims are incomplete or invalid.');
      }
      return {
        subject: payload.sub,
        email: payload.email.toLowerCase(),
        displayName: payload.name?.trim() || payload.email.split('@')[0] || 'Google user',
      };
    } catch (error: unknown) {
      throw new AppError(401, 'GOOGLE_OAUTH_FAILED', 'Google sign-in could not be completed.', {
        cause: error instanceof Error ? error.message : 'unknown',
      });
    }
  }

  private assertEnabled(): void {
    if (!this.enabled) {
      throw new AppError(
        503,
        'GOOGLE_OAUTH_NOT_CONFIGURED',
        'Google sign-in has not been configured for this environment.',
      );
    }
  }
}
