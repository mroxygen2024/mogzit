// SRS section 6 state machines. Services must reject transitions not listed here.
type Machine<S extends string> = Readonly<Record<S, readonly S[]>>;

export type VerificationStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'VERIFIED'
  | 'REVIEW_REQUIRED'
  | 'RETRY_REQUIRED'
  | 'UNAVAILABLE'
  | 'REJECTED'
  | 'EXPIRED'
  | 'REVOKED';

export const verificationTransitions: Machine<VerificationStatus> = {
  NOT_STARTED: ['IN_PROGRESS'],
  IN_PROGRESS: ['VERIFIED', 'REVIEW_REQUIRED', 'RETRY_REQUIRED', 'UNAVAILABLE'],
  REVIEW_REQUIRED: ['RETRY_REQUIRED', 'REJECTED', 'VERIFIED'],
  RETRY_REQUIRED: ['IN_PROGRESS'],
  UNAVAILABLE: ['IN_PROGRESS'],
  VERIFIED: ['EXPIRED', 'REVOKED'],
  EXPIRED: ['IN_PROGRESS'],
  REJECTED: [],
  REVOKED: [],
};

export type JobStatus = 'DRAFT' | 'OPEN' | 'BOOKED' | 'COMPLETED' | 'CLOSED' | 'CANCELED';

export const jobTransitions: Machine<JobStatus> = {
  DRAFT: ['OPEN', 'CLOSED', 'CANCELED'],
  OPEN: ['BOOKED', 'CLOSED', 'CANCELED'],
  BOOKED: ['COMPLETED', 'CANCELED'],
  COMPLETED: [],
  CLOSED: [],
  CANCELED: [],
};

export type ApplicationStatus = 'PENDING' | 'SHORTLISTED' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN';

export const applicationTransitions: Machine<ApplicationStatus> = {
  PENDING: ['SHORTLISTED', 'REJECTED', 'WITHDRAWN'],
  SHORTLISTED: ['ACCEPTED', 'REJECTED', 'WITHDRAWN'],
  ACCEPTED: [],
  REJECTED: [],
  WITHDRAWN: [],
};

export type BookingStatus =
  'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETION_PENDING' | 'COMPLETED' | 'CANCELED' | 'DISPUTED';

export const bookingTransitions: Machine<BookingStatus> = {
  CONFIRMED: ['IN_PROGRESS', 'CANCELED'],
  IN_PROGRESS: ['COMPLETION_PENDING', 'CANCELED'],
  COMPLETION_PENDING: ['COMPLETED', 'DISPUTED'],
  DISPUTED: ['COMPLETED', 'CANCELED'],
  COMPLETED: [],
  CANCELED: [],
};

export type PaymentStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'PROVIDER_VERIFIED'
  | 'EVIDENCE_ACCEPTED'
  | 'REJECTED'
  | 'UNVERIFIABLE'
  | 'REVOKED';

export const paymentTransitions: Machine<PaymentStatus> = {
  SUBMITTED: ['UNDER_REVIEW'],
  UNDER_REVIEW: ['PROVIDER_VERIFIED', 'EVIDENCE_ACCEPTED', 'REJECTED', 'UNVERIFIABLE'],
  UNVERIFIABLE: ['UNDER_REVIEW'],
  EVIDENCE_ACCEPTED: ['UNDER_REVIEW'],
  PROVIDER_VERIFIED: ['REVOKED'],
  REJECTED: [],
  REVOKED: [],
};

export function canTransition<S extends string>(machine: Machine<S>, from: S, to: S): boolean {
  return machine[from].includes(to);
}
