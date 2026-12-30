import { AppShell } from './app-shell';

/** Wider than the consumer areas, for review queues and tables. */
export function AdminLayout() {
  return <AppShell audience="admin" placement="sidebar" areaLabel="area.admin" wide />;
}
