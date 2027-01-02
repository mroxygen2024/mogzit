import type { VerificationStatus } from '@mogzit/contracts';
import type { MessageKey } from '../../i18n';

export const VERIFICATION: Record<
  VerificationStatus,
  { tone: 'success' | 'pending' | 'danger' | 'neutral'; label: MessageKey }
> = {
  NOT_STARTED: { tone: 'neutral', label: 'profile.verify.none' },
  PENDING: { tone: 'pending', label: 'profile.verify.pending' },
  UNDER_REVIEW: { tone: 'pending', label: 'profile.verify.review' },
  RETRY_REQUIRED: { tone: 'danger', label: 'profile.verify.retry' },
  UNAVAILABLE: { tone: 'pending', label: 'profile.verify.unavailable' },
  VERIFIED: { tone: 'success', label: 'profile.verify.done' },
  REJECTED: { tone: 'danger', label: 'profile.verify.rejected' },
  EXPIRED: { tone: 'danger', label: 'profile.verify.expired' },
  REVOKED: { tone: 'danger', label: 'profile.verify.revoked' },
};
