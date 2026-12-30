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
  /** False when the password is no longer the one that was checked. */
  create(session: NewSession, passwordHash: string): Promise<boolean>;
  findByHash(refreshTokenHash: string): Promise<StoredSession | null>;
  /** Replaces a token. False when it was already used or revoked. */
  rotate(current: StoredSession, next: NewSession): Promise<boolean>;
  revokeFamily(userId: string, familyId: string): Promise<void>;
  revokeUser(userId: string): Promise<void>;
  isLive(userId: string, familyId: string): Promise<boolean>;
  /**
   * Replaces the password and revokes every session in one step. False when the old hash
   * is no longer current.
   */
  resetPassword(userId: string, currentHash: string, nextHash: string): Promise<boolean>;
}

export function prismaSessions(db: Db): SessionRepository {
  // One writer per user at a time, so a rotation in flight cannot outlive a revocation.
  const locked = <T>(userId: string, work: (tx: Pick<Db, 'session' | 'user'>) => Promise<T>) =>
    db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId}, 0))`;
      return work(tx);
    });
  const revokeIn = (tx: Pick<Db, 'session'>, userId: string, familyId?: string) =>
    tx.session.updateMany({
      where: { userId, familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  const revoke = async (userId: string, familyId?: string) => {
    await locked(userId, (tx) => revokeIn(tx, userId, familyId));
  };

  return {
    create: (session, passwordHash) =>
      locked(session.userId, async (tx) => {
        const current = await tx.user.findFirst({
          where: { id: session.userId, passwordHash },
          select: { id: true },
        });
        if (!current) return false;
        await tx.session.create({ data: session });
        return true;
      }),
    resetPassword: (userId, currentHash, nextHash) =>
      locked(userId, async (tx) => {
        const { count } = await tx.user.updateMany({
          where: { id: userId, passwordHash: currentHash },
          data: { passwordHash: nextHash },
        });
        if (count !== 1) return false;
        await revokeIn(tx, userId);
        return true;
      }),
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
