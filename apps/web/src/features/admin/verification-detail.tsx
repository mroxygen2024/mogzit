import type { KycDecision, KycReviewDetail } from '@mogzit/contracts';
import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  ErrorState,
  FormActions,
  PageSkeleton,
  TextAreaField,
  useToast,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { errorKey } from '../kyc';
import { useDecision, useReview } from './verification-api';
import { REVIEW_STATUS } from './verification-status';

type Choice = KycDecision['decision'];

const CHOICES = {
  approve: { label: 'kyc.admin.approve', confirm: 'kyc.admin.approve.confirm' },
  resubmit: { label: 'kyc.admin.resubmit', confirm: 'kyc.admin.resubmit.confirm' },
  reject: { label: 'kyc.admin.reject', confirm: 'kyc.admin.reject.confirm' },
} as const;

const OUTCOME_TONE: Record<string, 'success' | 'pending'> = {
  passed: 'success',
  uncertain: 'pending',
};

const when = (value: string) => new Date(value).toLocaleString();

function Evidence({ images }: { images: NonNullable<KycReviewDetail['images']> }) {
  const t = useT();
  const figure = (src: string | null, label: MessageKey) => (
    <figure className="flex min-w-0 flex-col gap-2">
      <figcaption className="text-sm font-medium">{t(label)}</figcaption>
      {src ? (
        <img
          src={src}
          alt={t(label)}
          className="border-line rounded-card bg-subtle max-h-96 w-full border object-contain"
        />
      ) : (
        <p className="border-line text-muted rounded-card border p-4">{t('kyc.admin.missing')}</p>
      )}
    </figure>
  );
  return (
    <Card>
      <CardHeader title={t('kyc.admin.documents')} />
      <div className="grid gap-4 md:grid-cols-2">
        {figure(images.front, 'kyc.front.alt')}
        {figure(images.back, 'kyc.back.alt')}
        {figure(images.selfie, 'kyc.selfie.alt')}
      </div>
    </Card>
  );
}

function Decision({ detail, onDone }: { detail: KycReviewDetail; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [adult, setAdult] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const decide = useDecision(detail.id, () => {
    toast(t('kyc.admin.saved'));
    onDone();
  });
  const blocker = detail.approvalBlocker;
  const own = blocker === 'self';
  const short = reason.trim().length < 5;

  return (
    <Card className="flex flex-col gap-3">
      <CardHeader title={t('kyc.admin.decision')} />
      {blocker && (
        <p className="bg-subtle rounded-control px-3 py-2">
          {t(`kyc.admin.blocker.${blocker}` as MessageKey)}
        </p>
      )}
      <TextAreaField
        label={t('kyc.admin.reason')}
        hint={t('kyc.admin.reason.hint')}
        maxLength={500}
        value={reason}
        disabled={own}
        onChange={(event) => setReason(event.target.value)}
      />
      <Checkbox
        label={t('kyc.admin.adult')}
        checked={adult}
        disabled={blocker !== null}
        onChange={(event) => setAdult(event.target.checked)}
      />
      <FormActions>
        <Button variant="secondary" disabled={own || short} onClick={() => setChoice('resubmit')}>
          {t('kyc.admin.resubmit')}
        </Button>
        <Button variant="danger" disabled={own || short} onClick={() => setChoice('reject')}>
          {t('kyc.admin.reject')}
        </Button>
        <Button disabled={blocker !== null || short || !adult} onClick={() => setChoice('approve')}>
          {t('kyc.admin.approve')}
        </Button>
      </FormActions>
      <ConfirmDialog
        open={choice !== null}
        title={t(CHOICES[choice ?? 'approve'].label)}
        description={t(CHOICES[choice ?? 'approve'].confirm)}
        confirmLabel={t(CHOICES[choice ?? 'approve'].label)}
        destructive={choice === 'reject'}
        loading={decide.isPending}
        error={decide.isError ? t(errorKey(decide.error)) : undefined}
        onConfirm={() => decide.mutate({ decision: choice!, reason, adultConfirmed: adult })}
        onCancel={() => {
          decide.reset();
          setChoice(null);
        }}
      />
    </Card>
  );
}

export function VerificationDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useT();
  const { data, isError, refetch } = useReview(id);
  const back = (
    <Button variant="ghost" className="self-start" onClick={onClose}>
      {t('kyc.admin.back')}
    </Button>
  );

  if (isError || !data) {
    return (
      <>
        {back}
        {isError ? <ErrorState onRetry={() => void refetch()} /> : <PageSkeleton />}
      </>
    );
  }
  const status = REVIEW_STATUS[data.status];

  return (
    <>
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words">{data.name}</h2>
          <p className="text-muted text-sm">
            {t(data.role === 'nanny' ? 'area.nanny' : 'area.family')} · {when(data.submittedAt)}
          </p>
        </div>
        <Badge tone={status.tone}>{t(status.label)}</Badge>
      </div>

      <Card className="flex flex-col gap-3">
        <CardHeader title={t('kyc.admin.checks')} />
        {data.simulated && (
          <p className="bg-subtle rounded-control px-3 py-2">{t('kyc.simulated')}</p>
        )}
        {data.checks.length === 0 ? (
          <p className="text-muted">{t('kyc.admin.checks.none')}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {data.checks.map((check) => (
              <li key={check.type}>
                <Badge tone={OUTCOME_TONE[check.outcome] ?? 'danger'}>
                  {t(`kyc.check.${check.type}` as MessageKey)}:{' '}
                  {t(`kyc.outcome.${check.outcome}` as MessageKey)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {data.images ? (
        <Evidence images={data.images} />
      ) : (
        <Card>
          <p>{t('kyc.admin.purged')}</p>
          {data.decisionReason && (
            <p className="mt-2 break-words">
              <strong>{t('kyc.admin.reason')}:</strong> {data.decisionReason}
            </p>
          )}
        </Card>
      )}

      {data.status === 'UNDER_REVIEW' && <Decision detail={data} onDone={onClose} />}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title={t('kyc.admin.history')} />
          <ul className="flex flex-col gap-3">
            {data.history.map((attempt) => (
              <li key={attempt.id} className="border-line border-b pb-3 last:border-0 last:pb-0">
                <Badge tone={REVIEW_STATUS[attempt.status].tone}>
                  {t(REVIEW_STATUS[attempt.status].label)}
                </Badge>
                <p className="text-muted mt-1 text-sm">
                  {when(attempt.decidedAt ?? attempt.submittedAt)}
                </p>
                {attempt.reason && <p className="break-words">{attempt.reason}</p>}
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title={t('kyc.admin.audit')} />
          <ul className="flex flex-col gap-3">
            {data.audit.map((event) => (
              <li key={event.id} className="border-line border-b pb-3 last:border-0 last:pb-0">
                <p className="font-medium break-words">
                  {t(`kyc.admin.action.${event.action}` as MessageKey)}
                </p>
                <p className="text-muted text-sm break-words">
                  {event.reviewer ?? '—'} · {when(event.at)}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
