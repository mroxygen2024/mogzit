import { familyProfileUpdateSchema } from '@mogzit/contracts';
import type { Response, Router } from 'express';
import { principalOf, requireRole } from '../../middleware/auth.js';
import type { FamilyProfileService } from './family-service.js';

export function registerFamilyProfileRoutes(router: Router, service: FamilyProfileService) {
  const family = requireRole('family');
  const send = (res: Response, data: object) =>
    void res.set('cache-control', 'no-store').json({ data, meta: {} });
  const me = (res: Response) => principalOf(res).userId;

  router.get('/me/profile', family, async (_req, res) => send(res, await service.get(me(res))));

  router.patch('/me/profile', family, async (req, res) =>
    send(res, await service.update(me(res), familyProfileUpdateSchema.parse(req.body))),
  );
}
