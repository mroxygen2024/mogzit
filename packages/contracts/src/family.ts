import { z } from 'zod';

// Family profile and onboarding (PROF-01, PROF-04).
export const DEFAULT_CITY = 'Addis Ababa';
export const ADDIS_SUB_CITIES = [
  'Addis Ketema',
  'Akaky Kaliti',
  'Arada',
  'Bole',
  'Gullele',
  'Kirkos',
  'Kolfe Keranio',
  'Lemi Kura',
  'Lideta',
  'Nifas Silk-Lafto',
  'Yeka',
] as const;
export const CARE_TYPES = ['occasional', 'regular', 'after_school', 'overnight'] as const;
export const CARE_LANGUAGES = ['am', 'om', 'ti', 'so', 'en'] as const;
/** Brackets only: no names, birth dates or other child identifiers (SRS 10.3). */
export const CHILD_AGE_RANGES = ['infant', 'toddler', 'preschool', 'school_age', 'teen'] as const;
export const ONBOARDING_STEPS = 4;
export const AVATAR_MAX_BYTES = 10 * 1024 * 1024;
export const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null);

const choices = <const T extends readonly string[]>(values: T) =>
  z.array(z.enum(values)).transform((v) => [...new Set(v)]);

/** A partial update: only the fields sent are changed. */
export const familyProfileUpdateSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(80),
    contactEmail: z
      .string()
      .trim()
      .nullable()
      .transform((v) => v || null)
      .pipe(z.email().max(120).nullable()),
    city: optionalText(60),
    subCity: optionalText(60),
    /** A neighbourhood, never a street or house address. */
    approximateArea: optionalText(80),
    careTypes: choices(CARE_TYPES),
    languages: choices(CARE_LANGUAGES),
    childAgeRanges: choices(CHILD_AGE_RANGES),
    hasPets: z.boolean().nullable(),
    householdNotes: optionalText(500),
    onboardingStep: z.number().int().min(0).max(ONBOARDING_STEPS),
  })
  .partial();
export type FamilyProfileUpdate = z.infer<typeof familyProfileUpdateSchema>;

export type ProfileItem = 'photo' | 'city' | 'subCity' | 'careTypes' | 'languages';

/** Private to its owner. Public views need their own, narrower type. */
export interface FamilyProfileResponse extends Required<Omit<FamilyProfileUpdate, 'name'>> {
  name: string;
  hasPhoto: boolean;
  completion: { percent: number; missing: ProfileItem[] };
}
