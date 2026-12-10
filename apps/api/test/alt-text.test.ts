import { describe, expect, it, vi } from 'vitest';
import { tidyAlt } from '../src/alttext';
import { Client, makeEnv, pngBytes } from './helpers';

const MODEL = '@cf/moondream/moondream3.1-9B-A2B';
const fakeAi = (caption: string | Error = 'A blue ceramic mug on a wooden shelf') => ({
  run: vi.fn(async (_m: string, _i: Record<string, unknown>) => {
    if (caption instanceof Error) throw caption;
    return { caption };
  }),
});

async function member(email: string, handle: string, env = makeEnv()) {
  const c = new Client(env);
  await c.signIn(email);
  await c.withHandle(handle);
  return c;
}

async function altsOf(c: Client, postId: string): Promise<string[]> {
  const { body } = await c.json('GET', `/v1/posts/${postId}`);
  return body.post.media.map((m: any) => m.alt);
}

describe('automatic alt text', () => {
  it('describes an image with no alt, saves it, and sends the model a caption task', async () => {
    const AI = fakeAi();
    const c = await member('alt1@example.test', 'alt_one', makeEnv({ AI }));
    const up = await c.upload(pngBytes(8, 8));
    const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'shelf' });
    expect(res.status).toBe(201);
    expect(AI.run).toHaveBeenCalledTimes(1);
    expect(AI.run.mock.calls[0][0]).toBe(MODEL);
    expect(AI.run.mock.calls[0][1]).toMatchObject({ task: 'caption', caption_length: 'short' });
    expect(String(AI.run.mock.calls[0][1].image)).toMatch(/^data:image\/[a-z]+;base64,/);
    expect(await altsOf(c, res.body.post.id)).toEqual(['A blue ceramic mug on a wooden shelf']);
  });

  it('never overwrites an alt that was already set', async () => {
    const AI = fakeAi();
    const c = await member('alt2@example.test', 'alt_two', makeEnv({ AI }));
    const a = await c.upload(pngBytes(8, 8));
    const b = await c.upload(pngBytes(9, 9));
    const res = await c.json('POST', '/v1/posts', { mediaIds: [a.body.media.id, b.body.media.id], alt: { [a.body.media.id]: 'My own words' } });
    expect(AI.run).toHaveBeenCalledTimes(1);
    expect(await altsOf(c, res.body.post.id)).toEqual(['My own words', 'A blue ceramic mug on a wooden shelf']);
  });

  it('skips video media', async () => {
    const AI = fakeAi();
    const env = makeEnv({ AI });
    const c = await member('alt3@example.test', 'alt_three', env);
    const up = await c.upload(pngBytes(8, 8));
    await env.DB.prepare(`UPDATE media SET kind = 'video' WHERE id = ?`).bind(up.body.media.id).run();
    const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id] });
    expect(res.status).toBe(201);
    expect(AI.run).not.toHaveBeenCalled();
    expect(await altsOf(c, res.body.post.id)).toEqual(['']);
  });

  it('creates the post with empty alt when AI is missing', async () => {
    const c = await member('alt4@example.test', 'alt_four', makeEnv({ AI: undefined }));
    const up = await c.upload(pngBytes(8, 8));
    const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id] });
    expect(res.status).toBe(201);
    expect(await altsOf(c, res.body.post.id)).toEqual(['']);
  });

  it('creates the post with empty alt when AI throws', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const AI = fakeAi(new Error('model down'));
    const c = await member('alt5@example.test', 'alt_five', makeEnv({ AI }));
    const up = await c.upload(pngBytes(8, 8));
    const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id] });
    err.mockRestore();
    expect(res.status).toBe(201);
    expect(AI.run).toHaveBeenCalled();
    expect(await altsOf(c, res.body.post.id)).toEqual(['']);
  });

  it('makes the post searchable by a word from the generated alt', async () => {
    const AI = fakeAi('A teal kettle steaming beside a window');
    const c = await member('alt6@example.test', 'alt_six', makeEnv({ AI }));
    const up = await c.upload(pngBytes(8, 8));
    const res = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'morning' });
    const found = await c.json('GET', '/v1/search?q=kettle&type=posts');
    expect(found.body.posts.map((p: any) => p.id)).toEqual([res.body.post.id]);
    expect((await c.json('GET', '/v1/search?q=morning&type=posts')).body.posts).toHaveLength(1);
  });
});

describe('tidyAlt', () => {
  it('drops "image of", capitalizes, and caps at 150 characters on a word', () => {
    expect(tidyAlt('  image of a red door ')).toBe('A red door');
    expect(tidyAlt('A photo showing two dogs')).toBe('Two dogs');
    const long = tidyAlt('word '.repeat(60));
    expect(long.length).toBeLessThanOrEqual(150);
    expect(long.endsWith('word')).toBe(true);
    expect(tidyAlt(null)).toBe('');
  });
});
