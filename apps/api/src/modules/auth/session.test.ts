import { createHmac, randomUUID } from 'node:crypto';
import { ACCESS_TOKEN_TTL_SECONDS, API_PREFIX, SESSION_TTL_SECONDS } from '@mogzit/contracts';
import bcrypt from 'bcryptjs';
import express, { Router } from 'express';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockOtpSender } from '../../adapters/mocks.js';
import { authenticate, requirePermission, requireRole } from '../../middleware/auth.js';
import { errorHandler } from '../../middleware/errors.js';
import { requestId } from '../../middleware/request-id.js';
import { memoryOtpStore } from './otp-store.js';
import { registerAuthRoutes } from './routes.js';
import { registrationService } from './service.js';
import { registerSessionRoutes } from './session-routes.js';
import { LOGIN_POLICY, sessionService, type SessionDeps } from './session-service.js';
import type { SessionRepository, StoredSession } from './sessions.js';

const ORIGIN = 'http://localhost:5173';
const KEY = 'synthetic-signing-key';
const PHONE = '+251911000000';
const PASSWORD = 'synthetic passphrase';
const digest = createHmac('sha256', 'synthetic-digest-key').update(PHONE).digest('hex');

interface FakeUser {
  id: string;
  name: string;
  role: 'family' | 'nanny' | 'admin';
  status: 'ACTIVE' | 'SUSPENDED';
  phoneDigest: string;
  passwordHash: string;
  phoneVerifiedAt: Date | null;
  adminAssignment_userId: { role: { adminPermission_roleId: { permissionKey: string }[] } }[];
}

function memorySessions(): SessionRepository & { rows: StoredSession[] } {
  const rows: StoredSession[] = [];
  const revoke = (match: (row: StoredSession) => boolean) => {
    for (const row of rows) if (match(row)) row.revokedAt ??= new Date();
  };
  return {
    rows,
    async create(session) {
      rows.push({ ...session, id: randomUUID(), revokedAt: null });
      return true;
    },
    async resetPassword() {
      return false;
    },
    async findByHash(hash) {
      const row = rows.find((r) => r.refreshTokenHash === hash);
      return row ? { ...row } : null;
    },
    async rotate(current, next) {
      const row = rows.find((r) => r.id === current.id && !r.revokedAt);
      if (!row) return false;
      row.revokedAt = new Date();
      await this.create(next, '');
      return true;
    },
    async revokeFamily(userId, familyId) {
      revoke((r) => r.userId === userId && r.familyId === familyId);
    },
    async revokeUser(userId) {
      revoke((r) => r.userId === userId);
    },
    async isLive(userId, familyId) {
      return rows.some(
        (r) =>
          r.userId === userId &&
          r.familyId === familyId &&
          !r.revokedAt &&
          r.expiresAt.getTime() > Date.now(),
      );
    },
  };
}

async function setup(overrides: Partial<FakeUser> = {}) {
  const user: FakeUser = {
    id: randomUUID(),
    name: 'Synthetic Person',
    role: 'family',
    status: 'ACTIVE',
    phoneDigest: digest,
    passwordHash: await bcrypt.hash(PASSWORD, 4),
    phoneVerifiedAt: new Date(),
    adminAssignment_userId: [],
    ...overrides,
  };
  const db = {
    user: {
      findUnique: async ({ where }: { where: { id?: string; phoneDigest?: string } }) =>
        where.id === user.id || where.phoneDigest === user.phoneDigest ? user : null,
      update: async ({ data }: { data: Partial<FakeUser> }) => Object.assign(user, data),
    },
  } as unknown as SessionDeps['db'];
  const otp = mockOtpSender();
  const store = memoryOtpStore();
  const registration = registrationService({
    db,
    otp,
    store,
    digestKey: 'synthetic-digest-key',
    passwordCost: 4,
  });
  const sessions = memorySessions();
  const service = sessionService({
    db,
    sessions,
    store,
    signingKey: KEY,
    digestKey: 'synthetic-digest-key',
    verifyPhone: registration.verifyExisting,
    passwordCost: 4,
  });

  const router = Router();
  registerAuthRoutes(router, registration);
  registerSessionRoutes(router, service, { APP_ORIGIN: ORIGIN, NODE_ENV: 'test' });
  const ok = (_req: unknown, res: express.Response) => void res.json({});
  router.get('/family-only', requireRole('family'), ok);
  router.get('/admin-only', requireRole('admin'), ok);
  router.get('/payments', requirePermission('payment:review'), ok);
  const app = express();
  app.use(requestId, express.json(), authenticate(service.authenticate));
  app.use(API_PREFIX, router);
  app.use(errorHandler);

  const post = (path: string, body: object = {}, cookie?: string) => {
    const test = request(app).post(`${API_PREFIX}/auth/${path}`).set('origin', ORIGIN);
    return (cookie ? test.set('cookie', cookie) : test).send(body);
  };
  const get = (path: string, token?: string) => {
    const test = request(app).get(`${API_PREFIX}/${path}`);
    return token ? test.set('authorization', `Bearer ${token}`) : test;
  };
  const login = async (password = PASSWORD) => {
    const res = await post('login', { phone: '0911000000', password }).expect(200);
    return { res, token: res.body.data.accessToken as string, cookie: cookieOf(res) };
  };
  return { user, sessions, otp, app, post, get, login };
}

const cookieOf = (res: request.Response) =>
  String(res.headers['set-cookie']?.[0] ?? '').split(';')[0]!;
const later = (seconds: number) => vi.setSystemTime(Date.now() + seconds * 1000);

afterEach(() => vi.useRealTimers());

describe('login (AUTH-03)', () => {
  it('issues an access token and an HttpOnly refresh cookie', async () => {
    const { login, sessions } = await setup();
    const { res, cookie } = await login();
    expect(res.body.data).toMatchObject({
      status: 'authenticated',
      user: { name: 'Synthetic Person', role: 'family' },
    });
    const header = String(res.headers['set-cookie']);
    expect(header).toMatch(/HttpOnly/);
    expect(header).toMatch(/SameSite=Strict/);
    expect(header).toMatch(/Path=\/api\/v1\/auth/);
    const secret = cookie.split('=')[1]!;
    expect(JSON.stringify(res.body)).not.toContain(secret);
    expect(JSON.stringify(sessions.rows)).not.toContain(secret);
  });

  it('answers a wrong password and an unknown number identically', async () => {
    const { post } = await setup();
    const strip = ({ requestId: _id, ...error }: Record<string, unknown>) => error;
    const wrong = await post('login', { phone: PHONE, password: 'not the one' }).expect(401);
    const unknown = await post('login', { phone: '0922000000', password: PASSWORD }).expect(401);
    expect(strip(wrong.body.error)).toEqual(strip(unknown.body.error));
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });

  it('locks a number temporarily, registered or not', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, login } = await setup();
    for (const phone of [PHONE, '+251922000000']) {
      for (let i = 0; i < LOGIN_POLICY.attemptsPerPhoneAndIp; i += 1) {
        await post('login', { phone, password: 'wrong' }).expect(401);
      }
      await post('login', { phone, password: PASSWORD }).expect(429);
    }
    later(LOGIN_POLICY.windowSeconds + 1);
    await login();
  });

  it('forgets earlier failures after a successful sign-in', async () => {
    const { post, login } = await setup();
    for (let round = 0; round < 3; round += 1) {
      for (let i = 1; i < LOGIN_POLICY.attemptsPerPhoneAndIp; i += 1) {
        await post('login', { phone: PHONE, password: 'wrong' }).expect(401);
      }
      await login();
    }
  });

  it('refuses a suspended account only after the right password', async () => {
    const { post } = await setup({ status: 'SUSPENDED' });
    await post('login', { phone: PHONE, password: 'wrong' }).expect(401);
    await post('login', { phone: PHONE, password: PASSWORD }).expect(403);
  });

  it('sends an unverified account to phone verification without a session', async () => {
    const { post, otp, user, login } = await setup({ phoneVerifiedAt: null });
    const res = await post('login', { phone: PHONE, password: PASSWORD }).expect(200);
    expect(res.body.data.status).toBe('verification_required');
    expect(res.body.data.accessToken).toBeUndefined();
    expect(res.headers['set-cookie']).toBeUndefined();
    await post('otp/verify', {
      challengeId: res.body.data.challenge.challengeId,
      code: otp.lastCode(PHONE),
    }).expect(200);
    expect(user.phoneVerifiedAt).toBeInstanceOf(Date);
    await login();
  });

  it('ends the session that a new sign-in replaces', async () => {
    const { post, login } = await setup();
    const first = await login();
    await post('login', { phone: PHONE, password: PASSWORD }, first.cookie).expect(200);
    await post('refresh', {}, first.cookie).expect(401);
  });
});

describe('refresh rotation (AUTH-03)', () => {
  it('replaces the refresh token and keeps the absolute expiry', async () => {
    const { post, login, sessions, get } = await setup();
    const { cookie } = await login();
    const res = await post('refresh', {}, cookie).expect(200);
    expect(cookieOf(res)).not.toBe(cookie);
    expect(sessions.rows[1]!.expiresAt).toEqual(sessions.rows[0]!.expiresAt);
    await get('family-only', res.body.data.accessToken).expect(200);
  });

  it('ends the whole sign-in when a used token comes back', async () => {
    const { post, login, get } = await setup();
    const { cookie } = await login();
    const rotated = await post('refresh', {}, cookie).expect(200);
    const replay = await post('refresh', {}, cookie).expect(401);
    expect(String(replay.headers['set-cookie'])).toMatch(/mogzit_refresh=;/);
    await post('refresh', {}, cookieOf(rotated)).expect(401);
    await get('family-only', rotated.body.data.accessToken).expect(401);
  });

  it('renews an expired access token until the session expires', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { post, login, get } = await setup();
    const { token, cookie } = await login();
    later(ACCESS_TOKEN_TTL_SECONDS + 1);
    await get('family-only', token).expect(401);
    const res = await post('refresh', {}, cookie).expect(200);
    await get('family-only', res.body.data.accessToken).expect(200);
    later(SESSION_TTL_SECONDS);
    await post('refresh', {}, cookieOf(res)).expect(401);
  });

  it('rejects a missing or unknown cookie', async () => {
    const { post } = await setup();
    await post('refresh').expect(401);
    await post('refresh', {}, 'mogzit_refresh=made-up').expect(401);
  });
});

describe('logout (AUTH-03)', () => {
  it('ends this device and leaves the others', async () => {
    const { post, login, get } = await setup();
    const phone = await login();
    const laptop = await login();
    const res = await post('logout', {}, phone.cookie).expect(200);
    expect(String(res.headers['set-cookie'])).toMatch(/mogzit_refresh=;/);
    await post('refresh', {}, phone.cookie).expect(401);
    await get('family-only', phone.token).expect(401);
    await get('family-only', laptop.token).expect(200);
    await post('logout').expect(200);
  });

  it('ends every device, and only for a signed-in caller', async () => {
    const { post, login, app } = await setup();
    const phone = await login();
    const laptop = await login();
    await post('logout-all', {}, phone.cookie).expect(401);
    await request(app)
      .post(`${API_PREFIX}/auth/logout-all`)
      .set('origin', ORIGIN)
      .set('authorization', `Bearer ${phone.token}`)
      .expect(200);
    await post('refresh', {}, phone.cookie).expect(401);
    await post('refresh', {}, laptop.cookie).expect(401);
  });
});

describe('protection (AUTH-01, AUTH-05)', () => {
  it('refuses cookie routes from another or missing origin', async () => {
    const { app, login, post } = await setup();
    const { cookie } = await login();
    for (const path of ['login', 'refresh', 'logout', 'logout-all']) {
      const send = () => request(app).post(`${API_PREFIX}/auth/${path}`).set('cookie', cookie);
      await send().expect(403);
      await send().set('origin', 'https://attacker.example').expect(403);
    }
    await post('refresh', {}, cookie).expect(200);
  });

  it('blocks guests, other roles and tampered tokens', async () => {
    const { login, get } = await setup();
    const { token } = await login();
    await get('family-only').expect(401);
    await get('admin-only', token).expect(403);
    await get('payments', token).expect(403);
    const [header, payload, signature] = token.split('.');
    const forged = Buffer.from(
      JSON.stringify({ ...JSON.parse(atob(payload!)), sub: randomUUID() }),
    ).toString('base64url');
    const none = Buffer.from('{"alg":"none"}').toString('base64url');
    await get('family-only', `${header}.${forged}.${signature}`).expect(401);
    await get('family-only', `${none}.${payload}.`).expect(401);
  });

  it('takes the role and permissions from the database on every request', async () => {
    const { login, get, user } = await setup({ role: 'admin' });
    const { token } = await login();
    await get('payments', token).expect(403);
    user.adminAssignment_userId = [
      { role: { adminPermission_roleId: [{ permissionKey: 'payment:review' }] } },
    ];
    await get('payments', token).expect(200);
    user.role = 'nanny';
    await get('payments', token).expect(403);
  });

  it('cuts off a suspended account at once', async () => {
    const { login, get, post, user } = await setup();
    const { token, cookie } = await login();
    user.status = 'SUSPENDED';
    await get('family-only', token).expect(401);
    await post('refresh', {}, cookie).expect(401);
  });
});
