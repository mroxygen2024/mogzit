import type { KycDecision, KycQueueItem, KycReviewDetail } from '@mogzit/contracts';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  EmptyState,
  ErrorState,
  FormActions,
  FormError,
  Page,
  PageHeader,
  Skeleton,
  TextAreaField,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { api, ApiError } from '../../lib/api';
import { errorKey } from './errors';

const IMAGES = [
  ['front', 'kyc.front.alt'],
  ['back', 'kyc.back.alt'],
  ['selfie', 'kyc.selfie.alt'],
] as const;

function Detail({ id, onDone }: { id: string; onDone: () => void }) {
  const t = useT();
  const client = useQueryClient();
  const [reason, setReason] = useState('');
  const [adult, setAdult] = useState(false);
  // Evidence is fetched once per opening (each read is audited) and dropped on close.
  const detail = useQuery({
    queryKey: ['kyc-review', id],
    gcTime: 0,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    queryFn: async () => (await api<KycReviewDetail>(`/admin/kyc/${id}`)).data,
  });
  const decide = useMutation({
    mutationFn: (input: KycDecision) =>
      api(`/admin/kyc/${id}/decision`, { method: 'POST', body: JSON.stringify(input) }),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['kyc-queue'] });
      onDone();
    },
  });

  if (detail.isError) return <ErrorState onRetry={() => void detail.refetch()} />;
  if (!detail.data) return <Skeleton />;
  const { name, checks, images, simulated } = detail.data;
  const send = (decision: KycDecision['decision']) =>
    decide.mutate({ decision, reason, adultConfirmed: adult });
  const short = reason.trim().length < 5;

  return (
    <Card className="flex flex-col gap-3">
      <CardHeader title={name} />
      {simulated && <p className="bg-subtle rounded-control px-3 py-2">{t('kyc.simulated')}</p>}
      <ul className="flex flex-wrap gap-2">
        {checks.map((check) => (
          <li key={check.type}>
            <Badge tone={check.outcome === 'passed' ? 'success' : 'danger'}>
              {t(`kyc.check.${check.type}` as MessageKey)}:{' '}
              {t(`kyc.outcome.${check.outcome}` as MessageKey)}
            </Badge>
          </li>
        ))}
      </ul>
      <div className="grid gap-3 md:grid-cols-3">
        {IMAGES.map(([kind, alt]) => (
          <img
            key={kind}
            src={images[kind]}
            alt={t(alt)}
            className="border-line rounded-card w-full border"
          />
        ))}
      </div>
      <TextAreaField
        label={t('kyc.admin.reason')}
        hint={t('kyc.admin.reason.hint')}
        maxLength={500}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      <Checkbox
        label={t('kyc.admin.adult')}
        checked={adult}
        onChange={(event) => setAdult(event.target.checked)}
      />
      <FormError>{decide.isError ? t(errorKey(decide.error)) : null}</FormError>
      <FormActions>
        <Button variant="secondary" onClick={onDone}>
          {t('action.close')}
        </Button>
        <Button
          variant="danger"
          disabled={short || decide.isPending}
          onClick={() => send('reject')}
        >
          {t('kyc.admin.reject')}
        </Button>
        <Button disabled={short || !adult || decide.isPending} onClick={() => send('approve')}>
          {t('kyc.admin.approve')}
        </Button>
      </FormActions>
    </Card>
  );
}

export default function ReviewPage() {
  const t = useT();
  const [open, setOpen] = useState<string | null>(null);
  const queue = useInfiniteQuery({
    queryKey: ['kyc-queue'],
    initialPageParam: '',
    queryFn: ({ pageParam }) =>
      api<KycQueueItem[]>(`/admin/kyc${pageParam && `?cursor=${pageParam}`}`),
    getNextPageParam: (last) => last.meta.nextCursor as string | null,
  });
  const items = queue.data?.pages.flatMap((page) => page.data) ?? [];
  const forbidden = queue.error instanceof ApiError && queue.error.code === 'FORBIDDEN';

  return (
    <Page>
      <PageHeader title={t('nav.verification')} />
      {open ? (
        <Detail key={open} id={open} onDone={() => setOpen(null)} />
      ) : forbidden ? (
        <ErrorState message={t('kyc.admin.forbidden')} />
      ) : queue.isError ? (
        <ErrorState onRetry={() => void queue.refetch()} />
      ) : queue.isPending ? (
        <Skeleton />
      ) : items.length === 0 ? (
        <EmptyState title={t('kyc.admin.empty')} />
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => (
            <li key={item.id}>
              <Card className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{item.name}</p>
                  <p className="text-muted text-sm">
                    {t(item.role === 'nanny' ? 'area.nanny' : 'area.family')} ·{' '}
                    {new Date(item.submittedAt).toLocaleString()}
                  </p>
                </div>
                <Button variant="secondary" onClick={() => setOpen(item.id)}>
                  {t('kyc.admin.open')}
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {!open && queue.hasNextPage && (
        <Button variant="secondary" onClick={() => void queue.fetchNextPage()}>
          {t('kyc.admin.more')}
        </Button>
      )}
    </Page>
  );
}
