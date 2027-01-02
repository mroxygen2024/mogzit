import type {
  DashboardActivity,
  FamilyDashboardResponse,
  NotificationItem,
} from '@mogzit/contracts';
import { verificationStatusReader } from '../kyc/index.js';
import type { ModuleDeps } from '../module.js';
import { familyProfileService } from '../profiles/index.js';
import { recommendedCaregivers, shortName } from './caregivers.js';

const PREVIEW = 3;
const ACTIVITY = 5;

/** Every query is limited to the given family's own records, apart from public caregivers. */
export function familyDashboardService({
  env,
  db,
  adapters,
}: Pick<ModuleDeps, 'env' | 'db' | 'adapters'>) {
  const profiles = familyProfileService({ db, storage: adapters.storage });
  const verificationOf = verificationStatusReader({ env, db });
  const caregiversFor = recommendedCaregivers({ env, db });

  async function jobsOf(familyId: string): Promise<FamilyDashboardResponse['jobs']> {
    const where = { familyId, status: 'OPEN' as const, endAt: { gt: new Date() } };
    const [total, rows] = await Promise.all([
      db.job.count({ where }),
      db.job.findMany({
        where,
        orderBy: { startAt: 'asc' },
        take: PREVIEW,
        select: {
          id: true,
          title: true,
          approximateArea: true,
          startAt: true,
          _count: {
            select: {
              application_jobId: { where: { status: { in: ['PENDING', 'SHORTLISTED'] } } },
            },
          },
        },
      }),
    ]);
    return {
      total,
      items: rows.map(({ _count, startAt, ...job }) => ({
        ...job,
        startAt: startAt.toISOString(),
        openApplications: _count.application_jobId,
      })),
    };
  }

  async function bookingsOf(familyId: string): Promise<FamilyDashboardResponse['bookings']> {
    const where = {
      familyId,
      status: { in: ['CONFIRMED' as const, 'IN_PROGRESS' as const] },
      endAt: { gt: new Date() },
    };
    const [total, rows] = await Promise.all([
      db.booking.count({ where }),
      db.booking.findMany({
        where,
        orderBy: { startAt: 'asc' },
        take: PREVIEW,
        select: {
          id: true,
          startAt: true,
          status: true,
          job: { select: { title: true } },
          nanny: { select: { user: { select: { name: true } } } },
        },
      }),
    ]);
    return {
      total,
      items: rows.map((row) => ({
        id: row.id,
        title: row.job.title,
        caregiverName: shortName(row.nanny.user.name),
        startAt: row.startAt.toISOString(),
        status: row.status as 'CONFIRMED' | 'IN_PROGRESS',
      })),
    };
  }

  async function activityOf(userId: string): Promise<DashboardActivity[]> {
    const [notices, submissions] = await Promise.all([
      db.notification.findMany({
        where: { userId, type: 'verification.decision' },
        orderBy: { createdAt: 'desc' },
        take: ACTIVITY,
      }),
      db.verificationSession.findMany({
        where: { userId, submittedAt: { not: null } },
        orderBy: { submittedAt: 'desc' },
        take: ACTIVITY,
        select: { id: true, submittedAt: true },
      }),
    ]);
    const items: DashboardActivity[] = [
      ...notices.map((row) => ({
        id: row.id,
        type: 'verification.decision' as const,
        status: (row.safePayload as { status: NotificationItem['status'] }).status,
        createdAt: row.createdAt.toISOString(),
        read: row.readAt !== null,
      })),
      ...submissions.map((row) => ({
        id: row.id,
        type: 'verification.submitted' as const,
        createdAt: row.submittedAt!.toISOString(),
      })),
    ];
    return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, ACTIVITY);
  }

  return async (userId: string): Promise<FamilyDashboardResponse> => {
    const profile = await profiles.get(userId);
    const [verification, jobs, bookings, caregivers, activity] = await Promise.all([
      verificationOf(userId),
      jobsOf(userId),
      bookingsOf(userId),
      caregiversFor(userId, profile),
      activityOf(userId),
    ]);
    return {
      profile: {
        name: profile.name,
        hasPhoto: profile.hasPhoto,
        onboardingStep: profile.onboardingStep,
        completion: profile.completion,
      },
      verification,
      jobs,
      bookings,
      caregivers,
      activity,
    };
  };
}
