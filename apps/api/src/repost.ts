import { Hono } from 'hono';
import type { AppEnv } from './env';
import { requireAuth, requireHandle } from './auth';
import { fail } from './http';
import { notify } from './notifications';
import type { PostRow } from './serialize';

async function repostable(c: { env: AppEnv['Bindings'] }, id: string, me: string) {
  const post = await c.env.DB.prepare(
    `SELECT * FROM posts WHERE id = ?1
       AND user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?2)
       AND user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?2)`,
  ).bind(id, me).first<PostRow>();
  if (!post) throw fail(404, 'not_found', 'No such post.');
  return post;
}

async function total(c: { env: AppEnv['Bindings'] }, postId: string) {
  const r = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM reposts WHERE post_id = ?').bind(postId).first<{ n: number }>();
  return r?.n ?? 0;
}

export const repostRoutes = new Hono<AppEnv>();

repostRoutes.post('/v1/posts/:id/repost', requireAuth, requireHandle, async (c) => {
  const me = c.get('user');
  const post = await repostable(c, c.req.param('id'), me.id);
  if (post.user_id === me.id) throw fail(400, 'own_post', "You can't repost your own post.");
  const res = await c.env.DB.prepare('INSERT OR IGNORE INTO reposts (user_id, post_id, created_at) VALUES (?, ?, ?)').bind(me.id, post.id, Date.now()).run();
  if (res.meta.changes > 0) await notify(c.env, { userId: post.user_id, kind: 'repost', actorId: me.id, postId: post.id });
  return c.json({ reposted: true, repostCount: await total(c, post.id) });
});

repostRoutes.delete('/v1/posts/:id/repost', requireAuth, async (c) => {
  const me = c.get('user');
  const post = await repostable(c, c.req.param('id'), me.id);
  await c.env.DB.prepare('DELETE FROM reposts WHERE user_id = ? AND post_id = ?').bind(me.id, post.id).run();
  return c.json({ reposted: false, repostCount: await total(c, post.id) });
});
