import type { RouteObject } from 'react-router';
import { authRoutes } from '../features/auth/routes';
import { familyBookingRoutes, nannyBookingRoutes } from '../features/bookings/routes';
import { discoveryRoutes } from '../features/discovery/routes';
import { familyRoutes } from '../features/family/routes';
import { jobRoutes } from '../features/jobs/routes';
import { nannyRoutes } from '../features/nanny/routes';
import { AppLayout } from '../layouts/app-layout';
import { ErrorState, Skeleton } from '../components/ui';
import { Home } from './home';
import { Placeholder } from './placeholder';

// Role guards arrive with the auth feature; the API remains the authority on access.
export const routes: RouteObject[] = [
  {
    path: '/',
    errorElement: <ErrorState />,
    hydrateFallbackElement: <Skeleton />,
    children: [
      {
        element: <AppLayout audience="guest" />,
        children: [
          { index: true, element: <Home /> },
          ...discoveryRoutes,
          ...authRoutes,
          { path: '*', element: <Placeholder title="page.notFound" /> },
        ],
      },
      {
        element: <AppLayout audience="family" />,
        children: [...familyRoutes, ...familyBookingRoutes],
      },
      {
        element: <AppLayout audience="nanny" />,
        children: [...nannyRoutes, ...jobRoutes, ...nannyBookingRoutes],
      },
      {
        // Admin code is lazy-loaded to keep the public bundle small (NFR-04).
        element: <AppLayout audience="admin" />,
        children: [
          {
            path: 'admin/*',
            lazy: async () => {
              const { AdminArea } = await import('../features/admin/area');
              return { Component: AdminArea };
            },
          },
        ],
      },
    ],
  },
];
