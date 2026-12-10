import { describe, expect, it } from 'vitest';
import { Client, pngBytes } from './helpers';

async function person(handle: string, posts = 1) {
  const c = new Client();
  await c.signIn(`${handle}@example.test`);
  await c.withHandle(handle);
  for (let i = 0; i < posts; i++) {
    const up = await c.upload(pngBytes(8, 8));
    await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: `p${i}` });
  }
  return c;
}

const handles = (r: any) => r.body.users.map((u: any) => u.handle);
const reasonOf = (r: any, h: string) => r.body.users.find((u: any) => u.handle === h)?.reason;

describe('suggestions', () => {
  it('ranks friends of follows first with the reason and count', async () => {
    const me = await person('sg_me', 0);
    const a = await person('sg_a');
    const b = await person('sg_b');
    const star = await person('sg_star');
    const solo = await person('sg_solo');
    const stranger = await person('sg_stranger');
    await me.json('POST', '/v1/follows/sg_a');
    await me.json('POST', '/v1/follows/sg_b');
    await a.json('POST', '/v1/follows/sg_star');
    await b.json('POST', '/v1/follows/sg_star');
    await a.json('POST', '/v1/follows/sg_solo');
    void stranger;

    const r = await me.json('GET', '/v1/suggestions');
    expect(r.status).toBe(200);
    const list = handles(r);
    expect(list.slice(0, 2)).toEqual(['sg_star', 'sg_solo']);
    expect(reasonOf(r, 'sg_star')).toMatch(/^Followed by @sg_[ab] and 1 other$/);
    expect(reasonOf(r, 'sg_solo')).toBe('Followed by @sg_a');
    expect(list).toContain('sg_stranger');
    expect(reasonOf(r, 'sg_stranger')).toBe('Posting this week');
    expect(r.body.users.every((u: any) => typeof u.reason === 'string' && u.reason)).toBe(true);
    expect(r.body.users[0].viewer).toMatchObject({ following: false });
  });

  it('says "others" for 2 or more', async () => {
    const me = await person('sg2_me', 0);
    const [a, b, c] = [await person('sg2_a'), await person('sg2_b'), await person('sg2_c')];
    const star = await person('sg2_star');
    void star;
    for (const [p, h] of [[me, 'sg2_a'], [me, 'sg2_b'], [me, 'sg2_c'], [a, 'sg2_star'], [b, 'sg2_star'], [c, 'sg2_star']] as const) await p.json('POST', `/v1/follows/${h}`);
    const r = await me.json('GET', '/v1/suggestions');
    expect(reasonOf(r, 'sg2_star')).toMatch(/^Followed by @sg2_[abc] and 2 others$/);
  });

  it('leaves out yourself, people you follow, blocked, blocked-by, muted and people with no posts', async () => {
    const me = await person('sx_me');
    const followed = await person('sx_followed');
    const blocked = await person('sx_blocked');
    const blocker = await person('sx_blocker');
    const muted = await person('sx_muted');
    await person('sx_noposts', 0);
    await person('sx_ok');
    await me.json('POST', '/v1/follows/sx_followed');
    await me.json('POST', '/v1/blocks/sx_blocked');
    await blocker.json('POST', '/v1/blocks/sx_me');
    await me.json('POST', '/v1/mutes/sx_muted');
    void followed; void blocked; void muted;

    const list = handles(await me.json('GET', '/v1/suggestions'));
    expect(list).toContain('sx_ok');
    for (const h of ['sx_me', 'sx_followed', 'sx_blocked', 'sx_blocker', 'sx_muted', 'sx_noposts']) expect(list).not.toContain(h);
  });

  it('needs a signed-in user', async () => {
    expect((await new Client().json('GET', '/v1/suggestions')).status).toBe(401);
  });

  it('returns at most 20', async () => {
    const me = await person('sl_me', 0);
    for (let i = 0; i < 22; i++) await person(`sl_p${i}`);
    const r = await me.json('GET', '/v1/suggestions');
    expect(r.body.users.length).toBe(20);
  });

  it('never suggests demo, review or e2e test accounts', async () => {
    const me = await person('sx_me', 0);
    const demo = new Client();
    await demo.signIn('sx_demo@example.com');
    await demo.withHandle('sx_demo');
    const up = await demo.upload(pngBytes(8, 8));
    await demo.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'demo' });
    await person('e2e_sx');
    await person('sx_real');
    const list = handles(await me.json('GET', '/v1/suggestions'));
    expect(list).toContain('sx_real');
    expect(list).not.toContain('sx_demo');
    expect(list).not.toContain('e2e_sx');
  });
});
