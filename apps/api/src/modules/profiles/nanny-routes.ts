import { availabilitySchema, nannyProfilePatchSchema } from '@mogzit/contracts';
import type { Response, Router } from 'express';
import { principalOf, requireRole } from '../../middleware/auth.js';
import type { nannyProfileService } from './nanny-service.js';

/** There is no id in any path: the owner is always the signed-in nanny. */
export function registerNannyRoutes(
  router: Router,
  service: ReturnType<typeof nannyProfileService>,
) {
  const nanny = requireRole('nanny');
  const ownerId = (res: Response) => principalOf(res).userId;
  const send = (res: Response, data: unknown) =>
    res.set('cache-control', 'no-store').json({ data, meta: {} });

  router.get('/me/nanny-profile', nanny, async (_req, res) => {
    send(res, await service.get(ownerId(res)));
  });
  router.patch('/me/nanny-profile', nanny, async (req, res) => {
    send(res, await service.update(ownerId(res), nannyProfilePatchSchema.parse(req.body)));
  });
  router.put('/me/availability', nanny, async (req, res) => {
    send(res, await service.setAvailability(ownerId(res), availabilitySchema.parse(req.body)));
  });
}
