import { Hono } from 'hono';
import type { AppEnv, UserRow } from './env';
import { requireAuth, requireHandle } from './auth';
import { fail, readJson } from './http';
import { newId } from './crypto';
import { feedFilter, viewerOf } from './viewer';
import { indexPostStatement } from './search';
import { decodeCursor, encodeCursor, loadPosts, userJson, usersJson, type PostRow } from './serialize';
import { capDailyPosts } from './limits';
import { writeAltText } from './alttext';
import { TAG_PARAM_RE, notifyMentions, tagStatements } from './mentions';
import { whyFollowing, whyNewest, whyProfile, whyRepost } from './why';
import { sha256Hex } from './crypto';

const PAGE = 24;

function pageLimit(raw: string | undefined) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? Math.min(n, 50) : PAGE;
}

export async function pagePosts(c: Parameters<typeof loadPosts>[0], opts: { userId?: string; tag?: string; cursor?: string; limit?: number; viewerId?: string | null; mode?: 'all' | 'following' }) {
  const limit = opts.limit ?? PAGE;
  if (opts.mode === 'following' && opts.viewerId && !opts.userId) return pageFollowing(c, opts.viewerId, opts.cursor, limit);
  const cur = decodeCursor(opts.cursor);
  const where: string[] = ['draft = 0'];
  const args: (string | number)[] = [];
  if (opts.userId) { where.push('user_id = ?'); args.push(opts.userId); }
  if (opts.tag) { where.push('id IN (SELECT post_id FROM post_tags WHERE tag = ?)'); args.push(opts.tag); }
  const filter = feedFilter(opts.viewerId ?? null, opts.mode ?? 'all');
  where.push(...filter.where);
  args.push(...filter.args);
  if (cur) { where.push('(created_at < ? OR (created_at = ? AND id < ?))'); args.push(cur.at, cur.at, cur.id); }
  const sql = `SELECT * FROM posts ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, id DESC LIMIT ?`;
  const rows = (await c.env.DB.prepare(sql).bind(...args, limit + 1).all<PostRow>()).results;
  const more = rows.length > limit;
  const slice = rows.slice(0, limit);
  const posts = (await loadPosts(c, slice)).map((p) => ({
    ...p,
    why: opts.userId ? whyProfile(p.author.handle ?? '') : opts.mode === 'following' ? whyFollowing(p.author.handle ?? '') : whyNewest(),
  }));
  return { posts, cursor: more ? encodeCursor(slice[slice.length - 1]) : null };
}

// Newest of: a followed author's post time, or the latest repost by someone you follow (not blocked or muted).
async function pageFollowing(c: Parameters<typeof loadPosts>[0], me: string, cursor: string | undefined, limit: number) {
  const cur = decodeCursor(cursor);
  const reposter = `r.post_id = p.id AND r.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ?)
    AND r.user_id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
    AND r.user_id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)
    AND r.user_id NOT IN (SELECT muted_id FROM mutes WHERE muter_id = ?)`;
  const mine = [me, me, me, me];
  const filter = feedFilter(me, 'all');
  const args: (string | number)[] = [...mine, ...mine, me];
  const sql = `SELECT * FROM (
      SELECT p.*,
        (SELECT MAX(r.created_at) FROM reposts r WHERE ${reposter}) AS rt,
        (SELECT r.user_id FROM reposts r WHERE ${reposter} ORDER BY r.created_at DESC, r.user_id DESC LIMIT 1) AS rb,
        (p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = ?)) AS fa
      FROM posts p WHERE p.draft = 0 AND ${filter.where.map((w) => w.replace(/\buser_id\b/, 'p.user_id')).join(' AND ')}
    ) WHERE (fa = 1 OR rt IS NOT NULL)`;
  const sortAt = 'MAX(CASE WHEN fa = 1 THEN created_at ELSE 0 END, COALESCE(rt, 0))';
  const where = cur ? ` AND (${sortAt} < ? OR (${sortAt} = ? AND id < ?))` : '';
  const all = [...args, ...filter.args, ...(cur ? [cur.at, cur.at, cur.id] : [])];
  const rows = (await c.env.DB.prepare(`${sql}${where} ORDER BY ${sortAt} DESC, id DESC LIMIT ?`).bind(...all, limit + 1).all<PostRow & { rt: number | null; rb: string | null; fa: number }>()).results;
  const slice = rows.slice(0, limit);
  const at = (r: (typeof rows)[number]) => Math.max(r.fa ? r.created_at : 0, r.rt ?? 0);
  const posts = await loadPosts(c, slice);
  const ids = [...new Set(slice.filter((r) => r.rb && r.rt! > (r.fa ? r.created_at : 0)).map((r) => r.rb!))];
  const users = ids.length ? (await c.env.DB.prepare(`SELECT * FROM users WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<UserRow>()).results : [];
  const by = new Map(users.map((u) => [u.id, { handle: u.handle, name: u.display_name }]));
  const last = slice[slice.length - 1];
  return {
    posts: posts.map((p, i) => {
      const rb = by.get(slice[i].rb ?? '');
      return rb ? { ...p, repostedBy: rb, why: whyRepost(rb.handle ?? '') } : { ...p, why: whyFollowing(p.author.handle ?? '') };
    }),
    cursor: rows.length > limit ? encodeCursor({ id: last.id, created_at: at(last) } as PostRow) : null,
  };
}

export const postRoutes = new Hono<AppEnv>();

function parseLabels(body: Record<string, unknown>) {
  for (const k of ['aiMade', 'sensitive']) {
    if (body[k] !== undefined && typeof body[k] !== 'boolean') throw fail(400, 'bad_labels', `${k} must be true or false.`);
  }
  return { aiMade: body.aiMade as boolean | undefined, sensitive: body.sensitive as boolean | undefined };
}

postRoutes.post('/v1/posts', requireAuth, requireHandle, async (c) => {
  const me = c.get('user');
  const body = await readJson(c);
  const ids = Array.isArray(body.mediaIds) ? body.mediaIds : null;
  if (!ids || ids.length < 1 || ids.length > 10 || !ids.every((x) => typeof x === 'string')) {
    throw fail(400, 'bad_media', 'Attach 1 to 10 uploaded files.');
  }
  const mediaIds = [...new Set(ids as string[])];
  const caption = body.caption === undefined ? '' : body.caption;
  if (typeof caption !== 'string' || caption.length > 2200) throw fail(400, 'bad_caption', 'Captions can be up to 2200 characters.');

  const altsIn = body.alt === undefined ? {} : body.alt;
  if (!altsIn || typeof altsIn !== 'object' || Array.isArray(altsIn)) throw fail(400, 'bad_alt', 'Alt text goes in an object keyed by media id.');
  const alts = new Map<string, string>();
  for (const [k, v] of Object.entries(altsIn as Record<string, unknown>)) {
    if (!mediaIds.includes(k) || typeof v !== 'string' || v.length > 1000) throw fail(400, 'bad_alt', 'Alt text can be up to 1000 characters, for a file in this post.');
    alts.set(k, v.trim());
  }

  const labels = parseLabels(body);
  const ph = mediaIds.map(() => '?').join(',');
  const found = await c.env.DB.prepare(
    `SELECT id FROM media WHERE id IN (${ph}) AND user_id = ? AND status = 'done' AND post_id IS NULL`,
  ).bind(...mediaIds, me.id).all<{ id: string }>();
  if (found.results.length !== mediaIds.length) throw fail(400, 'bad_media', 'Each file must be one of your finished uploads that is not in a post yet.');

  const draft = body.draft === true;
  const now = Date.now();
  let createdAt = now;
  if (body.createdAt !== undefined && !draft) {
    const t = typeof body.createdAt === 'string' ? Date.parse(body.createdAt) : NaN;
    if (!Number.isFinite(t) || t > now || t < Date.UTC(2000, 0, 1)) throw fail(400, 'bad_date', 'createdAt must be an ISO date in the past.');
    createdAt = t;
  }
  if (!draft) await capDailyPosts(c.env, me.id, createdAt);
  const id = newId(10);
  const sess = await c.env.DB.prepare('SELECT client_id FROM sessions WHERE token_hash = ?').bind(await sha256Hex((c.req.header('Authorization') ?? '').slice(7).trim())).first<{ client_id: string | null }>();
  const via = sess?.client_id && sess.client_id !== 'auto-import' ? 'mcp' : null;
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO posts (id, user_id, caption, created_at, via, ai_made, sensitive, draft) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(id, me.id, caption.trim(), createdAt, via, labels.aiMade ? 1 : 0, labels.sensitive ? 1 : 0, draft ? 1 : 0),
    ...mediaIds.map((m, i) => c.env.DB.prepare('UPDATE media SET post_id = ?, position = ?, alt = ? WHERE id = ?').bind(id, i, alts.get(m) ?? '', m)),
    ...(draft ? [] : [indexPostStatement(c.env.DB, id, caption.trim(), mediaIds.map((m) => alts.get(m) ?? '')), ...tagStatements(c.env.DB, id, caption.trim(), createdAt)]),
  ]);
  if (!draft) await notifyMentions(c.env, { text: caption, actorId: me.id, postId: id });
  const row = (await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>())!;
  const post = (await loadPosts(c, [row]))[0];
  if (c.env.AI) {
    const job = writeAltText(c.env, id);
    try { c.executionCtx.waitUntil(job); } catch { await job; }
  }
  return c.json({ post }, 201);
});

postRoutes.get('/v1/me/drafts', requireAuth, async (c) => {
  const rows = (await c.env.DB.prepare('SELECT * FROM posts WHERE user_id = ? AND draft = 1 ORDER BY created_at DESC, id DESC LIMIT 100').bind(c.get('user').id).all<PostRow>()).results;
  return c.json({ posts: await loadPosts(c, rows) });
});

postRoutes.post('/v1/posts/:id/publish', requireAuth, requireHandle, async (c) => {
  const me = c.get('user');
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ? AND user_id = ? AND draft = 1').bind(id, me.id).first<PostRow>();
  if (!row) throw fail(404, 'not_found', 'No such draft.');
  const raw = await c.req.json().catch(() => null);
  const body: Record<string, unknown> = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const caption = body.caption === undefined ? row.caption : body.caption;
  if (typeof caption !== 'string' || caption.length > 2200) throw fail(400, 'bad_caption', 'Captions can be up to 2200 characters.');
  const now = Date.now();
  await capDailyPosts(c.env, me.id, now);
  const moved = await c.env.DB.prepare('UPDATE posts SET draft = 0, caption = ?, created_at = ? WHERE id = ? AND draft = 1').bind(caption.trim(), now, id).run();
  if (!moved.meta.changes) throw fail(404, 'not_found', 'No such draft.');
  const alts = (await c.env.DB.prepare('SELECT alt FROM media WHERE post_id = ? ORDER BY position').bind(id).all<{ alt: string }>()).results.map((m) => m.alt);
  await indexPostStatement(c.env.DB, id, caption.trim(), alts).run();
  const tags = tagStatements(c.env.DB, id, caption.trim(), now);
  if (tags.length) await c.env.DB.batch(tags);
  await notifyMentions(c.env, { text: caption, actorId: me.id, postId: id });
  const fresh = (await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>())!;
  return c.json({ post: (await loadPosts(c, [fresh]))[0] });
});

postRoutes.get('/v1/posts/:id', async (c) => {
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(c.req.param('id')).first<PostRow & { draft: number }>();
  if (row?.draft && row.user_id !== (await viewerOf(c))?.id) throw fail(404, 'not_found', 'No such post.');
  if (!row) throw fail(404, 'not_found', 'No such post.');
  return c.json({ post: (await loadPosts(c, [row]))[0] });
});

postRoutes.patch('/v1/posts/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>();
  if (!row || row.user_id !== c.get('user').id) throw fail(404, 'not_found', 'No such post.');
  const body = await readJson(c);
  const caption = body.caption;
  if (typeof caption !== 'string' || caption.length > 2200) throw fail(400, 'bad_caption', 'Captions can be up to 2200 characters.');
  const text = caption.trim();
  const alts = (await c.env.DB.prepare('SELECT alt FROM posts_fts WHERE post_id = ?').bind(id).first<{ alt: string }>())?.alt ?? '';
  await c.env.DB.batch([
    c.env.DB.prepare('UPDATE posts SET caption = ?, edited_at = ? WHERE id = ?').bind(text, Date.now(), id),
    c.env.DB.prepare('DELETE FROM posts_fts WHERE post_id = ?').bind(id),
    c.env.DB.prepare('INSERT INTO posts_fts (post_id, caption, alt) VALUES (?, ?, ?)').bind(id, text, alts),
    c.env.DB.prepare('DELETE FROM post_tags WHERE post_id = ?').bind(id),
    ...tagStatements(c.env.DB, id, text, row.created_at),
  ]);
  const fresh = (await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>())!;
  return c.json({ post: (await loadPosts(c, [fresh]))[0] });
});

postRoutes.patch('/v1/posts/:id/labels', requireAuth, async (c) => {
  const id = c.req.param('id');
  const labels = parseLabels(await readJson(c));
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>();
  if (!row || row.user_id !== c.get('user').id) throw fail(404, 'not_found', 'No such post.');
  const aiMade = labels.aiMade === undefined ? row.ai_made : labels.aiMade ? 1 : 0;
  const sensitive = labels.sensitive === undefined ? row.sensitive : labels.sensitive ? 1 : 0;
  await c.env.DB.prepare('UPDATE posts SET ai_made = ?, sensitive = ? WHERE id = ?').bind(aiMade, sensitive, id).run();
  return c.json({ post: (await loadPosts(c, [{ ...row, ai_made: aiMade, sensitive }]))[0] });
});

postRoutes.delete('/v1/posts/:id', requireAuth, async (c) => {
  const id = c.req.param('id');
  const row = await c.env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first<PostRow>();
  if (!row) throw fail(404, 'not_found', 'No such post.');
  if (row.user_id !== c.get('user').id) throw fail(403, 'forbidden', 'Only the author can delete this post.');
  const keys = (await c.env.DB.prepare('SELECT r2_key, poster_key, captions_key FROM media WHERE post_id = ?').bind(id).all<{ r2_key: string; poster_key: string | null; captions_key: string | null }>()).results.flatMap((r) => [r.r2_key, r.poster_key, r.captions_key].filter((k): k is string => !!k));
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM media WHERE post_id = ?').bind(id),
    c.env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id),
  ]);
  if (keys.length) await c.env.MEDIA.delete(keys);
  return c.json({ ok: true });
});

postRoutes.get('/v1/tags/:tag', async (c) => {
  const tag = c.req.param('tag').replace(/^#/, '').toLowerCase();
  if (!TAG_PARAM_RE.test(tag)) throw fail(400, 'bad_tag', 'Tags are letters, numbers or underscores.');
  const viewer = await viewerOf(c);
  const page = await pagePosts(c, { tag, cursor: c.req.query('cursor'), limit: pageLimit(c.req.query('limit')), viewerId: viewer?.id });
  return c.json({ tag, ...page });
});

postRoutes.get('/v1/users/:handle', async (c) => {
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE handle = ?').bind(c.req.param('handle').toLowerCase()).first<UserRow>();
  if (!user) throw fail(404, 'not_found', 'No such user.');
  const viewer = await viewerOf(c);
  if (viewer && viewer.id !== user.id) {
    const blockedMe = await c.env.DB.prepare('SELECT 1 AS x FROM blocks WHERE blocker_id = ? AND blocked_id = ?').bind(user.id, viewer.id).first();
    if (blockedMe) throw fail(404, 'not_found', 'No such user.');
  }
  const page = await pagePosts(c, { userId: user.id, cursor: c.req.query('cursor'), limit: pageLimit(c.req.query('limit')) });
  return c.json({ user: (await usersJson(c, [user]))[0], ...page });
});

postRoutes.get('/v1/feed', async (c) => {
  const mode = c.req.query('mode') ?? 'all';
  if (mode !== 'all' && mode !== 'following') throw fail(400, 'bad_mode', 'Mode must be all or following.');
  const viewer = await viewerOf(c);
  if (mode === 'following' && !viewer) throw fail(401, 'unauthorized', 'Sign in first.');
  return c.json(await pagePosts(c, { cursor: c.req.query('cursor'), limit: pageLimit(c.req.query('limit')), viewerId: viewer?.id, mode }));
});
