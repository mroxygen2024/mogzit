// Family dashboard: a read-only summary for the signed-in family. Each domain owns its own data.
import type { CredentialBadge } from './credentials.js';
import type { FamilyProfileResponse } from './family.js';
import type { NotificationItem } from './notifications.js';
import type { BookingStatus, VerificationStatus } from './states.js';

export interface DashboardJob {
  id: string;
  title: string;
  approximateArea: string;
  startAt: string;
  /** Applications still waiting for the family's answer. */
  openApplications: number;
}

export interface DashboardBooking {
  id: string;
  title: string;
  caregiverName: string;
  startAt: string;
  status: Extract<BookingStatus, 'CONFIRMED' | 'IN_PROGRESS'>;
}

/** An eligible, visible caregiver. Carries a shortened name and no contact or photo details. */
export interface DashboardCaregiver {
  id: string;
  displayName: string;
  area: string;
  experienceYears: number;
  hourlyRate: string | null;
  dailyRate: string | null;
  monthlyRate: string | null;
  badges: CredentialBadge[];
}

export type DashboardActivity =
  | (NotificationItem & { read: boolean })
  | { id: string; type: 'verification.submitted'; createdAt: string };

export interface FamilyDashboardResponse {
  profile: Pick<FamilyProfileResponse, 'name' | 'hasPhoto' | 'onboardingStep' | 'completion'>;
  verification: VerificationStatus;
  /** The next few items, with the full count. */
  jobs: { total: number; items: DashboardJob[] };
  bookings: { total: number; items: DashboardBooking[] };
  caregivers: DashboardCaregiver[];
  activity: DashboardActivity[];
}
