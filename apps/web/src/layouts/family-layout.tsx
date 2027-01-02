import { useMatch } from 'react-router';
import { Notices } from '../features/notifications';
import { AppShell } from './app-shell';

export function FamilyLayout() {
  // The dashboard lists the same notifications under its recent activity.
  const dashboard = useMatch('/family');
  return (
    <AppShell
      audience="family"
      placement="sidebar"
      areaLabel="area.family"
      notices={!dashboard && <Notices audience="family" />}
    />
  );
}
