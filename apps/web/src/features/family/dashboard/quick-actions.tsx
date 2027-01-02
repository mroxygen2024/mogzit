import { Link } from 'react-router';
import { useT, type MessageKey } from '../../../i18n';
import { Icon, type IconName } from '../../../layouts/icons';
import { cn } from '../../../lib/cn';

const ACTIONS: { to: string; label: MessageKey; icon: IconName }[] = [
  { to: '/family/explore', label: 'dash.findNanny', icon: 'search' },
  { to: '/family/jobs/new', label: 'dash.postJob', icon: 'plus' },
  { to: '/family/bookings', label: 'dash.manageBookings', icon: 'calendar' },
];

export function QuickActions() {
  const t = useT();
  return (
    <nav aria-label={t('dash.actions')}>
      <ul className="grid grid-cols-3 gap-3">
        {ACTIONS.map(({ to, label, icon }, index) => (
          <li key={to} className="min-w-0">
            <Link
              to={to}
              className={cn(
                'rounded-card shadow-card flex h-full min-h-24 flex-col items-center justify-center gap-2 border p-3 text-center text-sm font-semibold break-words transition-colors sm:min-h-16 sm:flex-row sm:text-base',
                index === 0
                  ? 'border-primary bg-primary hover:bg-primary-hover text-white'
                  : 'border-line bg-surface text-primary hover:bg-soft',
              )}
            >
              <Icon name={icon} />
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
