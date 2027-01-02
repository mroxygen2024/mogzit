import {
  KYC_IMAGE_MAX_BYTES,
  KYC_IMAGE_TYPES,
  type KycSide,
  type VerificationResponse,
} from '@mogzit/contracts';
import { useEffect, useState } from 'react';
import { Button, buttonClasses, FormActions, FormError } from '../../components/ui';
import { Spinner } from '../../components/ui/spinner';
import { useT, type MessageKey } from '../../i18n';
import { usePreview, useVerificationActions } from './api';
import { Camera } from './camera';
import { errorKey } from './errors';

function Busy({ label }: { label: string }) {
  return (
    <p role="status" className="flex items-center gap-2 text-sm">
      <Spinner /> {label}
    </p>
  );
}

export function DocumentStep({
  sessionId,
  side,
  uploaded,
  onDone,
}: {
  sessionId: string;
  side: KycSide;
  uploaded: boolean;
  onDone: () => void;
}) {
  const t = useT();
  const { upload } = useVerificationActions();
  const [camera, setCamera] = useState(false);
  const [picked, setPicked] = useState<{ image: Blob; url: string } | null>(null);
  const [rejected, setRejected] = useState<MessageKey | null>(null);
  const saved = usePreview(sessionId, side, uploaded && !picked);

  useEffect(() => () => void (picked && URL.revokeObjectURL(picked.url)), [picked]);

  const choose = (image: Blob | undefined) => {
    setCamera(false);
    upload.reset();
    if (!image) return;
    const problem = !(KYC_IMAGE_TYPES as readonly string[]).includes(image.type)
      ? 'kyc.error.type'
      : image.size > KYC_IMAGE_MAX_BYTES
        ? 'kyc.error.large'
        : null;
    setRejected(problem);
    setPicked(problem ? null : { image, url: URL.createObjectURL(image) });
  };

  const preview = picked?.url ?? (uploaded ? saved.data : undefined);

  if (camera) return <Camera guide="card" onCapture={choose} onCancel={() => setCamera(false)} />;

  return (
    <div className="flex flex-col gap-3">
      <p>{t(side === 'front' ? 'kyc.front.body' : 'kyc.back.body')}</p>
      <ul className="text-muted list-disc pl-5 text-sm">
        <li>{t('kyc.tip.corners')}</li>
        <li>{t('kyc.tip.light')}</li>
        <li>{t('kyc.tip.steady')}</li>
      </ul>
      {preview && (
        <img
          src={preview}
          alt={t(side === 'front' ? 'kyc.front.alt' : 'kyc.back.alt')}
          className="rounded-card border-line max-h-80 w-full border object-contain"
        />
      )}
      <FormError>
        {rejected ? t(rejected) : upload.isError ? t(errorKey(upload.error)) : null}
      </FormError>
      {upload.isPending && <Busy label={t('kyc.uploading')} />}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button variant="secondary" disabled={upload.isPending} onClick={() => setCamera(true)}>
          {t(preview ? 'kyc.retake' : 'kyc.useCamera')}
        </Button>
        <label className={`${buttonClasses('secondary')} focus-within:outline-2`}>
          {t(preview ? 'kyc.replace' : 'kyc.upload')}
          <input
            type="file"
            accept={KYC_IMAGE_TYPES.join(',')}
            className="sr-only"
            disabled={upload.isPending}
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      <FormActions>
        {picked ? (
          <Button
            loading={upload.isPending}
            onClick={() =>
              upload.mutate(
                { id: sessionId, side, image: picked.image },
                { onSuccess: () => onDone() },
              )
            }
          >
            {t('kyc.usePhoto')}
          </Button>
        ) : (
          uploaded && <Button onClick={onDone}>{t('kyc.continue')}</Button>
        )}
      </FormActions>
    </div>
  );
}

export function LivenessStep({ data }: { data: VerificationResponse }) {
  const t = useT();
  const { startLiveness, capture, submit } = useVerificationActions();
  const [camera, setCamera] = useState(false);
  const id = data.sessionId!;
  const done = data.uploaded.selfie;
  const failed = startLiveness.error ?? capture.error ?? submit.error;

  const open = () => {
    capture.reset();
    startLiveness.mutate(id, { onSuccess: () => setCamera(true) });
  };

  if (camera) {
    return (
      <Camera
        guide="face"
        onCancel={() => setCamera(false)}
        onCapture={(image) => {
          setCamera(false);
          capture.mutate({ id, image });
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p>{t(done ? 'kyc.liveness.done' : 'kyc.liveness.body')}</p>
      {data.simulated && (
        <p className="bg-subtle rounded-control px-3 py-2 text-sm">{t('kyc.simulated')}</p>
      )}
      <FormError>{failed ? t(errorKey(failed)) : null}</FormError>
      {capture.isPending && <Busy label={t('kyc.liveness.checking')} />}
      <FormActions>
        <Button
          variant={done ? 'secondary' : 'primary'}
          loading={startLiveness.isPending || capture.isPending}
          disabled={submit.isPending}
          onClick={open}
        >
          {t(done ? 'kyc.liveness.again' : 'kyc.liveness.start')}
        </Button>
        {done && (
          <Button loading={submit.isPending} onClick={() => submit.mutate(id)}>
            {t('kyc.submit')}
          </Button>
        )}
      </FormActions>
      <p className="text-muted text-sm">{t('kyc.support')}</p>
    </div>
  );
}
