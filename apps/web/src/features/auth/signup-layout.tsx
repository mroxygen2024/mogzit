import type { ReactNode } from 'react';
import { Card } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';

export function SignupLayout({ step, children }: { step: MessageKey; children: ReactNode }) {
  const t = useT();
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('auth.signup.title')}</h1>
      <p className="text-muted">{t(step)}</p>
      <Card>{children}</Card>
    </div>
  );
}
