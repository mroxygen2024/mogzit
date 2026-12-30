import type { UserRole } from '@mogzit/contracts';
import { Navigate, Outlet, useLocation } from 'react-router';
import { ErrorState, PageSkeleton } from '../../components/ui';
import { useT } from '../../i18n';
import { restoreSession, useSession } from './session';

export const HOME: Record<UserRole, string> = {
  family: '/family',
  nanny: '/nanny',
  admin: '/admin',
};

/** The page asked for before sign-in, if the role may see it; otherwise the role's home. */
export function destination(role: UserRole, from: unknown): string {
  const home = HOME[role];
  const allowed =
    typeof from === 'string' &&
    (from === home || [`${home}/`, `${home}?`, `${home}#`].some((p) => from.startsWith(p)));
  return allowed ? from : home;
}

/**
 * Routes for one role. This only chooses what to show: the API authorizes every request.
 */
export function RequireRole({ allow: role }: { allow: UserRole }) {
  const t = useT();
  const session = useSession({ restore: true });
  const { pathname, search, hash } = useLocation();

  if (session.status === 'authenticated') {
    return session.user.role === role ? (
      <Outlet />
    ) : (
      <Navigate to={HOME[session.user.role]} replace />
    );
  }
  if (session.status === 'anonymous') {
    const state = session.signedOut ? undefined : { from: pathname + search + hash };
    return <Navigate to="/sign-in" replace state={state} />;
  }
  if (session.status === 'error') {
    return <ErrorState message={t('auth.error.restore')} onRetry={restoreSession} />;
  }
  return <PageSkeleton />;
}

/** Sign-in screen: whoever is signed in is moved on. */
export function GuestOnly() {
  const session = useSession({ restore: true });
  const from = (useLocation().state as { from?: unknown } | null)?.from;

  if (session.status === 'authenticated') {
    return <Navigate to={destination(session.user.role, from)} replace />;
  }
  if (session.status === 'unknown' || session.status === 'loading') return <PageSkeleton />;
  return <Outlet />;
}
