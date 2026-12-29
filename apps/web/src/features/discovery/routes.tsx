import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const discoveryRoutes: RouteObject[] = [
  { path: 'explore', element: <Placeholder title="nav.explore" /> },
  { path: 'how-it-works', element: <Placeholder title="nav.how" /> },
];
