import type { KycReviewStatus } from '@mogzit/contracts';
import type { MessageKey } from '../../i18n';

export const REVIEW_STATUS: Record<
  KycReviewStatus,
  { tone: 'success' | 'pending' | 'danger' | 'neutral'; label: MessageKey }
> = {
  UNDER_REVIEW: { tone: 'pending', label: 'kyc.admin.status.UNDER_REVIEW' },
  RETRY_REQUIRED: { tone: 'neutral', label: 'kyc.admin.status.RETRY_REQUIRED' },
  REJECTED: { tone: 'danger', label: 'kyc.admin.status.REJECTED' },
  VERIFIED: { tone: 'success', label: 'kyc.admin.status.VERIFIED' },
};
