import type { Authenticator } from '../../middleware/auth.js';
import type { ApiModule, ModuleDeps } from '../module.js';
import { redisOtpStore } from './otp-store.js';
import { registerRecoveryRoutes } from './recovery-routes.js';
import { recoveryService } from './recovery-service.js';
import { registerAuthRoutes } from './routes.js';
import { registrationService } from './service.js';
import { registerSessionRoutes } from './session-routes.js';
import { sessionService } from './session-service.js';
import { prismaSessions } from './sessions.js';

function services({ db, env, adapters, redis }: ModuleDeps) {
  const store = redisOtpStore(redis);
  const registration = registrationService({
    db,
    otp: adapters.otp,
    store,
    digestKey: env.PII_DIGEST_KEY,
  });
  const repository = prismaSessions(db);
  const recovery = recoveryService({
    db,
    sessions: repository,
    otp: adapters.otp,
    store,
    digestKey: env.PII_DIGEST_KEY,
  });
  const sessions = sessionService({
    db,
    sessions: repository,
    store,
    signingKey: env.JWT_SIGNING_KEY,
    digestKey: env.PII_DIGEST_KEY,
    verifyPhone: registration.verifyExisting,
  });
  return { registration, recovery, sessions };
}

/** Resolves the signed-in principal for requireRole and requirePermission. */
export const sessionAuthenticator = (deps: ModuleDeps): Authenticator =>
  services(deps).sessions.authenticate;

export const authModule: ApiModule = {
  name: 'auth',
  register: (router, deps) => {
    const { registration, recovery, sessions } = services(deps);
    registerAuthRoutes(router, registration);
    registerRecoveryRoutes(router, recovery);
    registerSessionRoutes(router, sessions, deps.env);
  },
};
