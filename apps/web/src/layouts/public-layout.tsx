import { AppShell } from './app-shell';
import { SiteFooter } from './site-footer';

export function PublicLayout() {
  return <AppShell audience="guest" placement="header" footer={<SiteFooter />} />;
}
