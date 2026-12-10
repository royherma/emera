import { describe, expect, it } from 'vitest';
import { Client, makeEnv, pngBytes } from './helpers';

async function member(env: ReturnType<typeof makeEnv>, email: string, handle: string) {
  const c = new Client(env);
  await c.signIn(email);
  await c.withHandle(handle, handle);
  return c;
}

async function makePost(c: Client, caption = 'hello') {
  const up = await c.upload(pngBytes(8, 8));
  const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption });
  return res.body.post.id as string;
}

async function setup() {
  const env = makeEnv();
  const stamp = Math.random().toString(36).slice(2, 7);
  const maya = await member(env, `maya-${stamp}@example.test`, `maya_${stamp}`);
  const theo = await member(env, `theo-${stamp}@example.test`, `theo_${stamp}`);
  const postId = await makePost(maya);
  return { env, maya, theo, postId, mayaHandle: `maya_${stamp}` };
}

const ids = (res: any) => res.body.posts.map((p: any) => p.id);

describe('saves', () => {
  it('saves and unsaves idempotently, and only the saver sees saved', async () => {
    const { env, maya, theo, postId } = await setup();
    expect((await theo.json('POST', `/v1/posts/${postId}/save`)).body).toEqual({ saved: true });
    expect((await theo.json('POST', `/v1/posts/${postId}/save`)).body).toEqual({ saved: true });
    expect(ids(await theo.json('GET', '/v1/me/saved'))).toEqual([postId]);

    expect((await theo.json('GET', `/v1/posts/${postId}`)).body.post.viewer.saved).toBe(true);
    expect((await maya.json('GET', `/v1/posts/${postId}`)).body.post.viewer.saved).toBe(false);
    expect((await new Client(env).json('GET', `/v1/posts/${postId}`)).body.post.viewer.saved).toBe(false);
    const feed = await theo.json('GET', '/v1/feed');
    expect(feed.body.posts.find((p: any) => p.id === postId).viewer.saved).toBe(true);

    expect((await theo.json('DELETE', `/v1/posts/${postId}/save`)).body).toEqual({ saved: false });
    expect((await theo.json('DELETE', `/v1/posts/${postId}/save`)).body).toEqual({ saved: false });
    expect(ids(await theo.json('GET', '/v1/me/saved'))).toEqual([]);
    expect((await theo.json('GET', `/v1/posts/${postId}`)).body.post.viewer.saved).toBe(false);
  });

  it('needs a sign-in and a real post', async () => {
    const { env, theo, postId } = await setup();
    const anon = new Client(env);
    expect((await anon.json('POST', `/v1/posts/${postId}/save`)).status).toBe(401);
    expect((await anon.json('DELETE', `/v1/posts/${postId}/save`)).status).toBe(401);
    expect((await anon.json('GET', '/v1/me/saved')).status).toBe(401);
    expect((await theo.json('POST', '/v1/posts/nope/save')).status).toBe(404);
    expect((await theo.json('DELETE', '/v1/posts/nope/save')).status).toBe(404);
  });

  it('lists newest saved first and pages with a cursor', async () => {
    const { maya, theo } = await setup();
    const [a, b, c] = [await makePost(maya, 'a'), await makePost(maya, 'b'), await makePost(maya, 'c')];
    for (const id of [b, a, c]) {
      await theo.json('POST', `/v1/posts/${id}/save`);
      await new Promise((r) => setTimeout(r, 5));
    }
    const first = await theo.json('GET', '/v1/me/saved?limit=2');
    expect(ids(first)).toEqual([c, a]);
    expect(first.body.cursor).toBeTruthy();
    const second = await theo.json('GET', `/v1/me/saved?limit=2&cursor=${first.body.cursor}`);
    expect(ids(second)).toEqual([b]);
    expect(second.body.cursor).toBeNull();
  });

  it('hides posts from blocked accounts and deleted posts', async () => {
    const { maya, theo, postId } = await setup();
    const second = await makePost(maya, 'second');
    await theo.json('POST', `/v1/posts/${postId}/save`);
    await theo.json('POST', `/v1/posts/${second}/save`);
    expect(ids(await theo.json('GET', '/v1/me/saved'))).toHaveLength(2);

    expect((await maya.json('DELETE', `/v1/posts/${second}`)).status).toBe(200);
    expect(ids(await theo.json('GET', '/v1/me/saved'))).toEqual([postId]);

    const me = (await maya.json('GET', '/v1/me')).body.user.handle;
    await theo.json('POST', `/v1/blocks/${me}`);
    expect(ids(await theo.json('GET', '/v1/me/saved'))).toEqual([]);
    expect((await theo.json('POST', `/v1/posts/${postId}/save`)).status).toBe(404);
    await theo.json('DELETE', `/v1/blocks/${me}`);
    expect(ids(await theo.json('GET', '/v1/me/saved'))).toEqual([postId]);
  });

  it('never notifies the author', async () => {
    const { maya, theo, postId } = await setup();
    await theo.json('POST', `/v1/posts/${postId}/save`);
    expect((await maya.json('GET', '/v1/notifications')).body.notifications).toHaveLength(0);
  });
});
