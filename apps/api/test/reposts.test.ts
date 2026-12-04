import { describe, expect, it } from 'vitest';
import { Client, makeEnv, pngBytes } from './helpers';

async function member(env: ReturnType<typeof makeEnv>, handle: string) {
  const c = new Client(env);
  await c.signIn(`${handle}@example.test`);
  await c.withHandle(handle, handle);
  return c;
}

async function makePost(c: Client, caption = 'hello', createdAt?: string) {
  const up = await c.upload(pngBytes(8, 8));
  const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption, createdAt });
  return res.body.post.id as string;
}

async function setup() {
  const env = makeEnv();
  const s = Math.random().toString(36).slice(2, 7);
  const maker = await member(env, `maker_${s}`);
  const sharer = await member(env, `sharer_${s}`);
  const fan = await member(env, `fan_${s}`);
  const postId = await makePost(maker, 'original', new Date(Date.now() - 60_000).toISOString());
  return { env, s, maker, sharer, fan, postId };
}

const ids = (res: any) => res.body.posts.map((p: any) => p.id);

describe('reposts', () => {
  it('reposts and unreposts idempotently, with counts and viewer.reposted', async () => {
    const { sharer, fan, postId } = await setup();
    expect((await sharer.json('POST', `/v1/posts/${postId}/repost`)).body).toEqual({ reposted: true, repostCount: 1 });
    expect((await sharer.json('POST', `/v1/posts/${postId}/repost`)).body).toEqual({ reposted: true, repostCount: 1 });
    expect((await fan.json('POST', `/v1/posts/${postId}/repost`)).body.repostCount).toBe(2);
    const seen = await sharer.json('GET', `/v1/posts/${postId}`);
    expect(seen.body.post).toMatchObject({ repostCount: 2, viewer: { reposted: true } });
    expect((await new Client(sharer.env).json('GET', `/v1/posts/${postId}`)).body.post.viewer.reposted).toBe(false);
    expect((await sharer.json('DELETE', `/v1/posts/${postId}/repost`)).body).toEqual({ reposted: false, repostCount: 1 });
    expect((await sharer.json('DELETE', `/v1/posts/${postId}/repost`)).body).toEqual({ reposted: false, repostCount: 1 });
  });

  it('rejects signed out, unknown posts and your own post', async () => {
    const { env, maker, sharer, postId } = await setup();
    expect((await new Client(env).json('POST', `/v1/posts/${postId}/repost`)).status).toBe(401);
    expect((await new Client(env).json('DELETE', `/v1/posts/${postId}/repost`)).status).toBe(401);
    expect((await sharer.json('POST', '/v1/posts/nope/repost')).status).toBe(404);
    const own = await maker.json('POST', `/v1/posts/${postId}/repost`);
    expect(own.status).toBe(400);
    expect(own.body.error.code).toBe('own_post');
  });

  it('hides a post from someone who is blocked by its author, and from a blocker', async () => {
    const { s, maker, sharer, postId } = await setup();
    await maker.json('POST', `/v1/blocks/sharer_${s}`);
    expect((await sharer.json('POST', `/v1/posts/${postId}/repost`)).status).toBe(404);
  });

  it('shows a follower the repost with repostedBy, newest first', async () => {
    const { s, maker, sharer, fan, postId } = await setup();
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    const mine = await makePost(sharer, 'sharer own', new Date(Date.now() - 30_000).toISOString());
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([mine]);
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    const feed = await fan.json('GET', '/v1/feed?mode=following');
    expect(ids(feed)).toEqual([postId, mine]);
    expect(feed.body.posts[0].repostedBy).toEqual({ handle: `sharer_${s}`, name: `sharer_${s}` });
    expect(feed.body.posts[0].author.handle).toBe(`maker_${s}`);
    expect(feed.body.posts[1].repostedBy).toBeUndefined();
    expect(ids(await fan.json('GET', '/v1/feed'))).toContain(postId);
    expect((await fan.json('GET', '/v1/feed')).body.posts.every((p: any) => !p.repostedBy)).toBe(true);
  });

  it('shows the most recent follower who reposted', async () => {
    const { s, sharer, fan, postId } = await setup();
    const other = await member(sharer.env, `other_${s}`);
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    await fan.json('POST', `/v1/follows/other_${s}`);
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    await new Promise((r) => setTimeout(r, 5));
    await other.json('POST', `/v1/posts/${postId}/repost`);
    const feed = await fan.json('GET', '/v1/feed?mode=following');
    expect(ids(feed)).toEqual([postId]);
    expect(feed.body.posts[0].repostedBy.handle).toBe(`other_${s}`);
  });

  it('shows once when you also follow the author, at the newest time', async () => {
    const { s, sharer, fan, postId } = await setup();
    await fan.json('POST', `/v1/follows/maker_${s}`);
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    const newer = await makePost(sharer, 'newer', new Date(Date.now() - 30_000).toISOString());
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([newer, postId]);
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    const feed = await fan.json('GET', '/v1/feed?mode=following');
    expect(ids(feed)).toEqual([postId, newer]);
    expect(feed.body.posts[0].repostedBy.handle).toBe(`sharer_${s}`);
  });

  it('hides reposts of a blocked or muted author and by a blocked or muted reposter', async () => {
    const { s, sharer, fan, postId } = await setup();
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([postId]);
    await fan.json('POST', `/v1/mutes/maker_${s}`);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([]);
    await fan.json('DELETE', `/v1/mutes/maker_${s}`);
    await fan.json('POST', `/v1/blocks/maker_${s}`);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([]);
    await fan.json('DELETE', `/v1/blocks/maker_${s}`);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([postId]);
    await fan.json('POST', `/v1/mutes/sharer_${s}`);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([]);
    await fan.json('DELETE', `/v1/mutes/sharer_${s}`);
    await fan.json('POST', `/v1/blocks/sharer_${s}`);
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([]);
  });

  it('drops a deleted post from every feed and keeps the maker notified once', async () => {
    const { s, maker, sharer, fan, postId } = await setup();
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    const notes = (await maker.json('GET', '/v1/notifications')).body.notifications.filter((n: any) => n.kind === 'repost');
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ count: 1, postId, actor: { handle: `sharer_${s}` } });
    expect((await maker.json('DELETE', `/v1/posts/${postId}`)).status).toBe(200);
    expect(ids(await fan.json('GET', '/v1/feed?mode=following'))).toEqual([]);
    const row = await maker.env.DB.prepare('SELECT COUNT(*) AS n FROM reposts WHERE post_id = ?').bind(postId).first<{ n: number }>();
    expect(row!.n).toBe(0);
  });

  it('folds several reposters into one notification', async () => {
    const { maker, sharer, fan, postId } = await setup();
    await sharer.json('POST', `/v1/posts/${postId}/repost`);
    await fan.json('POST', `/v1/posts/${postId}/repost`);
    const notes = (await maker.json('GET', '/v1/notifications')).body.notifications.filter((n: any) => n.kind === 'repost');
    expect(notes).toHaveLength(1);
    expect(notes[0].count).toBe(2);
  });

  it('pages posts and reposts with no gaps or duplicates', async () => {
    const { s, env, maker, sharer, fan, postId } = await setup();
    const other = await member(env, `other_${s}`);
    await fan.json('POST', `/v1/follows/sharer_${s}`);
    await fan.json('POST', `/v1/follows/other_${s}`);
    await fan.json('POST', `/v1/follows/maker_${s}`);
    const base = Date.now() - 600_000;
    const made: string[] = [];
    for (let i = 0; i < 4; i++) made.push(await makePost(maker, `m${i}`, new Date(base + i * 1000).toISOString()));
    for (let i = 0; i < 3; i++) made.push(await makePost(sharer, `s${i}`, new Date(base + 10_000 + i * 1000).toISOString()));
    const outsiders: string[] = [];
    const stranger = await member(env, `stranger_${s}`);
    for (let i = 0; i < 3; i++) outsiders.push(await makePost(stranger, `x${i}`, new Date(base + i * 1000).toISOString()));
    await sharer.json('POST', `/v1/posts/${made[0]}/repost`);
    await other.json('POST', `/v1/posts/${made[1]}/repost`);
    for (const o of outsiders) { await sharer.json('POST', `/v1/posts/${o}/repost`); await other.json('POST', `/v1/posts/${o}/repost`); }

    const full = ids(await fan.json('GET', '/v1/feed?mode=following&limit=50'));
    expect(full).toHaveLength(new Set(full).size);
    expect(new Set(full)).toEqual(new Set([postId, ...made, ...outsiders]));
    for (const limit of [1, 2, 3, 4]) {
      const got: string[] = [];
      let cursor: string | null = null;
      for (let guard = 0; guard < 30; guard++) {
        const page: any = await fan.json('GET', `/v1/feed?mode=following&limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`);
        got.push(...ids(page));
        cursor = page.body.cursor;
        if (!cursor) break;
      }
      expect(got).toEqual(full);
    }
  });
});
