import { Avatar, Button, ErrorState, Page } from '../../components/ui';
import { useT } from '../../i18n';
import { useSession } from '../auth';
import { useDashboard, usePhoto } from './api';
import { Activity } from './dashboard/activity';
import { Caregivers } from './dashboard/caregivers';
import { QuickActions } from './dashboard/quick-actions';
import { Setup } from './dashboard/setup';
import { DashboardSkeleton } from './dashboard/skeleton';
import { Bookings, Jobs } from './dashboard/summaries';

export function HomePage() {
  const t = useT();
  const session = useSession();
  const { data, isError, isFetching, refetch } = useDashboard();
  const photo = usePhoto(!!data?.profile.hasPhoto);
  const name = data?.profile.name ?? (session.status === 'authenticated' ? session.user.name : '');
  const firstName = name.trim().split(/\s+/)[0];

  return (
    <Page className="gap-8">
      <header className="flex items-center gap-4">
        <Avatar name={name} src={photo.src} size="lg" />
        <div className="min-w-0">
          <h1 className="text-title font-bold break-words">
            {t('dash.welcome')}
            {firstName && `, ${firstName}`}
          </h1>
          <p className="text-muted mt-1">{t('dash.intro')}</p>
        </div>
      </header>

      {/* Needs no data, so it stays usable while the rest loads or fails. */}
      <QuickActions />

      {data ? (
        <div className="animate-rise flex flex-col gap-8">
          {isError && (
            <div role="alert" className="flex flex-wrap items-center justify-between gap-3">
              <p>{t('dash.stale')}</p>
              <Button variant="secondary" disabled={isFetching} onClick={() => void refetch()}>
                {t('action.retry')}
              </Button>
            </div>
          )}
          <Setup profile={data.profile} verification={data.verification} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Bookings {...data.bookings} />
            <Jobs {...data.jobs} />
          </div>
          <Caregivers
            items={data.caregivers}
            cityMissing={data.profile.completion.missing.includes('city')}
          />
          <Activity items={data.activity} />
        </div>
      ) : isError ? (
        <ErrorState message={t('dash.error')} onRetry={() => void refetch()} />
      ) : (
        <DashboardSkeleton />
      )}
    </Page>
  );
}
