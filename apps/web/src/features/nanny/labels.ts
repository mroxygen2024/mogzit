import type { VerificationStatus } from '@mogzit/contracts';
import type { MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';

/** Stored vocabulary values have one label each. */
export const optionKey = (value: string) => `profile.opt.${value}` as MessageKey;
export const dayKey = (weekday: number) => `profile.day.${weekday}` as MessageKey;

export const VERIFICATION: Record<
  VerificationStatus,
  { tone: 'success' | 'pending' | 'danger' | 'neutral'; label: MessageKey }
> = {
  NOT_STARTED: { tone: 'neutral', label: 'profile.verify.none' },
  IN_PROGRESS: { tone: 'pending', label: 'profile.verify.pending' },
  REVIEW_REQUIRED: { tone: 'pending', label: 'profile.verify.review' },
  RETRY_REQUIRED: { tone: 'danger', label: 'profile.verify.retry' },
  UNAVAILABLE: { tone: 'pending', label: 'profile.verify.unavailable' },
  VERIFIED: { tone: 'success', label: 'profile.verify.done' },
  REJECTED: { tone: 'danger', label: 'profile.verify.rejected' },
  EXPIRED: { tone: 'danger', label: 'profile.verify.expired' },
  REVOKED: { tone: 'danger', label: 'profile.verify.revoked' },
};

export function saveErrorKey(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'state.error';
  if (error.code === 'NETWORK') return 'auth.error.network';
  if (error.code === 'RATE_LIMITED') return 'auth.error.throttled';
  if (error.code === 'VALIDATION_FAILED') return 'profile.error.check';
  if (error.code === 'CONFLICT') return 'profile.error.verifiedName';
  if (error.code === 'PAYLOAD_TOO_LARGE') return 'profile.error.photo';
  return 'state.error';
}
