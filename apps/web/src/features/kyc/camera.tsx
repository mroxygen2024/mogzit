import { useEffect, useRef, useState } from 'react';
import { Button, FormActions, FormError } from '../../components/ui';
import { Spinner } from '../../components/ui/spinner';
import { useT, type MessageKey } from '../../i18n';

/** Live preview with a framing guide. The stream stops as soon as this unmounts. */
export function Camera({
  guide,
  onCapture,
  onCancel,
}: {
  guide: 'card' | 'face';
  onCapture: (image: Blob) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [problem, setProblem] = useState<MessageKey | null>(() =>
    navigator.mediaDevices ? null : 'kyc.camera.unsupported',
  );

  useEffect(() => {
    let stream: MediaStream | undefined;
    let closed = false;
    const stop = () => stream?.getTracks().forEach((track) => track.stop());
    navigator.mediaDevices
      ?.getUserMedia({
        audio: false,
        video: {
          facingMode: guide === 'face' ? 'user' : 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
      .then((media) => {
        stream = media;
        if (closed) return stop();
        if (video.current) video.current.srcObject = media;
      })
      .catch((error: DOMException) =>
        setProblem(
          error.name === 'NotAllowedError'
            ? 'kyc.camera.denied'
            : error.name === 'NotFoundError'
              ? 'kyc.camera.missing'
              : 'kyc.camera.failed',
        ),
      );
    return () => {
      closed = true;
      stop();
    };
  }, [guide]);

  const capture = () => {
    const source = video.current!;
    const canvas = document.createElement('canvas');
    canvas.width = source.videoWidth;
    canvas.height = source.videoHeight;
    canvas.getContext('2d')!.drawImage(source, 0, 0);
    canvas.toBlob((blob) => blob && onCapture(blob), 'image/jpeg', 0.92);
  };

  return (
    <div className="flex flex-col gap-3">
      <FormError>{problem ? t(problem) : null}</FormError>
      {!problem && (
        <>
          <p className="text-muted text-sm">
            {t(guide === 'face' ? 'kyc.camera.face' : 'kyc.camera.card')}
          </p>
          <div className="rounded-card relative overflow-hidden bg-black">
            <video
              ref={video}
              autoPlay
              playsInline
              muted
              onLoadedData={() => setReady(true)}
              className={`block w-full ${guide === 'face' ? '-scale-x-100' : ''}`}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div
                className={`border-2 border-white shadow-[0_0_0_999px_rgb(0_0_0/0.45)] ${
                  guide === 'face'
                    ? 'aspect-3/4 h-4/5 rounded-[50%]'
                    : 'aspect-[1.586] w-[88%] rounded-xl'
                }`}
              />
            </div>
          </div>
          {!ready && (
            <p role="status" className="flex items-center gap-2 text-sm">
              <Spinner /> {t('kyc.camera.starting')}
            </p>
          )}
        </>
      )}
      <FormActions>
        <Button variant="secondary" onClick={onCancel}>
          {t('action.cancel')}
        </Button>
        {!problem && (
          <Button disabled={!ready} onClick={capture}>
            {t('kyc.camera.capture')}
          </Button>
        )}
      </FormActions>
    </div>
  );
}
