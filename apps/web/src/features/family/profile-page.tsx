import { ONBOARDING_STEPS, type FamilyProfileResponse } from '@mogzit/contracts';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import {
  Button,
  Card,
  CardHeader,
  ErrorState,
  Page,
  PageHeader,
  PageSkeleton,
  useToast,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { useFamilyProfile } from './api';
import { Completion } from './completion';
import { STEPS, StepForm } from './steps';

/** Moves keyboard and screen-reader users to the new step. */
function StepHeading({ title }: { title: MessageKey }) {
  const t = useT();
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), [title]);
  return (
    <h2 ref={ref} tabIndex={-1} className="mb-4 text-lg font-semibold">
      {t(title)}
    </h2>
  );
}

function Onboarding({ profile }: { profile: FamilyProfileResponse }) {
  const t = useT();
  const toast = useToast();
  const navigate = useNavigate();
  // Resumes at the first step that has not been saved.
  const [index, setIndex] = useState(profile.onboardingStep);
  const step = STEPS[index];
  // The last save moved onboardingStep to the end; the overview replaces this.
  if (!step) return null;

  return (
    <Card className="flex w-full max-w-xl flex-col">
      <p className="text-muted text-sm">
        {t('family.step')} {index + 1} {t('family.of')} {STEPS.length}
      </p>
      <progress
        aria-label={t('family.progress')}
        className="accent-primary mb-4 h-2 w-full"
        max={STEPS.length}
        value={index + 1}
      />
      <StepHeading title={step.title} />
      <StepForm
        key={index}
        index={index}
        profile={profile}
        onboarding
        onBack={index > 0 ? () => setIndex(index - 1) : undefined}
        onLater={() => {
          toast(t('family.saved'), 'success');
          void navigate('/family');
        }}
        onDone={() => {
          toast(t('family.saved'), 'success');
          setIndex(index + 1);
        }}
      />
    </Card>
  );
}

function summary(
  t: ReturnType<typeof useT>,
  profile: FamilyProfileResponse,
  index: number,
): string[] {
  const values = [
    [profile.name, profile.contactEmail],
    [profile.city, profile.subCity, profile.approximateArea],
    [
      ...profile.careTypes.map((v) => t(`family.care.${v}`)),
      ...profile.languages.map((v) => t(`family.language.${v}`)),
      profile.hasPets === null
        ? null
        : `${t('family.pets')}: ${t(profile.hasPets ? 'family.pets.yes' : 'family.pets.no')}`,
      profile.householdNotes,
    ],
    profile.childAgeRanges.map((v) => t(`family.age.${v}`)),
  ];
  return values[index]!.filter((v): v is string => !!v);
}

function Overview({ profile }: { profile: FamilyProfileResponse }) {
  const t = useT();
  const toast = useToast();
  const [editing, setEditing] = useState<number | null>(null);

  return (
    <div className="flex w-full max-w-xl flex-col gap-4">
      <Completion profile={profile} />
      {STEPS.map(({ title }, index) => {
        const lines = summary(t, profile, index);
        return (
          <Card key={title}>
            <CardHeader
              title={t(title)}
              action={
                editing !== index && (
                  <Button
                    variant="secondary"
                    aria-label={`${t('family.edit')}: ${t(title)}`}
                    onClick={() => setEditing(index)}
                  >
                    {t('family.edit')}
                  </Button>
                )
              }
            />
            {editing === index ? (
              <StepForm
                index={index}
                profile={profile}
                onboarding={false}
                onBack={() => setEditing(null)}
                onDone={() => {
                  toast(t('family.saved'), 'success');
                  setEditing(null);
                }}
              />
            ) : lines.length ? (
              <ul className="break-words">
                {lines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="text-muted">{t('family.empty')}</p>
            )}
          </Card>
        );
      })}
    </div>
  );
}

export function ProfilePage() {
  const t = useT();
  const { data, isError, refetch } = useFamilyProfile();
  const done = data && data.onboardingStep >= ONBOARDING_STEPS;

  return (
    <Page>
      <PageHeader title={t('family.title')} description={done ? undefined : t('family.intro')} />
      {data ? (
        done ? (
          <Overview profile={data} />
        ) : (
          <Onboarding profile={data} />
        )
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <PageSkeleton />
      )}
    </Page>
  );
}
