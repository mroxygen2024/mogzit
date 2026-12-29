import { z } from 'zod';

const secret = z
  .string()
  .min(32, 'must be at least 32 characters')
  .refine((v) => !v.startsWith('REPLACE'), 'replace the placeholder value');

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    APP_ORIGIN: z.url(),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    REDIS_URL: z.url({ protocol: /^rediss?$/ }),
    JWT_SIGNING_KEY: secret,
    // Keyed digest for phone lookup and OTP codes. Changing it orphans existing accounts.
    PII_DIGEST_KEY: secret,
    PII_KEY_REFERENCE: z
      .string()
      .min(1)
      .refine((v) => !v.startsWith('REPLACE'), 'replace the placeholder value'),
    // Add a real provider value here only once its contract and authorization are confirmed.
    IDENTITY_PROVIDER: z.enum(['mock']),
    LIVENESS_PROVIDER: z.enum(['mock']),
    PAYMENT_VERIFIER: z.enum(['mock']),
    OTP_PROVIDER: z.enum(['mock']),
    STORAGE_DRIVER: z.enum(['local_private', 'memory']),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV !== 'production') return;
    for (const key of [
      'IDENTITY_PROVIDER',
      'LIVENESS_PROVIDER',
      'PAYMENT_VERIFIER',
      'OTP_PROVIDER',
    ] as const) {
      if (env[key] === 'mock') {
        ctx.addIssue({ code: 'custom', path: [key], message: 'mock is forbidden in production' });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Fails fast. Error text names variables only, never their values. */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
  throw new Error(`Invalid environment:\n${problems.join('\n')}`);
}
