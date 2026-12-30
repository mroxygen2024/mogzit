import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  CONSENT_NOTICES,
  OTP_LENGTH,
  type OtpChallengeResponse,
  type OtpVerifyInput,
  type RegisterInput,
} from '@mogzit/contracts';
import bcrypt from 'bcryptjs';
import type { OtpSender } from '../../adapters/ports.js';
import type { Db } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middleware/errors.js';
import type { OtpChallenge, OtpStore } from './otp-store.js';

export const OTP_POLICY = {
  codeTtlSeconds: 5 * 60,
  challengeTtlSeconds: 30 * 60,
  resendAfterSeconds: 60,
  sendsPerPhonePerHour: 5,
  attemptsPerCode: 5,
  requestsPerIpPerHour: 30,
};

export interface RegistrationDeps {
  db: Pick<Db, 'user'>;
  otp: OtpSender;
  store: OtpStore;
  digestKey: string;
  passwordCost?: number;
}

/** Enough to recognize your own number, not enough to learn someone else's. */
const maskPhone = (phone: string) => `${phone.slice(0, 4)} ••• ••• ${phone.slice(-3)}`;

const expired = () => new AppError('NOT_FOUND', 'This sign-up has expired. Start again.');
const wrongCode = () =>
  new AppError('VALIDATION_FAILED', 'Check the highlighted fields', {
    code: ['That code is wrong or has expired'],
  });
const throttled = () => new AppError('RATE_LIMITED', 'Too many attempts. Try again later.');

/**
 * AUTH-01 and AUTH-02. The account is created only after the phone is verified, so nobody
 * can reserve another person's number. Responses are the same whether or not a number
 * already has an account.
 */
export function registrationService({
  db,
  otp,
  store,
  digestKey,
  passwordCost = 12,
}: RegistrationDeps) {
  const digest = (value: string) => createHmac('sha256', digestKey).update(value).digest('hex');

  async function limit(key: string, windowSeconds: number, max: number) {
    if ((await store.hit(key, windowSeconds)) > max) throw throttled();
  }

  const limitIp = (action: string, ip: string) =>
    limit(`ip:${action}:${ip}`, 3600, OTP_POLICY.requestsPerIpPerHour);

  async function limitSend(phoneDigest: string) {
    await limit(`cooldown:${phoneDigest}`, OTP_POLICY.resendAfterSeconds, 1);
    await limit(`sends:${phoneDigest}`, 3600, OTP_POLICY.sendsPerPhonePerHour);
  }

  async function issue(
    challengeId: string,
    challenge: Omit<OtpChallenge, 'codeHash' | 'codeExpiresAt'>,
  ): Promise<OtpChallengeResponse> {
    const code = String(randomInt(10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
    await store.save(
      challengeId,
      {
        ...challenge,
        codeHash: digest(`${challengeId}:${code}`),
        codeExpiresAt: Date.now() + OTP_POLICY.codeTtlSeconds * 1000,
      },
      OTP_POLICY.challengeTtlSeconds,
    );
    if (challenge.pending || challenge.userId) {
      // Not awaited: provider latency or failure must not reveal whether an account exists.
      void otp
        .send({ phone: challenge.phone, code })
        .catch((error: Error) => logger.warn({ reason: error.message }, 'otp delivery failed'));
    }
    return {
      challengeId,
      maskedPhone: maskPhone(challenge.phone),
      expiresInSeconds: OTP_POLICY.codeTtlSeconds,
      resendAfterSeconds: OTP_POLICY.resendAfterSeconds,
    };
  }

  return {
    /** Sign-in found an account whose phone was never verified (AUTH-02). */
    async verifyExisting({
      userId,
      phone,
      phoneDigest,
    }: {
      userId: string;
      phone: string;
      phoneDigest: string;
    }) {
      await limitSend(phoneDigest);
      return issue(randomUUID(), { phone, phoneDigest, userId, version: 1, pending: null });
    },

    async register(input: RegisterInput, ip: string) {
      await limitIp('register', ip);
      const phoneDigest = digest(input.phone);
      await limitSend(phoneDigest);
      // Hash before the lookup so both paths cost the same.
      const passwordHash = await bcrypt.hash(input.password, passwordCost);
      const existing = await db.user.findUnique({ where: { phoneDigest }, select: { id: true } });
      return issue(randomUUID(), {
        phone: input.phone,
        phoneDigest,
        version: 1,
        pending: existing
          ? null
          : {
              role: input.role,
              name: input.name,
              passwordHash,
              consentedAt: new Date().toISOString(),
            },
      });
    },

    async resend(challengeId: string, ip: string) {
      await limitIp('send', ip);
      const challenge = await store.load(challengeId);
      if (!challenge) throw expired();
      await limitSend(challenge.phoneDigest);
      return issue(challengeId, { ...challenge, version: challenge.version + 1 });
    },

    async verify({ challengeId, code }: OtpVerifyInput, ip: string) {
      await limitIp('verify', ip);
      const challenge = await store.load(challengeId);
      if (!challenge) throw expired();
      await limit(
        `attempts:${challengeId}:${challenge.version}`,
        OTP_POLICY.challengeTtlSeconds,
        OTP_POLICY.attemptsPerCode,
      );
      const matches = timingSafeEqual(
        Buffer.from(challenge.codeHash, 'hex'),
        Buffer.from(digest(`${challengeId}:${code}`), 'hex'),
      );
      const { pending, userId } = challenge;
      if (!matches || !(pending || userId) || challenge.codeExpiresAt <= Date.now()) {
        throw wrongCode();
      }
      if (!(await store.consume(challengeId))) throw wrongCode();
      if (!pending) {
        if (!userId) throw wrongCode();
        await db.user.update({ where: { id: userId }, data: { phoneVerifiedAt: new Date() } });
        return;
      }
      const { consentedAt, ...account } = pending;
      try {
        // One nested write: an account never exists without its consent records.
        await db.user.create({
          data: {
            ...account,
            phoneDigest: challenge.phoneDigest,
            // encryptedPhone waits for managed encryption keys (roadmap F-02).
            phoneVerifiedAt: new Date(),
            consent_userId: {
              create: Object.entries(CONSENT_NOTICES).map(([purpose, noticeVersion]) => ({
                purpose,
                noticeVersion,
                grantedAt: new Date(consentedAt),
              })),
            },
          },
        });
      } catch (error) {
        // Another sign-up verified this number first.
        if ((error as { code?: string }).code === 'P2002') throw wrongCode();
        throw error;
      }
    },
  };
}
export type RegistrationService = ReturnType<typeof registrationService>;
