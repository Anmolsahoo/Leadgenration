import type { AuthUser } from '@leadsphere/contracts';

export interface RefreshClaims {
  sessionId: string;
  familyId: string;
  userId: string;
  tokenId: string;
  expiresAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  refreshClaims: RefreshClaims;
}

export interface AuthenticationResult {
  user: AuthUser;
  tokens: AuthTokens;
}
