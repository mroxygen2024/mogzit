import type { NannyProfileResponse } from '@mogzit/contracts';
import { Link } from 'react-router';
import {
  Avatar,
  Badge,
  buttonClasses,
  Card,
  CardHeader,
  Checkbox,
  ErrorState,
  FormError,
  Page,
  PageHeader,
  PageSkeleton,
} from '../../components/ui';
import { useT } from '../../i18n';
import { CredentialBadges } from '../credentials';
import { usePhoto, useProfile, useSaveProfile } from './api';
import { dayKey, optionKey, saveErrorKey, VERIFICATION } from './labels';

function Tags({ title, values }: { title: string; values: string[] }) {
  const t = useT();
  return (
    <div>
      <h3 className="text-muted text-sm font-medium">{title}</h3>
      {values.length === 0 ? (
        <p className="text-muted">{t('profile.empty')}</p>
      ) : (
        <ul className="mt-1 flex flex-wrap gap-2">
          {values.map((value) => (
            <li key={value} className="bg-subtle rounded-full px-3 py-1 text-sm">
              {value}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Preview({ profile }: { profile: NannyProfileResponse }) {
  const t = useT();
  const photo = usePhoto(profile.hasPhoto);
  const named = (values: string[]) => values.map((value) => t(optionKey(value)));
  const place = [profile.subCity, profile.city].filter(Boolean).join(', ');
  const badge = VERIFICATION[profile.verification];
  const rates = (
    [
      [profile.hourlyRate, 'profile.rate.hour'],
      [profile.dailyRate, 'profile.rate.day'],
      [profile.monthlyRate, 'profile.rate.month'],
    ] as const
  ).filter(([amount]) => amount);

  return (
    <section aria-label={t('profile.preview')} className="flex flex-col gap-4">
      <Card className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
        <Avatar name={profile.name} src={photo.data} size="lg" />
        <div className="flex min-w-0 flex-col items-center gap-1 sm:items-start">
          <h2 className="text-xl font-bold break-words">{profile.name}</h2>
          {place && <p className="text-muted">{place}</p>}
          <Badge tone={badge.tone}>{t(badge.label)}</Badge>
        </div>
      </Card>
      <Card className="flex flex-col gap-2">
        <CardHeader title={t('credential.badges')} />
        <CredentialBadges badges={profile.badges} />
        <p className="text-muted text-sm">{t('credential.disclaimer')}</p>
      </Card>
      <Card>
        <CardHeader title={t('profile.step.about')} />
        <p className="break-words whitespace-pre-line">{profile.bio || t('profile.empty')}</p>
      </Card>
      <Card className="flex flex-col gap-3">
        <CardHeader title={t('profile.step.experience')} />
        <p>
          {t('profile.experienceYears')}: {profile.experienceYears} · {t('profile.maxChildren')}:{' '}
          {profile.maxChildren}
        </p>
        <Tags title={t('profile.skills')} values={named(profile.skills)} />
        <Tags title={t('profile.languages')} values={named(profile.languages)} />
      </Card>
      <Card className="flex flex-col gap-3">
        <CardHeader title={t('profile.step.services')} />
        <Tags title={t('profile.ageGroups')} values={named(profile.ageGroups)} />
        <Tags title={t('profile.serviceTypes')} values={named(profile.serviceTypes)} />
        <Tags title={t('profile.employmentTypes')} values={named(profile.employmentTypes)} />
        <Tags title={t('profile.serviceLocations')} values={profile.serviceLocations} />
      </Card>
      <Card>
        <CardHeader title={t('profile.step.rates')} />
        {rates.length === 0 && <p className="text-muted">{t('profile.empty')}</p>}
        <ul>
          {rates.map(([amount, unit]) => (
            <li key={unit}>
              <strong>ETB {amount}</strong> {t(unit)}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardHeader title={t('profile.step.availability')} />
        <p className="mb-2">{t(profile.available ? 'profile.available' : 'profile.unavailable')}</p>
        <ul>
          {profile.slots.map((slot) => (
            <li key={`${slot.weekday}-${slot.start}`} className="flex justify-between gap-3">
              <span>{t(dayKey(slot.weekday))}</span>
              <span>
                {slot.start}–{slot.end}
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}

export function NannyProfilePage() {
  const t = useT();
  const profile = useProfile();
  const save = useSaveProfile();
  if (profile.isPending) return <PageSkeleton />;
  if (profile.isError) return <ErrorState onRetry={() => void profile.refetch()} />;
  const data = profile.data;
  const { percent } = data.completion;
  const verified = data.verification === 'VERIFIED';

  return (
    <Page className="mx-auto max-w-2xl">
      <PageHeader
        title={t('profile.title')}
        description={t('profile.description')}
        actions={
          <Link to="edit" className={buttonClasses()}>
            {t(percent === 100 ? 'profile.edit' : 'profile.continue')}
          </Link>
        }
      />
      <Card className="flex flex-col gap-2">
        <label htmlFor="completion" className="font-medium">
          {t('profile.completion')}: {percent}%
        </label>
        <progress id="completion" value={percent} max={100} className="accent-primary h-3 w-full" />
        <Checkbox
          label={t('profile.visibility')}
          checked={data.visibility}
          // Hiding is always allowed; showing needs a verified identity and approved screening.
          disabled={save.isPending || (!data.eligible && !data.visibility)}
          onChange={(event) =>
            save.mutate({
              path: '/me/nanny-profile',
              method: 'PATCH',
              body: { visibility: event.target.checked },
            })
          }
        />
        {!data.eligible && <p className="text-muted text-sm">{t('profile.visibility.locked')}</p>}
        <FormError>{save.isError ? t(saveErrorKey(save.error)) : null}</FormError>
      </Card>
      {!verified && (
        <Link to="/nanny/verification" className={buttonClasses('secondary')}>
          {t('kyc.open')}
        </Link>
      )}
      <Link to="/nanny/credentials" className={buttonClasses('secondary')}>
        {t('credential.open')}
      </Link>
      <Preview profile={data} />
    </Page>
  );
}
