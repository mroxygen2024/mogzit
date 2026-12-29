import type { ApiModule } from '../module.js';
import { redisOtpStore } from './otp-store.js';
import { registerAuthRoutes } from './routes.js';
import { registrationService } from './service.js';

export const authModule: ApiModule = {
  name: 'auth',
  register: (router, { db, env, adapters, redis }) => {
    registerAuthRoutes(
      router,
      registrationService({
        db,
        otp: adapters.otp,
        store: redisOtpStore(redis),
        digestKey: env.PII_DIGEST_KEY,
      }),
    );
  },
};
