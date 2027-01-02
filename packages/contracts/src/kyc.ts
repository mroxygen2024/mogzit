// Identity verification (KYC-01 to KYC-09).
import { z } from 'zod';
import type { VerificationStatus } from './states.js';

/** Bump when the consent notice text changes. */
export const KYC_NOTICE_VERSION = '2027-01';
export const KYC_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const KYC_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const KYC_SIDES = ['front', 'back'] as const;
export type KycSide = (typeof KYC_SIDES)[number];
export type KycImageProblem = 'type' | 'small' | 'blurry' | 'dark' | 'bright';

export const kycConsentSchema = z.strictObject({
  consent: z.literal(true),
  noticeVersion: z.literal(KYC_NOTICE_VERSION),
});

export const kycDecisionSchema = z
  .strictObject({
    decision: z.enum(['approve', 'reject']),
    reason: z.string().trim().min(5).max(500),
    /** The reviewer read the date of birth on the document and the person is 18 or older. */
    adultConfirmed: z.boolean().default(false),
  })
  .refine((v) => v.decision === 'reject' || v.adultConfirmed, {
    path: ['adultConfirmed'],
    message: 'Confirm adult eligibility to approve',
  });
export type KycDecision = z.input<typeof kycDecisionSchema>;

export interface VerificationResponse {
  status: VerificationStatus;
  /** The open or most recent attempt. */
  sessionId: string | null;
  uploaded: { front: boolean; back: boolean; selfie: boolean };
  /** Shown to the owner after a rejection. */
  rejectionReason: string | null;
  /** True when liveness and face match come from the development mock. */
  simulated: boolean;
}

export interface KycQueueItem {
  id: string;
  name: string;
  role: string;
  submittedAt: string;
}

export interface KycReviewDetail extends KycQueueItem {
  simulated: boolean;
  checks: { type: 'LIVENESS' | 'FACE_MATCH'; outcome: string }[];
  images: { front: string; back: string; selfie: string };
}
