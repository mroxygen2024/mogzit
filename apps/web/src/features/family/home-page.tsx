import { ONBOARDING_STEPS } from '@mogzit/contracts';
import { Link } from 'react-router';
import { Badge, Card, ErrorState, Page, PageHeader, Skeleton } from '../../components/ui';
import { buttonClasses } from '../../components/ui/button-classes';
import { useT } from '../../i18n';
import { useVerification, VERIFICATION } from '../kyc';
import { useFamilyProfile } from './api';
import { Completion } from './completion';

export function HomePage() {
  const t = useT();
  const { data, isError, refetch } = useFamilyProfile();
  const verification = useVerification().data;

  return (
    <Page>
      <PageHeader title={t('nav.home')} />
      {data ? (
        <Card className="flex max-w-xl flex-col items-start gap-3">
          <p>{t('family.home.body')}</p>
          <div className="w-full">
            <Completion profile={data} />
          </div>
          <Link to="/family/profile" className={buttonClasses()}>
            {t(
              data.onboardingStep >= ONBOARDING_STEPS
                ? 'family.view'
                : data.onboardingStep > 0
                  ? 'family.resume'
                  : 'family.start',
            )}
          </Link>
        </Card>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <Skeleton />
      )}
      {verification && (
        <Card className="flex max-w-xl flex-col items-start gap-3">
          <Badge tone={VERIFICATION[verification.status].tone}>
            {t(VERIFICATION[verification.status].label)}
          </Badge>
          <Link to="/family/verification" className={buttonClasses('secondary')}>
            {t('kyc.open')}
          </Link>
        </Card>
      )}
    </Page>
  );
}
