import type { DashboardActivity } from '@mogzit/contracts';
import { Link } from 'react-router';
import { Badge, Button, buttonClasses, Card, CardHeader } from '../../../components/ui';
import { useT } from '../../../i18n';
import { useMarkRead } from '../../notifications';
import { formatDateTime } from './format';

/** Notifications and the family's own steps, newest first. */
export function Activity({ items }: { items: DashboardActivity[] }) {
  const t = useT();
  const read = useMarkRead();
  return (
    <Card className="p-5">
      <CardHeader title={t('dash.activity')} />
      {read.isError && (
        <p role="alert" className="text-danger mb-3">
          {t('state.error')}
        </p>
      )}
      {items.length === 0 ? (
        <p className="text-muted">{t('dash.activity.empty')}</p>
      ) : (
        <ul className="divide-line divide-y">
          {items.map((item) => {
            const unread = item.type === 'verification.decision' && !item.read;
            return (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex min-w-0 flex-col items-start gap-1">
                  {unread && <Badge tone="pending">{t('dash.activity.new')}</Badge>}
                  <p className={unread ? 'font-medium' : undefined}>
                    {t(
                      item.type === 'verification.decision'
                        ? `notice.verification.${item.status}`
                        : 'dash.activity.submitted',
                    )}
                  </p>
                  <time dateTime={item.createdAt} className="text-muted text-sm">
                    {formatDateTime(item.createdAt)}
                  </time>
                </div>
                {unread && (
                  <div className="flex flex-wrap gap-2">
                    <Link to="/family/verification" className={buttonClasses('secondary')}>
                      {t('notice.view')}
                    </Link>
                    <Button
                      variant="ghost"
                      disabled={read.isPending}
                      onClick={() => read.mutate(item.id)}
                    >
                      {t('dash.activity.read')}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
