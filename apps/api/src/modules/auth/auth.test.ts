import { randomUUID } from 'node:crypto';
import { API_PREFIX } from '@mogzit/contracts';
import express, { Router } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockOtpSender } from '../../adapters/mocks.js';
import { errorHandler } from '../../middleware/errors.js';
import { requestId } from '../../middleware/request-id.js';
import { memoryOtpStore } from './otp-store.js';
import { registerAuthRoutes } from './routes.js';
import { OTP_POLICY, registrationService, type RegistrationDeps } from './service.js';

type NewUser = { phoneDigest: string } & Record<string, unknown>;

function setup() {
  const users: NewUser[] = [];
  const db = {
    user: {
      findUnique: async ({ where }: { where: { phoneDigest: string } }) =>
        users.find((u) => u.phoneDigest === where.phoneDigest) ?? null,
      create: async ({ data }: { data: NewUser }) => {
        if (users.some((u) => u.phoneDigest === data.phoneDigest)) {
          throw Object.assign(new Error('unique'), { code: 'P2002' });
        }
        users.push(data);
        return data;
      },
    },
  } as unknown as RegistrationDeps['db'];
  const otp = mockOtpSender();
  const send = vi.spyOn(otp, 'send');
  const router = Router();
  registerAuthRoutes(
    router,
    registrationService({
      db,
      otp,
      store: memoryOtpStore(),
      digestKey: 'synthetic-digest-key',
      passwordCost: 4,
    }),
  );
  const app = express();
  app.use(requestId, express.json());
  app.use(API_PREFIX, router);
  app.use(errorHandler);
  const post = (path: string, body: object) =>
    request(app).post(`${API_PREFIX}/auth/${path}`).send(body);
  return { users, otp, send, post };
}

const phone = '+251911000000';
const form = {
  role: 'family',
  name: 'Synthetic Person',
  phone,
  password: 'synthetic passphrase',
  acceptTerms: true,
};
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);
const wrong = (code: string) => (code === '000000' ? '111111' : '000000');

afterEach(() => vi.useRealTimers());

describe('registration (AUTH-01)', () => {
  it('rejects admin registration, extra fields and weak input', async () => {
    const { post, users } = setup();
    await post('register', { ...form, role: 'admin' }).expect(422);
    await post('register', { ...form, status: 'ACTIVE' }).expect(422);
    const res = await post('register', { ...form, phone: '12345', password: 'short' }).expect(422);
    expect(Object.keys(res.body.error.fieldErrors)).toEqual(['phone', 'password']);
    expect(users).toEqual([]);
  });

  it.each(['0911000000', '911000000', '251911000000', '+251 (911) 00-0000'])(
    'normalizes %s to one number',
    async (written) => {
      const { post, otp } = setup();
      await post('register', { ...form, phone: written }).expect(202);
      expect(otp.lastCode(phone)).toBeDefined();
    },
  );

  it.each(['family', 'nanny'])('registers a %s and records consent', async (role) => {
    const { post, otp, users } = setup();
    const { body } = await post('register', { ...form, role }).expect(202);
    const verified = await post('otp/verify', {
      challengeId: body.data.challengeId,
      code: otp.lastCode(phone),
    }).expect(200);
    expect(verified.body.data).toEqual({ verified: true });
    const granted = { noticeVersion: 'draft-1', grantedAt: expect.any(Date) };
    expect(users[0]).toMatchObject({
      role,
      passwordHash: expect.stringMatching(/^\$2[aby]\$/),
      consent_userId: {
        create: [
          { purpose: 'terms', ...granted },
          { purpose: 'privacy', ...granted },
        ],
      },
    });
  });

  it('requires consent', async () => {
    const { post, send } = setup();
    for (const acceptTerms of [false, undefined]) {
      const res = await post('register', { ...form, acceptTerms }).expect(422);
      expect(Object.keys(res.body.error.fieldErrors)).toEqual(['acceptTerms']);
    }
    expect(send).not.toHaveBeenCalled();
  });

  it('creates a hashed, normalized account only after verification', async () => {
    const { post, otp, users } = setup();
    const { body } = await post('register', { ...form, phone: '0911 000 000' }).expect(202);
    expect(users).toEqual([]);
    const code = otp.lastCode(phone)!;
    await post('otp/verify', { challengeId: body.data.challengeId, code }).expect(200);
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ role: 'family', phoneVerifiedAt: expect.any(Date) });
    expect(JSON.stringify(users[0])).not.toMatch(/synthetic passphrase|911000000/);
  });

  it('answers the same for a registered number and sends it nothing', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, otp, send, users } = setup();
    const first = await post('register', form);
    await post('otp/verify', {
      challengeId: first.body.data.challengeId,
      code: otp.lastCode(phone),
    }).expect(200);
    later(OTP_POLICY.resendAfterSeconds + 1);
    send.mockClear();
    const second = await post('register', form).expect(202);
    expect(Object.keys(second.body.data)).toEqual(Object.keys(first.body.data));
    expect(send).not.toHaveBeenCalled();
    await post('otp/verify', {
      challengeId: second.body.data.challengeId,
      code: '123456',
    }).expect(422);
    expect(users).toHaveLength(1);
  });
});

describe('OTP (AUTH-02)', () => {
  const start = async () => {
    const context = setup();
    const { body } = await context.post('register', form).expect(202);
    const challengeId = body.data.challengeId as string;
    return { ...context, challengeId, code: context.otp.lastCode(phone)! };
  };

  it('never returns the code and masks the number', async () => {
    const { post, otp } = setup();
    const { body } = await post('register', form).expect(202);
    expect(body.data.maskedPhone).toBe('+251 ••• ••• 000');
    expect(JSON.stringify(body)).not.toContain(otp.lastCode(phone));
  });

  it('resends on the resend route', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, send, challengeId } = await start();
    await post('otp/resend', { challengeId }).expect(429);
    later(OTP_POLICY.resendAfterSeconds + 1);
    await post('otp/resend', { challengeId }).expect(202);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('is single use', async () => {
    const { post, challengeId, code } = await start();
    await post('otp/verify', { challengeId, code }).expect(200);
    await post('otp/verify', { challengeId, code }).expect(404);
  });

  it('expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, challengeId, code } = await start();
    later(OTP_POLICY.codeTtlSeconds + 1);
    await post('otp/verify', { challengeId, code }).expect(422);
  });

  it('locks a code after too many wrong attempts', async () => {
    const { post, challengeId, code } = await start();
    for (let i = 0; i < OTP_POLICY.attemptsPerCode; i += 1) {
      await post('otp/verify', { challengeId, code: wrong(code) }).expect(422);
    }
    await post('otp/verify', { challengeId, code }).expect(429);
  });

  it('throttles resend and replaces the old code', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, otp, challengeId, code } = await start();
    await post('otp/send', { challengeId }).expect(429);
    await post('register', form).expect(429);
    later(OTP_POLICY.resendAfterSeconds + 1);
    await post('otp/send', { challengeId }).expect(202);
    const next = otp.lastCode(phone)!;
    if (next !== code) await post('otp/verify', { challengeId, code }).expect(422);
    await post('otp/verify', { challengeId, code: next }).expect(200);
  });

  it('caps sends per number per hour', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, challengeId } = await start();
    for (let i = 1; i < OTP_POLICY.sendsPerPhonePerHour; i += 1) {
      later(OTP_POLICY.resendAfterSeconds + 1);
      await post('otp/send', { challengeId }).expect(202);
    }
    later(OTP_POLICY.resendAfterSeconds + 1);
    await post('otp/send', { challengeId }).expect(429);
  });

  it('rejects an unknown challenge', async () => {
    const { post } = setup();
    await post('otp/send', { challengeId: randomUUID() }).expect(404);
  });
});
