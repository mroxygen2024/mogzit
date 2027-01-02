// Identity verification (KYC-01 to KYC-09).
import { z } from 'zod';
import { paginationQuerySchema } from './http.js';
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

/** Submissions a reviewer can see: waiting, and already decided. Drafts stay private. */
export const KYC_REVIEW_STATUSES = [
  'UNDER_REVIEW',
  'RETRY_REQUIRED',
  'REJECTED',
  'VERIFIED',
] as const;
export type KycReviewStatus = (typeof KYC_REVIEW_STATUSES)[number];

export const kycQueueQuerySchema = paginationQuerySchema.extend({
  status: z.enum(KYC_REVIEW_STATUSES).default('UNDER_REVIEW'),
  role: z.enum(['family', 'nanny']).optional(),
  q: z.string().trim().max(100).optional(),
});
export type KycQueueQuery = z.infer<typeof kycQueueQuerySchema>;

export const kycDecisionSchema = z
  .strictObject({
    decision: z.enum(['approve', 'reject', 'resubmit']),
    reason: z.string().trim().min(5).max(500),
    /** The reviewer read the date of birth on the document and the person is 18 or older. */
    adultConfirmed: z.boolean().default(false),
  })
  .refine((v) => v.decision !== 'approve' || v.adultConfirmed, {
    path: ['adultConfirmed'],
    message: 'Confirm adult eligibility to approve',
  });
export type KycDecision = z.input<typeof kycDecisionSchema>;

export interface VerificationResponse {
  status: VerificationStatus;
  /** The open or most recent attempt. */
  sessionId: string | null;
  uploaded: { front: boolean; back: boolean; selfie: boolean };
  /** Shown to the owner after a rejection or a resubmission request. */
  rejectionReason: string | null;
  /** True when liveness and face match come from the development mock. */
  simulated: boolean;
}

export interface KycQueueItem {
  id: string;
  name: string;
  role: string;
  status: KycReviewStatus;
  submittedAt: string;
  decidedAt: string | null;
}

export interface KycQueueMeta {
  nextCursor: string | null;
  counts: Record<KycReviewStatus, number>;
}

/** Why approval is impossible. The API enforces each of these. */
export type KycApprovalBlocker = 'self' | 'checks' | 'mock' | 'changed';

export interface KycReviewDetail extends KycQueueItem {
  simulated: boolean;
  approvalBlocker: KycApprovalBlocker | null;
  checks: { type: 'LIVENESS' | 'FACE_MATCH'; outcome: string; checkedAt: string }[];
  /** Null once decided: the evidence is deleted (SRS 10.3). */
  images: { front: string | null; back: string | null; selfie: string | null } | null;
  decisionReason: string | null;
  /** Every submitted attempt of this account, newest first. */
  history: {
    id: string;
    status: KycReviewStatus;
    submittedAt: string;
    decidedAt: string | null;
    reason: string | null;
  }[];
  /** Reviewer actions on this submission, newest first. */
  audit: { id: string; action: string; reviewer: string | null; at: string }[];
}
