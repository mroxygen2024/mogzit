// Synthetic configuration for tests.
export const testEnv = {
  NODE_ENV: 'test',
  APP_ORIGIN: 'http://localhost:5173',
  DATABASE_URL: 'postgresql://u:p@localhost:5432/mogzit_test',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SIGNING_KEY: 'synthetic-test-key-synthetic-test-key',
  PII_DIGEST_KEY: 'synthetic-digest-key-synthetic-digest',
  KYC_ENCRYPTION_KEY: 'synthetic-kyc-key-synthetic-kyc-key-00',
  PII_KEY_REFERENCE: 'test-key',
  IDENTITY_PROVIDER: 'mock',
  LIVENESS_PROVIDER: 'mock',
  PAYMENT_VERIFIER: 'mock',
  OTP_PROVIDER: 'mock',
  STORAGE_DRIVER: 'memory',
};
