import { useState } from 'react';
import { Button, ConfirmDialog, useToast } from '../../components/ui';
import { useT } from '../../i18n';
import { useRemove } from './api';
import { credentialErrorKey } from './labels';

export function DeleteButton({
  kind,
  id,
  name,
}: {
  kind: 'credentials' | 'experiences';
  id: string;
  name: string;
}) {
  const t = useT();
  const toast = useToast();
  const remove = useRemove(kind);
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        aria-label={`${t('credential.delete')}: ${name}`}
        onClick={() => setOpen(true)}
      >
        {t('credential.delete')}
      </Button>
      <ConfirmDialog
        open={open}
        title={`${t('credential.delete')}: ${name}`}
        description={t('credential.delete.confirm')}
        confirmLabel={t('credential.delete')}
        destructive
        loading={remove.isPending}
        error={remove.isError ? t(credentialErrorKey(remove.error)) : undefined}
        onConfirm={() => remove.mutate(id, { onSuccess: () => toast(t('credential.deleted')) })}
        onCancel={() => {
          remove.reset();
          setOpen(false);
        }}
      />
    </>
  );
}
