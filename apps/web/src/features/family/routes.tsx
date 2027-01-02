import type { RouteObject } from 'react-router';
import { verificationRoute } from '../kyc/routes';
import { Placeholder } from '../../routes/placeholder';
import { HomePage } from './home-page';
import { ProfilePage } from './profile-page';

export const familyRoutes: RouteObject[] = [
  { path: 'family', element: <HomePage /> },
  {
    path: 'family/explore',
    element: <Placeholder title="nav.explore" body="dash.soon.explore" back="/family" />,
  },
  { path: 'family/profile', element: <ProfilePage /> },
  verificationRoute('family/verification'),
];
