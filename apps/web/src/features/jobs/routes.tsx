import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const jobRoutes: RouteObject[] = [
  { path: 'nanny/jobs', element: <Placeholder title="nav.jobs" /> },
];
