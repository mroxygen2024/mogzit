import type { NotificationItem } from '@mogzit/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { Button, buttonClasses, Card } from '../../components/ui';
import { useT, type MessageKey } from '../../i18n';
import { api } from '../../lib/api';
import { useSession } from '../auth';

/** Every query key that shows notifications starts with 'notifications'. */
export function useMarkRead() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/me/notifications/${id}/read`, { method: 'POST' }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

/** Unread verification decisions for the signed-in family or nanny (NOT-01). */
export function Notices({ audience }: { audience: 'family' | 'nanny' }) {
  const t = useT();
  const session = useSession();
  const mine = session.status === 'authenticated' && session.user.role === audience;
  const key = ['notifications', mine ? session.user.id : null];
  const { data } = useQuery({
    queryKey: key,
    enabled: mine,
    refetchInterval: 60_000,
    queryFn: async () => (await api<NotificationItem[]>('/me/notifications')).data,
  });
  const read = useMarkRead();
  if (!mine || !Array.isArray(data) || data.length === 0) return null;

  return (
    <ul className="mb-6 flex flex-col gap-3" aria-live="polite">
      {data.map((notice) => (
        <li key={notice.id}>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <p>{t(`notice.verification.${notice.status}` as MessageKey)}</p>
            <div className="flex flex-wrap gap-2">
              <Link to={`/${audience}/verification`} className={buttonClasses('secondary')}>
                {t('notice.view')}
              </Link>
              <Button variant="ghost" onClick={() => read.mutate(notice.id)}>
                {t('action.dismiss')}
              </Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
