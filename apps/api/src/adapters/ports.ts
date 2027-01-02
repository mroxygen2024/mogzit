// Provisional ports. Real provider payloads stay abstract until contracts are approved (SRS 7.1).
export type Environment = 'mock' | 'sandbox' | 'production';

export interface IdentityProvider {
  startSession(input: { userId: string }): Promise<{ providerSessionRef: string; expiresAt: Date }>;
  getResult(providerSessionRef: string): Promise<{
    outcome: 'passed' | 'failed' | 'uncertain' | 'unavailable';
    environment: Environment;
  }>;
}

type CheckOutcome = 'passed' | 'failed' | 'uncertain';

/**
 * Liveness and face match in one provider-bound session (KYC-03, KYC-04). A real adapter runs
 * the provider's own capture and reads the signed result server-side; never trust the client.
 */
export interface LivenessProvider {
  readonly name: string;
  readonly environment: Environment;
  startSession(input: { userId: string }): Promise<{ providerSessionRef: string; expiresAt: Date }>;
  getResult(input: {
    providerSessionRef: string;
    selfie: Uint8Array;
    portraitDocument: Uint8Array;
  }): Promise<{
    liveness: CheckOutcome | 'unavailable';
    faceMatch: CheckOutcome | 'unavailable';
  }>;
}

export interface PaymentVerifier {
  /** Read-only. Mogzit never initiates or moves money. */
  verify(input: { reference: string; amount: string; currency: 'ETB' }): Promise<{
    outcome: 'matched' | 'mismatch' | 'unverifiable' | 'unavailable';
    environment: Environment;
  }>;
}

export interface OtpSender {
  send(input: { phone: string; code: string }): Promise<void>;
}

export interface PrivateStorage {
  put(data: Uint8Array): Promise<{ key: string }>;
  get(key: string): Promise<Uint8Array>;
  delete(key: string): Promise<void>;
}
