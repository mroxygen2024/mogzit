import type { MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';

const IMAGE = ['type', 'small', 'blurry', 'dark', 'bright', 'liveness'];

export function errorKey(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'state.error';
  const problem = error.fieldErrors.image?.[0];
  if (problem && IMAGE.includes(problem)) return `kyc.error.${problem}` as MessageKey;
  if (error.code === 'NETWORK') return 'auth.error.network';
  if (error.code === 'RATE_LIMITED') return 'kyc.error.throttled';
  if (error.code === 'PAYLOAD_TOO_LARGE') return 'kyc.error.large';
  if (error.code === 'DEPENDENCY_UNAVAILABLE') return 'kyc.error.unavailable';
  if (error.code === 'CONFLICT') return 'kyc.error.changed';
  return 'state.error';
}
