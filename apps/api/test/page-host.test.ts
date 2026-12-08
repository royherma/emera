import { describe, expect, it } from 'vitest';
import app from '../src/index';
import { makeEnv } from './helpers';

const env = makeEnv({ PUBLIC_ORIGIN: 'https://emera.social' });
const get = (url: string) => app.fetch(new Request(url, { redirect: 'manual' }), env, { waitUntil() {}, passThroughOnException() {} } as any);

describe('public pages on the API host', () => {
  it('301s page routes on api.emera.social to emera.social', async () => {
    for (const path of ['/', '/@someone', '/p/abc123?x=1', '/invite/CODE']) {
      const r = await get(`https://api.emera.social${path}`);
      expect(r.status).toBe(301);
      expect(r.headers.get('location')).toBe(`https://emera.social${path}`);
    }
  });

  it('serves pages on the site host and leaves API routes alone', async () => {
    expect((await get('https://emera.social/p/missing')).status).toBe(404);
    expect((await get('https://api.emera.social/health')).status).not.toBe(301);
  });
});
