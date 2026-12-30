import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { buttonClasses } from '../../components/ui';
import { useT } from '../../i18n';
import { CodeStep } from './code-step';
import { loadPending, savePending, toPending, type PendingSignup } from './pending-signup';
import { saveDraft } from './signup-draft';
import { SignupLayout } from './signup-layout';

export function VerifyPhonePage() {
  const t = useT();
  const navigate = useNavigate();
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
  if (!pending) return <Navigate to="/register" replace />;

  return (
    <SignupLayout step="auth.signup.step2">
      <CodeStep
        key={pending.challengeId}
        pending={pending}
        onResent={(challenge) => update(toPending(challenge))}
        onVerified={() => {
          saveDraft({});
          savePending(null);
          setDone(true);
        }}
        onRestart={() => {
          savePending(null);
          void navigate('/register');
        }}
      />
    </SignupLayout>
  );
}
