import { randomUUID } from 'node:crypto';
import type {
  IdentityProvider,
  LivenessProvider,
  OtpSender,
  PaymentVerifier,
  PrivateStorage,
} from './ports.js';

// Synthetic outcomes only. Every result is labeled "mock" so it can never earn a real badge.

export function mockIdentityProvider(): IdentityProvider {
  const sessions = new Map<string, Date>();
  return {
    async startSession() {
      const providerSessionRef = `mock-${randomUUID()}`;
      const expiresAt = new Date(Date.now() + 10 * 60_000);
      sessions.set(providerSessionRef, expiresAt);
      return { providerSessionRef, expiresAt };
    },
    async getResult(ref) {
      const expiresAt = sessions.get(ref);
      const outcome = expiresAt && expiresAt.getTime() > Date.now() ? 'passed' : 'failed';
      return { outcome, environment: 'mock' };
    },
  };
}

/**
 * DEVELOPMENT ONLY. Performs no liveness detection and no face comparison: every unexpired
 * session "passes", so the flow can be exercised without a biometric provider.
 */
export function mockLivenessProvider(): LivenessProvider {
  const sessions = mockIdentityProvider();
  return {
    name: 'mock',
    environment: 'mock',
    startSession: (input) => sessions.startSession(input),
    async getResult({ providerSessionRef }) {
      const { outcome } = await sessions.getResult(providerSessionRef);
      const result = outcome === 'passed' ? 'passed' : 'failed';
      return { liveness: result, faceMatch: result };
    },
  };
}

/** References starting SYNTHETIC-OK match; SYNTHETIC-BAD mismatch; anything else is unverifiable. */
export const mockPaymentVerifier: PaymentVerifier = {
  async verify({ reference }) {
    const outcome = reference.startsWith('SYNTHETIC-OK')
      ? 'matched'
      : reference.startsWith('SYNTHETIC-BAD')
        ? 'mismatch'
        : 'unverifiable';
    return { outcome, environment: 'mock' };
  },
};

/**
 * Keeps codes in memory. `reveal` is for local development only, where there is no other way
 * to read a code; createAdapters passes it in no other environment.
 */
export function mockOtpSender(
  reveal?: (input: { phone: string; code: string }) => void,
): OtpSender & { lastCode(phone: string): string | undefined } {
  const sent = new Map<string, string>();
  return {
    async send({ phone, code }) {
      sent.set(phone, code);
      reveal?.({ phone, code });
    },
    lastCode: (phone) => sent.get(phone),
  };
}

export function memoryStorage(): PrivateStorage {
  const objects = new Map<string, Uint8Array>();
  return {
    async put(data) {
      const key = randomUUID();
      objects.set(key, data);
      return { key };
    },
    async get(key) {
      const data = objects.get(key);
      if (!data) throw new Error('object not found');
      return data;
    },
    async delete(key) {
      objects.delete(key);
    },
  };
}
