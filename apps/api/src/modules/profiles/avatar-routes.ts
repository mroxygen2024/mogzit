import { AVATAR_MAX_BYTES } from '@mogzit/contracts';
import express, { type Response, type Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { principalOf, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';

/** What a profile service offers for its owner's photo. */
export interface PhotoOwner {
  getPhoto: (userId: string) => Promise<Uint8Array>;
  setPhoto: (userId: string, data: Uint8Array) => Promise<object>;
  removePhoto: (userId: string) => Promise<object>;
}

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

/** PROF-04. The signed-in user's role picks the profile; no request can name another. */
export function registerAvatarRoutes(
  router: Router,
  owners: Record<'family' | 'nanny', PhotoOwner>,
) {
  const allowed = requireRole('family', 'nanny');
  const send = (res: Response, data: object) =>
    void res.set('cache-control', 'no-store').json({ data, meta: {} });
  const me = (res: Response) => principalOf(res).userId;
  // requireRole has already limited the role to these two.
  const owner = (res: Response) => owners[principalOf(res).role as keyof typeof owners];

  router.get('/me/avatar', allowed, async (_req, res) => {
    const photo = await owner(res).getPhoto(me(res));
    send(res, { dataUrl: `data:image/webp;base64,${Buffer.from(photo).toString('base64')}` });
  });

  router.post(
    '/me/avatar',
    allowed,
    rateLimit({
      windowMs: 60_000,
      limit: 10,
      handler: (_req, _res, next) => next(new AppError('RATE_LIMITED', 'Too many uploads')),
    }),
    // A little room for the multipart envelope around the file.
    express.raw({ type: 'multipart/form-data', limit: AVATAR_MAX_BYTES + 10_000 }),
    async (req, res) => {
      const photo = await uploadedPhoto(req.body, req.get('content-type'));
      send(res, await owner(res).setPhoto(me(res), photo));
    },
  );

  router.delete('/me/avatar', allowed, async (_req, res) =>
    send(res, await owner(res).removePhoto(me(res))),
  );
}
