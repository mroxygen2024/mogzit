import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const adminRoutes: RouteObject[] = [
  { path: 'admin', element: <Placeholder title="nav.overview" /> },
  { path: 'admin/verification', element: <Placeholder title="nav.verification" /> },
  { path: 'admin/payments', element: <Placeholder title="nav.payments" /> },
  { path: 'admin/reports', element: <Placeholder title="nav.reports" /> },
  { path: 'admin/users', element: <Placeholder title="nav.users" /> },
];
