import { principalOf, requireRole } from '../../middleware/auth.js';
import type { ApiModule } from '../module.js';
import { familyDashboardService } from './family-service.js';

/** Read-only summaries composed from other domains. It owns no tables. */
export const dashboardModule: ApiModule = {
  name: 'dashboard',
  register: (router, deps) => {
    const dashboard = familyDashboardService(deps);

    // The account comes from the session only; no request can name another family.
    router.get('/me/dashboard', requireRole('family'), async (_req, res) => {
      const data = await dashboard(principalOf(res).userId);
      res.set('cache-control', 'no-store').json({ data, meta: {} });
    });
  },
};
