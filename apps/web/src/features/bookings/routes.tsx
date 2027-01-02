import type { RouteObject } from 'react-router';
import { Placeholder } from '../../routes/placeholder';

// Replace placeholders with this feature's screens.
export const familyBookingRoutes: RouteObject[] = [
  {
    path: 'family/bookings',
    element: <Placeholder title="nav.bookings" body="dash.soon.bookings" back="/family" />,
  },
];

export const nannyBookingRoutes: RouteObject[] = [
  { path: 'nanny/bookings', element: <Placeholder title="nav.bookings" /> },
];
