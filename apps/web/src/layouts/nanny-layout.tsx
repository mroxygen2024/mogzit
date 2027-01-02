import { Notices } from '../features/notifications';
import { AppShell } from './app-shell';

export function NannyLayout() {
  return (
    <AppShell
      audience="nanny"
      placement="sidebar"
      areaLabel="area.nanny"
      notices={<Notices audience="nanny" />}
    />
  );
}
