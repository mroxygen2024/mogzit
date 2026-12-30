import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../apps/api/src/config/db.js';
import { prismaSessions } from '../../apps/api/src/modules/auth/sessions.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required (disposable database)');
const db = createDb(url);
const repository = prismaSessions(db);
const name = `Synthetic ${randomUUID()}`;
afterAll(async () => {
  await db.session.deleteMany({ where: { user: { name } } });
  await db.user.deleteMany({ where: { name } });
  await db.$disconnect();
});

async function signIn() {
  const user = await db.user.create({
    data: { name, role: 'family', passwordHash: 'synthetic-hash' },
  });
  const next = () => ({
    userId: user.id,
    familyId,
    refreshTokenHash: randomUUID(),
    expiresAt: new Date(Date.now() + 60_000),
  });
  const familyId = randomUUID();
  const first = next();
  await repository.create(first, 'synthetic-hash');
  const stored = (await repository.findByHash(first.refreshTokenHash))!;
  return { userId: user.id, familyId, stored, next };
}

describe('sessions (AUTH-03)', () => {
  it('lets a refresh token be used once, even by concurrent requests', async () => {
    const { userId, familyId, stored, next } = await signIn();
    const results = await Promise.all([
      repository.rotate(stored, next()),
      repository.rotate(stored, next()),
    ]);
    expect(results.sort()).toEqual([false, true]);
    expect(await db.session.count({ where: { userId } })).toBe(2);
    expect(await repository.isLive(userId, familyId)).toBe(true);
  });

  it('leaves nothing live when revocation races a rotation', async () => {
    const { userId, familyId, stored, next } = await signIn();
    await Promise.all([repository.rotate(stored, next()), repository.revokeUser(userId)]);
    // Whichever ran first, no replacement may survive unless it was never made.
    expect(await repository.isLive(userId, familyId)).toBe(false);
  });

  it('revokes one family without touching another user', async () => {
    const a = await signIn();
    const b = await signIn();
    await repository.revokeFamily(a.userId, a.familyId);
    expect(await repository.isLive(a.userId, a.familyId)).toBe(false);
    expect(await repository.isLive(b.userId, b.familyId)).toBe(true);
    expect(await repository.rotate(a.stored, a.next())).toBe(false);
  });

  it('replaces a password once and revokes every session (AUTH-04)', async () => {
    const { userId, familyId, stored, next } = await signIn();
    const results = await Promise.all([
      repository.resetPassword(userId, 'synthetic-hash', 'first-hash'),
      repository.resetPassword(userId, 'synthetic-hash', 'second-hash'),
    ]);
    expect(results.sort()).toEqual([false, true]);
    expect(await repository.isLive(userId, familyId)).toBe(false);
    expect(await repository.rotate(stored, next())).toBe(false);
    // A sign-in that checked the old password gets no session.
    expect(await repository.create(next(), 'synthetic-hash')).toBe(false);
  });

  it('leaves no session from the old password when sign-in races a reset', async () => {
    const { userId, next } = await signIn();
    await Promise.all([
      repository.create(next(), 'synthetic-hash'),
      repository.resetPassword(userId, 'synthetic-hash', 'new-hash'),
    ]);
    expect(await db.session.count({ where: { userId, revokedAt: null } })).toBe(0);
  });
});
