import { describe, expect, it } from 'vitest';
import { Client, makeEnv, pngBytes } from './helpers';
import { extractHandles, extractTags } from '../src/mentions';
import { captionHtml } from '../src/pages';

async function member(env: ReturnType<typeof makeEnv>, handle: string) {
  const c = new Client(env);
  await c.signIn(`${handle}@example.test`);
  await c.withHandle(handle, handle);
  return c;
}

async function post(c: Client, caption: string, createdAt?: string) {
  const up = await c.upload(pngBytes(8, 8));
  const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption, createdAt });
  return res.body.post.id as string;
}

const mentions = async (c: Client) =>
  (await c.json('GET', '/v1/notifications')).body.notifications.filter((n: { kind: string }) => n.kind === 'mention');

async function world() {
  const env = makeEnv();
  const s = Math.random().toString(36).slice(2, 7);
  const maya = await member(env, `maya_${s}`);
  const theo = await member(env, `theo_${s}`);
  const ines = await member(env, `ines_${s}`);
  return { env, s, maya, theo, ines };
}

describe('extraction', () => {
  it('lowercases tags, drops duplicates, digits-only and url fragments', () => {
    expect(extractTags('Sunset #Golden_Hour #golden_hour #123 #Café a#nope https://x.test/#frag')).toEqual(['golden_hour', 'café']);
  });
  it('caps tags at 30 and handles at 10', () => {
    expect(extractTags(Array.from({ length: 40 }, (_, i) => `#t${i}`).join(' '))).toHaveLength(30);
    expect(extractHandles(Array.from({ length: 15 }, (_, i) => `@user_${i}x`).join(' '))).toHaveLength(10);
  });
  it('ignores emails when finding handles', () => {
    expect(extractHandles('mail me a@b.com or @real_one')).toEqual(['real_one']);
  });
  it('links @handles in public captions and escapes everything else', () => {
    expect(captionHtml('hi @maya_1 <b>&')).toBe('hi <a href="/@maya_1">@maya_1</a> &lt;b&gt;&amp;');
  });
});

describe('tag page', () => {
  it('lists newest first, paginates, and drops deleted posts', async () => {
    const { maya } = await world();
    const a = await post(maya, 'one #Sunrise', '2026-01-01T00:00:00Z');
    const b = await post(maya, 'two #sunrise', '2026-01-02T00:00:00Z');
    const c = await post(maya, 'three #SUNRISE', '2026-01-03T00:00:00Z');
    await post(maya, 'other #moon', '2026-01-04T00:00:00Z');

    const first = await new Client(maya.env).json('GET', '/v1/tags/Sunrise?limit=2');
    expect(first.body.tag).toBe('sunrise');
    expect(first.body.posts.map((p: { id: string }) => p.id)).toEqual([c, b]);
    const next = await new Client(maya.env).json('GET', `/v1/tags/sunrise?limit=2&cursor=${encodeURIComponent(first.body.cursor)}`);
    expect(next.body.posts.map((p: { id: string }) => p.id)).toEqual([a]);
    expect(next.body.cursor).toBeNull();

    await maya.json('DELETE', `/v1/posts/${c}`);
    const after = await maya.json('GET', '/v1/tags/sunrise');
    expect(after.body.posts.map((p: { id: string }) => p.id)).toEqual([b, a]);
    const left = await maya.env.DB.prepare('SELECT COUNT(*) AS n FROM post_tags WHERE post_id = ?').bind(c).first<{ n: number }>();
    expect(left!.n).toBe(0);
  });

  it('hides a blocked author from the viewer and rejects bad tags', async () => {
    const { maya, theo } = await world();
    const id = await post(maya, 'hello #blockme');
    expect((await theo.json('GET', '/v1/tags/blockme')).body.posts.map((p: { id: string }) => p.id)).toEqual([id]);
    const handle = (await maya.json('GET', '/v1/me')).body.user.handle;
    await theo.json('POST', `/v1/blocks/${handle}`);
    expect((await theo.json('GET', '/v1/tags/blockme')).body.posts).toEqual([]);
    expect((await theo.json('GET', '/v1/tags/bad-tag!')).status).toBe(400);
  });
});

describe('mentions', () => {
  it('notifies a mentioned person once from a caption', async () => {
    const { s, maya, theo } = await world();
    const id = await post(maya, `with @theo_${s} and again @THEO_${s}`);
    const list = await mentions(theo);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ postId: id, actor: { handle: `maya_${s}` } });
  });

  it('notifies from a comment with the comment id, and not twice for the post author', async () => {
    const { s, maya, theo, ines } = await world();
    const id = await post(maya, 'plain');
    const res = await theo.json('POST', `/v1/posts/${id}/comments`, { body: `hey @ines_${s} and @maya_${s}` });
    const got = await mentions(ines);
    expect(got).toHaveLength(1);
    expect(got[0]).toMatchObject({ postId: id, commentId: res.body.comment.id });
    expect(await mentions(maya)).toHaveLength(0);
    const kinds = (await maya.json('GET', '/v1/notifications')).body.notifications.map((n: { kind: string }) => n.kind);
    expect(kinds).toEqual(['comment']);
  });

  it('ignores self mentions, unknown handles, and blocks in either direction', async () => {
    const { s, maya, theo, ines } = await world();
    await post(maya, `me @maya_${s} nobody @ghost_${s}`);
    expect(await mentions(maya)).toHaveLength(0);

    await theo.json('POST', `/v1/blocks/ines_${s}`);
    await post(maya, 'x');
    const id = await post(theo, `blocked @ines_${s}`);
    expect(id).toBeTruthy();
    expect(await mentions(ines)).toHaveLength(0);

    await post(ines, `blocker @theo_${s}`);
    expect(await mentions(theo)).toHaveLength(0);
  });

  it('notifies at most 10 people per post', async () => {
    const { env, maya } = await world();
    const s = Math.random().toString(36).slice(2, 6);
    const names = Array.from({ length: 12 }, (_, i) => `cap${s}_${i}`);
    const fans: Client[] = [];
    for (const n of names) fans.push(await member(env, n));
    await post(maya, names.map((n) => `@${n}`).join(' '));
    let total = 0;
    for (const f of fans) total += (await mentions(f)).length;
    expect(total).toBe(10);
  });
});
