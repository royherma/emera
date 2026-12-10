import { describe, expect, it } from 'vitest';
import { Client, pngBytes } from './helpers';

async function person(handle: string) {
  const c = new Client();
  await c.signIn(`${handle}@example.test`);
  await c.withHandle(handle);
  return c;
}

async function post(c: Client, caption: string) {
  const up = await c.upload(pngBytes(8, 8));
  const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption });
  return res.body.post.id as string;
}

describe('why am I seeing this', () => {
  it('states the real rule on every feed, search and profile post', async () => {
    const [ana, ben] = [await person('ana_w'), await person('ben_w')];
    await post(ben, 'sunrise over the harbour');
    await ana.json('POST', '/v1/follows/ben_w');
    const seen = new Set<string>();
    const texts: string[] = [];
    const take = (posts: any[]) => posts.forEach((p) => { seen.add(p.why.rule); texts.push(p.why.text); });

    const following = (await ana.json('GET', '/v1/feed?mode=following')).body.posts;
    expect(following.length).toBeGreaterThan(0);
    for (const p of following) expect(p.why).toEqual({ rule: 'following', text: 'You follow @ben_w' });
    take(following);

    for (const client of [ana, new Client()]) {
      const all = (await client.json('GET', '/v1/feed')).body.posts;
      expect(all.length).toBeGreaterThan(0);
      for (const p of all) expect(p.why).toEqual({ rule: 'newest', text: 'Newest posts from everyone, in time order. Nothing is boosted or paid' });
      take(all);
    }

    const found = (await ana.json('GET', '/v1/search?q=harbour&type=posts')).body.posts;
    expect(found.length).toBeGreaterThan(0);
    for (const p of found) expect(p.why).toEqual({ rule: 'search', text: 'Matches your search for "harbour"' });
    take(found);

    const prof = (await ana.json('GET', '/v1/users/ben_w')).body.posts;
    expect(prof.length).toBeGreaterThan(0);
    for (const p of prof) expect(p.why).toEqual({ rule: 'profile', text: "On @ben_w's page" });
    take(prof);

    const cara = await person('cara_w');
    const shared = await post(cara, 'a tide pool');
    await ben.json('POST', `/v1/posts/${shared}/repost`);
    const reposted = (await ana.json('GET', '/v1/feed?mode=following')).body.posts.filter((p: any) => p.id === shared);
    expect(reposted).toHaveLength(1);
    expect(reposted[0].why).toEqual({ rule: 'repost', text: '@ben_w reposted it, and you follow @ben_w' });
    take(reposted);

    const res = await new Client().call('GET', '/v1/feed/rules');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toContain('public');
    const { rules } = (await res.json()) as { rules: { id: string; template: string; source: string; emittedBy: string }[] };
    const ids = rules.map((r) => r.id);
    for (const id of seen) expect(ids).toContain(id);
    expect(seen.size).toBe(rules.filter((r) => r.emittedBy === 'api').length);
    for (const r of rules) expect(r.source).toMatch(/^https:\/\/github\.com\/royherma\/emera\/blob\/main\/apps\/api\/src\/\w+\.ts$/);

    for (const t of [...texts, ...rules.map((r) => r.template)]) expect(t).not.toMatch(/recommended|for you/i);
  });
});
