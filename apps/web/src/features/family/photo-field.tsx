import { AVATAR_MAX_BYTES, AVATAR_TYPES, type FamilyProfileResponse } from '@mogzit/contracts';
import { useState } from 'react';
import { Avatar, Button } from '../../components/ui';
import { Spinner } from '../../components/ui/spinner';
import { buttonClasses } from '../../components/ui/button-classes';
import { useT } from '../../i18n';
import { usePhoto } from './api';

export function PhotoField({ profile }: { profile: FamilyProfileResponse }) {
  const t = useT();
  const { src, change } = usePhoto(profile.hasPhoto);
  const [rejected, setRejected] = useState(false);

  const choose = (file: File | undefined) => {
    if (!file) return;
    const ok = (AVATAR_TYPES as readonly string[]).includes(file.type);
    setRejected(!ok || file.size > AVATAR_MAX_BYTES);
    if (ok && file.size <= AVATAR_MAX_BYTES) change.mutate(file);
  };

  return (
    <fieldset className="flex min-w-0 flex-col gap-2" aria-describedby="photo-hint">
      <legend className="mb-2 font-medium">{t('family.photo')}</legend>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={profile.name} src={src} size="lg" />
        <label className={`${buttonClasses('secondary')} focus-within:outline-2`}>
          {t('family.photo.choose')}
          <input
            type="file"
            accept={AVATAR_TYPES.join(',')}
            className="sr-only"
            disabled={change.isPending}
            onChange={(event) => {
              choose(event.target.files?.[0]);
              event.target.value = '';
            }}
          />
        </label>
        {profile.hasPhoto && (
          <Button
            variant="secondary"
            disabled={change.isPending}
            onClick={() => change.mutate(null)}
          >
            {t('family.photo.remove')}
          </Button>
        )}
      </div>
      <p id="photo-hint" className="text-muted text-sm">
        {t('family.photo.hint')}
      </p>
      {change.isPending && (
        <p role="status" className="flex items-center gap-2 text-sm">
          <Spinner /> {t('family.photo.uploading')}
        </p>
      )}
      {(rejected || change.isError) && (
        <p role="alert" className="text-danger text-sm">
          {t('family.photo.error')}
        </p>
      )}
    </fieldset>
  );
}
