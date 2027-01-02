import {
  CREDENTIAL_FILE_TYPES,
  CREDENTIAL_MAX_BYTES,
  credentialDecisionSchema,
  credentialQueueQuerySchema,
  DOCUMENT_TYPES,
  experienceSchema,
  referenceSchema,
} from '@mogzit/contracts';
import express, { type Request, type Response, type Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { principalOf, requirePermission, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';
import type { VettingService } from './service.js';

const missing = () => new AppError('NOT_FOUND', 'Resource not found');

export function registerVettingRoutes(router: Router, service: VettingService) {
  const nanny = requireRole('nanny');
  const reviewer = requirePermission('credentials:review');
  const me = (res: Response) => principalOf(res).userId;
  const requestId = (res: Response) => String(res.locals.requestId);
  const send = (res: Response, data: unknown, meta: object = {}) =>
    void res.set('cache-control', 'no-store').json({ data, meta });
  const idOf = (req: Request) => {
    const parsed = z.uuid().safeParse(req.params.id);
    if (!parsed.success) throw missing();
    return parsed.data;
  };
  const limit = rateLimit({
    windowMs: 60_000,
    limit: 30,
    keyGenerator: (_req, res) => principalOf(res).userId,
    handler: (_req, _res, next) => next(new AppError('RATE_LIMITED', 'Too many attempts')),
  });
  // Authorization runs before the body is read.
  const file = express.raw({ type: [...CREDENTIAL_FILE_TYPES], limit: CREDENTIAL_MAX_BYTES });

  router.get('/me/credentials', nanny, async (_req, res) =>
    send(res, await service.overview(me(res))),
  );
  router.post('/me/credentials/:type', nanny, limit, file, async (req, res) => {
    const type = z.enum(DOCUMENT_TYPES).safeParse(req.params.type);
    if (!type.success) throw missing();
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new AppError('VALIDATION_FAILED', 'Choose a PDF, JPEG, PNG or WebP file', {
        file: ['type'],
      });
    }
    send(res, await service.upload(me(res), type.data, req.body));
  });
  router.get('/me/credentials/:id/document', nanny, limit, async (req, res) =>
    send(res, { dataUrl: await service.document(me(res), idOf(req)) }),
  );
  router.delete('/me/credentials/:id', nanny, async (req, res) =>
    send(res, await service.remove(me(res), idOf(req), requestId(res))),
  );

  router.post('/me/references', nanny, limit, async (req, res) =>
    send(res, await service.addReference(me(res), referenceSchema.parse(req.body))),
  );
  router.put('/me/references/:id', nanny, limit, async (req, res) =>
    send(res, await service.replaceReference(me(res), idOf(req), referenceSchema.parse(req.body))),
  );
  router.post('/me/experiences', nanny, limit, async (req, res) =>
    send(res, await service.addExperience(me(res), experienceSchema.parse(req.body))),
  );
  router.delete('/me/experiences/:id', nanny, async (req, res) =>
    send(res, await service.removeExperience(me(res), idOf(req))),
  );

  router.get('/admin/credentials', reviewer, async (req, res) => {
    const { items, ...meta } = await service.queue(credentialQueueQuerySchema.parse(req.query));
    send(res, items, meta);
  });
  router.get('/admin/credentials/:id', reviewer, limit, async (req, res) =>
    send(res, await service.review(me(res), idOf(req), requestId(res))),
  );
  router.post('/admin/credentials/:id/decision', reviewer, limit, async (req, res) => {
    const input = credentialDecisionSchema.parse(req.body);
    send(res, await service.decide(me(res), idOf(req), input, requestId(res)));
  });
}
