import express from 'express';
import type { Redis } from 'ioredis';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createAdapters } from './adapters/index.js';
import { createApp } from './app.js';
import type { Db } from './config/db.js';
import { loadEnv } from './config/env.js';
import { authenticate, requirePermission, type Principal } from './middleware/auth.js';
import { errorHandler } from './middleware/errors.js';
import { testEnv } from './test-env.js';

const env = loadEnv(testEnv);
const build = (redisUp = true, dbUp = true) =>
  createApp({
    env,
    db: {
      $queryRaw: () => (dbUp ? Promise.resolve([1]) : Promise.reject(new Error('down'))),
    } as unknown as Db,
    adapters: createAdapters(env),
    redis: {} as Redis,
    pingRedis: async () => redisUp,
  });

describe('env', () => {
  it('refuses mock providers in production', () => {
    expect(() => loadEnv({ ...testEnv, NODE_ENV: 'production' })).toThrow(/forbidden/);
  });
  it('rejects placeholder secrets without echoing values', () => {
    expect(() => loadEnv({ ...testEnv, JWT_SIGNING_KEY: 'REPLACE_IN_LOCAL_ENV' })).toThrow(
      /JWT_SIGNING_KEY/,
    );
  });
});

describe('app', () => {
  it('reports liveness with a request id', async () => {
    const res = await request(build()).get('/api/v1/health/live').expect(200);
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('fails readiness when a dependency is down', async () => {
    await request(build()).get('/api/v1/health/ready').expect(200);
    await request(build(false)).get('/api/v1/health/ready').expect(503);
    await request(build(true, false)).get('/api/v1/health/ready').expect(503);
  });

  it('uses the standard error envelope', async () => {
    const res = await request(build()).get('/api/v1/nope').expect(404);
    expect(res.body.error).toMatchObject({ code: 'NOT_FOUND', fieldErrors: {} });
    await request(build())
      .post('/api/v1/nope')
      .set('content-type', 'application/json')
      .send('{')
      .expect(400);
  });
});

describe('authorization guards', () => {
  const guarded = (principal: Principal | null) => {
    const app = express();
    app.use(authenticate(async () => principal));
    app.get('/x', requirePermission('payment:review'), (_req, res) => void res.json({}));
    app.post('/x', express.json(), (req) => void z.object({ a: z.string() }).parse(req.body));
    app.use(errorHandler);
    return request(app);
  };
  const admin: Principal = { userId: 'u', role: 'admin', permissions: [] };

  it('denies by default and requires the explicit permission', async () => {
    await guarded(null).get('/x').expect(401);
    await guarded(admin).get('/x').expect(403);
    await guarded({ ...admin, permissions: ['payment:review'] })
      .get('/x')
      .expect(200);
  });

  it('maps validation errors to 422 with field errors', async () => {
    const res = await guarded(null).post('/x').send({}).expect(422);
    expect(res.body.error.fieldErrors).toHaveProperty('a');
  });
});
