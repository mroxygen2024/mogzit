import { NavLink } from 'react-router';
import { useT } from '../i18n';
import { cn } from '../lib/cn';
import { Icon } from './icons';
import type { NavItem } from './navigation';

export type NavPlacement = 'header' | 'sidebar';

const placements = {
  header: {
    nav: 'md:static md:border-0 md:pb-0',
    list: 'md:gap-1',
    item: 'md:flex-none',
    link: 'md:min-h-11 md:flex-row md:px-3 md:text-sm md:[&>svg]:hidden',
  },
  sidebar: {
    nav: 'md:static md:w-56 md:shrink-0 md:border-t-0 md:border-r md:pb-0',
    list: 'md:sticky md:top-20 md:flex-col md:gap-1 md:p-3',
    item: 'md:flex-none',
    link: 'md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:text-left md:text-sm',
  },
};

/** One landmark for all sizes: a bottom bar on phones, header links or a sidebar from md up. */
export function MainNav({ items, placement }: { items: NavItem[]; placement: NavPlacement }) {
  const t = useT();
  const styles = placements[placement];
  return (
    <nav
      aria-label={t('nav.main')}
      className={cn(
        'border-line bg-surface fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)]',
        styles.nav,
      )}
    >
      <ul className={cn('flex', styles.list)}>
        {items.map(({ to, label, icon }, index) => (
          <li key={to} className={cn('min-w-0 flex-1', styles.item)}>
            <NavLink
              to={to}
              // Only the home item needs an exact match; others stay active on their subpages.
              end={index === 0}
              className={cn(
                'text-muted hover:bg-subtle aria-[current=page]:bg-soft aria-[current=page]:text-primary rounded-control flex min-h-14 flex-col items-center justify-center gap-1 px-0.5 text-center text-xs break-words transition-colors aria-[current=page]:font-semibold',
                styles.link,
              )}
            >
              <Icon name={icon} />
              {t(label)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
