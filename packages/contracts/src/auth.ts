import { z } from 'zod';

export const USER_ROLES = ['family', 'nanny', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ADMIN_PERMISSIONS = [
  'kyc:review',
  'credentials:review',
  'payment:review',
  'reports:manage',
  'users:suspend',
  'roles:manage',
  'audit:read',
] as const;
export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number];

// Registration and phone verification (AUTH-01, AUTH-02).
export const SELF_SERVICE_ROLES = ['family', 'nanny'] as const;
export const PASSWORD_MIN_LENGTH = 12;
export const OTP_LENGTH = 6;
/** Notice versions recorded with consent. Bump when the published text changes. */
export const CONSENT_NOTICES = { terms: 'draft-1', privacy: 'draft-1' } as const;

/** Ethiopian mobile numbers in local or international form, stored as +251XXXXXXXXX. */
export const phoneSchema = z
  .string()
  .transform((v) => v.replace(/[\s()-]/g, ''))
  .pipe(z.string().regex(/^(?:\+?251|0)?[79]\d{8}$/, 'Enter an Ethiopian mobile number'))
  .transform((v) => `+251${v.slice(-9)}`);

export const registerSchema = z.strictObject({
  role: z.enum(SELF_SERVICE_ROLES, 'Choose family or nanny'),
  name: z.string().trim().min(2, 'Enter your name').max(80, 'Name is too long'),
  phone: phoneSchema,
  password: z
    .string()
    .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
    // bcrypt ignores everything after 72 bytes.
    .refine((v) => new TextEncoder().encode(v).length <= 72, 'Password is too long'),
  acceptTerms: z.boolean().refine((v) => v, 'Accept the terms and privacy notice'),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const otpSendSchema = z.strictObject({ challengeId: z.uuid() });
export const otpVerifySchema = z.strictObject({
  challengeId: z.uuid(),
  code: z.string().regex(new RegExp(`^\\d{${OTP_LENGTH}}$`), 'Enter the 6-digit code'),
});
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;

export interface OtpChallengeResponse {
  challengeId: string;
  maskedPhone: string;
  expiresInSeconds: number;
  resendAfterSeconds: number;
}
