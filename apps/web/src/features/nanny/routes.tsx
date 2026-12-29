import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const nannyRoutes: RouteObject[] = [
  { path: 'nanny', element: <Placeholder title="nav.home" /> },
  { path: 'nanny/profile', element: <Placeholder title="nav.profile" /> },
];
