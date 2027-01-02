import type { Redis } from 'ioredis';
import { AppError } from '../../middleware/errors.js';

export interface OtpChallenge {
  phone: string;
  phoneDigest: string;
  codeHash: string;
  codeExpiresAt: number;
  version: number;
  /** An existing account that still has to verify its phone. */
  userId?: string;
  /** Null when there is no account to create. Without userId the challenge can never succeed. */
  pending: {
    role: 'family' | 'nanny';
    name: string;
    passwordHash: string;
    consentedAt: string;
  } | null;
}

/** Short-lived state: challenges and throttle counters. */
export interface OtpStore {
  /** Counts a hit in a fixed window that starts with the first hit. */
  hit(key: string, windowSeconds: number): Promise<number>;
  /** Forgets a counter. */
  clear(key: string): Promise<void>;
  save<T = OtpChallenge>(id: string, value: T, ttlSeconds: number): Promise<void>;
  load<T = OtpChallenge>(id: string): Promise<T | null>;
  /** True for exactly one caller, which makes a challenge single use. */
  consume(id: string): Promise<boolean>;
}

const unavailable = () => {
  throw new AppError('DEPENDENCY_UNAVAILABLE', 'Try again in a moment');
};

export function redisOtpStore(redis: Redis): OtpStore {
  const counter = (key: string) => `auth:count:${key}`;
  const record = (id: string) => `auth:otp:${id}`;
  return {
    async hit(key, windowSeconds) {
      const results = await redis
        .multi()
        .set(counter(key), 0, 'EX', windowSeconds, 'NX')
        .incr(counter(key))
        .exec()
        .catch(unavailable);
      const [error, count] = results?.[1] ?? [new Error('aborted'), 0];
      if (error) unavailable();
      return Number(count);
    },
    async clear(key) {
      await redis.del(counter(key)).catch(unavailable);
    },
    async save(id, value, ttlSeconds) {
      await redis.set(record(id), JSON.stringify(value), 'EX', ttlSeconds).catch(unavailable);
    },
    async load<T>(id: string) {
      const value = await redis.get(record(id)).catch(unavailable);
      return value ? (JSON.parse(value) as T) : null;
    },
    async consume(id) {
      return (await redis.del(record(id)).catch(unavailable)) === 1;
    },
  };
}

export function memoryOtpStore(now: () => number = Date.now): OtpStore {
  const values = new Map<string, { value: unknown; expiresAt: number }>();
  const read = (key: string) => {
    const entry = values.get(key);
    return entry && entry.expiresAt > now() ? entry : undefined;
  };
  return {
    async hit(key, windowSeconds) {
      const entry = read(`count:${key}`) ?? { value: 0, expiresAt: now() + windowSeconds * 1000 };
      entry.value = (entry.value as number) + 1;
      values.set(`count:${key}`, entry);
      return entry.value as number;
    },
    async clear(key) {
      values.delete(`count:${key}`);
    },
    async save(id, value, ttlSeconds) {
      values.set(id, { value, expiresAt: now() + ttlSeconds * 1000 });
    },
    async load<T>(id: string) {
      return (read(id)?.value as T | undefined) ?? null;
    },
    async consume(id) {
      const found = read(id) !== undefined;
      values.delete(id);
      return found;
    },
  };
}
