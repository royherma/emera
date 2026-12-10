import { Hono, type MiddlewareHandler } from 'hono';
import type { AppEnv, Env } from './env';
import { requireAuth } from './auth';
import { fail, readJson } from './http';
import { newId } from './crypto';
import { isAdmin } from './roles';
import { decodeCursor, encodeCursor, iso, type PostRow } from './serialize';

const PAGE = 30;
type ActionRow = {
  id: string; created_at: number; action: string; target_kind: string; target_id: string; target_handle: string | null;
  affected_user_id: string | null; rule: string; reason: string; moderator_role: string; appeal_of: string | null;
};
type AppealRow = { id: string; action_id: string; user_id: string; text: string; status: string; created_at: number; decided_at: number | null; decision_reason: string | null };

export const modActionJson = (a: ActionRow, appeal?: { status: string; decided_at: number | null } | null) => ({
  id: a.id, action: a.action, targetKind: a.target_kind,
  target: a.target_handle ? `a ${a.target_kind} by @${a.target_handle}` : `a ${a.target_kind}`,
  rule: a.rule, reason: a.reason, moderator: a.moderator_role, createdAt: iso(a.created_at), appealOf: a.appeal_of,
  appeal: a.appeal_of ? null : appeal ? { status: appeal.status, decidedAt: appeal.decided_at ? iso(appeal.decided_at) : null } : null,
});

export async function logModAction(env: Env, i: Omit<ActionRow, 'id' | 'created_at' | 'appeal_of'> & { appeal_of?: string | null }, id = newId(10)) {
  await env.DB.prepare(
    `INSERT INTO mod_actions (id, created_at, action, target_kind, target_id, target_handle, affected_user_id, rule, reason, moderator_role, appeal_of)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(id, Date.now(), i.action, i.target_kind, i.target_id, i.target_handle, i.affected_user_id, i.rule, i.reason, i.moderator_role, i.appeal_of ?? null).run();
  return id;
}

export async function notifyModAction(env: Env, userId: string, actionId: string) {
  await env.DB.prepare(
    `INSERT INTO notifications (id, user_id, kind, actor_id, post_id, comment_id, count, created_at, mod_action_id) VALUES (?, ?, 'mod_action', ?, NULL, NULL, 1, ?, ?)`,
  ).bind(newId(12), userId, userId, Date.now(), actionId).run();
}

export function parseRuleAndReason(body: Record<string, unknown>, rules: readonly string[]) {
  const rule = body.rule;
  if (typeof rule !== 'string' || !rules.includes(rule)) throw fail(400, 'bad_rule', `Name the rule: ${rules.join(', ')}.`);
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 3 || reason.length > 500) throw fail(400, 'bad_reason', 'Give a reason the person can read, 3 to 500 characters.');
  return { rule, reason };
}

export async function removePostAsMod(env: Env, mod: { id: string; role: string }, flagId: string, rule: string, reason: string) {
  const flag = await env.DB.prepare(`SELECT id, target_type, target_id FROM flags WHERE id = ? AND status = 'new'`).bind(flagId).first<{ id: string; target_type: string; target_id: string }>();
  if (!flag) throw fail(404, 'not_found', 'Not in the queue (already handled or no such item).');
  if (flag.target_type !== 'post') throw fail(400, 'bad_action', 'Only a post can be removed.');
  const post = await env.DB.prepare('SELECT p.id, p.user_id, u.handle FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?').bind(flag.target_id).first<{ id: string; user_id: string; handle: string | null }>();
  if (!post) throw fail(404, 'not_found', 'That post is already gone.');
  const keys = (await env.DB.prepare('SELECT r2_key, poster_key, captions_key FROM media WHERE post_id = ?').bind(post.id).all<{ r2_key: string; poster_key: string | null; captions_key: string | null }>()).results
    .flatMap((r) => [r.r2_key, r.poster_key, r.captions_key].filter((k): k is string => !!k));
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM media WHERE post_id = ?').bind(post.id),
    env.DB.prepare('DELETE FROM posts_fts WHERE post_id = ?').bind(post.id),
    env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(post.id),
    env.DB.prepare(`UPDATE flags SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE target_type = 'post' AND target_id = ? AND status = 'new'`).bind(mod.id, now, post.id),
  ]);
  if (keys.length) await env.MEDIA.delete(keys);
  const id = await logModAction(env, {
    action: 'remove_post', target_kind: 'post', target_id: post.id, target_handle: post.handle, affected_user_id: post.user_id, rule, reason, moderator_role: mod.role,
  });
  await notifyModAction(env, post.user_id, id);
  return { id, now };
}

const requireMod: MiddlewareHandler<AppEnv> = async (c, next) => {
  const u = c.get('user');
  if (u.role !== 'mod' && !isAdmin(c.env, u)) throw fail(403, 'not_moderator', 'Only moderators can do that.');
  await next();
};

export const modLogRoutes = new Hono<AppEnv>();

modLogRoutes.get('/v1/mod/log', async (c) => {
  const n = Number(c.req.query('limit'));
  const limit = Number.isInteger(n) && n > 0 ? Math.min(n, 50) : PAGE;
  const cur = decodeCursor(c.req.query('cursor'));
  const rows = (await c.env.DB.prepare(
    `SELECT a.id, a.created_at, a.action, a.target_kind, a.target_id, a.target_handle, a.affected_user_id, a.rule, a.reason, a.moderator_role, a.appeal_of,
       p.status AS appeal_status, p.decided_at AS appeal_decided_at
     FROM mod_actions a LEFT JOIN appeals p ON p.action_id = a.id
     ${cur ? 'WHERE (a.created_at < ?1 OR (a.created_at = ?1 AND a.id < ?2))' : ''}
     ORDER BY a.created_at DESC, a.id DESC LIMIT ${cur ? '?3' : '?1'}`,
  ).bind(...(cur ? [cur.at, cur.id, limit + 1] : [limit + 1])).all<ActionRow & { appeal_status: string | null; appeal_decided_at: number | null }>()).results;
  const slice = rows.slice(0, limit);
  const last = slice[slice.length - 1];
  return c.json({
    actions: slice.map((r) => modActionJson(r, r.appeal_status ? { status: r.appeal_status, decided_at: r.appeal_decided_at } : null)),
    cursor: rows.length > limit && last ? encodeCursor({ id: last.id, created_at: last.created_at } as PostRow) : null,
  });
});

modLogRoutes.get('/v1/mod/actions/:id', requireAuth, async (c) => {
  const me = c.get('user');
  const a = await c.env.DB.prepare('SELECT * FROM mod_actions WHERE id = ?').bind(c.req.param('id')).first<ActionRow>();
  if (!a || a.affected_user_id !== me.id) throw fail(404, 'not_found', 'No such action.');
  const p = await c.env.DB.prepare('SELECT status, decided_at FROM appeals WHERE action_id = ?').bind(a.id).first<{ status: string; decided_at: number | null }>();
  return c.json({ action: modActionJson(a, p), canAppeal: !p && !a.appeal_of });
});

modLogRoutes.post('/v1/mod/actions/:id/appeal', requireAuth, async (c) => {
  const me = c.get('user');
  const a = await c.env.DB.prepare('SELECT * FROM mod_actions WHERE id = ?').bind(c.req.param('id')).first<ActionRow>();
  if (!a) throw fail(404, 'not_found', 'No such action.');
  if (a.affected_user_id !== me.id) throw fail(403, 'forbidden', 'Only the person this action was taken against can appeal it.');
  const raw = (await readJson(c)).text;
  const text = typeof raw === 'string' ? raw.trim() : '';
  if (a.appeal_of) throw fail(409, 'not_appealable', 'A decision on an appeal cannot be appealed again.');
  if (text.length < 3 || text.length > 1000) throw fail(400, 'bad_text', 'Tell us why in 3 to 1000 characters.');
  const id = newId(10);
  try {
    await c.env.DB.prepare('INSERT INTO appeals (id, action_id, user_id, text, created_at) VALUES (?, ?, ?, ?, ?)').bind(id, a.id, me.id, text, Date.now()).run();
  } catch {
    throw fail(409, 'already_appealed', 'You already appealed this action.');
  }
  return c.json({ appeal: { id, actionId: a.id, status: 'open' } }, 201);
});

modLogRoutes.get('/v1/mod/appeals', requireAuth, requireMod, async (c) => {
  const rows = (await c.env.DB.prepare(
    `SELECT p.id AS appeal_id, p.text, p.created_at AS appealed_at, a.* FROM appeals p JOIN mod_actions a ON a.id = p.action_id WHERE p.status = 'open' ORDER BY p.created_at, p.id LIMIT 100`,
  ).all<ActionRow & { appeal_id: string; text: string; appealed_at: number }>()).results;
  return c.json({ appeals: rows.map((r) => ({ id: r.appeal_id, text: r.text, createdAt: iso(r.appealed_at), action: modActionJson(r) })) });
});

modLogRoutes.post('/v1/mod/appeals/:id', requireAuth, requireMod, async (c) => {
  const body = await readJson(c);
  if (body.decision !== 'upheld' && body.decision !== 'reversed') throw fail(400, 'bad_decision', 'Decision must be upheld or reversed.');
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 3 || reason.length > 500) throw fail(400, 'bad_reason', 'Give a reason the person can read, 3 to 500 characters.');
  const appeal = await c.env.DB.prepare('SELECT * FROM appeals WHERE id = ?').bind(c.req.param('id')).first<AppealRow>();
  if (!appeal) throw fail(404, 'not_found', 'No such appeal.');
  const orig = (await c.env.DB.prepare('SELECT * FROM mod_actions WHERE id = ?').bind(appeal.action_id).first<ActionRow>())!;
  const now = Date.now();
  const done = await c.env.DB.prepare(`UPDATE appeals SET status = ?, decided_at = ?, decision_reason = ? WHERE id = ? AND status = 'open'`).bind(body.decision, now, reason, appeal.id).run();
  if (!done.meta.changes) throw fail(409, 'already_decided', 'This appeal was already decided.');
  const id = await logModAction(c.env, {
    action: `appeal_${body.decision}`, target_kind: orig.target_kind, target_id: orig.target_id, target_handle: orig.target_handle, affected_user_id: orig.affected_user_id,
    rule: orig.rule, reason, moderator_role: c.get('user').role === 'mod' ? 'mod' : 'admin', appeal_of: orig.id,
  });
  if (orig.affected_user_id) await notifyModAction(c.env, orig.affected_user_id, id);
  // Removals delete the post and its files, so a reversal is recorded and told to the person but nothing can be put back.
  return c.json({ appeal: { id: appeal.id, status: body.decision, decidedAt: iso(now), decisionReason: reason }, restored: false });
});
