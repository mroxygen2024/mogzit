import { Link, useNavigate } from 'react-router';
import { useT } from '../../i18n';
import { DetailsStep } from './details-step';
import { loadPending, savePending, toPending } from './pending-signup';
import { SignupLayout } from './signup-layout';

export function RegisterPage() {
  const t = useT();
  const navigate = useNavigate();
  return (
    <SignupLayout step="auth.signup.step1">
      {loadPending() && (
        <Link
          to="/register/verify"
          className="text-primary mb-2 inline-flex min-h-11 items-center underline"
        >
          {t('auth.resume')}
        </Link>
      )}
      <DetailsStep
        onSent={(challenge) => {
          savePending(toPending(challenge));
          void navigate('/register/verify');
        }}
      />
    </SignupLayout>
  );
}
