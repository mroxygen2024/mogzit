import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const authRoutes: RouteObject[] = [
  { path: 'sign-in', element: <Placeholder title="nav.signIn" /> },
];
