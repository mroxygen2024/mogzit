import type { Redis } from 'ioredis';
import { AppError } from '../../middleware/errors.js';

export interface OtpChallenge {
  phone: string;
  phoneDigest: string;
  codeHash: string;
  codeExpiresAt: number;
  version: number;
  /** Null when the number already has an account: the challenge can never succeed. */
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
  save(id: string, challenge: OtpChallenge, ttlSeconds: number): Promise<void>;
  load(id: string): Promise<OtpChallenge | null>;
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
    async save(id, challenge, ttlSeconds) {
      await redis.set(record(id), JSON.stringify(challenge), 'EX', ttlSeconds).catch(unavailable);
    },
    async load(id) {
      const value = await redis.get(record(id)).catch(unavailable);
      return value ? (JSON.parse(value) as OtpChallenge) : null;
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
    async save(id, challenge, ttlSeconds) {
      values.set(id, { value: challenge, expiresAt: now() + ttlSeconds * 1000 });
    },
    async load(id) {
      return (read(id)?.value as OtpChallenge | undefined) ?? null;
    },
    async consume(id) {
      const found = read(id) !== undefined;
      values.delete(id);
      return found;
    },
  };
}
