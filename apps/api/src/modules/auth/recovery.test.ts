import { createHmac, randomUUID } from 'node:crypto';
import { API_PREFIX, RESET_TOKEN_TTL_SECONDS } from '@mogzit/contracts';
import bcrypt from 'bcryptjs';
import express, { Router } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockOtpSender } from '../../adapters/mocks.js';
import { errorHandler } from '../../middleware/errors.js';
import { requestId } from '../../middleware/request-id.js';
import { memoryOtpStore } from './otp-store.js';
import { OTP_POLICY } from './otp.js';
import { registerRecoveryRoutes } from './recovery-routes.js';
import { recoveryService, type RecoveryDeps } from './recovery-service.js';
import { registerAuthRoutes } from './routes.js';
import { registrationService } from './service.js';

const PHONE = '+251911000000';
const UNKNOWN = '+251922000000';
const OLD = 'synthetic old passphrase';
const NEW = 'synthetic new passphrase';
const KEY = 'synthetic-digest-key';

async function setup(overrides: { status?: string; phoneVerifiedAt?: Date | null } = {}) {
  const user = {
    id: randomUUID(),
    status: 'ACTIVE',
    phoneVerifiedAt: new Date() as Date | null,
    phoneDigest: createHmac('sha256', KEY).update(PHONE).digest('hex'),
    passwordHash: await bcrypt.hash(OLD, 4),
    ...overrides,
  };
  const db = {
    user: {
      findUnique: async ({ where }: { where: { id?: string; phoneDigest?: string } }) =>
        where.id === user.id || where.phoneDigest === user.phoneDigest ? { ...user } : null,
    },
  } as unknown as RecoveryDeps['db'];
  const sessions = {
    resetPassword: vi.fn(async (_id: string, current: string, next: string) => {
      if (user.passwordHash !== current) return false;
      user.passwordHash = next;
      return true;
    }),
  };
  const otp = mockOtpSender();
  const send = vi.spyOn(otp, 'send');
  const store = memoryOtpStore();
  const deps = { db, otp, store, digestKey: KEY, passwordCost: 4 };
  const router = Router();
  registerAuthRoutes(router, registrationService(deps));
  registerRecoveryRoutes(router, recoveryService({ ...deps, sessions }));
  const app = express();
  app.use(requestId, express.json());
  app.use(API_PREFIX, router);
  app.use(errorHandler);

  const post = (path: string, body: object) =>
    request(app).post(`${API_PREFIX}/auth/${path}`).send(body);
  const forgot = async (phone = PHONE) =>
    (await post('password/forgot', { phone }).expect(202)).body.data.challengeId as string;
  const authorize = async () => {
    const challengeId = await forgot();
    const res = await post('password/verify', { challengeId, code: otp.lastCode(PHONE) });
    expect(res.status).toBe(200);
    return res.body.data.resetToken as string;
  };
  const reset = (resetToken: string, password = NEW, confirmPassword = password) =>
    post('password/reset', { resetToken, password, confirmPassword });
  return { user, sessions, otp, send, store, post, forgot, authorize, reset };
}

const wrong = (code: string) => (code === '000000' ? '111111' : '000000');
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

afterEach(() => vi.useRealTimers());

describe('password recovery (AUTH-04)', () => {
  it('replaces the password through a code and a single-use token', async () => {
    const { authorize, reset, user, sessions } = await setup();
    const token = await authorize();
    await reset(token).expect(200);
    expect(await bcrypt.compare(NEW, user.passwordHash)).toBe(true);
    expect(await bcrypt.compare(OLD, user.passwordHash)).toBe(false);
    await reset(token, 'another passphrase').expect(404);
    expect(sessions.resetPassword).toHaveBeenCalledTimes(1);
  });

  it('answers the same for an unknown number and sends it nothing', async () => {
    const { post, send } = await setup();
    const known = await post('password/forgot', { phone: PHONE }).expect(202);
    const unknown = await post('password/forgot', { phone: UNKNOWN }).expect(202);
    expect(Object.keys(unknown.body.data)).toEqual(Object.keys(known.body.data));
    expect(send).toHaveBeenCalledTimes(1);
    const res = await post('password/verify', {
      challengeId: unknown.body.data.challengeId,
      code: '123456',
    }).expect(422);
    expect(res.body.error.fieldErrors.code).toBeDefined();
  });

  it.each([{ status: 'SUSPENDED' }, { phoneVerifiedAt: null }])(
    'sends no code to an account that cannot be recovered: %o',
    async (account) => {
      const { forgot, send } = await setup(account);
      await forgot();
      expect(send).not.toHaveBeenCalled();
    },
  );

  it('rejects a wrong, expired or reused code', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, forgot, otp } = await setup();
    const challengeId = await forgot();
    const code = otp.lastCode(PHONE)!;
    await post('password/verify', { challengeId, code: wrong(code) }).expect(422);
    await post('password/verify', { challengeId, code }).expect(200);
    await post('password/verify', { challengeId, code }).expect(404);

    later(OTP_POLICY.resendAfterSeconds);
    const second = await forgot();
    later(OTP_POLICY.codeTtlSeconds);
    await post('password/verify', { challengeId: second, code: otp.lastCode(PHONE) }).expect(422);
  });

  it('stops guessing after the attempt limit, even with the right code', async () => {
    const { post, forgot, otp } = await setup();
    const challengeId = await forgot();
    const code = otp.lastCode(PHONE)!;
    for (let i = 0; i < OTP_POLICY.attemptsPerCode; i += 1) {
      await post('password/verify', { challengeId, code: wrong(code) }).expect(422);
    }
    await post('password/verify', { challengeId, code }).expect(429);
  });

  it('enforces the cooldown and replaces the code on resend', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, forgot, otp } = await setup();
    const challengeId = await forgot();
    const first = otp.lastCode(PHONE)!;
    await post('password/resend', { challengeId }).expect(429);
    await post('password/forgot', { phone: PHONE }).expect(429);
    later(OTP_POLICY.resendAfterSeconds);
    await post('password/resend', { challengeId }).expect(202);
    const second = otp.lastCode(PHONE)!;
    if (first !== second) {
      await post('password/verify', { challengeId, code: first }).expect(422);
    }
    await post('password/verify', { challengeId, code: second }).expect(200);
  });

  it('limits codes per number per hour', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, forgot } = await setup();
    for (let i = 0; i < OTP_POLICY.sendsPerPhonePerHour; i += 1) {
      await forgot();
      later(OTP_POLICY.resendAfterSeconds);
    }
    await post('password/forgot', { phone: PHONE }).expect(429);
  });

  it('keeps registration and recovery codes apart', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, forgot, otp } = await setup();
    const registration = await post('register', {
      role: 'family',
      name: 'Synthetic Person',
      phone: UNKNOWN,
      password: OLD,
      acceptTerms: true,
    }).expect(202);
    const signupId = registration.body.data.challengeId as string;
    const signupCode = otp.lastCode(UNKNOWN);
    await post('password/verify', { challengeId: signupId, code: signupCode }).expect(404);
    const recoveryId = await forgot();
    const recoveryCode = otp.lastCode(PHONE);
    await post('password/verify', { challengeId: recoveryId, code: signupCode }).expect(422);
    await post('otp/verify', { challengeId: recoveryId, code: recoveryCode }).expect(404);
  });

  it('expires the reset token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { authorize, reset } = await setup();
    const token = await authorize();
    later(RESET_TOKEN_TTL_SECONDS);
    await reset(token).expect(404);
  });

  it('voids other tokens once the password changes', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { authorize, reset } = await setup();
    const first = await authorize();
    later(OTP_POLICY.resendAfterSeconds);
    const second = await authorize();
    await reset(second).expect(200);
    await reset(first).expect(404);
  });

  it('validates the new password without spending the token', async () => {
    const { authorize, reset } = await setup();
    const token = await authorize();
    const short = await reset(token, 'short').expect(422);
    expect(short.body.error.fieldErrors.password).toBeDefined();
    const mismatch = await reset(token, NEW, 'something else entirely').expect(422);
    expect(mismatch.body.error.fieldErrors.confirmPassword).toBeDefined();
    await reset(token).expect(200);
  });

  it('ends a sign-in lockout for the number', async () => {
    const { authorize, reset, user, store } = await setup();
    const key = `login:phone:${user.phoneDigest}`;
    for (let i = 0; i < 20; i += 1) await store.hit(key, 900);
    await reset(await authorize()).expect(200);
    expect(await store.hit(key, 900)).toBe(1);
  });
});
