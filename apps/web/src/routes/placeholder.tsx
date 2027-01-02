import { Link } from 'react-router';
import { buttonClasses, EmptyState, Page, PageHeader } from '../components/ui';
import { useT, type MessageKey } from '../i18n';

export function Placeholder({
  title,
  body,
  back,
}: {
  title: MessageKey;
  /** What the screen will offer once it exists. */
  body?: MessageKey;
  /** Where to send the visitor in the meantime. */
  back?: string;
}) {
  const t = useT();
  return (
    <Page>
      <PageHeader title={t(title)} />
      <EmptyState title={t('page.soon')}>
        {body && <p className="text-muted max-w-md">{t(body)}</p>}
        {back && (
          <Link to={back} className={buttonClasses('secondary')}>
            {t('dash.soon.back')}
          </Link>
        )}
      </EmptyState>
    </Page>
  );
}
