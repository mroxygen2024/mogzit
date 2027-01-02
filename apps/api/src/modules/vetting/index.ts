import type { ApiModule } from '../module.js';
import { registerVettingRoutes } from './routes.js';
import { vettingService } from './service.js';

export { caregiverGuard, screeningReader } from './status.js';

// See docs/TEAM_OWNERSHIP.md for the owner and docs/DEVELOPMENT_ROADMAP.md for tasks.
export const vettingModule: ApiModule = {
  name: 'vetting',
  register: (router, deps) => registerVettingRoutes(router, vettingService(deps)),
};
