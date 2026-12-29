import { Link, NavLink, Outlet } from 'react-router';
import { OfflineBanner } from '../components/offline-banner';
import { useT } from '../i18n';
import { env } from '../lib/env';
import { navigation, type Audience } from './navigation';

/** Shared shell: bottom navigation on phones, header navigation from md up. */
export function AppLayout({ audience }: { audience: Audience }) {
  const t = useT();
  const items = navigation[audience];
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#content" className="bg-surface sr-only p-3 focus:not-sr-only">
        {t('app.skip')}
      </a>
      {env.VITE_SYNTHETIC_MODE === 'true' && (
        <p className="bg-accent px-4 py-1 text-center text-sm">{t('app.demo')}</p>
      )}
      <OfflineBanner />
      <header className="border-line bg-surface border-b">
        <div className="mx-auto flex min-h-14 max-w-5xl flex-wrap items-center justify-between px-4">
          <Link to="/" className="text-primary text-xl font-bold">
            {t('app.name')}
          </Link>
          <nav
            aria-label={t('nav.main')}
            className="border-line bg-surface fixed inset-x-0 bottom-0 z-10 border-t md:static md:border-0"
          >
            <ul className="flex justify-around md:gap-2">
              {items.map(({ to, label }) => (
                <li key={to} className="flex-1 md:flex-none">
                  <NavLink
                    to={to}
                    end
                    className="text-muted aria-[current=page]:text-primary flex min-h-14 items-center justify-center px-1 text-center text-sm aria-[current=page]:font-semibold aria-[current=page]:underline md:min-h-11 md:px-3"
                  >
                    {t(label)}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>
      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-24 md:pb-10">
        <Outlet />
      </main>
    </div>
  );
}
