import type { FamilyDashboardResponse } from '@mogzit/contracts';
import type { ReactNode } from 'react';
import { Badge, Card, CardHeader } from '../../../components/ui';
import { useT, type MessageKey } from '../../../i18n';
import { formatDateTime } from './format';

function Summary({
  title,
  empty,
  total,
  children,
}: {
  title: MessageKey;
  empty: MessageKey;
  total: number;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <Card className="p-5">
      <CardHeader
        title={t(title)}
        action={
          total > 0 && (
            <span className="text-muted text-sm">
              {t('dash.total')} {total}
            </span>
          )
        }
      />
      {total > 0 ? (
        <ul className="divide-line divide-y">{children}</ul>
      ) : (
        <p className="text-muted">{t(empty)}</p>
      )}
    </Card>
  );
}

const row = 'flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0';

export function Jobs({ total, items }: FamilyDashboardResponse['jobs']) {
  const t = useT();
  return (
    <Summary title="dash.jobs" empty="dash.jobs.empty" total={total}>
      {items.map((job) => (
        <li key={job.id} className={row}>
          <div className="min-w-0">
            <p className="font-medium break-words">{job.title}</p>
            <p className="text-muted text-sm">
              {job.approximateArea} · {t('dash.starts')} {formatDateTime(job.startAt)}
            </p>
          </div>
          <p className="text-sm">
            {t('dash.jobs.applications')} {job.openApplications}
          </p>
        </li>
      ))}
    </Summary>
  );
}

export function Bookings({ total, items }: FamilyDashboardResponse['bookings']) {
  const t = useT();
  return (
    <Summary title="dash.bookings" empty="dash.bookings.empty" total={total}>
      {items.map((booking) => (
        <li key={booking.id} className={row}>
          <div className="min-w-0">
            <p className="font-medium break-words">{booking.title}</p>
            <p className="text-muted text-sm">
              {booking.caregiverName} · {formatDateTime(booking.startAt)}
            </p>
          </div>
          <Badge tone="success">{t(`dash.bookings.${booking.status}`)}</Badge>
        </li>
      ))}
    </Summary>
  );
}
