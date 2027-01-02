import type { RouteObject } from 'react-router';
import { PageSkeleton } from '../../components/ui';

// Loaded on demand to keep the public bundle small (NFR-04).
export const verificationRoute = (path: string): RouteObject => ({
  path,
  hydrateFallbackElement: <PageSkeleton />,
  lazy: async () => ({ Component: (await import('./verification-page')).default }),
});
