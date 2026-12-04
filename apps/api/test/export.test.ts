import { describe, expect, it } from 'vitest';
import { Client, makeEnv, pngBytes } from './helpers';

async function member(env: ReturnType<typeof makeEnv>, email: string, handle: string) {
  const c = new Client(env);
  await c.signIn(email);
  await c.withHandle(handle, handle);
  return c;
}

describe('export my data', () => {
  it('needs a sign-in', async () => {
    expect((await new Client(makeEnv()).call('GET', '/v1/me/export')).status).toBe(401);
  });

  it('returns my own data as an attachment and nothing of anyone else private', async () => {
    const env = makeEnv();
    const s = Math.random().toString(36).slice(2, 7);
    const maya = await member(env, `maya-${s}@example.test`, `maya_${s}`);
    const theo = await member(env, `theo-${s}@example.test`, `theo_${s}`);
    const ivy = await member(env, `ivy-${s}@example.test`, `ivy_${s}`);

    const up = await maya.upload(pngBytes(8, 8));
    const mine = (await maya.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'my caption' })).body.post.id as string;
    const theoUp = await theo.upload(pngBytes(8, 8));
    const theirs = (await theo.json('POST', '/v1/posts', { mediaIds: [theoUp.body.media.id], caption: 'theirs' })).body.post.id as string;
    await maya.json('POST', `/v1/posts/${theirs}/comments`, { body: 'hi theo' });
    await maya.json('POST', `/v1/posts/${theirs}/like`);
    await maya.json('POST', `/v1/follows/theo_${s}`);
    await theo.json('POST', `/v1/follows/maya_${s}`);
    await maya.json('POST', `/v1/blocks/ivy_${s}`);
    await maya.json('POST', `/v1/dms`, { handle: `theo_${s}`, body: 'secret hello' });
    await theo.json('POST', `/v1/dms`, { handle: `ivy_${s}`, body: 'theo and ivy only' });
    await theo.json('POST', `/v1/blocks/ivy_${s}`);
    await theo.json('POST', `/v1/posts/${mine}/comments`, { body: 'nice one' });

    const res = await maya.call('GET', '/v1/me/export');
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Disposition')).toMatch(new RegExp(`^attachment; filename="emera-maya_${s}-\\d{4}-\\d{2}-\\d{2}\\.json"$`));
    const text = await res.text();
    const doc = JSON.parse(text);

    expect(doc.version).toBe(1);
    expect(doc.profile.handle).toBe(`maya_${s}`);
    expect(doc.posts.map((p: any) => p.id)).toEqual([mine]);
    expect(doc.posts[0].media[0].url).toMatch(/^http/);
    expect(doc.comments.map((x: any) => x.body)).toEqual(['hi theo']);
    expect(doc.likes.map((l: any) => l.postId)).toEqual([theirs]);
    expect(doc.following.map((f: any) => f.handle)).toEqual([`theo_${s}`]);
    expect(doc.followers.map((f: any) => f.handle)).toEqual([`theo_${s}`]);
    expect(doc.blocks.map((b: any) => b.handle)).toEqual([`ivy_${s}`]);
    expect(doc.messages).toHaveLength(1);
    expect(doc.messages[0]).toMatchObject({ with: `theo_${s}`, direction: 'sent', text: 'secret hello' });

    expect(text).not.toContain(`theo-${s}@example.test`);
    expect(text).not.toContain(`ivy-${s}@example.test`);
    expect(text).not.toContain('theo and ivy only');
    expect(text).not.toContain(maya.token!);
    expect(text).not.toMatch(/token_hash|code_hash/);

    const theoDoc = await (await theo.call('GET', '/v1/me/export')).json() as any;
    expect(theoDoc.messages.map((m: any) => m.text).sort()).toEqual(['secret hello', 'theo and ivy only']);
    expect(theoDoc.messages.find((m: any) => m.text === 'secret hello').direction).toBe('received');
    expect(theoDoc.blocks.map((b: any) => b.handle)).toEqual([`ivy_${s}`]);
  });
});
