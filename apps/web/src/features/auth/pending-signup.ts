import type { OtpChallengeResponse } from '@mogzit/contracts';

// Lets a reload resume at the code step. Holds only an opaque ID: no phone or password.
const KEY = 'mogzit.signup';

export interface PendingSignup {
  challengeId: string;
  resendAt: number;
}

export const toPending = (challenge: OtpChallengeResponse): PendingSignup => ({
  challengeId: challenge.challengeId,
  resendAt: Date.now() + challenge.resendAfterSeconds * 1000,
});

export function loadPending(): PendingSignup | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as PendingSignup | null;
  } catch {
    return null;
  }
}

export function savePending(pending: PendingSignup | null) {
  if (pending) sessionStorage.setItem(KEY, JSON.stringify(pending));
  else sessionStorage.removeItem(KEY);
}
