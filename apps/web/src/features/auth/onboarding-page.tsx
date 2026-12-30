import { Link, Navigate, useLocation } from 'react-router';
import { buttonClasses } from '../../components/ui';
import { useT } from '../../i18n';

// First onboarding screen. Profile basics (SRS 9.3) and sign-in (AUTH-03) are not built yet.
export function OnboardingPage() {
  const t = useT();
  const { state } = useLocation();
  // Reached only by finishing verification: a typed URL must not claim a verified phone.
  if (!(state as { verified?: boolean } | null)?.verified) {
    return <Navigate to="/register" replace />;
  }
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
