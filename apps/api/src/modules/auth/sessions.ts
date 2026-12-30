import type { Db } from '../../config/db.js';

export interface NewSession {
  userId: string;
  familyId: string;
  refreshTokenHash: string;
  expiresAt: Date;
}

export interface StoredSession extends NewSession {
  id: string;
  revokedAt: Date | null;
}

/** One row per refresh token. A family is one sign-in on one device. */
export interface SessionRepository {
  create(session: NewSession): Promise<void>;
  findByHash(refreshTokenHash: string): Promise<StoredSession | null>;
  /** Replaces a token. False when it was already used or revoked. */
  rotate(current: StoredSession, next: NewSession): Promise<boolean>;
  revokeFamily(userId: string, familyId: string): Promise<void>;
  revokeUser(userId: string): Promise<void>;
  isLive(userId: string, familyId: string): Promise<boolean>;
}

export function prismaSessions(db: Db): SessionRepository {
  // One writer per user at a time, so a rotation in flight cannot outlive a revocation.
  const locked = <T>(userId: string, work: (tx: Pick<Db, 'session'>) => Promise<T>) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
      return work(tx);
    });
  const revoke = async (userId: string, familyId?: string) => {
    await locked(userId, (tx) =>
      tx.session.updateMany({
        where: { userId, familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    );
  };

  return {
    async create(session) {
      await db.session.create({ data: session });
    },
    findByHash: (refreshTokenHash) => db.session.findUnique({ where: { refreshTokenHash } }),
    rotate: (current, next) =>
      locked(current.userId, async (tx) => {
        const { count } = await tx.session.updateMany({
          where: { id: current.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        if (count !== 1) return false;
        await tx.session.create({ data: next });
        return true;
      }),
    revokeFamily: revoke,
    revokeUser: (userId) => revoke(userId),
    async isLive(userId, familyId) {
      const live = await db.session.findFirst({
        where: { userId, familyId, revokedAt: null, expiresAt: { gt: new Date() } },
        select: { id: true },
      });
      return live !== null;
    },
  };
}
