import type { ApiModule } from '../module.js';
import { registerAvatarRoutes } from './avatar-routes.js';
import { registerFamilyProfileRoutes } from './family-routes.js';
import { familyProfileService } from './family-service.js';
import { registerNannyRoutes } from './nanny-routes.js';
import { nannyProfileService } from './nanny-service.js';

// See docs/TEAM_OWNERSHIP.md for the owner and docs/DEVELOPMENT_ROADMAP.md for tasks.
export const profilesModule: ApiModule = {
  name: 'profiles',
  register: (router, { db, adapters }) => {
    const family = familyProfileService({ db, storage: adapters.storage });
    const nanny = nannyProfileService(db, adapters.storage);
    registerFamilyProfileRoutes(router, family);
    registerNannyRoutes(router, nanny);
    registerAvatarRoutes(router, { family, nanny });
  },
};
