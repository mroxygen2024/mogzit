import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';

afterEach(() => vi.unstubAllGlobals());

const respond = (status: number, body: unknown) =>
  vi.stubGlobal('fetch', async () => new Response(JSON.stringify(body), { status }));

describe('api client', () => {
  it('returns the data envelope', async () => {
    respond(200, { data: { ok: true }, meta: {} });
    await expect(api('/x')).resolves.toMatchObject({ data: { ok: true } });
  });

  it('turns the error envelope and network failures into ApiError', async () => {
    respond(422, {
      error: { code: 'VALIDATION_FAILED', message: 'Bad', fieldErrors: {}, requestId: 'r' },
    });
    await expect(api('/x')).rejects.toMatchObject({ code: 'VALIDATION_FAILED', requestId: 'r' });
    vi.stubGlobal('fetch', async () => Promise.reject(new TypeError()));
    await expect(api('/x')).rejects.toMatchObject({ code: 'NETWORK' });
  });
});
