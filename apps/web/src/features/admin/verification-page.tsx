import { KYC_REVIEW_STATUSES, type KycReviewStatus } from '@mogzit/contracts';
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
import { ReviewTabs } from './review-tabs';
import { useQueue, type QueueFilters } from './verification-api';
import { VerificationDetail } from './verification-detail';
import { REVIEW_STATUS } from './verification-status';

function Queue({
  filters,
  onFilter,
  onOpen,
}: {
  filters: QueueFilters;
  onFilter: (next: Partial<QueueFilters>) => void;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const queue = useQueue(filters);
  const [search, setSearch] = useState(filters.q);
  const items = queue.data?.pages.flatMap((page) => page.data) ?? [];
  const counts = queue.data?.pages[0]?.meta.counts;

  if (queue.error instanceof ApiError && queue.error.code === 'FORBIDDEN') {
    return <ErrorState message={t('kyc.admin.forbidden')} />;
  }

  return (
    <>
      <div role="group" aria-label={t('kyc.admin.status')} className="flex flex-wrap gap-2">
        {KYC_REVIEW_STATUSES.map((status) => (
          <Button
            key={status}
            variant={status === filters.status ? 'primary' : 'secondary'}
            aria-pressed={status === filters.status}
            onClick={() => onFilter({ status })}
          >
            {t(REVIEW_STATUS[status].label)}
            {counts && ` (${counts[status]})`}
          </Button>
        ))}
      </div>
      <Form
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          onFilter({ q: search.trim() });
        }}
      >
        <TextField
          label={t('kyc.admin.search')}
          type="search"
          maxLength={100}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <SelectField
          label={t('kyc.admin.role')}
          value={filters.role}
          onChange={(event) => onFilter({ role: event.target.value })}
        >
          <option value="">{t('kyc.admin.role.all')}</option>
          <option value="family">{t('area.family')}</option>
          <option value="nanny">{t('area.nanny')}</option>
        </SelectField>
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
          title={t(filters.q || filters.role ? 'kyc.admin.noMatch' : 'kyc.admin.empty')}
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{item.name}</p>
                  <p className="text-muted text-sm">
                    {t(item.role === 'nanny' ? 'area.nanny' : 'area.family')} ·{' '}
                    {new Date(item.decidedAt ?? item.submittedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge tone={REVIEW_STATUS[item.status].tone}>
                    {t(REVIEW_STATUS[item.status].label)}
                  </Badge>
                  <Button variant="secondary" onClick={() => onOpen(item.id)}>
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

export default function VerificationReviewPage() {
  const t = useT();
  // Filters and the open record live in the URL, so Back behaves as expected.
  const [params, setParams] = useSearchParams();
  const status = params.get('status') as KycReviewStatus | null;
  const filters: QueueFilters = {
    status: status && KYC_REVIEW_STATUSES.includes(status) ? status : 'UNDER_REVIEW',
    role: params.get('role') ?? '',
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
        <VerificationDetail key={open} id={open} onClose={() => go({ ...filters })} />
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
