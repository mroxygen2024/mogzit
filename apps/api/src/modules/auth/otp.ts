import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { OTP_LENGTH, type OtpChallengeResponse } from '@mogzit/contracts';
import type { OtpSender } from '../../adapters/ports.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middleware/errors.js';
import type { OtpStore } from './otp-store.js';

export const OTP_POLICY = {
  codeTtlSeconds: 5 * 60,
  challengeTtlSeconds: 30 * 60,
  resendAfterSeconds: 60,
  sendsPerPhonePerHour: 5,
  attemptsPerCode: 5,
  requestsPerIpPerHour: 30,
};

/** Enough to recognize your own number, not enough to learn someone else's. */
const maskPhone = (phone: string) => `${phone.slice(0, 4)} ••• ••• ${phone.slice(-3)}`;

export const wrongCode = () =>
  new AppError('VALIDATION_FAILED', 'Check the highlighted fields', {
    code: ['That code is wrong or has expired'],
  });
const throttled = () => new AppError('RATE_LIMITED', 'Too many attempts. Try again later.');

/** Code generation, delivery and throttling shared by every OTP purpose. */
export function otpKit({
  otp,
  store,
  digestKey,
}: {
  otp: OtpSender;
  store: OtpStore;
  digestKey: string;
}) {
  const digest = (value: string) => createHmac('sha256', digestKey).update(value).digest('hex');

  async function limit(key: string, windowSeconds: number, max: number) {
    if ((await store.hit(key, windowSeconds)) > max) throw throttled();
  }

  return {
    digest,

    limitIp: (action: string, ip: string) =>
      limit(`ip:${action}:${ip}`, 3600, OTP_POLICY.requestsPerIpPerHour),

    /** Counted per number across all purposes, so one cannot be used to add to another. */
    async limitSend(phoneDigest: string) {
      await limit(`cooldown:${phoneDigest}`, OTP_POLICY.resendAfterSeconds, 1);
      await limit(`sends:${phoneDigest}`, 3600, OTP_POLICY.sendsPerPhonePerHour);
    },

    limitAttempts: (challengeId: string, version: number) =>
      limit(
        `attempts:${challengeId}:${version}`,
        OTP_POLICY.challengeTtlSeconds,
        OTP_POLICY.attemptsPerCode,
      ),

    /** `subject` is what the code is for: it is only valid for that. */
    newCode(subject: string) {
      const code = String(randomInt(10 ** OTP_LENGTH)).padStart(OTP_LENGTH, '0');
      return {
        code,
        codeHash: digest(`${subject}:${code}`),
        codeExpiresAt: Date.now() + OTP_POLICY.codeTtlSeconds * 1000,
      };
    },

    matches(subject: string, code: string, challenge: { codeHash: string; codeExpiresAt: number }) {
      const same = timingSafeEqual(
        Buffer.from(challenge.codeHash, 'hex'),
        Buffer.from(digest(`${subject}:${code}`), 'hex'),
      );
      return same && challenge.codeExpiresAt > Date.now();
    },

    /** Not awaited: provider latency or failure must not reveal whether an account exists. */
    deliver(phone: string, code: string) {
      void otp
        .send({ phone, code })
        .catch((error: Error) => logger.warn({ reason: error.message }, 'otp delivery failed'));
    },

    response: (challengeId: string, phone: string): OtpChallengeResponse => ({
      challengeId,
      maskedPhone: maskPhone(phone),
      expiresInSeconds: OTP_POLICY.codeTtlSeconds,
      resendAfterSeconds: OTP_POLICY.resendAfterSeconds,
    }),
  };
}
