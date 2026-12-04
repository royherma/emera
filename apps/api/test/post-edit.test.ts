import { describe, expect, it } from 'vitest';
import { Client, makeEnv, pngBytes } from './helpers';

async function member(env: ReturnType<typeof makeEnv>, email: string, handle: string) {
  const c = new Client(env);
  await c.signIn(email);
  await c.withHandle(handle, handle);
  return c;
}

async function setup() {
  const env = makeEnv();
  const s = Math.random().toString(36).slice(2, 7);
  const maya = await member(env, `maya-${s}@example.test`, `maya_${s}`);
  const theo = await member(env, `theo-${s}@example.test`, `theo_${s}`);
  const up = await maya.upload(pngBytes(8, 8));
  const res = await maya.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'violet harbour at dawn' });
  return { env, maya, theo, id: res.body.post.id as string, created: res.body.post };
}

const search = async (c: Client, q: string) => (await c.json('GET', `/v1/search?q=${q}&type=posts`)).body.posts as { id: string }[];

describe('edit caption', () => {
  it('owner edits, editedAt is set, search follows the new words', async () => {
    const { maya, id, created } = await setup();
    expect(created.editedAt).toBeNull();
    expect((await search(maya, 'violet')).map((p) => p.id)).toContain(id);
    const res = await maya.json('PATCH', `/v1/posts/${id}`, { caption: '  amber lighthouse  ' });
    expect(res.status).toBe(200);
    expect(res.body.post.caption).toBe('amber lighthouse');
    expect(typeof res.body.post.editedAt).toBe('string');
    expect((await maya.json('GET', `/v1/posts/${id}`)).body.post.editedAt).toBe(res.body.post.editedAt);
    expect((await search(maya, 'amber')).map((p) => p.id)).toContain(id);
    expect((await search(maya, 'violet')).map((p) => p.id)).not.toContain(id);
  });

  it('shows Edited on the public page only after an edit', async () => {
    const { env, maya, id } = await setup();
    const before = await (await new Client(env).call('GET', `/p/${id}`)).text();
    expect(before).not.toContain('· Edited');
    await maya.json('PATCH', `/v1/posts/${id}`, { caption: 'new words' });
    const after = await (await new Client(env).call('GET', `/p/${id}`)).text();
    expect(after).toContain('· Edited');
  });

  it('hides the post from others (404), signed out (401), and rejects long captions (400)', async () => {
    const { env, maya, theo, id } = await setup();
    expect((await theo.json('PATCH', `/v1/posts/${id}`, { caption: 'mine now' })).status).toBe(404);
    expect((await maya.json('PATCH', '/v1/posts/nope', { caption: 'x' })).status).toBe(404);
    expect((await new Client(env).json('PATCH', `/v1/posts/${id}`, { caption: 'x' })).status).toBe(401);
    expect((await maya.json('PATCH', `/v1/posts/${id}`, { caption: 'x'.repeat(2201) })).status).toBe(400);
    expect((await maya.json('PATCH', `/v1/posts/${id}`, {})).status).toBe(400);
    expect((await maya.json('GET', `/v1/posts/${id}`)).body.post.caption).toBe('violet harbour at dawn');
  });

  it('keeps the proof intact after an edit', async () => {
    const { maya, id } = await setup();
    await maya.json('PATCH', `/v1/posts/${id}`, { caption: 'edited' });
    const proof = (await maya.json('GET', `/v1/posts/${id}/proof`)).body.proof;
    expect(proof.files).toEqual({ total: 1, intact: 1 });
  });
});
