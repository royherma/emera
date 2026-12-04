import { describe, expect, it } from 'vitest';
import { Client, pngBytes } from './helpers';

async function maker(email: string, handle: string) {
  const c = new Client();
  await c.signIn(email);
  await c.withHandle(handle);
  return c;
}

async function post(c: Client, extra: Record<string, unknown> = {}) {
  const up = await c.upload(pngBytes(32, 32));
  const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'a label test', ...extra });
  return res;
}

describe('post labels', () => {
  it('defaults to no labels and accepts them on create', async () => {
    const c = await maker('lab1@example.test', 'lab_one');
    const plain = await post(c);
    expect(plain.status).toBe(201);
    expect(plain.body.post.labels).toEqual({ aiMade: false, sensitive: false });
    const both = await post(c, { aiMade: true, sensitive: true });
    expect(both.body.post.labels).toEqual({ aiMade: true, sensitive: true });
    const bad = await post(c, { aiMade: 'yes' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('bad_labels');
  });

  it('lets only the owner change labels, and serializes them everywhere', async () => {
    const owner = await maker('lab2@example.test', 'lab_two');
    const other = await maker('lab3@example.test', 'lab_three');
    const created = (await post(owner)).body.post;

    expect((await new Client().json('PATCH', `/v1/posts/${created.id}/labels`, { aiMade: true })).status).toBe(401);
    expect((await other.json('PATCH', `/v1/posts/${created.id}/labels`, { aiMade: true })).status).toBe(404);
    expect((await owner.json('PATCH', '/v1/posts/nope/labels', { aiMade: true })).status).toBe(404);

    const set = await owner.json('PATCH', `/v1/posts/${created.id}/labels`, { aiMade: true });
    expect(set.status).toBe(200);
    expect(set.body.post.labels).toEqual({ aiMade: true, sensitive: false });
    const next = await owner.json('PATCH', `/v1/posts/${created.id}/labels`, { sensitive: true });
    expect(next.body.post.labels).toEqual({ aiMade: true, sensitive: true });
    const off = await owner.json('PATCH', `/v1/posts/${created.id}/labels`, { aiMade: false });
    expect(off.body.post.labels).toEqual({ aiMade: false, sensitive: true });

    expect((await owner.json('GET', `/v1/posts/${created.id}`)).body.post.labels).toEqual({ aiMade: false, sensitive: true });
    const feed = await owner.json('GET', '/v1/feed');
    expect(feed.body.posts.find((p: any) => p.id === created.id).labels.sensitive).toBe(true);
  });

  it('says what the maker said in the proof, never a detection claim', async () => {
    const c = await maker('lab4@example.test', 'lab_four');
    const ai = (await post(c, { aiMade: true })).body.post;
    const plain = (await post(c)).body.post;
    expect((await c.json('GET', `/v1/posts/${ai.id}/proof`)).body.proof.aiMade).toBe(true);
    expect((await c.json('GET', `/v1/posts/${plain.id}/proof`)).body.proof.aiMade).toBe(false);
  });

  it('blurs sensitive posts and tags AI posts on the public page', async () => {
    const c = await maker('lab5@example.test', 'lab_five');
    const sens = (await post(c, { sensitive: true })).body.post;
    const ai = (await post(c, { aiMade: true })).body.post;
    const plain = (await post(c)).body.post;
    const html = async (id: string) => (await c.call('GET', `/p/${id}`)).text();

    const s = await html(sens.id);
    expect(s).toContain('class="sens"');
    expect(s).toContain('>Sensitive<');
    expect(s).not.toContain('Made with AI');
    const a = await html(ai.id);
    expect(a).toContain('Made with AI');
    expect(a).not.toContain('class="sens"');
    const p = await html(plain.id);
    expect(p).not.toContain('class="sens"');
    expect(p).not.toContain('Made with AI');

    const profile = await (await c.call('GET', '/@lab_five')).text();
    expect(profile).toContain('tile sens');
    const embed = await (await c.call('GET', `/embed/${sens.id}`)).text();
    expect(embed).not.toContain('<img');
  });
});
