import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const familyJobRoutes: RouteObject[] = [
  {
    path: 'family/jobs/new',
    element: <Placeholder title="dash.postJob" body="dash.soon.job" back="/family" />,
  },
];

export const jobRoutes: RouteObject[] = [
  { path: 'nanny/jobs', element: <Placeholder title="nav.jobs" /> },
];
