import type { NextFunction, Request, Response } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface VerifiedUser {
  id: string;
}

export type TokenVerifier = (accessToken: string) => Promise<VerifiedUser | null>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: VerifiedUser | null;
    }
  }
}

export function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const parts = headerValue.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0]?.toLowerCase() !== 'bearer' || !parts[1]) return null;
  return parts[1];
}

export function createSupabaseTokenVerifier(client: SupabaseClient | null): TokenVerifier | null {
  if (!client) return null;
  return async (token: string): Promise<VerifiedUser | null> => {
    try {
      const { data, error } = await client.auth.getUser(token);
      if (error || !data?.user?.id) return null;
      return { id: data.user.id };
    } catch {
      return null;
    }
  };
}

export function createRequireAuth(verifier: TokenVerifier | null, persistenceConfigured: boolean) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!persistenceConfigured || !verifier) {
      res.status(503).json({
        error: {
          code: 'PERSISTENCE_UNCONFIGURED',
          message: 'Account features are not configured on this server yet. Guest rooms remain fully available.',
        },
      });
      return;
    }
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({
        error: {
          code: 'UNAUTHENTICATED',
          message: 'Please sign in to access this feature.',
        },
      });
      return;
    }
    const user = await verifier(token);
    if (!user) {
      res.status(401).json({
        error: {
          code: 'INVALID_SESSION',
          message: 'Your session has expired. Please sign in again.',
        },
      });
      return;
    }
    req.authUser = user;
    next();
  };
}
