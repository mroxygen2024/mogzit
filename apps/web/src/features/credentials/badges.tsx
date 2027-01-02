import type { CredentialBadge } from '@mogzit/contracts';
import { Badge } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';

/** Names what was reviewed and until when. Identity has its own badge (SAFE-03). */
export function CredentialBadges({ badges }: { badges: CredentialBadge[] }) {
  const t = useT();
  if (badges.length === 0) return <p className="text-muted">{t('credential.badges.none')}</p>;
  return (
    <ul className="flex flex-wrap gap-2">
      {badges.map(({ type, expiresAt }) => (
        <li key={type}>
          <Badge tone="success">
            {t(`credential.badge.${type}` as MessageKey)}
            {expiresAt &&
              ` · ${t('credential.expires')} ${new Date(expiresAt).toLocaleDateString()}`}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
