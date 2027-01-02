import { verificationStatusReader } from '../kyc/index.js';
import type { ApiModule } from '../module.js';
import { screeningReader } from '../vetting/index.js';
import { registerAvatarRoutes } from './avatar-routes.js';
import { registerFamilyProfileRoutes } from './family-routes.js';
import { familyProfileService } from './family-service.js';
import { registerNannyRoutes } from './nanny-routes.js';
import { nannyProfileService } from './nanny-service.js';

export { familyProfileService } from './family-service.js';

// See docs/TEAM_OWNERSHIP.md for the owner and docs/DEVELOPMENT_ROADMAP.md for tasks.
export const profilesModule: ApiModule = {
  name: 'profiles',
  register: (router, { env, db, adapters }) => {
    const family = familyProfileService({ db, storage: adapters.storage });
    const nanny = nannyProfileService(
      db,
      adapters.storage,
      verificationStatusReader({ env, db }),
      screeningReader({ env, db }),
    );
    registerFamilyProfileRoutes(router, family);
    registerNannyRoutes(router, nanny);
    registerAvatarRoutes(router, { family, nanny });
  },
};
