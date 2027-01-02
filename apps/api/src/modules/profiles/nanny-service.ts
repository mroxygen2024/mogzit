import {
  ADDIS_SUB_CITIES,
  PROFILE_STEPS,
  type AvailabilityInput,
  type nannyProfilePatchSchema,
  type NannyProfileResponse,
  type ProfileStep,
  type Screening,
  type VerificationStatus,
} from '@mogzit/contracts';
import type { z } from 'zod';
import type { PrivateStorage } from '../../adapters/ports.js';
import type { Db } from '../../config/db.js';
import { AppError } from '../../middleware/errors.js';
import { cleanPhoto } from './avatar.js';

type Patch = z.output<typeof nannyProfilePatchSchema>;

const invalid = (field: string, message: string) =>
  new AppError('VALIDATION_FAILED', 'Check the highlighted fields', { [field]: [message] });

export function completionOf(
  profile: Omit<NannyProfileResponse, 'completion' | 'verification' | 'badges' | 'eligible'>,
): NannyProfileResponse['completion'] {
  const checks: Record<ProfileStep, boolean[]> = {
    about: [profile.hasPhoto, profile.name !== '', profile.bio !== ''],
    location: [!!profile.city, profile.subCity !== '', profile.serviceLocations.length > 0],
    experience: [profile.skills.length > 0, profile.languages.length > 0],
    services: [
      profile.ageGroups.length > 0,
      profile.serviceTypes.length > 0,
      profile.employmentTypes.length > 0,
    ],
    rates: [!!(profile.hourlyRate || profile.dailyRate || profile.monthlyRate)],
    availability: [profile.slots.length > 0],
  };
  const all = Object.values(checks).flat();
  return {
    percent: Math.round((all.filter(Boolean).length / all.length) * 100),
    completedSteps: PROFILE_STEPS.filter((step) => checks[step].every(Boolean)),
  };
}

/** PROF-02 to PROF-04. Every method acts on the signed-in nanny's own records only. */
export function nannyProfileService(
  db: Db,
  storage: PrivateStorage,
  verificationOf: (userId: string) => Promise<VerificationStatus>,
  screeningOf: (userId: string) => Promise<Screening>,
) {
  async function get(userId: string): Promise<NannyProfileResponse> {
    const [user, verification, screening] = await Promise.all([
      db.user.findUniqueOrThrow({
        where: { id: userId },
        // Only what the profile shows: never the phone, email or password columns.
        select: {
          name: true,
          nannyProfile_userId: {
            include: {
              nannySkill_nannyId: true,
              nannyLanguage_nannyId: true,
              nannyAgeGroup_nannyId: true,
              availabilitySlot_nannyId: { orderBy: [{ weekday: 'asc' }, { startLocal: 'asc' }] },
            },
          },
        },
      }),
      // Read-only here: the KYC module owns verification state (PROF-03).
      verificationOf(userId),
      // Likewise the vetting module owns credentials (VET-03).
      screeningOf(userId),
    ]);
    const row = user.nannyProfile_userId;
    const profile = {
      name: user.name,
      bio: row?.bio ?? '',
      hasPhoto: !!row?.avatarKey,
      city: row?.city ?? null,
      subCity: row?.subCity ?? '',
      serviceLocations: row?.serviceLocations ?? [],
      experienceYears: row?.experienceYears ?? 0,
      maxChildren: row?.maxChildren ?? 1,
      skills: row?.nannySkill_nannyId.map((s) => s.value) ?? [],
      languages: row?.nannyLanguage_nannyId.map((l) => l.value) ?? [],
      ageGroups: row?.nannyAgeGroup_nannyId.map((a) => a.value) ?? [],
      serviceTypes: row?.serviceTypes ?? [],
      employmentTypes: row?.employmentTypes ?? [],
      hourlyRate: row?.hourlyRate?.toString() ?? null,
      dailyRate: row?.dailyRate?.toString() ?? null,
      monthlyRate: row?.monthlyRate?.toString() ?? null,
      available: row?.available ?? false,
      slots:
        row?.availabilitySlot_nannyId.map((s) => ({
          weekday: s.weekday,
          start: s.startLocal,
          end: s.endLocal,
        })) ?? [],
      // The stored choice only counts while screening is valid, so a lapse hides the profile.
      visibility: (row?.visibility ?? false) && screening.eligible,
    };
    return {
      ...profile,
      verification,
      badges: screening.badges,
      eligible: screening.eligible,
      completion: completionOf(profile),
    };
  }

  const ensure = (userId: string) =>
    db.nannyProfile.upsert({ where: { userId }, create: { userId }, update: {} });

  async function update(userId: string, patch: Patch) {
    const { name, skills, languages, ageGroups, ...fields } = patch;
    const current = await get(userId);
    const verified = current.verification === 'VERIFIED';

    if (name !== undefined && name !== current.name && verified) {
      throw new AppError('CONFLICT', 'A verified name cannot be changed here');
    }
    if (fields.visibility && !verified) {
      throw new AppError('FORBIDDEN', 'Verify your identity before showing your profile');
    }
    if (fields.visibility && !current.eligible) {
      throw new AppError('FORBIDDEN', 'An approved police clearance is needed first');
    }
    const city = fields.city ?? current.city;
    const subCity = fields.subCity ?? current.subCity;
    if (city === 'Addis Ababa' && subCity && !ADDIS_SUB_CITIES.some((s) => s === subCity)) {
      throw invalid('subCity', 'Choose a sub-city');
    }

    await ensure(userId);
    const rows = (values: string[]) => values.map((value) => ({ nannyId: userId, value }));
    await db.$transaction([
      db.nannyProfile.update({
        where: { userId },
        data: {
          ...fields,
          // The single area column is what discovery indexes.
          approximateArea: [subCity, city].filter(Boolean).join(', ') || null,
        },
      }),
      ...(name === undefined ? [] : [db.user.update({ where: { id: userId }, data: { name } })]),
      ...(skills
        ? [
            db.nannySkill.deleteMany({ where: { nannyId: userId } }),
            db.nannySkill.createMany({ data: rows(skills) }),
          ]
        : []),
      ...(languages
        ? [
            db.nannyLanguage.deleteMany({ where: { nannyId: userId } }),
            db.nannyLanguage.createMany({ data: rows(languages) }),
          ]
        : []),
      ...(ageGroups
        ? [
            db.nannyAgeGroup.deleteMany({ where: { nannyId: userId } }),
            db.nannyAgeGroup.createMany({ data: rows(ageGroups) }),
          ]
        : []),
    ]);
    return get(userId);
  }

  async function setAvailability(userId: string, { available, slots }: AvailabilityInput) {
    await ensure(userId);
    await db.$transaction([
      db.nannyProfile.update({ where: { userId }, data: { available } }),
      db.availabilitySlot.deleteMany({ where: { nannyId: userId } }),
      db.availabilitySlot.createMany({
        data: slots.map((s) => ({
          nannyId: userId,
          weekday: s.weekday,
          startLocal: s.start,
          endLocal: s.end,
        })),
      }),
    ]);
    return get(userId);
  }

  const avatarKeyOf = async (userId: string) =>
    (await db.nannyProfile.findUnique({ where: { userId }, select: { avatarKey: true } }))
      ?.avatarKey ?? null;

  /** Stores the new object first, so a failure never leaves the profile pointing at nothing. */
  async function replacePhoto(userId: string, image: Uint8Array | null) {
    await ensure(userId);
    const previous = await avatarKeyOf(userId);
    const avatarKey = image ? (await storage.put(image)).key : null;
    await db.nannyProfile.update({ where: { userId }, data: { avatarKey } });
    if (previous) await storage.delete(previous);
    return get(userId);
  }

  async function getPhoto(userId: string) {
    const key = await avatarKeyOf(userId);
    if (!key) throw new AppError('NOT_FOUND', 'Resource not found');
    return storage.get(key);
  }

  return {
    get,
    update,
    setAvailability,
    getPhoto,
    setPhoto: async (userId: string, data: Uint8Array) =>
      replacePhoto(userId, await cleanPhoto(data)),
    removePhoto: (userId: string) => replacePhoto(userId, null),
  };
}
