import { randomUUID } from 'node:crypto';
import { API_PREFIX, type UserRole } from '@mogzit/contracts';
import express, { Router } from 'express';
import sharp from 'sharp';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { memoryStorage } from '../../adapters/mocks.js';
import type { Db } from '../../config/db.js';
import { authenticate } from '../../middleware/auth.js';
import { errorHandler } from '../../middleware/errors.js';
import { requestId } from '../../middleware/request-id.js';
import { registerAvatarRoutes } from './avatar-routes.js';
import { registerFamilyProfileRoutes } from './family-routes.js';
import { familyProfileService } from './family-service.js';

const EMPTY = { careTypes: [], languages: [], childAgeRanges: [], onboardingStep: 0 };

interface Update {
  name?: string;
  familyProfile_userId: { upsert: { create: object; update: object } };
}

function setup() {
  const rows = new Map<string, { name: string; familyProfile_userId: object | null }>();
  const db = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => rows.get(where.id),
      update: async ({ where, data }: { where: { id: string }; data: Update }) => {
        const row = rows.get(where.id)!;
        row.name = data.name ?? row.name;
        const { create, update } = data.familyProfile_userId.upsert;
        const set = Object.entries(row.familyProfile_userId ? update : create);
        row.familyProfile_userId = {
          ...(row.familyProfile_userId ?? EMPTY),
          ...Object.fromEntries(set.filter(([, value]) => value !== undefined)),
        };
      },
    },
  } as unknown as Db;
  const router = Router();
  const service = familyProfileService({ db, storage: memoryStorage() });
  registerFamilyProfileRoutes(router, service);
  // Only family accounts upload in these tests.
  registerAvatarRoutes(router, { family: service, nanny: service });
  const app = express();
  app.use(
    requestId,
    express.json(),
    authenticate(async (req) => {
      const [userId, role] = (req.get('authorization') ?? '').split(' ');
      return role ? { userId: userId!, role: role as UserRole, permissions: [] } : null;
    }),
  );
  app.use(API_PREFIX, router);
  app.use(errorHandler);

  const account = (role: UserRole = 'family') => {
    const id = randomUUID();
    rows.set(id, { name: 'Synthetic Person', familyProfile_userId: null });
    const call = (method: 'get' | 'patch' | 'post', path: string) =>
      request(app)[method](`${API_PREFIX}/me/${path}`).set('authorization', `${id} ${role}`);
    return { call };
  };
  return { app, account };
}

describe('family profile (PROF-01, PROF-04)', () => {
  it('saves progress for its owner only', async () => {
    const { account, app } = setup();
    const owner = account();
    const other = account();
    await owner.call('patch', 'profile').send({ subCity: 'Bole', onboardingStep: 2 }).expect(200);
    await owner.call('patch', 'profile').send({ city: 'Addis Ababa', onboardingStep: 1 });
    const saved = await owner.call('get', 'profile').expect(200);
    expect(saved.body.data).toMatchObject({ subCity: 'Bole', onboardingStep: 2 });
    const theirs = await other.call('get', 'profile').expect(200);
    expect(theirs.body.data).toMatchObject({ subCity: null, onboardingStep: 0 });
    await request(app).patch(`${API_PREFIX}/me/profile`).send({}).expect(401);
    await account('nanny').call('patch', 'profile').send({}).expect(403);
  });

  it('rejects unknown fields such as another user id or a child’s name', async () => {
    const { account } = setup();
    const { call } = account();
    await call('patch', 'profile').send({ userId: randomUUID() }).expect(422);
    await call('patch', 'profile').send({ childName: 'x' }).expect(422);
  });

  it('re-encodes a photo without metadata and refuses other files', async () => {
    const { account } = setup();
    const { call } = account();
    const jpeg = await sharp({
      create: { width: 20, height: 20, channels: 3, background: '#fff' },
    })
      .withExif({ IFD0: { Copyright: 'synthetic' } })
      .jpeg()
      .toBuffer();
    await call('post', 'avatar').attach('photo', jpeg, 'a.jpg').expect(200);
    const res = await call('get', 'avatar').expect(200);
    const stored = Buffer.from(res.body.data.dataUrl.split(',')[1], 'base64');
    expect((await sharp(stored).metadata()).exif).toBeUndefined();
    await call('post', 'avatar').attach('photo', Buffer.from('<svg/>'), 'a.jpg').expect(422);
  });
});
