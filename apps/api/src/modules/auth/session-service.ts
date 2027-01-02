import { createHmac, randomUUID } from 'node:crypto';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  SESSION_TTL_SECONDS,
  type AdminPermission,
  type LoginInput,
  type OtpChallengeResponse,
  type SessionResponse,
} from '@mogzit/contracts';
import bcrypt from 'bcryptjs';
import type { Db } from '../../config/db.js';
import type { Authenticator } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';
import type { OtpStore } from './otp-store.js';
import type { SessionRepository } from './sessions.js';
import { hashToken, newToken, signAccessToken, verifyAccessToken } from './tokens.js';

export const LOGIN_POLICY = {
  windowSeconds: 15 * 60,
  /** One address against one number. */
  attemptsPerPhoneAndIp: 5,
  /** All addresses against one number: the temporary account lockout. */
  attemptsPerPhone: 10,
  attemptsPerIp: 50,
};

/** Failure counters for one number, cleared by a successful sign-in or password reset. */
export const loginKeys = (phoneDigest: string, ip: string) => ({
  pair: `login:pair:${phoneDigest}:${ip}`,
  account: `login:phone:${phoneDigest}`,
});

export interface SessionDeps {
  db: Pick<Db, 'user'>;
  sessions: SessionRepository;
  store: OtpStore;
  signingKey: string;
  digestKey: string;
  /** Sends a code to an account whose phone was never verified. */
  verifyPhone: (account: {
    userId: string;
    phone: string;
    phoneDigest: string;
  }) => Promise<OtpChallengeResponse>;
  passwordCost?: number;
}

export interface Issued {
  session: SessionResponse;
  refreshToken: string;
  expiresAt: Date;
}

export type LoginResult = Issued | { challenge: OtpChallengeResponse };

const badCredentials = () => new AppError('UNAUTHENTICATED', 'Phone number or password is wrong');
const signedOut = () => new AppError('UNAUTHENTICATED', 'Sign in to continue');

/** AUTH-03. */
export function sessionService({
  db,
  sessions,
  store,
  signingKey,
  digestKey,
  verifyPhone,
  passwordCost = 12,
}: SessionDeps) {
  const digest = (value: string) => createHmac('sha256', digestKey).update(value).digest('hex');
  // Compared when there is no account, so both answers take the same time.
  let decoyHash: Promise<string> | undefined;

  async function limit(key: string, max: number) {
    if ((await store.hit(key, LOGIN_POLICY.windowSeconds)) > max) {
      throw new AppError('RATE_LIMITED', 'Too many attempts. Try again in 15 minutes.');
    }
  }

  function prepare(userId: string, familyId: string, expiresAt: Date) {
    const refreshToken = newToken();
    return {
      refreshToken,
      row: { userId, familyId, expiresAt, refreshTokenHash: hashToken(refreshToken) },
    };
  }

  const issued = (
    user: SessionResponse['user'],
    familyId: string,
    refreshToken: string,
    expiresAt: Date,
  ): Issued => ({
    refreshToken,
    expiresAt,
    session: {
      accessToken: signAccessToken({ sub: user.id, sid: familyId }, signingKey),
      expiresInSeconds: ACCESS_TOKEN_TTL_SECONDS,
      user: { id: user.id, name: user.name, role: user.role },
    },
  });

  const findSession = (token: string | undefined) =>
    token ? sessions.findByHash(hashToken(token)) : Promise.resolve(null);

  async function logout(token: string | undefined) {
    const current = await findSession(token);
    if (current) await sessions.revokeFamily(current.userId, current.familyId);
  }

  const authenticate: Authenticator = async (req) => {
    const token = /^Bearer (\S+)$/.exec(req.headers.authorization ?? '')?.[1];
    const claims = token ? verifyAccessToken(token, signingKey) : null;
    if (!claims || !(await sessions.isLive(claims.sub, claims.sid))) return null;
    // Role and permissions come from the database, never from the client.
    const user = await db.user.findUnique({
      where: { id: claims.sub },
      select: {
        role: true,
        status: true,
        phoneVerifiedAt: true,
        adminAssignment_userId: {
          select: { role: { select: { adminPermission_roleId: true } } },
        },
      },
    });
    if (!user || user.status !== 'ACTIVE' || !user.phoneVerifiedAt) return null;
    return {
      userId: claims.sub,
      role: user.role,
      permissions:
        user.role === 'admin'
          ? user.adminAssignment_userId.flatMap(({ role }) =>
              role.adminPermission_roleId.map((p) => p.permissionKey as AdminPermission),
            )
          : [],
    };
  };

  return {
    authenticate,
    logout,

    async login(
      { phone, password }: LoginInput,
      ip: string,
      previousToken?: string,
    ): Promise<LoginResult> {
      const phoneDigest = digest(phone);
      const { pair, account } = loginKeys(phoneDigest, ip);
      // Counted before the password check, so parallel guesses cannot slip through.
      // Unknown numbers are counted too: a lockout says nothing about who is registered.
      await limit(`login:ip:${ip}`, LOGIN_POLICY.attemptsPerIp);
      await limit(pair, LOGIN_POLICY.attemptsPerPhoneAndIp);
      await limit(account, LOGIN_POLICY.attemptsPerPhone);

      // Made on first use, and awaited by every sign-in so that it shows nothing.
      const decoy = await (decoyHash ??= bcrypt.hash(randomUUID(), passwordCost));
      const user = await db.user.findUnique({ where: { phoneDigest } });
      const matches = await bcrypt.compare(password, user?.passwordHash ?? decoy);
      if (!user || !matches) throw badCredentials();
      await Promise.all([store.clear(pair), store.clear(account)]);

      if (user.status !== 'ACTIVE') {
        throw new AppError('FORBIDDEN', 'This account is not available');
      }
      if (!user.phoneVerifiedAt) {
        return { challenge: await verifyPhone({ userId: user.id, phone, phoneDigest }) };
      }
      // A browser holds one session: end the one this sign-in replaces.
      await logout(previousToken);
      const familyId = randomUUID();
      const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000);
      const { refreshToken, row } = prepare(user.id, familyId, expiresAt);
      // False when the password was reset while this request was checking the old one.
      if (!(await sessions.create(row, user.passwordHash))) throw badCredentials();
      return issued(user, familyId, refreshToken, expiresAt);
    },

    async refresh(token: string | undefined): Promise<Issued> {
      const current = await findSession(token);
      if (!current) throw signedOut();
      const end = async () => {
        await sessions.revokeFamily(current.userId, current.familyId);
        return signedOut();
      };
      // A used token coming back means a copy exists: end that whole sign-in.
      if (current.revokedAt) throw await end();
      if (current.expiresAt.getTime() <= Date.now()) throw signedOut();
      const user = await db.user.findUnique({ where: { id: current.userId } });
      if (!user || user.status !== 'ACTIVE' || !user.phoneVerifiedAt) throw await end();
      const { refreshToken, row } = prepare(user.id, current.familyId, current.expiresAt);
      if (!(await sessions.rotate(current, row))) throw await end();
      return issued(user, current.familyId, refreshToken, current.expiresAt);
    },

    logoutAll: (userId: string) => sessions.revokeUser(userId),
  };
}
export type SessionService = ReturnType<typeof sessionService>;
