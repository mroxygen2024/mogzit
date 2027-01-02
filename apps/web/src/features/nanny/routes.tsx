import type { RouteObject } from 'react-router';
import { PageSkeleton } from '../../components/ui';
import { credentialsRoute } from '../credentials/routes';
import { verificationRoute } from '../kyc/routes';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const nannyRoutes: RouteObject[] = [
  { path: 'nanny', element: <Placeholder title="nav.home" /> },
  // Loaded on demand to keep the public bundle small (NFR-04).
  {
    path: 'nanny/profile',
    hydrateFallbackElement: <PageSkeleton />,
    lazy: async () => ({ Component: (await import('./profile-page')).NannyProfilePage }),
  },
  {
    path: 'nanny/profile/edit',
    hydrateFallbackElement: <PageSkeleton />,
    lazy: async () => ({ Component: (await import('./edit-page')).NannyProfileEditPage }),
  },
  verificationRoute('nanny/verification'),
  credentialsRoute('nanny/credentials'),
];
