import { EmptyState } from '../components/ui';
import { useT, type MessageKey } from '../i18n';

export function Placeholder({ title }: { title: MessageKey }) {
  const t = useT();
  return (
    <>
      <h1 className="text-2xl font-bold">{t(title)}</h1>
      <EmptyState title={t('page.soon')} />
    </>
  );
}
