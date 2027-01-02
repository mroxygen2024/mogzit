import type { RouteObject } from 'react-router';
import { RequireRole } from '../features/auth';
import { authRoutes } from '../features/auth/routes';
import { familyBookingRoutes, nannyBookingRoutes } from '../features/bookings/routes';
import { discoveryRoutes } from '../features/discovery/routes';
import { familyRoutes } from '../features/family/routes';
import { familyJobRoutes, jobRoutes } from '../features/jobs/routes';
import { landingRoutes } from '../features/landing/routes';
import { nannyRoutes } from '../features/nanny/routes';
import { ErrorState, PageSkeleton } from '../components/ui';
import { AdminLayout } from '../layouts/admin-layout';
import { FamilyLayout } from '../layouts/family-layout';
import { NannyLayout } from '../layouts/nanny-layout';
import { PublicLayout } from '../layouts/public-layout';
import { Placeholder } from './placeholder';

// The component showcase exists only under the dev server.
const devRoutes: RouteObject[] = import.meta.env.DEV
  ? [
      {
        path: 'dev/components',
        hydrateFallbackElement: <PageSkeleton />,
        lazy: async () => {
          const { Showcase } = await import('../dev/showcase');
          return { Component: Showcase };
        },
      },
    ]
  : [];

// The guards only choose what to show; the API remains the authority on access.
export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <ErrorState />,
    hydrateFallbackElement: <PageSkeleton />,
    children: [
      {
        element: <PublicLayout />,
        children: [
          ...landingRoutes,
          ...discoveryRoutes,
          ...authRoutes,
          ...devRoutes,
          // Legal text is pending; the pages exist so the footer never links nowhere.
          { path: 'privacy', element: <Placeholder title="footer.privacy" /> },
          { path: 'terms', element: <Placeholder title="footer.terms" /> },
          { path: '*', element: <Placeholder title="page.notFound" /> },
        ],
      },
      {
        element: <FamilyLayout />,
        children: [
          {
            element: <RequireRole allow="family" />,
            children: [...familyRoutes, ...familyJobRoutes, ...familyBookingRoutes],
          },
        ],
      },
      {
        element: <NannyLayout />,
        children: [
          {
            element: <RequireRole allow="nanny" />,
            children: [...nannyRoutes, ...jobRoutes, ...nannyBookingRoutes],
          },
        ],
      },
      {
        // Admin code is lazy-loaded to keep the public bundle small (NFR-04).
        element: <AdminLayout />,
        children: [
          {
            element: <RequireRole allow="admin" />,
            children: [
              {
                path: 'admin/*',
                hydrateFallbackElement: <PageSkeleton />,
                lazy: async () => {
                  const { AdminArea } = await import('../features/admin/area');
                  return { Component: AdminArea };
                },
              },
            ],
          },
        ],
      },
    ],
  },
];
