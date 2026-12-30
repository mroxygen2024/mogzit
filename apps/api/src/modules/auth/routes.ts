import { otpSendSchema, otpVerifySchema, registerSchema } from '@mogzit/contracts';
import type { Router } from 'express';
import type { RegistrationService } from './service.js';

export function registerAuthRoutes(router: Router, service: RegistrationService) {
  router.post('/auth/register', async (req, res) => {
    const data = await service.register(registerSchema.parse(req.body), req.ip ?? '');
    res.status(202).json({ data, meta: {} });
  });

  // SRS 7 names the route `send`; after registration every send is a resend.
  router.post(['/auth/otp/resend', '/auth/otp/send'], async (req, res) => {
    const { challengeId } = otpSendSchema.parse(req.body);
    const data = await service.resend(challengeId, req.ip ?? '');
    res.status(202).json({ data, meta: {} });
  });

  router.post('/auth/otp/verify', async (req, res) => {
    await service.verify(otpVerifySchema.parse(req.body), req.ip ?? '');
    res.json({ data: { verified: true }, meta: {} });
  });
}
