import {
  CREDENTIAL_FILE_TYPES,
  CREDENTIAL_MAX_BYTES,
  type Credential,
  type DocumentType,
} from '@mogzit/contracts';
import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  buttonClasses,
  Card,
  CardHeader,
  Dialog,
  ErrorState,
  FormError,
  Skeleton,
  useToast,
} from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { useDocument, useUpload } from './api';
import { DeleteButton } from './delete-button';
import { DocumentView } from './document-view';
import { CREDENTIAL_STATUS, credentialErrorKey, typeKey } from './labels';

const SOON_MS = 30 * 24 * 60 * 60_000;

function SavedDocument({ id, label }: { id: string; label: string }) {
  const { data, isError, refetch } = useDocument(id);
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  return data ? <DocumentView dataUrl={data} label={label} /> : <Skeleton />;
}

export function Status({ credential }: { credential: Credential }) {
  const t = useT();
  const { tone, label } = CREDENTIAL_STATUS[credential.status];
  const [now] = useState(() => Date.now());
  const soon =
    credential.status === 'APPROVED' &&
    credential.expiresAt !== null &&
    Date.parse(credential.expiresAt) - now < SOON_MS;
  return (
    <div className="flex flex-col items-start gap-1">
      <Badge tone={tone}>{t(label)}</Badge>
      <p className="text-muted text-sm">
        {t('credential.submitted')} {new Date(credential.submittedAt).toLocaleDateString()}
        {credential.expiresAt &&
          ` · ${t('credential.expires')} ${new Date(credential.expiresAt).toLocaleDateString()}`}
      </p>
      {soon && <p className="font-medium">{t('credential.expiresSoon')}</p>}
      {credential.reason && (
        <p className="break-words">
          <strong>{t('credential.reason')}:</strong> {credential.reason}
        </p>
      )}
    </div>
  );
}

function Uploader({ type, replacing }: { type: DocumentType; replacing: boolean }) {
  const t = useT();
  const toast = useToast();
  const upload = useUpload(type);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [rejected, setRejected] = useState<MessageKey | null>(null);
  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);

  const choose = (file: File | undefined) => {
    if (!file) return;
    upload.reset();
    const problem = !(CREDENTIAL_FILE_TYPES as readonly string[]).includes(file.type)
      ? 'credential.error.type'
      : file.size > CREDENTIAL_MAX_BYTES
        ? 'credential.error.large'
        : null;
    setRejected(problem);
    setPicked(problem ? null : { file, url: URL.createObjectURL(file) });
  };
  const error = rejected ?? (upload.isError ? credentialErrorKey(upload.error) : null);
  const sent = upload.progress === 100;

  return (
    <div className="flex flex-col gap-3">
      {picked && (
        <div className="flex flex-col gap-2">
          <p className="text-sm break-all">
            {t('credential.selected')}: {picked.file.name}
          </p>
          {picked.file.type !== 'application/pdf' && (
            <img
              src={picked.url}
              alt={`${t('credential.selected')}: ${t(typeKey(type))}`}
              className="border-line rounded-card max-h-80 w-full border object-contain"
            />
          )}
        </div>
      )}
      <FormError>{error && t(error)}</FormError>
      {upload.isPending && (
        <div className="flex flex-col gap-1 text-sm">
          <p role="status">{t(sent ? 'credential.processing' : 'credential.uploading')}</p>
          <progress
            aria-label={`${t('credential.uploading')}: ${t(typeKey(type))}`}
            value={upload.progress}
            max={100}
            className="accent-primary h-3 w-full"
          />
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label
          className={`${buttonClasses('secondary')} focus-within:outline-2 has-disabled:opacity-60`}
        >
          {t(replacing || picked ? 'credential.replace' : 'credential.choose')}
          <span className="sr-only">: {t(typeKey(type))}</span>
          <input
            type="file"
            accept={CREDENTIAL_FILE_TYPES.join(',')}
            className="sr-only"
            disabled={upload.isPending}
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {picked && (
          <Button
            loading={upload.isPending}
            onClick={() =>
              upload.mutate(picked.file, {
                onSuccess: () => {
                  setPicked(null);
                  toast(t('credential.uploaded'));
                },
              })
            }
          >
            {t('credential.upload')}
          </Button>
        )}
      </div>
      <p className="text-muted text-sm">{t('credential.file.hint')}</p>
    </div>
  );
}

export function DocumentCard({
  type,
  required,
  credentials,
}: {
  type: DocumentType;
  required: boolean;
  credentials: Credential[];
}) {
  const t = useT();
  const name = t(typeKey(type));
  const [viewing, setViewing] = useState<string | null>(null);
  // An approved document can sit beside its renewal until the renewal is decided.
  const mine = credentials.filter((c) => c.type === type);
  return (
    <Card className="flex flex-col gap-4">
      <CardHeader
        title={name}
        action={
          <span className="text-sm font-medium">
            {t(required ? 'credential.required' : 'credential.optional')}
          </span>
        }
      />
      {mine.length === 0 && (
        <div>
          <Badge>{t('credential.status.NONE')}</Badge>
        </div>
      )}
      {mine.map((credential) => (
        <div key={credential.id} className="border-line flex flex-col gap-2 border-b pb-3">
          <Status credential={credential} />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              aria-label={`${t('credential.view')}: ${name}`}
              onClick={() => setViewing(credential.id)}
            >
              {t('credential.view')}
            </Button>
            {credential.status !== 'REVOKED' && (
              <DeleteButton kind="credentials" id={credential.id} name={name} />
            )}
          </div>
        </div>
      ))}
      <Uploader type={type} replacing={mine.length > 0} />
      <Dialog open={viewing !== null} onClose={() => setViewing(null)} title={name}>
        {viewing && <SavedDocument id={viewing} label={name} />}
      </Dialog>
    </Card>
  );
}
