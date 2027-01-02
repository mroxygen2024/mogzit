import {
  REQUIRED_DOCUMENT_TYPES,
  type CredentialStatus,
  type CredentialType,
  type Screening,
} from '@mogzit/contracts';
import type { Db } from '../../config/db.js';
import type { Env } from '../../config/env.js';
import { AppError } from '../../middleware/errors.js';
import { verificationStatusReader } from '../kyc/index.js';

/** Approval lapses by itself on the expiry date; no job has to run. */
export const effectiveStatus = (
  row: { status: CredentialStatus; expiresAt: Date | null },
  now = new Date(),
): CredentialStatus =>
  row.status === 'APPROVED' && row.expiresAt && row.expiresAt <= now ? 'EXPIRED' : row.status;

/**
 * The one answer to "has this caregiver passed screening?" (VET-03). Discovery, applications
 * and booking acceptance must ask here rather than read the credential table.
 */
export function screeningReader({ env, db }: { env: Env; db: Db }) {
  const verificationOf = verificationStatusReader({ env, db });
  return async (userId: string): Promise<Screening> => {
    const [identity, rows] = await Promise.all([
      verificationOf(userId),
      db.caregiverCredential.findMany({
        where: {
          nannyId: userId,
          status: 'APPROVED',
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        orderBy: { createdAt: 'desc' },
        select: { type: true, expiresAt: true },
      }),
    ]);
    const badges = new Map<string, Screening['badges'][number]>();
    for (const { type, expiresAt } of rows) {
      if (badges.has(type)) continue;
      badges.set(type, {
        type: type as CredentialType,
        expiresAt: expiresAt?.toISOString() ?? null,
      });
    }
    const identityVerified = identity === 'VERIFIED';
    const screeningApproved = REQUIRED_DOCUMENT_TYPES.every((type) => badges.has(type));
    return {
      identityVerified,
      screeningApproved,
      eligible: identityVerified && screeningApproved,
      badges: [...badges.values()],
    };
  };
}

/** Guard for actions open only to screened caregivers, such as accepting a booking. */
export function caregiverGuard(deps: { env: Env; db: Db }) {
  const screeningOf = screeningReader(deps);
  return async (userId: string) => {
    const { eligible } = await screeningOf(userId);
    if (!eligible) throw new AppError('FORBIDDEN', 'Caregiver screening is not complete');
  };
}
