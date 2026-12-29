import type { Env } from '../config/env.js';
import { localPrivateStorage } from './local-storage.js';
import {
  memoryStorage,
  mockIdentityProvider,
  mockOtpSender,
  mockPaymentVerifier,
} from './mocks.js';
import type * as ports from './ports.js';

export interface Adapters {
  identity: ports.IdentityProvider;
  liveness: ports.LivenessProvider;
  payments: ports.PaymentVerifier;
  otp: ports.OtpSender;
  storage: ports.PrivateStorage;
}

export function createAdapters(env: Env): Adapters {
  // loadEnv already rejects mocks in production; this guards other construction paths.
  if (env.NODE_ENV === 'production') throw new Error('No production providers are configured');
  return {
    identity: mockIdentityProvider(),
    liveness: mockIdentityProvider(),
    payments: mockPaymentVerifier,
    otp: mockOtpSender(),
    storage: env.STORAGE_DRIVER === 'memory' ? memoryStorage() : localPrivateStorage(),
  };
}
