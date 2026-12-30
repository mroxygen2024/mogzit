import { randomUUID } from 'node:crypto';
import {
  CONSENT_NOTICES,
  type OtpChallengeResponse,
  type OtpVerifyInput,
  type RegisterInput,
} from '@mogzit/contracts';
import bcrypt from 'bcryptjs';
import type { OtpSender } from '../../adapters/ports.js';
import type { Db } from '../../config/db.js';
import { AppError } from '../../middleware/errors.js';
import { OTP_POLICY, otpKit, wrongCode } from './otp.js';
import type { OtpChallenge, OtpStore } from './otp-store.js';

export { OTP_POLICY };

export interface RegistrationDeps {
  db: Pick<Db, 'user'>;
  otp: OtpSender;
  store: OtpStore;
  digestKey: string;
  passwordCost?: number;
}

const expired = () => new AppError('NOT_FOUND', 'This sign-up has expired. Start again.');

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
  const kit = otpKit({ otp, store, digestKey });
  const { digest, limitIp, limitSend } = kit;

  async function issue(
    challengeId: string,
    challenge: Omit<OtpChallenge, 'codeHash' | 'codeExpiresAt'>,
  ): Promise<OtpChallengeResponse> {
    const { code, ...secret } = kit.newCode(challengeId);
    await store.save(challengeId, { ...challenge, ...secret }, OTP_POLICY.challengeTtlSeconds);
    if (challenge.pending || challenge.userId) kit.deliver(challenge.phone, code);
    return kit.response(challengeId, challenge.phone);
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
      await kit.limitAttempts(challengeId, challenge.version);
      const matches = kit.matches(challengeId, code, challenge);
      const { pending, userId } = challenge;
      if (!matches || !(pending || userId)) throw wrongCode();
      if (!(await store.consume(challengeId))) throw wrongCode();
      if (!pending) {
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
