import { AVATAR_MAX_BYTES, familyProfileUpdateSchema } from '@mogzit/contracts';
import express, { type Response, type Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { principalOf, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';
import type { FamilyProfileService } from './family-service.js';

async function uploadedPhoto(body: unknown, contentType = ''): Promise<Uint8Array> {
  if (Buffer.isBuffer(body)) {
    const form = await new Response_(new Uint8Array(body), {
      headers: { 'content-type': contentType },
    })
      .formData()
      .catch(() => null);
    const file = form?.get('photo');
    if (file instanceof Blob && file.size <= AVATAR_MAX_BYTES) {
      return new Uint8Array(await file.arrayBuffer());
    }
  }
  throw new AppError('VALIDATION_FAILED', 'Choose a photo', { photo: ['Required'] });
}
// Express's Response type shadows the web one used to parse multipart bodies.
const Response_ = globalThis.Response;

export function registerFamilyProfileRoutes(router: Router, service: FamilyProfileService) {
  const family = requireRole('family');
  const send = (res: Response, data: object) =>
    void res.set('cache-control', 'no-store').json({ data, meta: {} });
  const me = (res: Response) => principalOf(res).userId;

  router.get('/me/profile', family, async (_req, res) => send(res, await service.get(me(res))));

  router.patch('/me/profile', family, async (req, res) =>
    send(res, await service.update(me(res), familyProfileUpdateSchema.parse(req.body))),
  );

  router.get('/me/avatar', family, async (_req, res) => {
    const photo = await service.getPhoto(me(res));
    send(res, { dataUrl: `data:image/webp;base64,${Buffer.from(photo).toString('base64')}` });
  });

  router.post(
    '/me/avatar',
    family,
    rateLimit({
      windowMs: 60_000,
      limit: 10,
      handler: (_req, _res, next) => next(new AppError('RATE_LIMITED', 'Too many uploads')),
    }),
    // A little room for the multipart envelope around the file.
    express.raw({ type: 'multipart/form-data', limit: AVATAR_MAX_BYTES + 10_000 }),
    async (req, res) => {
      const photo = await uploadedPhoto(req.body, req.get('content-type'));
      send(res, await service.setPhoto(me(res), photo));
    },
  );

  router.delete('/me/avatar', family, async (_req, res) =>
    send(res, await service.removePhoto(me(res))),
  );
}
