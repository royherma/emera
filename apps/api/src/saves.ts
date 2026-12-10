import { Hono } from 'hono';
import type { AppEnv } from './env';
import { requireAuth } from './auth';
import { fail } from './http';
import { decodeCursor, encodeCursor, loadPosts, type PostRow } from './serialize';

const PAGE = 24;

const BLOCKED_EITHER_WAY = `p.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?1)
  AND p.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?1)`;

async function visiblePost(c: { env: AppEnv['Bindings'] }, id: string, viewerId: string) {
  const row = await c.env.DB.prepare(`SELECT p.* FROM posts p WHERE p.id = ?2 AND ${BLOCKED_EITHER_WAY}`).bind(viewerId, id).first<PostRow>();
  if (!row) throw fail(404, 'not_found', 'No such post.');
  return row;
}

export const saveRoutes = new Hono<AppEnv>();

saveRoutes.post('/v1/posts/:id/save', requireAuth, async (c) => {
  const me = c.get('user');
  const post = await visiblePost(c, c.req.param('id'), me.id);
  await c.env.DB.prepare('INSERT OR IGNORE INTO saves (user_id, post_id, created_at) VALUES (?, ?, ?)').bind(me.id, post.id, Date.now()).run();
  return c.json({ saved: true });
});

saveRoutes.delete('/v1/posts/:id/save', requireAuth, async (c) => {
  const me = c.get('user');
  const id = c.req.param('id');
  if (!(await c.env.DB.prepare('SELECT 1 FROM posts WHERE id = ?').bind(id).first())) throw fail(404, 'not_found', 'No such post.');
  await c.env.DB.prepare('DELETE FROM saves WHERE user_id = ? AND post_id = ?').bind(me.id, id).run();
  return c.json({ saved: false });
});

saveRoutes.get('/v1/me/saved', requireAuth, async (c) => {
  const me = c.get('user');
  const raw = Number(c.req.query('limit'));
  const limit = Number.isInteger(raw) && raw > 0 ? Math.min(raw, 50) : PAGE;
  const cur = decodeCursor(c.req.query('cursor'));
  const where = ['s.user_id = ?1', BLOCKED_EITHER_WAY];
  const args: (string | number)[] = [me.id];
  if (cur) { where.push('(s.created_at < ?2 OR (s.created_at = ?2 AND s.post_id < ?3))'); args.push(cur.at, cur.id); }
  const rows = (await c.env.DB.prepare(
    `SELECT p.*, s.created_at AS saved_at FROM saves s JOIN posts p ON p.id = s.post_id
     WHERE ${where.join(' AND ')} ORDER BY s.created_at DESC, s.post_id DESC LIMIT ?${args.length + 1}`,
  ).bind(...args, limit + 1).all<PostRow & { saved_at: number }>()).results;
  const more = rows.length > limit;
  const slice = rows.slice(0, limit);
  const last = slice[slice.length - 1];
  return c.json({
    posts: await loadPosts(c, slice),
    cursor: more ? encodeCursor({ ...last, created_at: last.saved_at }) : null,
  });
});
