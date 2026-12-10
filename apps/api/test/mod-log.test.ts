import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { Client, pngBytes } from './helpers';

async function person(handle: string) {
  const c = new Client();
  await c.signIn(`${handle}@example.test`);
  await c.withHandle(handle);
  return c;
}

async function setup(tag: string) {
  const [ana, ben, cat, mod] = [await person(`ana_${tag}`), await person(`ben_${tag}`), await person(`cat_${tag}`), await person(`mod_${tag}`)];
  await env.DB.prepare(`UPDATE users SET role = 'mod' WHERE handle = ?`).bind(`mod_${tag}`).run();
  const up = await ana.upload(pngBytes(8, 8));
  const postId = (await ana.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'secret caption words' })).body.post.id as string;
  const flag = (await ben.json('POST', '/v1/flags', { targetType: 'post', targetId: postId, reason: 'spam', note: 'ben private note' })).body.flag.id as string;
  return { ana, ben, cat, mod, postId, flag };
}

const remove = (mod: Client, flag: string) => mod.json('POST', `/v1/mod/queue/flag/${flag}`, { action: 'remove', rule: 'spam', reason: 'Repeated promotional links.' });

describe('public moderation log and appeals', () => {
  it('logs a mod removal, hides identities and content, and notifies the owner', async () => {
    const { ana, mod, postId, flag } = await setup('l1');
    const done = await remove(mod, flag);
    expect(done.status).toBe(200);
    expect(await env.DB.prepare('SELECT id FROM posts WHERE id = ?').bind(postId).first()).toBeNull();

    const log = await new Client().json('GET', '/v1/mod/log');
    expect(log.status).toBe(200);
    const row = log.body.actions.find((a: any) => a.id === done.body.modActionId);
    expect(row).toMatchObject({ action: 'remove_post', targetKind: 'post', target: 'a post by @ana_l1', rule: 'spam', reason: 'Repeated promotional links.', moderator: 'mod', appeal: null });
    const text = JSON.stringify(log.body);
    for (const leak of ['ben_l1', 'mod_l1', 'example.test', 'secret caption', 'ben private note', postId]) expect(text).not.toContain(leak);

    const notes = (await ana.json('GET', '/v1/notifications')).body.notifications;
    const n = notes.find((x: any) => x.kind === 'mod_action');
    expect(n).toMatchObject({ modActionId: done.body.modActionId, preview: 'Repeated promotional links.' });
    expect(n.actor.handle).toBe('ana_l1');
  });

  it('requires a rule and a reason, and only a moderator can remove', async () => {
    const { ben, mod, flag } = await setup('l2');
    expect((await ben.json('POST', `/v1/mod/queue/flag/${flag}`, { action: 'remove', rule: 'spam', reason: 'no' })).status).toBe(403);
    expect((await mod.json('POST', `/v1/mod/queue/flag/${flag}`, { action: 'remove', rule: 'made-up', reason: 'Because.' })).status).toBe(400);
    expect((await mod.json('POST', `/v1/mod/queue/flag/${flag}`, { action: 'remove', rule: 'spam' })).status).toBe(400);
  });

  it('lets only the affected person appeal, once', async () => {
    const { ana, ben, mod, flag } = await setup('l3');
    const id = (await remove(mod, flag)).body.modActionId;
    expect((await new Client().json('POST', `/v1/mod/actions/${id}/appeal`, { text: 'please' })).status).toBe(401);
    expect((await ben.json('POST', `/v1/mod/actions/${id}/appeal`, { text: 'not mine' })).status).toBe(403);
    expect((await ana.json('GET', `/v1/mod/actions/${id}`)).body.canAppeal).toBe(true);
    const first = await ana.json('POST', `/v1/mod/actions/${id}/appeal`, { text: 'This was my own photo.' });
    expect(first.status).toBe(201);
    const second = await ana.json('POST', `/v1/mod/actions/${id}/appeal`, { text: 'again' });
    expect(second.status).toBe(409);
    expect((await ana.json('POST', '/v1/mod/actions/nope/appeal', { text: 'x y z' })).status).toBe(404);
    const shown = await new Client().json('GET', '/v1/mod/log');
    expect(shown.body.actions.find((a: any) => a.id === id).appeal).toEqual({ status: 'open', decidedAt: null });
    expect(JSON.stringify(shown.body)).not.toContain('my own photo');
  });

  it('lets a moderator decide, logs the outcome and tells the person', async () => {
    const { ana, ben, mod, flag } = await setup('l4');
    const id = (await remove(mod, flag)).body.modActionId;
    const appeal = (await ana.json('POST', `/v1/mod/actions/${id}/appeal`, { text: 'This was my own photo.' })).body.appeal.id;
    expect((await ana.json('GET', '/v1/mod/appeals')).status).toBe(403);
    const open = await mod.json('GET', '/v1/mod/appeals');
    expect(open.body.appeals.map((a: any) => a.id)).toContain(appeal);
    expect((await ben.json('POST', `/v1/mod/appeals/${appeal}`, { decision: 'reversed', reason: 'ok ok' })).status).toBe(403);
    expect((await mod.json('POST', `/v1/mod/appeals/${appeal}`, { decision: 'maybe', reason: 'ok ok' })).status).toBe(400);

    const decided = await mod.json('POST', `/v1/mod/appeals/${appeal}`, { decision: 'reversed', reason: 'It was the original author.' });
    expect(decided.status).toBe(200);
    expect(decided.body).toMatchObject({ appeal: { status: 'reversed' }, restored: false });
    expect((await mod.json('POST', `/v1/mod/appeals/${appeal}`, { decision: 'upheld', reason: 'changed mind' })).status).toBe(409);
    expect((await mod.json('GET', '/v1/mod/appeals')).body.appeals.map((a: any) => a.id)).not.toContain(appeal);

    const log = (await new Client().json('GET', '/v1/mod/log')).body.actions;
    expect(log.find((a: any) => a.id === id).appeal.status).toBe('reversed');
    expect(log.find((a: any) => a.appealOf === id)).toMatchObject({ action: 'appeal_reversed', reason: 'It was the original author.', moderator: 'mod' });
    const kinds = (await ana.json('GET', '/v1/notifications')).body.notifications.filter((x: any) => x.kind === 'mod_action');
    expect(kinds).toHaveLength(2);
    expect(kinds[0].preview).toBe('It was the original author.');
  });

  it('paginates newest first', async () => {
    const first = await new Client().json('GET', '/v1/mod/log?limit=1');
    expect(first.body.actions).toHaveLength(1);
    if (first.body.cursor) {
      const next = await new Client().json('GET', `/v1/mod/log?limit=1&cursor=${first.body.cursor}`);
      expect(next.body.actions[0].createdAt <= first.body.actions[0].createdAt).toBe(true);
      expect(next.body.actions[0].id).not.toBe(first.body.actions[0].id);
    }
  });
});
