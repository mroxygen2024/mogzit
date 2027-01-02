import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';
import CredentialReviewPage from './credentials-page';
import VerificationReviewPage from './verification-page';

// Replace placeholders with this feature's screens.
export const adminRoutes: RouteObject[] = [
  { path: 'admin', element: <Placeholder title="nav.overview" /> },
  { path: 'admin/verification', element: <VerificationReviewPage /> },
  { path: 'admin/verification/credentials', element: <CredentialReviewPage /> },
  { path: 'admin/payments', element: <Placeholder title="nav.payments" /> },
  { path: 'admin/reports', element: <Placeholder title="nav.reports" /> },
  { path: 'admin/users', element: <Placeholder title="nav.users" /> },
];
