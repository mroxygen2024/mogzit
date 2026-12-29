import { Worker, type Processor } from 'bullmq';
import { loadEnv } from './config/env.js';
import { logger } from './config/logger.js';

const env = loadEnv();

// Modules register their idempotent processors here, keyed by queue name.
const processors: Record<string, Processor> = {};

const workers = Object.entries(processors).map(
  ([name, processor]) => new Worker(name, processor, { connection: { url: env.REDIS_URL } }),
);
logger.info({ queues: workers.length }, 'worker started');
// Keeps the process alive while no queues are registered.
const idle = setInterval(() => {}, 60_000);

async function shutdown() {
  clearInterval(idle);
  await Promise.all(workers.map((w) => w.close()));
  process.exit(0);
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
