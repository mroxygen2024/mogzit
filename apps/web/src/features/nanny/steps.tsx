import {
  ADDIS_SUB_CITIES,
  AGE_GROUPS,
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  BIO_MAX,
  CITIES,
  EMPLOYMENT_TYPES,
  NANNY_LANGUAGES,
  NANNY_SKILLS,
  SERVICE_TYPES,
  type NannyProfileResponse,
  type ProfileStep,
} from '@mogzit/contracts';
import { useState } from 'react';
import {
  Avatar,
  Button,
  buttonClasses,
  Checkbox,
  ChipGroup,
  FormError,
  SelectField,
  TextAreaField,
  TextField,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { cn } from '../../lib/cn';
import { usePhoto, useSaveProfile } from './api';
import { DEFAULT_DAY, type Draft } from './draft';
import { dayKey, optionKey, saveErrorKey } from './labels';

const FIELD_ERRORS: Record<string, MessageKey> = {
  name: 'profile.error.name',
  bio: 'profile.error.text',
  subCity: 'profile.error.text',
  serviceLocations: 'profile.error.text',
  experienceYears: 'profile.error.years',
  maxChildren: 'profile.error.children',
  hourlyRate: 'profile.error.amount',
  dailyRate: 'profile.error.amount',
  monthlyRate: 'profile.error.amount',
  slots: 'profile.error.times',
};

interface Props {
  step: ProfileStep;
  draft: Draft;
  set: (patch: Partial<Draft>) => void;
  invalid: string[];
  profile: NannyProfileResponse;
}

function Photo({ profile }: { profile: NannyProfileResponse }) {
  const t = useT();
  const photo = usePhoto(profile.hasPhoto);
  const save = useSaveProfile();
  const [refused, setRefused] = useState(false);

  function upload(file: File | undefined) {
    if (!file) return;
    const ok = AVATAR_TYPES.some((type) => type === file.type) && file.size <= AVATAR_MAX_BYTES;
    setRefused(!ok);
    if (!ok) return;
    const body = new FormData();
    body.append('photo', file);
    save.mutate({ path: '/me/avatar', method: 'POST', body });
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={profile.name} src={photo.data} size="lg" />
        <label
          className={cn(
            buttonClasses('secondary'),
            'has-focus-visible:outline-primary cursor-pointer has-focus-visible:outline-2',
          )}
        >
          {t(profile.hasPhoto ? 'profile.photo.change' : 'profile.photo.add')}
          <input
            type="file"
            accept={AVATAR_TYPES.join(',')}
            className="sr-only"
            disabled={save.isPending}
            onChange={(event) => {
              upload(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {profile.hasPhoto && (
          <Button
            variant="secondary"
            loading={save.isPending}
            onClick={() => save.mutate({ path: '/me/avatar', method: 'DELETE' })}
          >
            {t('profile.photo.remove')}
          </Button>
        )}
      </div>
      <p role="status" className="text-muted text-sm">
        {t(save.isPending ? 'profile.saving' : 'profile.photo.hint')}
      </p>
      <FormError>
        {refused ? t('profile.error.photo') : save.isError ? t(saveErrorKey(save.error)) : null}
      </FormError>
    </div>
  );
}

export function StepFields({ step, draft, set, invalid, profile }: Props) {
  const t = useT();
  const error = (field: string) =>
    invalid.includes(field) ? t(FIELD_ERRORS[field] ?? 'profile.error.check') : undefined;
  const chips = (
    field: 'skills' | 'languages' | 'ageGroups' | 'serviceTypes' | 'employmentTypes',
    values: readonly string[],
  ) => (
    <ChipGroup
      legend={t(`profile.${field}`)}
      options={values.map((value) => ({ value, label: t(optionKey(value)) }))}
      value={draft[field]}
      onChange={(next) => set({ [field]: next })}
      error={error(field)}
    />
  );
  const addis = draft.city === 'Addis Ababa';

  if (step === 'about') {
    return (
      <>
        <Photo profile={profile} />
        <TextField
          label={t('auth.name.label')}
          autoComplete="name"
          value={draft.name}
          onChange={(e) => set({ name: e.target.value })}
          error={error('name')}
        />
        <TextAreaField
          label={t('profile.bio')}
          hint={`${t('profile.bio.hint')} (${draft.bio.length}/${BIO_MAX})`}
          maxLength={BIO_MAX}
          value={draft.bio}
          onChange={(e) => set({ bio: e.target.value })}
          error={error('bio')}
        />
      </>
    );
  }
  if (step === 'location') {
    return (
      <>
        <SelectField
          label={t('profile.city')}
          value={draft.city}
          onChange={(e) => set({ city: e.target.value, subCity: '', serviceLocations: [] })}
        >
          {CITIES.map((city) => (
            <option key={city}>{city}</option>
          ))}
        </SelectField>
        {addis ? (
          <>
            <SelectField
              label={t('profile.subCity')}
              value={draft.subCity}
              onChange={(e) => set({ subCity: e.target.value })}
              error={error('subCity')}
            >
              <option value="">{t('profile.choose')}</option>
              {ADDIS_SUB_CITIES.map((area) => (
                <option key={area}>{area}</option>
              ))}
            </SelectField>
            <ChipGroup
              legend={t('profile.serviceLocations')}
              hint={t('profile.serviceLocations.hint')}
              options={ADDIS_SUB_CITIES.map((area) => ({ value: area, label: area }))}
              value={draft.serviceLocations}
              onChange={(serviceLocations) => set({ serviceLocations })}
              error={error('serviceLocations')}
            />
          </>
        ) : (
          <>
            <TextField
              label={t('profile.subCity')}
              hint={t('profile.areaOnly')}
              value={draft.subCity}
              onChange={(e) => set({ subCity: e.target.value })}
              error={error('subCity')}
            />
            <TextField
              label={t('profile.serviceLocations')}
              hint={t('profile.commaList')}
              value={draft.serviceLocations.join(',')}
              onChange={(e) =>
                set({ serviceLocations: e.target.value ? e.target.value.split(',') : [] })
              }
              error={error('serviceLocations')}
            />
          </>
        )}
      </>
    );
  }
  if (step === 'experience') {
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={t('profile.experienceYears')}
            type="number"
            inputMode="numeric"
            min={0}
            max={60}
            value={draft.experienceYears}
            onChange={(e) => set({ experienceYears: e.target.value })}
            error={error('experienceYears')}
          />
          <TextField
            label={t('profile.maxChildren')}
            type="number"
            inputMode="numeric"
            min={1}
            max={10}
            value={draft.maxChildren}
            onChange={(e) => set({ maxChildren: e.target.value })}
            error={error('maxChildren')}
          />
        </div>
        {chips('skills', NANNY_SKILLS)}
        {chips('languages', NANNY_LANGUAGES)}
      </>
    );
  }
  if (step === 'services') {
    return (
      <>
        {chips('ageGroups', AGE_GROUPS)}
        {chips('serviceTypes', SERVICE_TYPES)}
        {chips('employmentTypes', EMPLOYMENT_TYPES)}
      </>
    );
  }
  if (step === 'rates') {
    return (
      <>
        <p className="text-muted">{t('profile.rates.hint')}</p>
        {(
          [
            ['hourlyRate', 'profile.rate.hourly'],
            ['dailyRate', 'profile.rate.daily'],
            ['monthlyRate', 'profile.rate.monthly'],
          ] as const
        ).map(([field, label]) => (
          <TextField
            key={field}
            label={t(label)}
            inputMode="decimal"
            value={draft[field]}
            onChange={(e) => set({ [field]: e.target.value })}
            error={error(field)}
          />
        ))}
      </>
    );
  }

  const selected = Object.keys(draft.days);
  return (
    <>
      <Checkbox
        label={t('profile.available')}
        checked={draft.available}
        onChange={(e) => set({ available: e.target.checked })}
      />
      <ChipGroup
        legend={t('profile.days')}
        hint={t('profile.days.hint')}
        options={[1, 2, 3, 4, 5, 6, 0].map((d) => ({ value: String(d), label: t(dayKey(d)) }))}
        value={selected}
        onChange={(next) =>
          set({
            days: Object.fromEntries(next.map((d) => [d, draft.days[Number(d)] ?? [DEFAULT_DAY]])),
          })
        }
        error={error('slots')}
      />
      {selected.map((key) => {
        const day = Number(key);
        const ranges = draft.days[day]!;
        return ranges.map((range, index) => (
          <fieldset key={`${day}-${index}`} className="grid grid-cols-2 gap-3">
            <legend className="mb-1 font-medium">{t(dayKey(day))}</legend>
            {(['start', 'end'] as const).map((edge) => (
              <TextField
                key={edge}
                label={t(edge === 'start' ? 'profile.from' : 'profile.to')}
                type="time"
                value={range[edge]}
                onChange={(e) =>
                  set({
                    days: {
                      ...draft.days,
                      [day]: ranges.map((r, i) =>
                        i === index ? { ...r, [edge]: e.target.value } : r,
                      ),
                    },
                  })
                }
              />
            ))}
          </fieldset>
        ));
      })}
    </>
  );
}
