import { Link } from 'react-router';
import { useT, type MessageKey } from '../i18n';

const links: { to: string; label: MessageKey }[] = [
  { to: '/how-it-works', label: 'nav.how' },
  { to: '/explore', label: 'nav.explore' },
  { to: '/register', label: 'nav.register' },
  { to: '/sign-in', label: 'nav.signIn' },
  { to: '/privacy', label: 'footer.privacy' },
  { to: '/terms', label: 'footer.terms' },
];

export function SiteFooter() {
  const t = useT();
  return (
    <footer className="border-line bg-surface border-t px-4 pt-8 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8">
      <div className="mx-auto flex max-w-5xl flex-col gap-4 md:flex-row md:items-center md:justify-between md:gap-8">
        <div>
          <p className="text-primary text-lg font-bold">{t('app.name')}</p>
          <p className="text-muted text-sm">{t('footer.tagline')}</p>
        </div>
        <nav aria-label={t('footer.nav')}>
          <ul className="flex flex-wrap gap-x-5">
            {links.map(({ to, label }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="text-muted hover:text-primary inline-flex min-h-11 min-w-11 items-center text-sm underline-offset-4 hover:underline"
                >
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}
