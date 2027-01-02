import type { CredentialDecision, CredentialReviewDetail } from '@mogzit/contracts';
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
  TextField,
  useToast,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { ApiError } from '../../lib/api';
import {
  CREDENTIAL_STATUS,
  credentialErrorKey,
  DocumentView,
  ExperienceList,
  typeKey,
} from '../credentials';
import { VERIFICATION } from '../kyc';
import { useCredentialDecision, useCredentialReview } from './credentials-api';

type Choice = CredentialDecision['decision'];

const CHOICES = {
  approve: { label: 'kyc.admin.approve', confirm: 'credential.admin.approve.confirm' },
  resubmit: { label: 'kyc.admin.resubmit', confirm: 'credential.admin.resubmit.confirm' },
  reject: { label: 'kyc.admin.reject', confirm: 'credential.admin.reject.confirm' },
  revoke: { label: 'credential.admin.revoke', confirm: 'credential.admin.revoke.confirm' },
} as const;

const when = (value: string) => new Date(value).toLocaleString();

function Decision({ detail, onDone }: { detail: CredentialReviewDetail; onDone: () => void }) {
  const t = useT();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [issuer, setIssuer] = useState('');
  const [expiresOn, setExpiresOn] = useState('');
  const [noExpiry, setNoExpiry] = useState(false);
  const [checked, setChecked] = useState(false);
  const [choice, setChoice] = useState<Choice | null>(null);
  const decide = useCredentialDecision(detail.id, () => {
    toast(t('kyc.admin.saved'));
    onDone();
  });
  const waiting = detail.status === 'SUBMITTED';
  const isDocument = detail.reference === null;
  const short = reason.trim().length < 5;
  const incomplete = isDocument && (!issuer.trim() || (!noExpiry && !expiresOn));
  const fields = decide.error instanceof ApiError ? decide.error.fieldErrors : {};
  const selected = CHOICES[choice ?? 'approve'];

  const submit = () =>
    decide.mutate({
      decision: choice!,
      reason,
      checked,
      ...(choice === 'approve' && isDocument && { issuer, expiresOn: noExpiry ? null : expiresOn }),
    });

  return (
    <Card className="flex flex-col gap-3">
      <CardHeader title={t('kyc.admin.decision')} />
      {waiting && isDocument && (
        <>
          <TextField
            label={t('credential.admin.issuer')}
            maxLength={120}
            value={issuer}
            error={fields.issuer?.[0]}
            onChange={(event) => setIssuer(event.target.value)}
          />
          <TextField
            label={t('credential.admin.expiresOn')}
            type="date"
            value={expiresOn}
            disabled={noExpiry}
            error={fields.expiresOn?.[0]}
            onChange={(event) => setExpiresOn(event.target.value)}
          />
          <Checkbox
            label={t('credential.admin.noExpiry')}
            checked={noExpiry}
            onChange={(event) => setNoExpiry(event.target.checked)}
          />
        </>
      )}
      <TextAreaField
        label={t('kyc.admin.reason')}
        hint={t('credential.admin.reason.hint')}
        maxLength={500}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      {waiting && (
        <Checkbox
          label={t(
            isDocument ? 'credential.admin.checked.document' : 'credential.admin.checked.reference',
          )}
          checked={checked}
          onChange={(event) => setChecked(event.target.checked)}
        />
      )}
      <FormActions>
        {waiting ? (
          <>
            <Button variant="secondary" disabled={short} onClick={() => setChoice('resubmit')}>
              {t('kyc.admin.resubmit')}
            </Button>
            <Button variant="danger" disabled={short} onClick={() => setChoice('reject')}>
              {t('kyc.admin.reject')}
            </Button>
            <Button disabled={short || !checked || incomplete} onClick={() => setChoice('approve')}>
              {t('kyc.admin.approve')}
            </Button>
          </>
        ) : (
          <Button variant="danger" disabled={short} onClick={() => setChoice('revoke')}>
            {t('credential.admin.revoke')}
          </Button>
        )}
      </FormActions>
      <ConfirmDialog
        open={choice !== null}
        title={t(selected.label)}
        description={t(selected.confirm)}
        confirmLabel={t(selected.label)}
        destructive={choice === 'reject' || choice === 'revoke'}
        loading={decide.isPending}
        error={
          decide.isError
            ? (fields.expiresOn?.[0] ?? fields.issuer?.[0] ?? t(credentialErrorKey(decide.error)))
            : undefined
        }
        onConfirm={submit}
        // The failed result stays, so the field that caused it keeps its message.
        onCancel={() => setChoice(null)}
      />
    </Card>
  );
}

export function CredentialDetail({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useT();
  const { data, isError, refetch } = useCredentialReview(id);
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
  const status = CREDENTIAL_STATUS[data.status];
  const identity = VERIFICATION[data.identity];

  return (
    <>
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words">
            {t(typeKey(data.type))}: {data.name}
          </h2>
          <p className="text-muted text-sm">{when(data.submittedAt)}</p>
        </div>
        <Badge tone={status.tone}>{t(status.label)}</Badge>
      </div>

      <Card className="flex flex-col items-start gap-2">
        <p className="font-medium">{t('credential.admin.identityStatus')}</p>
        <Badge tone={identity.tone}>{t(identity.label)}</Badge>
      </Card>

      <Card className="flex flex-col gap-3">
        <CardHeader title={t('credential.admin.evidence')} />
        {data.document && <DocumentView dataUrl={data.document} label={t(typeKey(data.type))} />}
        {data.reference && (
          <>
            <p className="break-words">
              <strong>{data.reference.name}</strong> · {data.reference.relationship}
            </p>
            <p className="break-words">
              <strong>{t('credential.admin.contact')}:</strong> {data.reference.contact}
            </p>
          </>
        )}
        {data.issuer && (
          <p className="break-words">
            <strong>{t('credential.admin.issuer')}:</strong> {data.issuer}
          </p>
        )}
        {data.expiresAt && (
          <p>
            <strong>{t('credential.expires')}:</strong>{' '}
            {new Date(data.expiresAt).toLocaleDateString()}
          </p>
        )}
        {data.reason && (
          <p className="break-words">
            <strong>{t('kyc.admin.reason')}:</strong> {data.reason}
          </p>
        )}
      </Card>

      {(data.status === 'SUBMITTED' || data.status === 'APPROVED') && (
        <Decision detail={data} onDone={onClose} />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <CardHeader title={t('credential.experience')} />
          {data.experiences.length === 0 && <p>{t('credential.empty')}</p>}
          <ExperienceList items={data.experiences} />
        </Card>
        <Card>
          <CardHeader title={t('kyc.admin.audit')} />
          <ul className="flex flex-col gap-3">
            {data.audit.map((event) => (
              <li key={event.id} className="border-line border-b pb-3 last:border-0 last:pb-0">
                <p className="font-medium break-words">
                  {t(`credential.admin.action.${event.action}` as MessageKey)}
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
