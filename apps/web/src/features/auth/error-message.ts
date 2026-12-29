import type { MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';

/** Maps API failures to translated copy (UX-03). */
export function errorKey(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'state.error';
  if (error.code === 'NETWORK') return 'auth.error.network';
  if (error.code === 'RATE_LIMITED') return 'auth.error.throttled';
  if (error.code === 'NOT_FOUND') return 'auth.error.expired';
  return 'state.error';
}
