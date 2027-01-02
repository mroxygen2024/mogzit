import {
  CREDENTIAL_STATUSES,
  DOCUMENT_TYPES,
  type CredentialStatus,
  type CredentialType,
} from '@mogzit/contracts';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Form,
  Page,
  PageHeader,
  SelectField,
  Skeleton,
  TextField,
} from '../../components/ui';
import { useT } from '../../i18n';
import { ApiError } from '../../lib/api';
import { CREDENTIAL_STATUS, typeKey } from '../credentials';
import { CredentialDetail } from './credential-detail';
import { useCredentialQueue, type CredentialFilters } from './credentials-api';
import { ReviewTabs } from './review-tabs';

const TYPES: CredentialType[] = [...DOCUMENT_TYPES, 'REFERENCE'];

function Queue({
  filters,
  onFilter,
  onOpen,
}: {
  filters: CredentialFilters;
  onFilter: (next: Partial<CredentialFilters>) => void;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const queue = useCredentialQueue(filters);
  const [search, setSearch] = useState(filters.q);
  const items = queue.data?.pages.flatMap((page) => page.data) ?? [];

  if (queue.error instanceof ApiError && queue.error.code === 'FORBIDDEN') {
    return <ErrorState message={t('credential.admin.forbidden')} />;
  }

  return (
    <>
      <Form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          onFilter({ q: search.trim() });
        }}
      >
        <SelectField
          label={t('kyc.admin.status')}
          value={filters.status}
          onChange={(event) => onFilter({ status: event.target.value as CredentialStatus })}
        >
          {CREDENTIAL_STATUSES.map((status) => (
            <option key={status} value={status}>
              {t(CREDENTIAL_STATUS[status].label)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('credential.admin.type')}
          value={filters.type}
          onChange={(event) => onFilter({ type: event.target.value })}
        >
          <option value="">{t('credential.admin.type.all')}</option>
          {TYPES.map((type) => (
            <option key={type} value={type}>
              {t(typeKey(type))}
            </option>
          ))}
        </SelectField>
        <TextField
          label={t('kyc.admin.search')}
          type="search"
          maxLength={100}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Button type="submit" variant="secondary">
          {t('kyc.admin.search.submit')}
        </Button>
      </Form>

      {queue.isError ? (
        <ErrorState onRetry={() => void queue.refetch()} />
      ) : queue.isPending ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState
          title={t(filters.q || filters.type ? 'kyc.admin.noMatch' : 'kyc.admin.empty')}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{item.name}</p>
                  <p className="text-muted text-sm">
                    {t(typeKey(item.type))} ·{' '}
                    {new Date(item.decidedAt ?? item.submittedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={CREDENTIAL_STATUS[item.status].tone}>
                    {t(CREDENTIAL_STATUS[item.status].label)}
                  </Badge>
                  <Button
                    variant="secondary"
                    aria-label={`${t('kyc.admin.open')}: ${item.name}, ${t(typeKey(item.type))}`}
                    onClick={() => onOpen(item.id)}
                  >
                    {t('kyc.admin.open')}
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {queue.hasNextPage && (
        <Button
          variant="secondary"
          loading={queue.isFetchingNextPage}
          onClick={() => void queue.fetchNextPage()}
        >
          {t('kyc.admin.more')}
        </Button>
      )}
    </>
  );
}

export default function CredentialReviewPage() {
  const t = useT();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') as CredentialStatus | null;
  const type = params.get('type') as CredentialType | null;
  const filters: CredentialFilters = {
    status: status && CREDENTIAL_STATUSES.includes(status) ? status : 'SUBMITTED',
    type: type && TYPES.includes(type) ? type : '',
    q: params.get('q') ?? '',
  };
  const open = params.get('id');
  const go = (next: Record<string, string>) =>
    setParams(Object.fromEntries(Object.entries(next).filter(([, value]) => value)));

  return (
    <Page>
      <PageHeader title={t('nav.verification')} />
      <ReviewTabs />
      {open ? (
        <CredentialDetail key={open} id={open} onClose={() => go({ ...filters })} />
      ) : (
        <Queue
          filters={filters}
          onFilter={(next) => go({ ...filters, ...next })}
          onOpen={(id) => go({ ...filters, id })}
        />
      )}
    </Page>
  );
}
