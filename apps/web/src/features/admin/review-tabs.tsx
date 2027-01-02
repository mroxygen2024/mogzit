import { NavLink } from 'react-router';
import { buttonClasses } from '../../components/ui';
import { useT } from '../../i18n';

/** Identity and credentials are separate decisions with separate permissions. */
export function ReviewTabs() {
  const t = useT();
  const link = (to: string, label: string) => (
    <NavLink
      to={to}
      end
      className={({ isActive }) => buttonClasses(isActive ? 'primary' : 'secondary')}
    >
      {label}
    </NavLink>
  );
  return (
    <nav aria-label={t('credential.admin.tabs')} className="flex flex-wrap gap-2">
      {link('/admin/verification', t('credential.admin.identity'))}
      {link('/admin/verification/credentials', t('credential.admin.credentials'))}
    </nav>
  );
}
