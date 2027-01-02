import { adminModule } from './admin/index.js';
import { applicationsModule } from './applications/index.js';
import { authModule } from './auth/index.js';
import { bookingsModule } from './bookings/index.js';
import { dashboardModule } from './dashboard/index.js';
import { discoveryModule } from './discovery/index.js';
import { healthModule } from './health/index.js';
import { jobsModule } from './jobs/index.js';
import { kycModule } from './kyc/index.js';
import { messagingModule } from './messaging/index.js';
import { notificationsModule } from './notifications/index.js';
import { paymentsModule } from './payments/index.js';
import { privacyModule } from './privacy/index.js';
import { profilesModule } from './profiles/index.js';
import { reviewsModule } from './reviews/index.js';
import { safetyModule } from './safety/index.js';
import { vettingModule } from './vetting/index.js';
import type { ApiModule } from './module.js';

export const modules: ApiModule[] = [
  healthModule,
  authModule,
  profilesModule,
  kycModule,
  vettingModule,
  discoveryModule,
  dashboardModule,
  jobsModule,
  applicationsModule,
  bookingsModule,
  messagingModule,
  paymentsModule,
  notificationsModule,
  reviewsModule,
  safetyModule,
  adminModule,
  privacyModule,
];
