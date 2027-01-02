import { logger } from '../../config/logger.js';
import type { ApiModule } from '../module.js';
import { registerKycRoutes } from './routes.js';
import { kycService, type KycDeps } from './service.js';

export { imageCipher } from './images.js';
export { verificationStatusReader } from './status.js';

// See docs/TEAM_OWNERSHIP.md for the owner and docs/DEVELOPMENT_ROADMAP.md for tasks.
export const kycModule: ApiModule = {
  name: 'kyc',
  register: (router, deps) => registerKycRoutes(router, kycService(deps)),
};

/** Runs the retention sweep now and hourly. Returns a function that stops it. */
export function startKycRetention(deps: KycDeps) {
  const service = kycService(deps);
  const run = () =>
    void service.sweep().catch(() => logger.error('identity evidence retention sweep failed'));
  run();
  const timer = setInterval(run, 60 * 60_000);
  timer.unref();
  return () => clearInterval(timer);
}
