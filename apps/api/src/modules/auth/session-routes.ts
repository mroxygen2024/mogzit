import { API_PREFIX, loginSchema } from '@mogzit/contracts';
import type { CookieOptions, Request, RequestHandler, Response, Router } from 'express';
import type { Env } from '../../config/env.js';
import { principalOf } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';
import type { Issued, SessionService } from './session-service.js';

export const REFRESH_COOKIE = 'mogzit_refresh';

type CookieEnv = Pick<Env, 'APP_ORIGIN' | 'NODE_ENV'>;

function refreshToken(req: Request): string | undefined {
  const prefix = `${REFRESH_COOKIE}=`;
  return req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
    ?.slice(prefix.length);
}

export function registerSessionRoutes(router: Router, service: SessionService, env: CookieEnv) {
  const cookie: CookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: env.NODE_ENV === 'production',
    path: `${API_PREFIX}/auth`,
  };

  // CSRF: browsers set Origin on every POST and pages cannot forge it. With SameSite=Strict
  // this covers the routes that read or set the cookie.
  const sameOrigin: RequestHandler = (req, _res, next) => {
    if (req.get('origin') !== new URL(env.APP_ORIGIN).origin) {
      throw new AppError('FORBIDDEN', 'Not allowed');
    }
    next();
  };

  const send = (res: Response, { session, refreshToken, expiresAt }: Issued, data: object) => {
    res.cookie(REFRESH_COOKIE, refreshToken, { ...cookie, expires: expiresAt });
    res.set('cache-control', 'no-store').json({ data: { ...data, ...session }, meta: {} });
  };

  router.post('/auth/login', sameOrigin, async (req, res) => {
    const result = await service.login(
      loginSchema.parse(req.body),
      req.ip ?? '',
      refreshToken(req),
    );
    if ('challenge' in result) {
      res.json({
        data: { status: 'verification_required', challenge: result.challenge },
        meta: {},
      });
      return;
    }
    send(res, result, { status: 'authenticated' });
  });

  router.post('/auth/refresh', sameOrigin, async (req, res) => {
    let result: Issued;
    try {
      result = await service.refresh(refreshToken(req));
    } catch (error) {
      // A dead cookie is dropped. An outage keeps it, so the session can resume.
      if (error instanceof AppError && error.code === 'UNAUTHENTICATED') {
        res.clearCookie(REFRESH_COOKIE, cookie);
      }
      throw error;
    }
    send(res, result, {});
  });

  router.post('/auth/logout', sameOrigin, async (req, res) => {
    await service.logout(refreshToken(req));
    res.clearCookie(REFRESH_COOKIE, cookie);
    res.json({ data: { signedOut: true }, meta: {} });
  });

  router.post('/auth/logout-all', sameOrigin, async (_req, res) => {
    await service.logoutAll(principalOf(res).userId);
    res.clearCookie(REFRESH_COOKIE, cookie);
    res.json({ data: { signedOut: true }, meta: {} });
  });
}
