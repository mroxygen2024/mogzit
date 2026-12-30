import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { CodeStep } from './code-step';
import { loadPending, savePending, toPending, type PendingSignup } from './pending-signup';
import { saveDraft } from './signup-draft';
import { SignupLayout } from './signup-layout';

export function VerifyPhonePage() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(loadPending);
  const update = (next: PendingSignup | null) => {
    savePending(next);
    setPending(next);
  };

  if (!pending) return <Navigate to="/register" replace />;

  return (
    <SignupLayout step="auth.signup.step2">
      <CodeStep
        key={pending.challengeId}
        pending={pending}
        onResent={(challenge) => update(toPending(challenge))}
        onVerified={() => {
          saveDraft({});
          // Storage only: clearing state here would redirect to /register first.
          savePending(null);
          void navigate('/onboarding', { replace: true, state: { verified: true } });
        }}
        onRestart={() => {
          savePending(null);
          void navigate('/register');
        }}
      />
    </SignupLayout>
  );
}
