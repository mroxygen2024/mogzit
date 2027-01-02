import type { ApiModule } from '../module.js';
import { registerFamilyProfileRoutes } from './family-routes.js';
import { familyProfileService } from './family-service.js';

// See docs/TEAM_OWNERSHIP.md for the owner and docs/DEVELOPMENT_ROADMAP.md for tasks.
export const profilesModule: ApiModule = {
  name: 'profiles',
  register: (router, { db, adapters }) => {
    registerFamilyProfileRoutes(router, familyProfileService({ db, storage: adapters.storage }));
  },
};
