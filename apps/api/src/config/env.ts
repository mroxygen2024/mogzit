import { z } from 'zod';

const secret = z
  .string()
  .min(32, 'must be at least 32 characters')
  .refine((v) => !v.startsWith('REPLACE'), 'replace the placeholder value');

// An empty line in .env means "not set".
const optional = z
  .string()
  .optional()
  .transform((v) => v || undefined);

const WHATSAPP_REQUIRED = [
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_TEMPLATE_NAME',
] as const;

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
    // Encrypts identity images at rest. Changing it makes stored images unreadable.
    KYC_ENCRYPTION_KEY: secret,
    PII_KEY_REFERENCE: z
      .string()
      .min(1)
      .refine((v) => !v.startsWith('REPLACE'), 'replace the placeholder value'),
    // Add a real provider value here only once its contract and authorization are confirmed.
    IDENTITY_PROVIDER: z.enum(['mock']),
    LIVENESS_PROVIDER: z.enum(['mock']),
    PAYMENT_VERIFIER: z.enum(['mock']),
    OTP_PROVIDER: z.enum(['mock', 'whatsapp']),
    WHATSAPP_ACCESS_TOKEN: optional,
    WHATSAPP_PHONE_NUMBER_ID: optional.pipe(
      z.string().regex(/^\d+$/, 'must be the numeric ID').optional(),
    ),
    WHATSAPP_TEMPLATE_NAME: optional,
    WHATSAPP_TEMPLATE_LANGUAGE: optional.transform((v) => v ?? 'en'),
    WHATSAPP_API_VERSION: optional
      .transform((v) => v ?? 'v27.0')
      .pipe(z.string().regex(/^v\d+\.\d+$/, 'must look like v27.0')),
    STORAGE_DRIVER: z.enum(['local_private', 'memory']),
  })
  .superRefine((env, ctx) => {
    if (env.OTP_PROVIDER === 'whatsapp') {
      for (const key of WHATSAPP_REQUIRED) {
        if (!env[key] || env[key].startsWith('REPLACE')) {
          ctx.addIssue({ code: 'custom', path: [key], message: 'required for WhatsApp delivery' });
        }
      }
    }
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
