import { randomUUID } from 'node:crypto';
import {
  RESET_TOKEN_TTL_SECONDS,
  type ForgotPasswordInput,
  type OtpVerifyInput,
  type ResetAuthorization,
  type ResetPasswordInput,
} from '@mogzit/contracts';
import bcrypt from 'bcryptjs';
import type { OtpSender } from '../../adapters/ports.js';
import type { Db } from '../../config/db.js';
import { AppError } from '../../middleware/errors.js';
import { OTP_POLICY, otpKit, wrongCode } from './otp.js';
import type { OtpStore } from './otp-store.js';
import { loginKeys } from './session-service.js';
import type { SessionRepository } from './sessions.js';
import { hashToken, newToken } from './tokens.js';

export interface RecoveryDeps {
  db: Pick<Db, 'user'>;
  sessions: Pick<SessionRepository, 'resetPassword'>;
  otp: OtpSender;
  store: OtpStore;
  digestKey: string;
  passwordCost?: number;
}

interface RecoveryChallenge {
  phone: string;
  phoneDigest: string;
  codeHash: string;
  codeExpiresAt: number;
  version: number;
  /** Null when no account may be recovered. Such a challenge can never succeed. */
  userId: string | null;
}

interface Grant {
  userId: string;
  phoneDigest: string;
  /** Digest of the password hash being replaced: any change to it voids the grant. */
  replaces: string;
}

const expired = () => new AppError('NOT_FOUND', 'This password reset has expired. Start again.');

/** Only an active account with a verified phone can be recovered (AUTH-04). */
const recoverable = <T extends { status: string; phoneVerifiedAt: Date | null }>(user: T | null) =>
  user && user.status === 'ACTIVE' && user.phoneVerifiedAt ? user : null;

/**
 * AUTH-04. Every answer is the same whether or not the number has an account. Records are
 * kept under their own keys and codes are bound to this purpose, so a registration code
 * cannot authorize a reset.
 */
export function recoveryService({
  db,
  sessions,
  otp,
  store,
  digestKey,
  passwordCost = 12,
}: RecoveryDeps) {
  const kit = otpKit({ otp, store, digestKey });
  const challengeKey = (challengeId: string) => `password-reset:${challengeId}`;
  const grantKey = (resetToken: string) => `password-grant:${hashToken(resetToken)}`;

  async function issue(
    challengeId: string,
    challenge: Omit<RecoveryChallenge, 'codeHash' | 'codeExpiresAt'>,
  ) {
    const key = challengeKey(challengeId);
    const { code, ...secret } = kit.newCode(key);
    await store.save(key, { ...challenge, ...secret }, OTP_POLICY.challengeTtlSeconds);
    if (challenge.userId) kit.deliver(challenge.phone, code);
    return kit.response(challengeId, challenge.phone);
  }

  const load = async (challengeId: string) => {
    const challenge = await store.load<RecoveryChallenge>(challengeKey(challengeId));
    if (!challenge) throw expired();
    return challenge;
  };

  return {
    async forgot({ phone }: ForgotPasswordInput, ip: string) {
      await kit.limitIp('forgot', ip);
      const phoneDigest = kit.digest(phone);
      await kit.limitSend(phoneDigest);
      const user = recoverable(await db.user.findUnique({ where: { phoneDigest } }));
      return issue(randomUUID(), { phone, phoneDigest, userId: user?.id ?? null, version: 1 });
    },

    async resend(challengeId: string, ip: string) {
      await kit.limitIp('send', ip);
      const challenge = await load(challengeId);
      await kit.limitSend(challenge.phoneDigest);
      return issue(challengeId, { ...challenge, version: challenge.version + 1 });
    },

    /** Trades a correct code for a short-lived, single-use reset token. */
    async verify({ challengeId, code }: OtpVerifyInput, ip: string): Promise<ResetAuthorization> {
      await kit.limitIp('verify', ip);
      const challenge = await load(challengeId);
      const key = challengeKey(challengeId);
      await kit.limitAttempts(key, challenge.version);
      if (!kit.matches(key, code, challenge) || !challenge.userId) throw wrongCode();
      if (!(await store.consume(key))) throw wrongCode();
      const user = recoverable(await db.user.findUnique({ where: { id: challenge.userId } }));
      if (!user) throw wrongCode();
      const resetToken = newToken();
      const grant: Grant = {
        userId: user.id,
        phoneDigest: challenge.phoneDigest,
        replaces: kit.digest(user.passwordHash),
      };
      await store.save(grantKey(resetToken), grant, RESET_TOKEN_TTL_SECONDS);
      return { resetToken, expiresInSeconds: RESET_TOKEN_TTL_SECONDS };
    },

    async reset({ resetToken, password }: ResetPasswordInput, ip: string) {
      await kit.limitIp('reset', ip);
      const key = grantKey(resetToken);
      const grant = await store.load<Grant>(key);
      // Consumed before any work, so of two parallel requests only one continues.
      if (!grant || !(await store.consume(key))) throw expired();
      const user = recoverable(await db.user.findUnique({ where: { id: grant.userId } }));
      if (!user || kit.digest(user.passwordHash) !== grant.replaces) throw expired();
      const passwordHash = await bcrypt.hash(password, passwordCost);
      if (!(await sessions.resetPassword(user.id, user.passwordHash, passwordHash))) {
        throw expired();
      }
      // The owner has proved control of the number: a sign-in lockout ends here.
      const lockout = loginKeys(grant.phoneDigest, ip);
      await Promise.all([store.clear(lockout.pair), store.clear(lockout.account)]);
    },
  };
}
export type RecoveryService = ReturnType<typeof recoveryService>;
