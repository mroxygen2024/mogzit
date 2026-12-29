import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { localPrivateStorage } from './local-storage.js';
import { mockIdentityProvider, mockPaymentVerifier } from './mocks.js';

describe('mock adapters', () => {
  it('labels results as mock and fails unknown identity sessions', async () => {
    const identity = mockIdentityProvider();
    const { providerSessionRef } = await identity.startSession({ userId: 'u' });
    expect(await identity.getResult(providerSessionRef)).toEqual({
      outcome: 'passed',
      environment: 'mock',
    });
    expect((await identity.getResult('forged')).outcome).toBe('failed');
  });

  it('does not treat arbitrary payment references as matched', async () => {
    const result = await mockPaymentVerifier.verify({
      reference: 'ANY',
      amount: '1',
      currency: 'ETB',
    });
    expect(result.outcome).toBe('unverifiable');
  });
});

describe('local private storage', () => {
  it('round-trips and rejects path traversal', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'mogzit-'));
    const storage = localPrivateStorage(dir);
    const { key } = await storage.put(new Uint8Array([1, 2]));
    expect([...(await storage.get(key))]).toEqual([1, 2]);
    await expect(storage.get('../../etc/passwd')).rejects.toThrow('invalid object key');
    await storage.delete(key);
    await rm(dir, { recursive: true });
  });
});
