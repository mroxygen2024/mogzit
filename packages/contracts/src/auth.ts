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

/** Rules for a password being set, at registration or recovery. */
export const newPasswordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  // bcrypt ignores everything after 72 bytes.
  .refine((v) => new TextEncoder().encode(v).length <= 72, 'Password is too long');

export const registerSchema = z.strictObject({
  role: z.enum(SELF_SERVICE_ROLES, 'Choose family or nanny'),
  name: z.string().trim().min(2, 'Enter your name').max(80, 'Name is too long'),
  phone: phoneSchema,
  password: newPasswordSchema,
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

// Sign-in and sessions (AUTH-03).
export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
/** Absolute session lifetime: rotating a refresh token does not extend it. */
export const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export const loginSchema = z.strictObject({
  phone: phoneSchema,
  // Only bounded here: password rules apply when a password is set.
  password: z.string().min(1, 'Enter your password').max(200, 'Password is too long'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export interface SessionUser {
  id: string;
  name: string;
  role: UserRole;
}

/** The refresh token is never part of a body: it travels in an HttpOnly cookie. */
export interface SessionResponse {
  accessToken: string;
  expiresInSeconds: number;
  user: SessionUser;
}

export type LoginResponse =
  | ({ status: 'authenticated' } & SessionResponse)
  | { status: 'verification_required'; challenge: OtpChallengeResponse };

// Password recovery (AUTH-04).
export const RESET_TOKEN_TTL_SECONDS = 10 * 60;

export const forgotPasswordSchema = z.strictObject({ phone: phoneSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .strictObject({
    resetToken: z.string().min(1).max(100),
    password: newPasswordSchema,
    confirmPassword: z.string().min(1, 'Enter the password again'),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ['confirmPassword'],
    message: 'The passwords do not match',
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

/** Proof that the code was verified. Single use; the client keeps it in memory only. */
export interface ResetAuthorization {
  resetToken: string;
  expiresInSeconds: number;
}
