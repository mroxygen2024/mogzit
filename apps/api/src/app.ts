import { API_PREFIX } from '@mogzit/contracts';
import cors from 'cors';
import express, { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { authenticate, type Authenticator } from './middleware/auth.js';
import { AppError, errorHandler, notFound } from './middleware/errors.js';
import { requestId } from './middleware/request-id.js';
import { sessionAuthenticator } from './modules/auth/index.js';
import { modules } from './modules/index.js';
import type { ModuleDeps } from './modules/module.js';

export function createApp(
  deps: ModuleDeps,
  authenticator: Authenticator = sessionAuthenticator(deps),
) {
  const app = express();
  app.disable('x-powered-by');
  app.use(requestId);
  app.use(helmet());
  app.use(cors({ origin: deps.env.APP_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  // Coarse per-process limit. Route-level and Redis-backed limits belong to the owning module.
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 300,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) => next(new AppError('RATE_LIMITED', 'Too many requests')),
    }),
  );
  app.use(authenticate(authenticator));

  const api = Router();
  for (const module of modules) module.register(api, deps);
  app.use(API_PREFIX, api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
