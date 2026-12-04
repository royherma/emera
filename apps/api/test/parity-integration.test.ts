import { describe, expect, it } from 'vitest';
import { Client, pngBytes } from './helpers';

async function person(handle: string) {
  const c = new Client();
  await c.signIn(`${handle}@example.test`);
  await c.withHandle(handle);
  return c;
}

async function post(c: Client, caption: string, extra: Record<string, unknown> = {}) {
  const up = await c.upload(pngBytes(8, 8));
  return (await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption, ...extra })).body.post;
}

const notes = async (c: Client) => (await c.json('GET', '/v1/notifications')).body.notifications as { kind: string }[];

describe('features working together', () => {
  it('keeps drafts out of the following feed, tags and mentions until published', async () => {
    const maker = await person('pi_maker');
    const fan = await person('pi_fan');
    await fan.json('POST', '/v1/follows/pi_maker');
    const draft = await post(maker, 'quiet #piwip hello @pi_fan', { draft: true });

    const feed = await fan.json('GET', '/v1/feed?mode=following');
    expect(feed.body.posts.map((p: { id: string }) => p.id)).not.toContain(draft.id);
    expect((await fan.json('GET', '/v1/tags/piwip')).body.posts).toHaveLength(0);
    expect((await notes(fan)).filter((n) => n.kind === 'mention')).toHaveLength(0);

    await maker.json('POST', `/v1/posts/${draft.id}/publish`, {});
    const after = await fan.json('GET', '/v1/feed?mode=following');
    expect(after.body.posts.map((p: { id: string }) => p.id)).toContain(draft.id);
    expect((await fan.json('GET', '/v1/tags/piwip')).body.posts.map((p: { id: string }) => p.id)).toEqual([draft.id]);
    expect((await notes(fan)).filter((n) => n.kind === 'mention')).toHaveLength(1);
  });

  it('says why each following-feed item is there, reposts included', async () => {
    const me = await person('pi_me');
    const friend = await person('pi_friend');
    const maker = await person('pi_maker2');
    await me.json('POST', '/v1/follows/pi_friend');
    const own = await post(friend, 'mine');
    const theirs = await post(maker, 'theirs');
    await friend.json('POST', `/v1/posts/${theirs.id}/repost`);

    const feed = (await me.json('GET', '/v1/feed?mode=following')).body.posts as { id: string; why: { rule: string; text: string } }[];
    const by = new Map(feed.map((p) => [p.id, p.why]));
    expect(by.get(own.id)).toEqual({ rule: 'following', text: 'You follow @pi_friend' });
    expect(by.get(theirs.id)?.rule).toBe('repost');
    const rules = (await me.json('GET', '/v1/feed/rules')).body.rules.map((r: { id: string }) => r.id);
    for (const p of feed) expect(rules).toContain(p.why.rule);
  });

  it('re-reads tags when a caption is edited', async () => {
    const maker = await person('pi_editor');
    const p = await post(maker, 'first #pibefore');
    await maker.json('PATCH', `/v1/posts/${p.id}`, { caption: 'second #piafter' });
    expect((await maker.json('GET', '/v1/tags/pibefore')).body.posts).toHaveLength(0);
    expect((await maker.json('GET', '/v1/tags/piafter')).body.posts.map((x: { id: string }) => x.id)).toEqual([p.id]);
  });
});
