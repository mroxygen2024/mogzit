import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import type { PrivateStorage } from './ports.js';

const KEY = /^[0-9a-f-]{36}$/;

/** Development only. Encryption at rest is a tracked task (roadmap F-02). */
export function localPrivateStorage(directory = resolve('var/private')): PrivateStorage {
  const pathFor = (key: string) => {
    if (!KEY.test(key)) throw new Error('invalid object key');
    return join(directory, key);
  };
  return {
    async put(data) {
      const key = randomUUID();
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(pathFor(key), data, { mode: 0o600 });
      return { key };
    },
    get: async (key) => readFile(pathFor(key)),
    delete: async (key) => rm(pathFor(key), { force: true }),
  };
}
