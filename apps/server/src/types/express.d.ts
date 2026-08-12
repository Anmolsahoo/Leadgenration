import type { AuthUser } from '@leadsphere/contracts';

declare global {
  namespace Express {
    interface Request {
      id: string;
      authUser?: AuthUser;
      validatedBody?: unknown;
    }
  }
}

export {};
