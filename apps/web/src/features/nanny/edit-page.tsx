import { PROFILE_STEPS, type NannyProfileResponse, type ProfileStep } from '@mogzit/contracts';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  Button,
  Card,
  ErrorState,
  Form,
  FormActions,
  FormError,
  Page,
  PageHeader,
  PageSkeleton,
} from '../../components/ui';
import { useT } from '../../i18n';
import { cn } from '../../lib/cn';
import { refreshSession } from '../auth';
import { useProfile, useSaveProfile } from './api';
import { isDirty, toChange, toDraft, type Draft } from './draft';
import { saveErrorKey } from './labels';
import { StepFields } from './steps';

/** Saved progress is the saved data: onboarding resumes at the first unfinished step. */
const resumeAt = (profile: NannyProfileResponse) =>
  PROFILE_STEPS.find((step) => !profile.completion.completedSteps.includes(step)) ?? 'about';

function Wizard({ profile }: { profile: NannyProfileResponse }) {
  const t = useT();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [first] = useState(() => resumeAt(profile));
  const step = PROFILE_STEPS.find((s) => s === params.get('step')) ?? first;
  const index = PROFILE_STEPS.indexOf(step);
  const [draft, setDraft] = useState(() => toDraft(profile));
  const [invalid, setInvalid] = useState<string[]>([]);
  const save = useSaveProfile();
  const dirty = isDirty(step, draft, toDraft(profile));

  function go(next: ProfileStep) {
    setInvalid([]);
    save.reset();
    setParams({ step: next });
    window.scrollTo(0, 0);
  }

  const set = (patch: Partial<Draft>) => {
    setDraft((current) => ({ ...current, ...patch }));
    setInvalid([]);
    save.reset();
  };

  function submit() {
    const result = toChange(step, draft);
    if ('invalid' in result) {
      setInvalid(result.invalid);
      return;
    }
    save.mutate(result.change, {
      onSuccess: (saved) => {
        // Server normalisation (trimmed text, de-duplicated lists) becomes the draft.
        setDraft(toDraft(saved));
        // The account menu shows the name held by the session.
        if (saved.name !== profile.name) void refreshSession();
        const next = PROFILE_STEPS[index + 1];
        if (next) go(next);
        else void navigate('/nanny/profile');
      },
    });
  }

  return (
    <Page className="mx-auto max-w-2xl">
      <PageHeader
        title={t(`profile.step.${step}`)}
        description={`${t('profile.stepOf')} ${index + 1}/${PROFILE_STEPS.length}`}
        actions={
          <Link to="/nanny/profile" className="text-primary inline-flex min-h-11 items-center">
            {t('profile.preview')}
          </Link>
        }
      />
      <nav aria-label={t('profile.steps')}>
        <ol className="grid grid-cols-6 gap-1">
          {PROFILE_STEPS.map((s, i) => {
            const done = profile.completion.completedSteps.includes(s);
            return (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => go(s)}
                  aria-current={s === step ? 'step' : undefined}
                  aria-label={`${i + 1}. ${t(`profile.step.${s}`)}${done ? `, ${t('profile.done')}` : ''}`}
                  className={cn(
                    'flex min-h-11 w-full cursor-pointer flex-col items-center justify-center gap-1 text-sm',
                    s === step ? 'text-primary font-bold' : 'text-muted',
                  )}
                >
                  <span aria-hidden="true">{done ? '✓' : i + 1}</span>
                  <span
                    aria-hidden="true"
                    className={cn('h-1 w-full rounded-full', s === step ? 'bg-primary' : 'bg-line')}
                  />
                </button>
              </li>
            );
          })}
        </ol>
      </nav>
      <Card>
        <Form
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <StepFields step={step} draft={draft} set={set} invalid={invalid} profile={profile} />
          <FormError>
            {invalid.length
              ? t('profile.error.check')
              : save.isError
                ? t(saveErrorKey(save.error))
                : null}
          </FormError>
          <p role="status" className="text-muted text-sm">
            {t(save.isPending ? 'profile.saving' : dirty ? 'profile.unsaved' : 'profile.saved')}
          </p>
          <FormActions>
            {index > 0 && (
              <Button variant="secondary" onClick={() => go(PROFILE_STEPS[index - 1]!)}>
                {t('profile.back')}
              </Button>
            )}
            <Button type="submit" loading={save.isPending}>
              {t(index === PROFILE_STEPS.length - 1 ? 'profile.finish' : 'profile.next')}
            </Button>
          </FormActions>
        </Form>
      </Card>
    </Page>
  );
}

export function NannyProfileEditPage() {
  const profile = useProfile();
  if (profile.isPending) return <PageSkeleton />;
  if (!profile.data) return <ErrorState onRetry={() => void profile.refetch()} />;
  return <Wizard profile={profile.data} />;
}
