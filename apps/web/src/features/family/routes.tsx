import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const familyRoutes: RouteObject[] = [
  { path: 'family', element: <Placeholder title="nav.home" /> },
  { path: 'family/explore', element: <Placeholder title="nav.explore" /> },
  { path: 'family/profile', element: <Placeholder title="nav.profile" /> },
];
