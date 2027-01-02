import type { Env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { localPrivateStorage } from './local-storage.js';
import {
  memoryStorage,
  mockIdentityProvider,
  mockLivenessProvider,
  mockOtpSender,
  mockPaymentVerifier,
} from './mocks.js';
import type * as ports from './ports.js';
import { whatsAppOtpSender } from './whatsapp.js';

export interface Adapters {
  identity: ports.IdentityProvider;
  liveness: ports.LivenessProvider;
  payments: ports.PaymentVerifier;
  otp: ports.OtpSender;
  storage: ports.PrivateStorage;
}

function createOtpSender(env: Env): ports.OtpSender {
  if (env.OTP_PROVIDER === 'whatsapp') {
    // loadEnv requires these when the provider is selected.
    return whatsAppOtpSender({
      accessToken: env.WHATSAPP_ACCESS_TOKEN!,
      phoneNumberId: env.WHATSAPP_PHONE_NUMBER_ID!,
      templateName: env.WHATSAPP_TEMPLATE_NAME!,
      templateLanguage: env.WHATSAPP_TEMPLATE_LANGUAGE,
      apiVersion: env.WHATSAPP_API_VERSION,
    });
  }
  if (env.NODE_ENV !== 'development') return mockOtpSender();
  return mockOtpSender(({ phone, code }) =>
    logger.info(`DEVELOPMENT MOCK: code for number ending ${phone.slice(-3)} is ${code}`),
  );
}

export function createAdapters(env: Env): Adapters {
  // loadEnv already rejects mocks in production; this guards other construction paths.
  if (env.NODE_ENV === 'production') throw new Error('No production providers are configured');
  return {
    identity: mockIdentityProvider(),
    liveness: mockLivenessProvider(),
    payments: mockPaymentVerifier,
    otp: createOtpSender(env),
    storage: env.STORAGE_DRIVER === 'memory' ? memoryStorage() : localPrivateStorage(),
  };
}
