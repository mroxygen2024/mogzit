import {
  KYC_IMAGE_MAX_BYTES,
  KYC_IMAGE_TYPES,
  KYC_SIDES,
  kycConsentSchema,
  kycDecisionSchema,
  paginationQuerySchema,
} from '@mogzit/contracts';
import express, { type Response, type Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { principalOf, requirePermission, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';
import type { KycService } from './service.js';

const idSchema = z.uuid();
const sideSchema = z.enum(KYC_SIDES);

function imageBody(body: unknown): Buffer {
  if (Buffer.isBuffer(body) && body.length > 0) return body;
  throw new AppError('VALIDATION_FAILED', 'Choose a JPEG, PNG or WebP photo', {
    image: ['type'],
  });
}

export function registerKycRoutes(router: Router, service: KycService) {
  const owner = requireRole('family', 'nanny');
  const reviewer = requirePermission('kyc:review');
  const send = (res: Response, data: unknown, meta: object = {}) =>
    void res.set('cache-control', 'no-store').json({ data, meta });
  const me = (res: Response) => principalOf(res).userId;
  const idOf = (value: unknown) => {
    const parsed = idSchema.safeParse(value);
    if (!parsed.success) throw new AppError('NOT_FOUND', 'Resource not found');
    return parsed.data;
  };
  const limit = rateLimit({
    windowMs: 60_000,
    limit: 30,
    // Per account: many people can share one mobile network address.
    keyGenerator: (_req, res) => principalOf(res).userId,
    handler: (_req, _res, next) => next(new AppError('RATE_LIMITED', 'Too many attempts')),
  });
  // Authorization runs before the body is read.
  const image = express.raw({ type: [...KYC_IMAGE_TYPES], limit: KYC_IMAGE_MAX_BYTES });

  router.get('/me/verification', owner, async (_req, res) => send(res, await service.get(me(res))));
  router.post('/kyc/sessions', owner, limit, async (req, res) => {
    kycConsentSchema.parse(req.body);
    send(res, await service.start(me(res)));
  });
  router.put('/kyc/sessions/:id/documents/:side', owner, limit, image, async (req, res) => {
    const side = sideSchema.parse(req.params.side);
    send(res, await service.upload(me(res), idOf(req.params.id), side, imageBody(req.body)));
  });
  router.get('/kyc/sessions/:id/documents/:side', owner, async (req, res) => {
    const side = sideSchema.parse(req.params.side);
    const data = await service.preview(me(res), idOf(req.params.id), side);
    send(res, { dataUrl: `data:image/jpeg;base64,${data.toString('base64')}` });
  });
  router.post('/kyc/sessions/:id/liveness', owner, limit, async (req, res) =>
    send(res, await service.startLiveness(me(res), idOf(req.params.id))),
  );
  router.put('/kyc/sessions/:id/liveness/capture', owner, limit, image, async (req, res) =>
    send(res, await service.completeLiveness(me(res), idOf(req.params.id), imageBody(req.body))),
  );
  router.post('/kyc/sessions/:id/submit', owner, limit, async (req, res) =>
    send(res, await service.submit(me(res), idOf(req.params.id))),
  );
  router.delete('/kyc/sessions/:id', owner, async (req, res) =>
    send(res, await service.withdraw(me(res), idOf(req.params.id))),
  );

  router.get('/admin/kyc', reviewer, async (req, res) => {
    const { items, nextCursor } = await service.queue(paginationQuerySchema.parse(req.query));
    send(res, items, { nextCursor });
  });
  router.get('/admin/kyc/:id', reviewer, async (req, res) =>
    send(res, await service.review(me(res), idOf(req.params.id), String(res.locals.requestId))),
  );
  router.post('/admin/kyc/:id/decision', reviewer, async (req, res) => {
    const input = kycDecisionSchema.parse(req.body);
    const requestId = String(res.locals.requestId);
    send(res, await service.decide(me(res), idOf(req.params.id), input, requestId));
  });
}
