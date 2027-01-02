import type { CredentialStatus, CredentialType } from '@mogzit/contracts';
import type { MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';

export const typeKey = (type: CredentialType) => `credential.type.${type}` as MessageKey;

export const CREDENTIAL_STATUS: Record<
  CredentialStatus,
  { tone: 'success' | 'pending' | 'danger' | 'neutral'; label: MessageKey }
> = {
  SUBMITTED: { tone: 'pending', label: 'credential.status.SUBMITTED' },
  APPROVED: { tone: 'success', label: 'credential.status.APPROVED' },
  RESUBMISSION_REQUIRED: { tone: 'danger', label: 'credential.status.RESUBMISSION_REQUIRED' },
  REJECTED: { tone: 'danger', label: 'credential.status.REJECTED' },
  EXPIRED: { tone: 'danger', label: 'credential.status.EXPIRED' },
  REVOKED: { tone: 'danger', label: 'credential.status.REVOKED' },
};

export function credentialErrorKey(error: unknown): MessageKey {
  if (!(error instanceof ApiError)) return 'state.error';
  const problem = error.fieldErrors.file?.[0];
  if (problem && ['type', 'small', 'unsafe'].includes(problem)) {
    return `credential.error.${problem}` as MessageKey;
  }
  if (error.code === 'NETWORK') return 'auth.error.network';
  if (error.code === 'RATE_LIMITED') return 'kyc.error.throttled';
  if (error.code === 'PAYLOAD_TOO_LARGE') return 'credential.error.large';
  if (error.code === 'CONFLICT' || error.code === 'NOT_FOUND') return 'credential.error.changed';
  if (error.code === 'VALIDATION_FAILED') return 'credential.error.check';
  return 'state.error';
}
