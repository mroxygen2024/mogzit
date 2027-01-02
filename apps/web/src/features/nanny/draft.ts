import {
  availabilitySchema,
  nannyProfilePatchSchema,
  type NannyProfileResponse,
  type ProfileStep,
} from '@mogzit/contracts';
import type { Change } from './api';

export type Day = { start: string; end: string };
export const DEFAULT_DAY: Day = { start: '08:00', end: '17:00' };

/** Form state for all steps, so moving between steps keeps unsaved input. */
export function toDraft(p: NannyProfileResponse) {
  return {
    name: p.name,
    bio: p.bio,
    city: p.city ?? 'Addis Ababa',
    subCity: p.subCity,
    serviceLocations: p.serviceLocations,
    experienceYears: String(p.experienceYears),
    maxChildren: String(p.maxChildren),
    skills: p.skills,
    languages: p.languages,
    ageGroups: p.ageGroups,
    serviceTypes: p.serviceTypes,
    employmentTypes: p.employmentTypes,
    hourlyRate: p.hourlyRate ?? '',
    dailyRate: p.dailyRate ?? '',
    monthlyRate: p.monthlyRate ?? '',
    // A first visit defaults to accepting work.
    available: p.slots.length ? p.available : true,
    // One time range per day on screen; days with several ranges keep them unless edited.
    days: p.slots.reduce<Record<number, Day[]>>((days, { weekday, start, end }) => {
      (days[weekday] ??= []).push({ start, end });
      return days;
    }, {}),
  };
}
export type Draft = ReturnType<typeof toDraft>;

const FIELDS = {
  about: ['name', 'bio'],
  location: ['city', 'subCity', 'serviceLocations'],
  experience: ['experienceYears', 'maxChildren', 'skills', 'languages'],
  services: ['ageGroups', 'serviceTypes', 'employmentTypes'],
  rates: ['hourlyRate', 'dailyRate', 'monthlyRate'],
  availability: ['available', 'days'],
} as const satisfies Record<ProfileStep, readonly (keyof Draft)[]>;

export const isDirty = (step: ProfileStep, draft: Draft, saved: Draft) =>
  FIELDS[step].some((f) => JSON.stringify(draft[f]) !== JSON.stringify(saved[f]));

const number = (v: string) => (v.trim() === '' ? NaN : Number(v));

/** The request for one step, checked with the same schema the API uses. */
export function toChange(
  step: ProfileStep,
  draft: Draft,
): { change: Change } | { invalid: string[] } {
  let body: object;
  if (step === 'availability') {
    body = {
      available: draft.available,
      slots: Object.entries(draft.days).flatMap(([weekday, ranges]) =>
        ranges.map((range) => ({ weekday: Number(weekday), ...range })),
      ),
    };
  } else {
    body = Object.fromEntries(
      FIELDS[step].map((field) => {
        const value = draft[field as keyof Draft];
        if (field === 'experienceYears' || field === 'maxChildren') {
          return [field, number(value as string)];
        }
        if (field.endsWith('Rate')) return [field, (value as string).trim() || null];
        return [field, value];
      }),
    );
  }
  const schema = step === 'availability' ? availabilitySchema : nannyProfilePatchSchema;
  const result = schema.safeParse(body);
  if (!result.success) return { invalid: result.error.issues.map((i) => String(i.path[0])) };
  return {
    change:
      step === 'availability'
        ? { path: '/me/availability', method: 'PUT', body }
        : { path: '/me/nanny-profile', method: 'PATCH', body },
  };
}
