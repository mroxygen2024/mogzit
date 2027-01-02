import { z } from 'zod';
import { moneySchema } from './money.js';
import type { CredentialBadge } from './credentials.js';
import type { VerificationStatus } from './states.js';

// Nanny profile (PROF-02, PROF-03, PROF-04).
export const CITIES = [
  'Addis Ababa',
  'Adama',
  'Bahir Dar',
  'Dire Dawa',
  'Gondar',
  'Hawassa',
  'Jimma',
  'Mekelle',
] as const;
export const NANNY_SKILLS = [
  'first_aid',
  'cooking',
  'infant_care',
  'homework_help',
  'early_learning',
  'special_needs',
  'housekeeping',
  'swimming',
] as const;
export const NANNY_LANGUAGES = [
  'amharic',
  'afaan_oromo',
  'tigrinya',
  'somali',
  'english',
  'arabic',
] as const;
export const AGE_GROUPS = ['infant', 'toddler', 'preschool', 'school_age'] as const;
export const SERVICE_TYPES = [
  'daytime_care',
  'babysitting',
  'after_school',
  'overnight_care',
  'newborn_care',
] as const;
export const EMPLOYMENT_TYPES = [
  'full_time',
  'part_time',
  'occasional',
  'live_in',
  'live_out',
] as const;

export const BIO_MAX = 600;

// Public profile text must not carry a way to contact or identify the person.
const CONTACT = /\S+@\S+\.\S+|(?:\d[\s().-]*){9,}/;
export const publicText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'Too long')
    .refine((v) => !CONTACT.test(v), 'Remove phone numbers, ID numbers and email addresses');

const choices = <T extends readonly [string, ...string[]]>(values: T) =>
  z.array(z.enum(values)).transform((v) => [...new Set(v)]);

const rate = moneySchema.refine((v) => Number(v) > 0, 'Enter an amount above zero').nullable();

/** Every field is optional so that onboarding can save one step at a time. */
export const nannyProfilePatchSchema = z
  .strictObject({
    name: publicText(80).min(2, 'Enter your name'),
    bio: publicText(BIO_MAX),
    city: z.enum(CITIES),
    subCity: publicText(60),
    serviceLocations: z
      .array(publicText(60).min(1))
      .max(15, 'Choose up to 15 areas')
      .transform((v) => [...new Set(v)]),
    experienceYears: z.number().int().min(0).max(60),
    maxChildren: z.number().int().min(1).max(10),
    skills: choices(NANNY_SKILLS),
    languages: choices(NANNY_LANGUAGES),
    ageGroups: choices(AGE_GROUPS),
    serviceTypes: choices(SERVICE_TYPES),
    employmentTypes: choices(EMPLOYMENT_TYPES),
    hourlyRate: rate,
    dailyRate: rate,
    monthlyRate: rate,
    visibility: z.boolean(),
  })
  .partial();
export type NannyProfilePatch = z.input<typeof nannyProfilePatchSchema>;

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a 24-hour time');

/** Replaces the weekly availability. Weekday 0 is Sunday; times are Addis Ababa local. */
export const availabilitySchema = z.strictObject({
  available: z.boolean(),
  slots: z
    .array(
      z
        .strictObject({ weekday: z.number().int().min(0).max(6), start: time, end: time })
        .refine((s) => s.end > s.start, { message: 'End must be after start', path: ['end'] }),
    )
    .max(21)
    .refine(
      (slots) =>
        slots.every((a, i) =>
          slots.every(
            (b, j) => i === j || a.weekday !== b.weekday || a.end <= b.start || b.end <= a.start,
          ),
        ),
      'Times on the same day must not overlap',
    ),
});
export type AvailabilityInput = z.infer<typeof availabilitySchema>;

export const PROFILE_STEPS = [
  'about',
  'location',
  'experience',
  'services',
  'rates',
  'availability',
] as const;
export type ProfileStep = (typeof PROFILE_STEPS)[number];

/** The signed-in nanny's own profile. Never a public shape: discovery defines its own. */
export interface NannyProfileResponse {
  name: string;
  bio: string;
  hasPhoto: boolean;
  city: string | null;
  subCity: string;
  serviceLocations: string[];
  experienceYears: number;
  maxChildren: number;
  skills: string[];
  languages: string[];
  ageGroups: string[];
  serviceTypes: string[];
  employmentTypes: string[];
  hourlyRate: string | null;
  dailyRate: string | null;
  monthlyRate: string | null;
  available: boolean;
  slots: AvailabilityInput['slots'];
  /** Effective: false whenever identity or required screening is not currently valid. */
  visibility: boolean;
  /** Identity only. Credentials are reported separately in badges. */
  verification: VerificationStatus;
  badges: CredentialBadge[];
  eligible: boolean;
  completion: { percent: number; completedSteps: ProfileStep[] };
}
