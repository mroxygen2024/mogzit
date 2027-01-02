// Caregiver credentials and screening (VET-01 to VET-04). Separate from identity verification.
import { z } from 'zod';
import { paginationQuerySchema } from './http.js';
import { publicText } from './nanny.js';
import type { VerificationStatus } from './states.js';

export const DOCUMENT_TYPES = ['POLICE_CLEARANCE', 'CHILDCARE', 'FIRST_AID', 'CPR'] as const;
export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const REQUIRED_DOCUMENT_TYPES: readonly DocumentType[] = ['POLICE_CLEARANCE'];
export type CredentialType = DocumentType | 'REFERENCE';

export const CREDENTIAL_MAX_BYTES = 10 * 1024 * 1024;
export const CREDENTIAL_FILE_TYPES = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;
export const MAX_REFERENCES = 5;
export const MAX_EXPERIENCES = 10;

export const CREDENTIAL_STATUSES = [
  'SUBMITTED',
  'APPROVED',
  'RESUBMISSION_REQUIRED',
  'REJECTED',
  'EXPIRED',
  'REVOKED',
] as const;
export type CredentialStatus = (typeof CREDENTIAL_STATUSES)[number];

const required = (max: number) => publicText(max).min(2, 'Required');
const month = z.string().regex(/^(19|20)\d\d-(0[1-9]|1[0-2])$/, 'Use a month and year');

export const referenceSchema = z.strictObject({
  name: required(80),
  relationship: required(80),
  /** Private: only a credential reviewer ever reads it back. */
  contact: z
    .string()
    .trim()
    .max(120, 'Too long')
    .refine(
      (v) => /^\+?[\d\s().-]{7,20}$/.test(v) || z.email().safeParse(v).success,
      'Enter a phone number or email address',
    ),
  consent: z.literal(true, 'Confirm they agreed to be contacted'),
});
export type ReferenceInput = z.input<typeof referenceSchema>;

export const experienceSchema = z
  .strictObject({
    title: required(80),
    place: required(80),
    startMonth: month,
    /** Null while still doing this work. */
    endMonth: month.nullable(),
    duties: publicText(500),
  })
  .refine((v) => !v.endMonth || v.endMonth >= v.startMonth, {
    path: ['endMonth'],
    message: 'Must not be before the start',
  });
export type ExperienceInput = z.input<typeof experienceSchema>;

export const credentialQueueQuerySchema = paginationQuerySchema.extend({
  status: z.enum(CREDENTIAL_STATUSES).default('SUBMITTED'),
  type: z.enum([...DOCUMENT_TYPES, 'REFERENCE']).optional(),
  q: z.string().trim().max(100).optional(),
});

export const credentialDecisionSchema = z
  .strictObject({
    decision: z.enum(['approve', 'reject', 'resubmit', 'revoke']),
    reason: z.string().trim().min(5).max(500),
    issuer: z.string().trim().max(120).optional(),
    /** Last valid day as printed on the document; null when it shows none. */
    expiresOn: z.iso.date().nullable().optional(),
    /** The reviewer examined the document, or contacted the referee. */
    checked: z.boolean().default(false),
  })
  .refine((v) => v.decision !== 'approve' || v.checked, {
    path: ['checked'],
    message: 'Confirm what you checked to approve',
  });
export type CredentialDecision = z.input<typeof credentialDecisionSchema>;

/** A reviewed, unexpired credential. Carries no issuer, document or referee details. */
export interface CredentialBadge {
  type: CredentialType;
  expiresAt: string | null;
}

export interface Credential {
  id: string;
  type: CredentialType;
  status: CredentialStatus;
  submittedAt: string;
  expiresAt: string | null;
  /** Shown to the owner when a decision was not an approval. */
  reason: string | null;
  contentType: string | null;
  /** Set for references only. The contact is never returned to the owner. */
  reference: { name: string; relationship: string } | null;
}

export interface Experience {
  id: string;
  title: string;
  place: string;
  startMonth: string;
  endMonth: string | null;
  duties: string;
}

export interface Screening {
  identityVerified: boolean;
  /** Every required document is approved and unexpired. */
  screeningApproved: boolean;
  /** Both of the above: may be listed and, later, booked. */
  eligible: boolean;
  badges: CredentialBadge[];
}

export interface CredentialOverview {
  screening: Screening;
  credentials: Credential[];
  experiences: Experience[];
}

export interface CredentialQueueItem {
  id: string;
  name: string;
  type: CredentialType;
  status: CredentialStatus;
  submittedAt: string;
  decidedAt: string | null;
}

export interface CredentialQueueMeta {
  nextCursor: string | null;
}

export interface CredentialReviewDetail extends CredentialQueueItem {
  identity: VerificationStatus;
  issuer: string | null;
  expiresAt: string | null;
  reason: string | null;
  /** Null for a reference. */
  document: string | null;
  reference: { name: string; relationship: string; contact: string } | null;
  experiences: Experience[];
  audit: { id: string; action: string; reviewer: string | null; at: string }[];
}
