import { describe, expect, it } from 'vitest';
import app from '../src/index';
import { Client, makeEnv, ORIGIN, pngBytes } from './helpers';

const get = (c: Client, path: string) => app.fetch(new Request(`${ORIGIN}${path}`), c.env);

let n = 0;
async function seed(over: Record<string, string> = {}) {
  const t = ++n;
  const env = makeEnv({ POSTS_PER_DAY: '2', ...over } as any);
  const owner = new Client(env);
  await owner.signIn(`draft-owner${t}@example.test`);
  await owner.withHandle(`dana${t}`, 'Dana');
  const other = new Client(env);
  await other.signIn(`draft-other${t}@example.test`);
  await other.withHandle(`omar${t}`, 'Omar');
  return { env, owner, other, handle: `dana${t}` };
}

async function save(c: Client, caption: string, draft = true) {
  const up = await c.upload(pngBytes(8, 8));
  return c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption, ...(draft ? { draft: true } : {}) });
}

describe('drafts', () => {
  it('stay out of every public surface and show only to the owner', async () => {
    const { env, owner, other, handle } = await seed();
    const made = await save(owner, 'zebracrossing sketch');
    expect(made.status).toBe(201);
    const id = made.body.post.id;
    const anon = new Client(env);

    for (const who of [anon, other, owner]) {
      expect((await who.json('GET', '/v1/feed')).body.posts.map((p: any) => p.id)).not.toContain(id);
      expect((await who.json('GET', `/v1/users/${handle}`)).body.posts).toHaveLength(0);
      expect((await who.json('GET', '/v1/search?type=posts&q=zebracrossing')).body.posts).toHaveLength(0);
    }
    expect((await other.json('GET', '/v1/feed?mode=following')).body.posts.map((p: any) => p.id)).not.toContain(id);
    await other.json('POST', `/v1/follows/${handle}`);
    expect((await other.json('GET', '/v1/feed?mode=following')).body.posts.map((p: any) => p.id)).not.toContain(id);

    expect((await get(anon, `/p/${id}`)).status).toBe(404);
    expect((await get(anon, `/p/${id}/card.png`)).status).toBe(404);
    expect((await get(anon, `/embed/${id}`)).status).toBe(404);
    expect((await get(anon, `/oembed?url=${encodeURIComponent(`${ORIGIN}/p/${id}`)}`)).status).toBe(404);
    const profile = await (await get(anon, `/@${handle}`)).text();
    expect(profile).not.toContain(id);
    expect(profile).not.toContain('zebracrossing');
    expect(await (await get(anon, '/feed.xml')).text()).not.toContain(id);
    expect(await (await get(anon, `/@${handle}/feed.xml`)).text()).not.toContain(id);
    expect(await (await get(anon, '/sitemap-creators.xml')).text()).not.toContain(id);
    expect((await get(anon, '/sitemap-creators.xml')).status).toBe(200);

    expect((await other.json('GET', `/v1/posts/${id}`)).status).toBe(404);
    expect((await anon.json('GET', `/v1/posts/${id}`)).status).toBe(404);
    expect((await other.json('POST', `/v1/posts/${id}/like`)).status).toBe(404);
    expect((await owner.json('POST', `/v1/posts/${id}/like`)).status).toBe(404);
    expect((await owner.json('GET', `/v1/posts/${id}/proof`)).status).toBe(404);
    expect((await owner.json('GET', `/v1/posts/${id}`)).status).toBe(200);

    const mine = await owner.json('GET', '/v1/me/drafts');
    expect(mine.body.posts.map((p: any) => p.id)).toEqual([id]);
    expect((await other.json('GET', '/v1/me/drafts')).body.posts).toHaveLength(0);
    expect((await anon.json('GET', '/v1/me/drafts')).status).toBe(401);
  });

  it('publish puts the post everywhere with a fresh date', async () => {
    const { env, owner, other, handle } = await seed();
    const id = (await save(owner, 'old words')).body.post.id;
    const before = (await owner.json('GET', `/v1/posts/${id}`)).body.post.createdAt;
    await new Promise((r) => setTimeout(r, 15));

    expect((await other.json('POST', `/v1/posts/${id}/publish`, {})).status).toBe(404);
    expect((await new Client(env).json('POST', `/v1/posts/${id}/publish`, {})).status).toBe(401);
    expect((await owner.json('POST', `/v1/posts/${id}/publish`, { caption: 'x'.repeat(2201) })).status).toBe(400);

    const pub = await owner.json('POST', `/v1/posts/${id}/publish`, { caption: 'lemonpudding new words' });
    expect(pub.status).toBe(200);
    expect(pub.body.post.caption).toBe('lemonpudding new words');
    expect(Date.parse(pub.body.post.createdAt)).toBeGreaterThan(Date.parse(before));

    expect((await other.json('GET', '/v1/feed')).body.posts.map((p: any) => p.id)).toContain(id);
    expect((await other.json('GET', `/v1/users/${handle}`)).body.posts).toHaveLength(1);
    expect((await other.json('GET', '/v1/search?type=posts&q=lemonpudding')).body.posts).toHaveLength(1);
    expect((await other.json('GET', `/v1/posts/${id}`)).status).toBe(200);
    expect((await get(other, `/p/${id}`)).status).toBe(200);
    expect(await (await get(other, `/@${handle}`)).text()).toContain(id);
    expect(await (await get(other, '/feed.xml')).text()).toContain(id);
    expect(await (await get(other, '/sitemap-creators.xml')).text()).toContain(`/p/${id}`);
    expect((await owner.json('GET', '/v1/me/drafts')).body.posts).toHaveLength(0);
    expect((await owner.json('POST', `/v1/posts/${id}/publish`, {})).status).toBe(404);
  });

  it('can be deleted by the owner only, media included', async () => {
    const { env, owner, other } = await seed();
    const made = await save(owner, 'gone soon');
    const id = made.body.post.id;
    expect((await other.json('DELETE', `/v1/posts/${id}`)).status).toBe(403);
    expect((await owner.json('DELETE', `/v1/posts/${id}`)).status).toBe(200);
    expect((await owner.json('GET', '/v1/me/drafts')).body.posts).toHaveLength(0);
    expect((await owner.json('GET', `/v1/posts/${id}`)).status).toBe(404);
    const left = await env.DB.prepare('SELECT COUNT(*) AS n FROM media WHERE id = ?').bind(made.body.post.media[0].id).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });

  it('count toward the daily cap only once published', async () => {
    const { owner } = await seed();
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) {
      const r = await save(owner, `draft ${i}`);
      expect(r.status).toBe(201);
      ids.push(r.body.post.id);
    }
    expect((await save(owner, 'live one', false)).status).toBe(201);
    expect((await owner.json('POST', `/v1/posts/${ids[0]}/publish`, {})).status).toBe(200);
    const blocked = await owner.json('POST', `/v1/posts/${ids[1]}/publish`, {});
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('daily_posts');
    expect((await owner.json('GET', '/v1/me/drafts')).body.posts).toHaveLength(3);
  });

  it('send no notifications and stay out of the writer-facing alert feed', async () => {
    const { env, owner, other } = await seed();
    const id = (await save(owner, 'quiet')).body.post.id;
    await other.json('POST', `/v1/posts/${id}/comments`, { body: 'hi' });
    const ownerId = (await owner.json('GET', '/v1/me')).body.user.id;
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?').bind(ownerId).first<{ n: number }>();
    expect(n!.n).toBe(0);
    const row = await env.DB.prepare('SELECT draft FROM posts WHERE id = ?').bind(id).first<{ draft: number }>();
    expect(row!.draft).toBe(1);
  });
});
