import {
  ONBOARDING_STEPS,
  type FamilyDashboardResponse,
  type VerificationStatus,
} from '@mogzit/contracts';
import { Link } from 'react-router';
import { Badge, buttonClasses, Card } from '../../../components/ui';
import { useT, type MessageKey } from '../../../i18n';
import { VERIFICATION } from '../../kyc';
import { Completion } from '../completion';

const VERIFY_ACTION: Record<VerificationStatus, MessageKey> = {
  NOT_STARTED: 'dash.verify.start',
  PENDING: 'dash.verify.continue',
  UNDER_REVIEW: 'dash.verify.view',
  RETRY_REQUIRED: 'dash.verify.retry',
  UNAVAILABLE: 'dash.verify.retry',
  VERIFIED: 'dash.verify.view',
  REJECTED: 'dash.verify.retry',
  EXPIRED: 'dash.verify.retry',
  REVOKED: 'dash.verify.view',
};

/** Profile completion and identity status, with the next step for each. */
export function Setup({
  profile,
  verification,
}: Pick<FamilyDashboardResponse, 'profile' | 'verification'>) {
  const t = useT();
  const complete = profile.completion.percent === 100;
  const { tone, label } = VERIFICATION[verification];
  return (
    <section aria-label={t('dash.setup')}>
      <Card className="divide-line grid divide-y p-0! md:grid-cols-2 md:divide-x md:divide-y-0">
        <div className="flex flex-col items-start gap-4 p-5">
          <div className="w-full flex-1">
            <Completion profile={profile} />
          </div>
          <Link to="/family/profile" className={buttonClasses(complete ? 'ghost' : 'secondary')}>
            {t(
              complete || profile.onboardingStep >= ONBOARDING_STEPS
                ? 'family.view'
                : profile.onboardingStep > 0
                  ? 'family.resume'
                  : 'family.start',
            )}
          </Link>
        </div>
        <div className="flex flex-col items-start gap-4 p-5">
          <div className="flex flex-1 flex-col items-start gap-2">
            <Badge tone={tone}>{t(label)}</Badge>
            {verification === 'NOT_STARTED' && (
              <p className="text-muted text-sm">{t('dash.verify.body')}</p>
            )}
          </div>
          <Link
            to="/family/verification"
            className={buttonClasses(verification === 'VERIFIED' ? 'ghost' : 'secondary')}
          >
            {t(VERIFY_ACTION[verification])}
          </Link>
        </div>
      </Card>
    </section>
  );
}
