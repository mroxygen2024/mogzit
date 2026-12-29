import { Link } from 'react-router';
import { useT } from '../../i18n';
import { Placeholder } from '../../routes/placeholder';

// The sign-in form arrives with AUTH-03 (roadmap A-02, A-04).
export function SignInPlaceholder() {
  const t = useT();
  return (
    <>
      <Placeholder title="nav.signIn" />
      <p className="text-center">
        <Link to="/register" className="text-primary inline-flex min-h-11 items-center underline">
          {t('auth.signup.link')}
        </Link>
      </p>
    </>
  );
}
