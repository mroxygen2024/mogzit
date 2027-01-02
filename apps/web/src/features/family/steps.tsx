import { zodResolver } from '@hookform/resolvers/zod';
import {
  ADDIS_SUB_CITIES,
  CARE_LANGUAGES,
  CARE_TYPES,
  CHILD_AGE_RANGES,
  DEFAULT_CITY,
  familyProfileUpdateSchema,
  type FamilyProfileResponse,
  type FamilyProfileUpdate,
} from '@mogzit/contracts';
import { useForm, useWatch, type UseFormRegisterReturn } from 'react-hook-form';
import {
  Button,
  Checkbox,
  Form,
  FormActions,
  FormError,
  SelectField,
  TextAreaField,
  TextField,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { useSaveProfile } from './api';
import { PhotoField } from './photo-field';

export const STEPS = [
  { title: 'family.step.about', fields: ['name', 'contactEmail'] },
  { title: 'family.step.location', fields: ['city', 'subCity', 'approximateArea'] },
  { title: 'family.step.care', fields: ['careTypes', 'languages', 'hasPets', 'householdNotes'] },
  { title: 'family.step.children', fields: ['childAgeRanges'] },
] as const satisfies readonly { title: MessageKey; fields: (keyof FamilyProfileUpdate)[] }[];

function CheckGroup({
  legend,
  hint,
  options,
  field,
}: {
  legend: string;
  hint?: string;
  options: { value: string; label: string }[];
  field: UseFormRegisterReturn;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="font-medium">{legend}</legend>
      {hint && <p className="text-muted text-sm">{hint}</p>}
      <div className="grid gap-x-4 sm:grid-cols-2">
        {options.map(({ value, label }) => (
          <Checkbox key={value} label={label} value={value} {...field} />
        ))}
      </div>
    </fieldset>
  );
}

interface Props {
  index: number;
  profile: FamilyProfileResponse;
  /** During onboarding progress is recorded; editing only saves. */
  onboarding: boolean;
  onDone: () => void;
  onBack?: () => void;
  onLater?: () => void;
}

export function StepForm({ index, profile, onboarding, onDone, onBack, onLater }: Props) {
  const t = useT();
  const save = useSaveProfile();
  const fields: readonly string[] = STEPS[index]!.fields;
  const {
    register,
    handleSubmit,
    control,
    formState: { errors, isDirty },
  } = useForm<FamilyProfileUpdate>({
    resolver: zodResolver(familyProfileUpdateSchema),
    mode: 'onTouched',
    // Only this step's fields are sent.
    defaultValues: Object.fromEntries(
      fields.map((field) => {
        const value = profile[field as keyof FamilyProfileResponse];
        return [field, field === 'city' ? (value ?? DEFAULT_CITY) : (value ?? '')];
      }),
    ),
  });
  const city = useWatch({ control, name: 'city' });

  const submit = (then: () => void, advance: boolean) =>
    handleSubmit((input) => {
      const step = onboarding && advance ? { onboardingStep: index + 1 } : {};
      save.mutate({ ...input, ...step }, { onSuccess: then });
    });

  const textError = (message: unknown) => (message ? t('family.error.text') : undefined);

  return (
    <Form onSubmit={submit(onDone, true)}>
      {index === 0 && (
        <>
          <PhotoField profile={profile} />
          <TextField
            label={t('family.name')}
            autoComplete="name"
            error={errors.name && t('family.error.name')}
            {...register('name')}
          />
          <TextField
            label={t('family.email')}
            type="email"
            autoComplete="email"
            error={errors.contactEmail && t('family.error.contactEmail')}
            {...register('contactEmail')}
          />
          <p className="text-muted text-sm">{t('family.phone.note')}</p>
        </>
      )}
      {index === 1 && (
        <>
          <TextField
            label={t('family.city')}
            autoComplete="address-level2"
            error={textError(errors.city)}
            {...register('city')}
          />
          {city === DEFAULT_CITY ? (
            <SelectField label={t('family.subCity')} {...register('subCity')}>
              <option value="">{t('family.subCity.choose')}</option>
              {ADDIS_SUB_CITIES.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </SelectField>
          ) : (
            <TextField
              label={t('family.subCity')}
              error={textError(errors.subCity)}
              {...register('subCity')}
            />
          )}
          <TextField
            label={t('family.area')}
            hint={t('family.area.hint')}
            error={textError(errors.approximateArea)}
            {...register('approximateArea')}
          />
        </>
      )}
      {index === 2 && (
        <>
          <CheckGroup
            legend={t('family.care')}
            options={CARE_TYPES.map((v) => ({ value: v, label: t(`family.care.${v}`) }))}
            field={register('careTypes')}
          />
          <CheckGroup
            legend={t('family.languages')}
            options={CARE_LANGUAGES.map((v) => ({ value: v, label: t(`family.language.${v}`) }))}
            field={register('languages')}
          />
          <SelectField
            label={t('family.pets')}
            {...register('hasPets', {
              setValueAs: (v) => (v === '' || v === null ? null : String(v) === 'true'),
            })}
          >
            <option value="">{t('family.pets.unset')}</option>
            <option value="true">{t('family.pets.yes')}</option>
            <option value="false">{t('family.pets.no')}</option>
          </SelectField>
          <TextAreaField
            label={t('family.notes')}
            hint={t('family.notes.hint')}
            error={textError(errors.householdNotes)}
            {...register('householdNotes')}
          />
        </>
      )}
      {index === 3 && (
        <CheckGroup
          legend={t('family.ages')}
          hint={t('family.ages.hint')}
          options={CHILD_AGE_RANGES.map((v) => ({ value: v, label: t(`family.age.${v}`) }))}
          field={register('childAgeRanges')}
        />
      )}
      <FormError>{save.isError ? t('family.error.save') : null}</FormError>
      <p role="status" className="text-muted text-sm">
        {isDirty && !save.isPending ? t('family.unsaved') : ''}
      </p>
      <FormActions>
        {onBack && (
          <Button variant="secondary" onClick={onBack}>
            {t(onboarding ? 'family.back' : 'action.cancel')}
          </Button>
        )}
        {onLater && (
          <Button variant="secondary" disabled={save.isPending} onClick={submit(onLater, false)}>
            {t('family.later')}
          </Button>
        )}
        <Button type="submit" loading={save.isPending}>
          {t(
            !onboarding
              ? 'family.save'
              : index === STEPS.length - 1
                ? 'family.finish'
                : 'family.continue',
          )}
        </Button>
      </FormActions>
    </Form>
  );
}
