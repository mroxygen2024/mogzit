import { randomInt, randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { mockOtpSender } from '../../apps/api/src/adapters/mocks.js';
import { createDb } from '../../apps/api/src/config/db.js';
import { memoryOtpStore } from '../../apps/api/src/modules/auth/otp-store.js';
import { registrationService } from '../../apps/api/src/modules/auth/service.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required (disposable database)');
const db = createDb(url);
const name = `Synthetic ${randomUUID()}`;
afterAll(async () => {
  // Consent rows restrict deletion, so they go first.
  await db.consent.deleteMany({ where: { user: { name } } });
  await db.user.deleteMany({ where: { name } });
  await db.$disconnect();
});

describe('registration', () => {
  it('creates one account when two sign-ups race for a number (AUTH-01)', async () => {
    const phone = `+2519${randomInt(10_000_000, 99_999_999)}`;
    const input = {
      role: 'nanny' as const,
      name,
      phone,
      password: 'synthetic passphrase',
      acceptTerms: true,
    };
    const signUp = async () => {
      const otp = mockOtpSender();
      // Separate stores so the per-number cooldown does not hide the database race.
      const service = registrationService({
        db,
        otp,
        store: memoryOtpStore(),
        digestKey: 'synthetic-digest-key',
        passwordCost: 4,
      });
      const { challengeId } = await service.register(input, 'test');
      return () => service.verify({ challengeId, code: otp.lastCode(phone)! }, 'test');
    };
    const [first, second] = [await signUp(), await signUp()];
    const results = await Promise.allSettled([first(), second()]);
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { code: 'VALIDATION_FAILED' },
    });
    const users = await db.user.findMany({ where: { name }, include: { consent_userId: true } });
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ role: 'nanny', phoneVerifiedAt: expect.any(Date) });
    expect(users[0]!.passwordHash).not.toContain(input.password);
    expect(users[0]!.consent_userId.map((c) => c.purpose).sort()).toEqual(['privacy', 'terms']);
  });
});
