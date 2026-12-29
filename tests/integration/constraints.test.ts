import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../apps/api/src/config/db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required (disposable database)');
const db = createDb(url);
afterAll(() => db.$disconnect());

class Rollback extends Error {}
type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** Runs inside a transaction that is always rolled back. */
async function isolated(run: (tx: Tx) => Promise<void>) {
  await expect(
    db.$transaction(async (tx) => {
      await run(tx);
      throw new Rollback();
    }),
  ).rejects.toThrow(Rollback);
}

describe('database constraints', () => {
  it('keeps audit events append-only', async () => {
    await expect(
      db.$transaction(async (tx) => {
        const event = await tx.auditEvent.create({
          data: { action: 'test', resourceType: 't', resourceId: '1', requestId: randomUUID() },
        });
        await tx.auditEvent.delete({ where: { id: event.id } });
      }),
    ).rejects.toThrow(/append-only/);
  });

  it('rejects blocking yourself', async () => {
    await isolated(async (tx) => {
      const user = await tx.user.create({
        data: { role: 'family', name: 'Synthetic', passwordHash: 'x' },
      });
      await expect(
        tx.block.create({ data: { blockerId: user.id, blockedId: user.id } }),
      ).rejects.toThrow(/blocks_not_self/);
    });
  });

  it('has the booking overlap exclusion constraint', async () => {
    const rows = await db.$queryRaw<{ contype: string }[]>`
      SELECT contype::text FROM pg_constraint WHERE conname = 'bookings_no_nanny_overlap'`;
    expect(rows).toEqual([{ contype: 'x' }]);
  });
});
