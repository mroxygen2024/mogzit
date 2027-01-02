import {
  REQUIRED_DOCUMENT_TYPES,
  type DashboardCaregiver,
  type FamilyProfileResponse,
} from '@mogzit/contracts';
import type { ModuleDeps } from '../module.js';
import { screeningReader } from '../vetting/index.js';

const SHOWN = 3;
const CANDIDATES = 12;

/** First name and the next initial: enough to recognise, not enough to look someone up. */
export function shortName(name: string) {
  const [first = '', next] = name.trim().split(/\s+/);
  return next ? `${first} ${[...next][0]!.toUpperCase()}.` : first;
}

/** Caregivers in the family's city, its own sub-city first. The screening reader has the last word. */
export function recommendedCaregivers({ env, db }: Pick<ModuleDeps, 'env' | 'db'>) {
  const screeningOf = screeningReader({ env, db });

  return async (
    familyId: string,
    { city, subCity }: Pick<FamilyProfileResponse, 'city' | 'subCity'>,
  ): Promise<DashboardCaregiver[]> => {
    const unexpired = { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] };
    const find = (area: object, take: number) =>
      db.nannyProfile.findMany({
        where: {
          visibility: true,
          available: true,
          ...area,
          user: {
            role: 'nanny',
            status: 'ACTIVE',
            identityClaim_userId: { is: { adultEligible: true, ...unexpired } },
            block_blockerId: { none: { blockedId: familyId } },
            block_blockedId: { none: { blockerId: familyId } },
          },
          AND: REQUIRED_DOCUMENT_TYPES.map((type) => ({
            caregiverCredential_nannyId: { some: { type, status: 'APPROVED', ...unexpired } },
          })),
        },
        orderBy: [{ experienceYears: 'desc' }, { userId: 'asc' }],
        take,
        select: {
          userId: true,
          city: true,
          subCity: true,
          experienceYears: true,
          hourlyRate: true,
          dailyRate: true,
          monthlyRate: true,
          user: { select: { name: true } },
        },
      });

    const inCity = city ? { city } : {};
    const near = city && subCity ? await find({ city, subCity }, CANDIDATES) : [];
    const others =
      near.length < CANDIDATES
        ? await find(
            { ...inCity, userId: { notIn: near.map((row) => row.userId) } },
            CANDIDATES - near.length,
          )
        : [];

    const checked = await Promise.all(
      [...near, ...others].map(async (row) => ({ row, screening: await screeningOf(row.userId) })),
    );
    return checked
      .filter(({ screening }) => screening.eligible)
      .slice(0, SHOWN)
      .map(({ row, screening }) => ({
        id: row.userId,
        displayName: shortName(row.user.name),
        area: [row.subCity, row.city].filter(Boolean).join(', '),
        experienceYears: row.experienceYears,
        hourlyRate: row.hourlyRate?.toString() ?? null,
        dailyRate: row.dailyRate?.toString() ?? null,
        monthlyRate: row.monthlyRate?.toString() ?? null,
        badges: screening.badges,
      }));
  };
}
