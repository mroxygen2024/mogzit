import { EmptyState, Page, PageHeader } from '../components/ui';
import { useT, type MessageKey } from '../i18n';

export function Placeholder({ title }: { title: MessageKey }) {
  const t = useT();
  return (
    <Page>
      <PageHeader title={t(title)} />
      <EmptyState title={t('page.soon')} />
    </Page>
  );
}
