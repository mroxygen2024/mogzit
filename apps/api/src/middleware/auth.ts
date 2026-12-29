import type { AdminPermission, UserRole } from '@mogzit/contracts';
import type { Request, RequestHandler, Response } from 'express';
import { AppError } from './errors.js';

export interface Principal {
  userId: string;
  role: UserRole;
  permissions: readonly AdminPermission[];
}

/** Port implemented by the auth module (AUTH-03). Returns null when not signed in. */
export type Authenticator = (req: Request) => Promise<Principal | null>;

export const denyAll: Authenticator = async () => null;

export const authenticate =
  (authenticator: Authenticator): RequestHandler =>
  async (req, res, next) => {
    res.locals.principal = await authenticator(req);
    next();
  };

export function principalOf(res: Response): Principal {
  const principal = res.locals.principal as Principal | null | undefined;
  if (!principal) throw new AppError('UNAUTHENTICATED', 'Sign in to continue');
  return principal;
}

export const requireRole =
  (...roles: UserRole[]): RequestHandler =>
  (_req, res, next) => {
    if (!roles.includes(principalOf(res).role)) throw new AppError('FORBIDDEN', 'Not allowed');
    next();
  };

export const requirePermission =
  (permission: AdminPermission): RequestHandler =>
  (_req, res, next) => {
    const { role, permissions } = principalOf(res);
    if (role !== 'admin' || !permissions.includes(permission)) {
      throw new AppError('FORBIDDEN', 'Not allowed');
    }
    next();
  };
