import { Redis } from 'ioredis';
import { logger } from './logger.js';

export function createRedis(url: string) {
  // Fail commands quickly so readiness reports an outage instead of hanging.
  const redis = new Redis(url, { maxRetriesPerRequest: 1 });
  redis.on('error', () => logger.warn('redis unavailable'));
  return redis;
}
