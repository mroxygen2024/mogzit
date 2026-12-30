import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { ConfirmDialog, DropdownMenu, useToast } from '../../components/ui';
import { useT } from '../../i18n';
import { errorKey } from './error-message';
import { signOut, signOutEverywhere, useSession } from './session';

function Menu() {
  const t = useT();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const one = useMutation({
    mutationFn: signOut,
    onError: (error) => toast(t(errorKey(error)), 'error'),
  });
  const all = useMutation({ mutationFn: signOutEverywhere });

  return (
    <>
      <DropdownMenu
        trigger={t('auth.account')}
        items={[
          { label: t('auth.signout'), onSelect: () => one.mutate() },
          { label: t('auth.signout.all'), onSelect: () => setConfirming(true), destructive: true },
        ]}
      />
      <ConfirmDialog
        open={confirming}
        title={t('auth.signout.all')}
        description={t('auth.signout.all.body')}
        confirmLabel={t('auth.signout.all.confirm')}
        destructive
        loading={all.isPending}
        error={all.isError ? t(errorKey(all.error)) : undefined}
        onConfirm={() => all.mutate()}
        onCancel={() => {
          all.reset();
          setConfirming(false);
        }}
      />
    </>
  );
}

/** Sign-out actions for the signed-in areas. */
export function AccountMenu() {
  return useSession().status === 'authenticated' ? <Menu /> : null;
}
