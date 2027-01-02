import type { NotificationItem } from '@mogzit/contracts';
import { z } from 'zod';
import type { Db } from '../../config/db.js';
import { principalOf, requireRole } from '../../middleware/auth.js';
import { AppError } from '../../middleware/errors.js';
import type { ApiModule } from '../module.js';

/** Pass the decision's transaction, so the notice exists exactly when the decision does. */
export async function notifyVerificationDecision(
  db: Pick<Db, 'notification'>,
  userId: string,
  status: NotificationItem['status'],
) {
  await db.notification.create({
    data: { userId, type: 'verification.decision', safePayload: { status } },
  });
}

// See docs/TEAM_OWNERSHIP.md for the owner and docs/DEVELOPMENT_ROADMAP.md for tasks.
export const notificationsModule: ApiModule = {
  name: 'notifications',
  register: (router, { db }) => {
    const signedIn = requireRole('family', 'nanny');

    /** The caller's unread notifications. */
    router.get('/me/notifications', signedIn, async (_req, res) => {
      const rows = await db.notification.findMany({
        where: { userId: principalOf(res).userId, type: 'verification.decision', readAt: null },
        orderBy: { createdAt: 'desc' },
        take: 20,
      });
      const data: NotificationItem[] = rows.map((row) => ({
        id: row.id,
        type: 'verification.decision',
        status: (row.safePayload as { status: NotificationItem['status'] }).status,
        createdAt: row.createdAt.toISOString(),
      }));
      res.set('cache-control', 'no-store').json({ data, meta: {} });
    });

    router.post('/me/notifications/:id/read', signedIn, async (req, res) => {
      const id = z.uuid().safeParse(req.params.id);
      const { count } = id.success
        ? await db.notification.updateMany({
            where: { id: id.data, userId: principalOf(res).userId },
            data: { readAt: new Date() },
          })
        : { count: 0 };
      if (count !== 1) throw new AppError('NOT_FOUND', 'Resource not found');
      res.json({ data: { id: id.data }, meta: {} });
    });
  },
};
