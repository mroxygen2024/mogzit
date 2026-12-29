import { useRoutes } from 'react-router';
import { adminRoutes } from './routes';

export function AdminArea() {
  return useRoutes(
    adminRoutes.map((route) => ({ ...route, path: route.path?.replace(/^admin\/?/, '') })),
  );
}
