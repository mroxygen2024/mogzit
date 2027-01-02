import { createAdapters } from './adapters/index.js';
import { createApp } from './app.js';
import { createDb } from './config/db.js';
import { loadEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { createRedis } from './config/redis.js';
import { startKycRetention } from './modules/kyc/index.js';

const env = loadEnv();
const db = createDb(env.DATABASE_URL);
const redis = createRedis(env.REDIS_URL);
const adapters = createAdapters(env);
const app = createApp({
  env,
  db,
  adapters,
  redis,
  pingRedis: () =>
    redis.ping().then(
      () => true,
      () => false,
    ),
});

const stopRetention = startKycRetention({ env, db, adapters });
const server = app.listen(env.PORT, () => logger.info({ port: env.PORT }, 'api listening'));

async function shutdown() {
  server.close();
  stopRetention();
  await Promise.allSettled([db.$disconnect(), redis.quit()]);
  process.exit(0);
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
