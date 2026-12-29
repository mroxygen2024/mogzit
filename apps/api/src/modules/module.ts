import type { Router } from 'express';
import type { Redis } from 'ioredis';
import type { Db } from '../config/db.js';
import type { Env } from '../config/env.js';
import type { Adapters } from '../adapters/index.js';

export interface ModuleDeps {
  env: Env;
  db: Db;
  adapters: Adapters;
  /** Namespace keys by module. */
  redis: Redis;
  /** Resolves true when Redis answers. */
  pingRedis: () => Promise<boolean>;
}

/**
 * A module owns its routes, services and repositories. Other modules may import
 * only from its index.ts. Paths are relative to /api/v1.
 */
export interface ApiModule {
  name: string;
  register: (router: Router, deps: ModuleDeps) => void;
}
