import {
  DEFAULT_CITY,
  type FamilyProfileResponse,
  type FamilyProfileUpdate,
  type ProfileItem,
} from '@mogzit/contracts';
import sharp from 'sharp';
import type { PrivateStorage } from '../../adapters/ports.js';
import type { Db } from '../../config/db.js';
import { AppError } from '../../middleware/errors.js';

const badPhoto = () =>
  new AppError('VALIDATION_FAILED', 'Choose a JPEG, PNG or WebP photo', {
    photo: ['Unsupported image'],
  });

/** Decodes and re-encodes, so only pixels survive: no EXIF, location or trailing data. */
async function cleanPhoto(input: Uint8Array): Promise<Uint8Array> {
  try {
    const image = sharp(input, { limitInputPixels: 40_000_000 });
    const { format } = await image.metadata();
    if (!['jpeg', 'png', 'webp'].includes(format ?? '')) throw badPhoto();
    return await image.rotate().resize(512, 512, { fit: 'cover' }).webp().toBuffer();
  } catch {
    throw badPhoto();
  }
}

/** Every method takes the signed-in user's id; there is no way to name another family. */
export function familyProfileService({ db, storage }: { db: Db; storage: PrivateStorage }) {
  const find = async (userId: string) => {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { name: true, familyProfile_userId: true },
    });
    if (!user) throw new AppError('NOT_FOUND', 'Resource not found');
    return { name: user.name, profile: user.familyProfile_userId };
  };

  const get = async (userId: string): Promise<FamilyProfileResponse> => {
    const { name, profile } = await find(userId);
    const city = profile?.city ?? null;
    const subCity = profile?.subCity ?? null;
    const items: [ProfileItem, boolean][] = [
      ['photo', !!profile?.avatarKey],
      ['city', !!city],
      // Only Addis Ababa is divided into sub-cities here.
      ['subCity', !!subCity || (!!city && city !== DEFAULT_CITY)],
      ['careTypes', !!profile?.careTypes.length],
      ['languages', !!profile?.languages.length],
    ];
    const missing = items.filter(([, done]) => !done).map(([item]) => item);
    // The name, set at registration, counts as one completed item.
    const total = items.length + 1;
    return {
      name,
      contactEmail: profile?.contactEmail ?? null,
      city,
      subCity,
      approximateArea: profile?.approximateArea ?? null,
      careTypes: (profile?.careTypes ?? []) as FamilyProfileResponse['careTypes'],
      languages: (profile?.languages ?? []) as FamilyProfileResponse['languages'],
      childAgeRanges: (profile?.childAgeRanges ?? []) as FamilyProfileResponse['childAgeRanges'],
      hasPets: profile?.hasPets ?? null,
      householdNotes: profile?.bio ?? null,
      onboardingStep: profile?.onboardingStep ?? 0,
      hasPhoto: !!profile?.avatarKey,
      completion: { percent: Math.round(((total - missing.length) / total) * 100), missing },
    };
  };

  const save = (userId: string, fields: Record<string, unknown>, name?: string) =>
    db.user.update({
      where: { id: userId },
      data: { name, familyProfile_userId: { upsert: { create: fields, update: fields } } },
    });

  return {
    get,

    async update(userId: string, { name, householdNotes, ...input }: FamilyProfileUpdate) {
      const { profile } = await find(userId);
      // Revisiting an earlier step never moves progress backwards.
      const onboardingStep = Math.max(profile?.onboardingStep ?? 0, input.onboardingStep ?? 0);
      await save(userId, { ...input, bio: householdNotes, onboardingStep }, name);
      return get(userId);
    },

    async setPhoto(userId: string, data: Uint8Array) {
      const photo = await cleanPhoto(data);
      const previous = (await find(userId)).profile?.avatarKey;
      const { key } = await storage.put(photo);
      await save(userId, { avatarKey: key });
      if (previous) await storage.delete(previous);
      return get(userId);
    },

    async getPhoto(userId: string) {
      const key = (await find(userId)).profile?.avatarKey;
      if (!key) throw new AppError('NOT_FOUND', 'Resource not found');
      return storage.get(key);
    },

    async removePhoto(userId: string) {
      const key = (await find(userId)).profile?.avatarKey;
      if (key) {
        await save(userId, { avatarKey: null });
        await storage.delete(key);
      }
      return get(userId);
    },
  };
}
export type FamilyProfileService = ReturnType<typeof familyProfileService>;
