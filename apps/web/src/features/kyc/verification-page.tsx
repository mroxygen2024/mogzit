import type { VerificationResponse } from '@mogzit/contracts';
import { useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  ErrorState,
  FormError,
  Page,
  PageHeader,
  PageSkeleton,
} from '../../components/ui';
import { useT } from '../../i18n';
import { useVerification, useVerificationActions } from './api';
import { errorKey } from './errors';
import { VERIFICATION } from './status';
import { DocumentStep, LivenessStep } from './steps';

const STEPS = ['kyc.step.front', 'kyc.step.back', 'kyc.step.liveness'] as const;

function Consent({ data }: { data: VerificationResponse }) {
  const t = useT();
  const { start } = useVerificationActions();
  const [agreed, setAgreed] = useState(false);
  return (
    <Card className="flex flex-col gap-3">
      <CardHeader title={t('kyc.consent.title')} />
      {data.rejectionReason && (
        <p className="break-words">
          <strong>
            {t(data.status === 'RETRY_REQUIRED' ? 'kyc.retry.reason' : 'kyc.rejected.reason')}
          </strong>{' '}
          {data.rejectionReason}
        </p>
      )}
      <p>{t('kyc.consent.purpose')}</p>
      <p>{t('kyc.consent.use')}</p>
      <p>{t('kyc.consent.retention')}</p>
      <Checkbox
        label={t('kyc.consent.agree')}
        checked={agreed}
        onChange={(event) => setAgreed(event.target.checked)}
      />
      <FormError>{start.isError ? t(errorKey(start.error)) : null}</FormError>
      <Button disabled={!agreed} loading={start.isPending} onClick={() => start.mutate()}>
        {t(
          data.status === 'REJECTED' || data.status === 'RETRY_REQUIRED'
            ? 'kyc.resubmit'
            : 'kyc.start',
        )}
      </Button>
    </Card>
  );
}

function Withdraw({ sessionId }: { sessionId: string }) {
  const t = useT();
  const { withdraw } = useVerificationActions();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" loading={withdraw.isPending} onClick={() => setOpen(true)}>
        {t('kyc.withdraw')}
      </Button>
      <FormError>{withdraw.isError ? t(errorKey(withdraw.error)) : null}</FormError>
      <ConfirmDialog
        open={open}
        title={t('kyc.withdraw')}
        description={t('kyc.withdraw.body')}
        confirmLabel={t('kyc.withdraw')}
        destructive
        onConfirm={() => {
          setOpen(false);
          withdraw.mutate(sessionId);
        }}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}

function Wizard({ data }: { data: VerificationResponse }) {
  const t = useT();
  const sessionId = data.sessionId!;
  // Resumes at the first thing still missing; earlier steps stay open for a retake.
  const reached = !data.uploaded.front ? 0 : !data.uploaded.back ? 1 : 2;
  const [chosen, setStep] = useState(reached);
  const step = Math.min(chosen, reached);
  const done = [data.uploaded.front, data.uploaded.back, data.uploaded.selfie];

  return (
    <>
      <nav aria-label={t('kyc.progress')}>
        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((label, index) => (
            <li key={label}>
              <button
                type="button"
                aria-current={index === step ? 'step' : undefined}
                disabled={index > reached}
                onClick={() => setStep(index)}
                className={`min-h-11 w-full border-b-4 px-1 text-sm disabled:opacity-60 ${
                  index === step ? 'border-primary font-semibold' : 'border-line'
                }`}
              >
                {index + 1}. {t(label)}
                {done[index] && (
                  <>
                    <span aria-hidden="true"> ✓</span>
                    <span className="sr-only"> {t('kyc.step.done')}</span>
                  </>
                )}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <Card>
        <CardHeader title={t(STEPS[step]!)} />
        {step === 2 ? (
          <LivenessStep data={data} />
        ) : (
          <DocumentStep
            key={step}
            sessionId={sessionId}
            side={step === 0 ? 'front' : 'back'}
            uploaded={done[step]!}
            onDone={() => setStep(step + 1)}
          />
        )}
      </Card>
      <p className="text-muted text-sm">{t('kyc.saved')}</p>
      <Withdraw sessionId={sessionId} />
    </>
  );
}

export default function VerificationPage() {
  const t = useT();
  const { data, isPending, isError, refetch } = useVerification();
  if (isPending) return <PageSkeleton />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  const badge = VERIFICATION[data.status];

  return (
    <Page className="mx-auto max-w-xl">
      <PageHeader title={t('kyc.title')} description={t('kyc.description')} />
      <div role="status">
        <Badge tone={badge.tone}>{t(badge.label)}</Badge>
      </div>
      {data.status === 'PENDING' ? (
        <Wizard data={data} />
      ) : data.status === 'UNDER_REVIEW' ? (
        <Card className="flex flex-col items-start gap-3">
          <p>{t('kyc.review.waiting')}</p>
          <Button variant="secondary" onClick={() => void refetch()}>
            {t('kyc.refresh')}
          </Button>
          <Withdraw sessionId={data.sessionId!} />
        </Card>
      ) : data.status === 'VERIFIED' ? (
        <Card>
          <p>{t('kyc.verified')}</p>
        </Card>
      ) : data.status === 'REVOKED' ? (
        <Card>
          <p>{t('kyc.support')}</p>
        </Card>
      ) : (
        <Consent data={data} />
      )}
    </Page>
  );
}
