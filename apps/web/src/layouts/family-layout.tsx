import { Notices } from '../features/notifications';
import { AppShell } from './app-shell';

export function FamilyLayout() {
  return (
    <AppShell
      audience="family"
      placement="sidebar"
      areaLabel="area.family"
      notices={<Notices audience="family" />}
    />
  );
}
