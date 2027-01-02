import type { ReactNode } from 'react';
import { Link, Outlet } from 'react-router';
import { OfflineBanner } from '../components/offline-banner';
import { AccountMenu } from '../features/auth';
import { useT, type MessageKey } from '../i18n';
import { cn } from '../lib/cn';
import { env } from '../lib/env';
import { MainNav, type NavPlacement } from './main-nav';
import { navigation, type Audience } from './navigation';

interface Props {
  audience: Audience;
  placement: NavPlacement;
  /** Tells signed-in users which area they are in. */
  areaLabel?: MessageKey;
  wide?: boolean;
  /** Page footer. It takes over the space kept clear for the phone navigation bar. */
  footer?: ReactNode;
  /** Shown above every page of the area. */
  notices?: ReactNode;
}

/** Frame shared by every area. Pick an area layout instead of using this directly. */
export function AppShell({ audience, placement, areaLabel, wide, footer, notices }: Props) {
  const t = useT();
  const items = navigation[audience];
  const width = wide ? 'max-w-7xl' : 'max-w-5xl';
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#content"
        className="bg-surface rounded-control sr-only z-50 p-3 focus:not-sr-only focus:absolute"
      >
        {t('app.skip')}
      </a>
      {env.VITE_SYNTHETIC_MODE === 'true' && (
        <p className="bg-accent px-4 py-1 text-center text-sm">{t('app.demo')}</p>
      )}
      <OfflineBanner />
      <header className="border-line bg-surface sticky top-0 z-20 border-b">
        <div
          className={cn(
            'mx-auto flex min-h-14 items-center justify-between gap-3 px-4',
            placement === 'header' && width,
          )}
        >
          <div className="flex items-center gap-3">
            <Link
              to={items[0]!.to}
              className="text-primary inline-flex min-h-11 items-center text-xl font-bold"
            >
              {t('app.name')}
            </Link>
            {areaLabel && (
              <span className="border-line text-muted rounded-full border px-3 py-1 text-sm">
                {t(areaLabel)}
              </span>
            )}
          </div>
          {placement === 'header' && <MainNav items={items} placement="header" />}
          {audience !== 'guest' && <AccountMenu />}
        </div>
      </header>
      <div className="flex flex-1">
        {placement === 'sidebar' && <MainNav items={items} placement="sidebar" />}
        <main
          id="content"
          tabIndex={-1}
          className={cn(
            'min-w-0 flex-1 px-4 pt-6 md:px-6 md:pb-10',
            footer ? 'pb-10' : 'pb-[calc(6rem+env(safe-area-inset-bottom))]',
          )}
        >
          <div className={cn('mx-auto w-full', width)}>
            {notices}
            <Outlet />
          </div>
        </main>
      </div>
      {footer}
    </div>
  );
}
