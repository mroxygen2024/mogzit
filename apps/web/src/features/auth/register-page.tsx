import { useState } from 'react';
import { Link } from 'react-router';
import { buttonClasses, Card } from '../../components/ui';
import { useT } from '../../i18n';
import { CodeStep } from './code-step';
import { DetailsStep } from './details-step';
import { loadPending, savePending, toPending, type PendingSignup } from './pending-signup';

export function RegisterPage() {
  const t = useT();
  const [pending, setPending] = useState(loadPending);
  const [done, setDone] = useState(false);
  const update = (next: PendingSignup | null) => {
    savePending(next);
    setPending(next);
  };

  if (done) {
    return (
      <div role="status" className="mx-auto flex max-w-md flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-bold">{t('auth.done.title')}</h1>
        <p>{t('auth.done.body')}</p>
        <Link to="/sign-in" className={buttonClasses()}>
          {t('auth.done.cta')}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4">
      <h1 className="text-2xl font-bold">{t('auth.signup.title')}</h1>
      <p className="text-muted">{t(pending ? 'auth.signup.step2' : 'auth.signup.step1')}</p>
      <Card>
        {pending ? (
          <CodeStep
            key={pending.challengeId}
            pending={pending}
            onResent={(challenge) => update(toPending(challenge))}
            onVerified={() => {
              update(null);
              setDone(true);
            }}
            onRestart={() => update(null)}
          />
        ) : (
          <DetailsStep onSent={(challenge) => update(toPending(challenge))} />
        )}
      </Card>
    </div>
  );
}
