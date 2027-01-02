import type { MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';

export { VERIFICATION } from '../kyc';

/** Stored vocabulary values have one label each. */
export const optionKey = (value: string) => `profile.opt.${value}` as MessageKey;
export const dayKey = (weekday: number) => `profile.day.${weekday}` as MessageKey;

export function saveErrorKey(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'state.error';
  if (error.code === 'NETWORK') return 'auth.error.network';
  if (error.code === 'RATE_LIMITED') return 'auth.error.throttled';
  if (error.code === 'VALIDATION_FAILED') return 'profile.error.check';
  if (error.code === 'CONFLICT') return 'profile.error.verifiedName';
  if (error.code === 'PAYLOAD_TOO_LARGE') return 'profile.error.photo';
  return 'state.error';
}
