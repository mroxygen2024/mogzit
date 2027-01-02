import type { VerificationStatus } from '@mogzit/contracts';
import type { Db } from '../../config/db.js';
import type { Env } from '../../config/env.js';

/**
 * The one answer to "is this account verified?" (KYC-08). A VERIFIED session counts only with
 * a live adult claim and, in production, only when every check came from a production provider.
 */
export function verificationStatusReader({ env, db }: { env: Env; db: Db }) {
  return async (userId: string): Promise<VerificationStatus> => {
    const [claim, session] = await Promise.all([
      db.identityClaim.findUnique({ where: { userId } }),
      db.verificationSession.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        include: { identityCheck_sessionId: { select: { environment: true } } },
      }),
    ]);
    const status = session?.status ?? 'NOT_STARTED';
    if (status !== 'VERIFIED') return status;
    const live = claim?.adultEligible && (!claim.expiresAt || claim.expiresAt > new Date());
    if (!live) return 'EXPIRED';
    const unproven = session!.identityCheck_sessionId.some((c) => c.environment !== 'PRODUCTION');
    return env.NODE_ENV === 'production' && unproven ? 'NOT_STARTED' : 'VERIFIED';
  };
}
