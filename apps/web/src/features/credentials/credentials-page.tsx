import { DOCUMENT_TYPES, REQUIRED_DOCUMENT_TYPES, type Screening } from '@mogzit/contracts';
import { Link } from 'react-router';
import {
  Badge,
  buttonClasses,
  Card,
  CardHeader,
  ErrorState,
  Page,
  PageHeader,
  PageSkeleton,
} from '../../components/ui';
import { useT } from '../../i18n';
import { useCredentials } from './api';
import { Experiences, References } from './background';
import { DocumentCard } from './document-card';

function Progress({ screening }: { screening: Screening }) {
  const t = useT();
  const line = (label: string, done: boolean) => (
    <li className="flex flex-wrap items-center justify-between gap-2">
      <span>{label}</span>
      <Badge tone={done ? 'success' : 'neutral'}>
        {t(done ? 'credential.progress.done' : 'credential.progress.todo')}
      </Badge>
    </li>
  );
  return (
    <Card className="flex flex-col gap-3">
      <CardHeader title={t('credential.progress')} />
      <ul className="flex flex-col gap-2">
        {line(t('credential.progress.identity'), screening.identityVerified)}
        {line(t('credential.type.POLICE_CLEARANCE'), screening.screeningApproved)}
      </ul>
      <p>{t(screening.eligible ? 'credential.progress.ready' : 'credential.progress.notReady')}</p>
      {!screening.identityVerified && (
        <Link to="/nanny/verification" className={buttonClasses('secondary')}>
          {t('kyc.open')}
        </Link>
      )}
    </Card>
  );
}

export default function CredentialsPage() {
  const t = useT();
  const { data, isPending, isError, refetch } = useCredentials();
  if (isPending) return <PageSkeleton />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  const cards = (required: boolean) =>
    DOCUMENT_TYPES.filter((type) => REQUIRED_DOCUMENT_TYPES.includes(type) === required).map(
      (type) => (
        <DocumentCard key={type} type={type} required={required} credentials={data.credentials} />
      ),
    );

  return (
    <Page className="mx-auto max-w-2xl">
      <PageHeader title={t('credential.title')} description={t('credential.description')} />
      <Progress screening={data.screening} />
      <div className="text-muted flex flex-col gap-1 text-sm">
        <p>{t('credential.privacy')}</p>
        <p>{t('credential.disclaimer')}</p>
      </div>
      <section aria-label={t('credential.documents.required')} className="flex flex-col gap-4">
        {cards(true)}
      </section>
      <section aria-label={t('credential.documents.optional')} className="flex flex-col gap-4">
        {cards(false)}
      </section>
      <References credentials={data.credentials} />
      <Experiences items={data.experiences} />
    </Page>
  );
}
