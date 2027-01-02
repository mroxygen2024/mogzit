import {
  forgotPasswordSchema,
  otpSendSchema,
  otpVerifySchema,
  resetPasswordSchema,
} from '@mogzit/contracts';
import type { Router } from 'express';
import type { RecoveryService } from './recovery-service.js';

/** No cookie is read or set here, so these routes carry no CSRF risk. */
export function registerRecoveryRoutes(router: Router, service: RecoveryService) {
  router.post('/auth/password/forgot', async (req, res) => {
    const data = await service.forgot(forgotPasswordSchema.parse(req.body), req.ip ?? '');
    res.status(202).json({ data, meta: {} });
  });

  router.post('/auth/password/resend', async (req, res) => {
    const { challengeId } = otpSendSchema.parse(req.body);
    const data = await service.resend(challengeId, req.ip ?? '');
    res.status(202).json({ data, meta: {} });
  });

  router.post('/auth/password/verify', async (req, res) => {
    const data = await service.verify(otpVerifySchema.parse(req.body), req.ip ?? '');
    res.set('cache-control', 'no-store').json({ data, meta: {} });
  });

  router.post('/auth/password/reset', async (req, res) => {
    await service.reset(resetPasswordSchema.parse(req.body), req.ip ?? '');
    res.json({ data: { reset: true }, meta: {} });
  });
}
