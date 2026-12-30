import type { OtpChallengeResponse } from '@mogzit/contracts';

// Lets a reload resume at the code step. Holds no full phone number or password.
const KEY = 'mogzit.signup';

export interface PendingSignup {
  challengeId: string;
  maskedPhone: string;
  resendAt: number;
}

export const toPending = (challenge: OtpChallengeResponse): PendingSignup => ({
  challengeId: challenge.challengeId,
  maskedPhone: challenge.maskedPhone,
  resendAt: Date.now() + challenge.resendAfterSeconds * 1000,
});

function store(key: string) {
  return {
    load(): PendingSignup | null {
      try {
        return JSON.parse(sessionStorage.getItem(key) ?? 'null') as PendingSignup | null;
      } catch {
        return null;
      }
    },
    save(pending: PendingSignup | null) {
      if (pending) sessionStorage.setItem(key, JSON.stringify(pending));
      else sessionStorage.removeItem(key);
    },
  };
}

export const { load: loadPending, save: savePending } = store(KEY);
/** The same for password recovery. The reset token is never stored. */
export const recoveryPending = store('mogzit.recovery');
