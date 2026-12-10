import { Hono } from 'hono';
import type { AppEnv } from './env';
import { requireAuth } from './auth';
import { fail, originOf, siteOrigin } from './http';
import { iso, mediaJson, type MediaRow } from './serialize';
import { unseal } from './chat';

const CAP = 20000;
const FORMAT = 1;

export const exportRoutes = new Hono<AppEnv>();

type HandleRow = { handle: string | null; at: number };

exportRoutes.get('/v1/me/export', requireAuth, async (c) => {
  const me = c.get('user');
  const env = c.env;
  if (env.WRITE_LIMIT) {
    const { success } = await env.WRITE_LIMIT.limit({ key: `export:${me.id}` });
    if (!success) throw fail(429, 'slow_down', 'You just downloaded your data. Try again in a few minutes.');
  }
  const origin = originOf(c);
  const site = siteOrigin(c);
  const all = async <T>(sql: string) => (await env.DB.prepare(`${sql} LIMIT ${CAP}`).bind(me.id).all<T>()).results;
  const handles = (rows: HandleRow[]) => rows.filter((r) => r.handle).map((r) => ({ handle: r.handle, at: iso(r.at) }));

  const [posts, media, comments, likes, following, followers, blocks, mutes, reports, flags, sources, channelMessages, threads, protect] = await Promise.all([
    all<{ id: string; caption: string; created_at: number }>('SELECT id, caption, created_at FROM posts WHERE user_id = ?1 ORDER BY created_at DESC, id DESC'),
    all<MediaRow>('SELECT * FROM media WHERE post_id IN (SELECT id FROM posts WHERE user_id = ?1) ORDER BY post_id, position'),
    all<{ id: string; post_id: string; parent_id: string | null; body: string; created_at: number }>('SELECT id, post_id, parent_id, body, created_at FROM comments WHERE user_id = ?1 ORDER BY created_at DESC'),
    all<{ post_id: string; created_at: number; author: string | null }>('SELECT l.post_id, l.created_at, u.handle AS author FROM likes l JOIN posts p ON p.id = l.post_id JOIN users u ON u.id = p.user_id WHERE l.user_id = ?1 ORDER BY l.created_at DESC'),
    all<HandleRow>('SELECT u.handle, f.created_at AS at FROM follows f JOIN users u ON u.id = f.followee_id WHERE f.follower_id = ?1 ORDER BY f.created_at DESC'),
    all<HandleRow>('SELECT u.handle, f.created_at AS at FROM follows f JOIN users u ON u.id = f.follower_id WHERE f.followee_id = ?1 ORDER BY f.created_at DESC'),
    all<HandleRow>('SELECT u.handle, b.created_at AS at FROM blocks b JOIN users u ON u.id = b.blocked_id WHERE b.blocker_id = ?1 ORDER BY b.created_at DESC'),
    all<HandleRow>('SELECT u.handle, m.created_at AS at FROM mutes m JOIN users u ON u.id = m.muted_id WHERE m.muter_id = ?1 ORDER BY m.created_at DESC'),
    all<{ id: string; post_id: string; copy_url: string; note: string; status: string; created_at: number }>('SELECT id, post_id, copy_url, note, status, created_at FROM reports WHERE reporter_user_id = ?1 ORDER BY created_at DESC'),
    all<{ id: string; target_type: string; target_id: string; reason: string; note: string; created_at: number }>('SELECT id, target_type, target_id, reason, note, created_at FROM flags WHERE reporter_user_id = ?1 ORDER BY created_at DESC'),
    all<{ kind: string; spec: string; label: string; auto: number; since: number; created_at: number }>('SELECT kind, spec, label, auto, since, created_at FROM sources WHERE user_id = ?1 ORDER BY created_at'),
    all<{ channel_id: string; body: string; created_at: number }>('SELECT channel_id, body, created_at FROM channel_messages WHERE user_id = ?1 AND deleted_at IS NULL ORDER BY created_at DESC'),
    all<{ thread_id: string; other: string | null }>(
      `SELECT m.thread_id, (SELECT u.handle FROM dm_members o JOIN users u ON u.id = o.user_id WHERE o.thread_id = m.thread_id AND o.user_id != m.user_id LIMIT 1) AS other
         FROM dm_members m WHERE m.user_id = ?1`,
    ),
    env.DB.prepare('SELECT plan, plan_until, protect_opt_in_at, protect_instagram_url, protect_note FROM users WHERE id = ?').bind(me.id)
      .first<{ plan: string; plan_until: number | null; protect_opt_in_at: number | null; protect_instagram_url: string | null; protect_note: string | null }>(),
  ]);

  const mediaByPost = new Map<string, ReturnType<typeof mediaJson>[]>();
  for (const m of media) {
    const list = mediaByPost.get(m.post_id!) ?? [];
    list.push(mediaJson(origin, m));
    mediaByPost.set(m.post_id!, list);
  }

  const messages: { thread: string; with: string | null; direction: 'sent' | 'received'; text: string; at: string }[] = [];
  for (const t of threads) {
    const rows = (await env.DB.prepare('SELECT user_id, sealed, created_at FROM dm_messages WHERE thread_id = ? AND deleted_at IS NULL ORDER BY created_at, id LIMIT ?')
      .bind(t.thread_id, CAP).all<{ user_id: string; sealed: string; created_at: number }>()).results;
    for (const r of rows) {
      const text = await unseal(env, t.thread_id, r.sealed).catch(() => '');
      messages.push({ thread: t.thread_id, with: t.other, direction: r.user_id === me.id ? 'sent' : 'received', text, at: iso(r.created_at) });
    }
  }

  const live = !!protect && protect.plan !== 'free' && (protect.plan_until === null || protect.plan_until > Date.now());
  const avatar = me.avatar_url && me.avatar_url.startsWith('/') ? `${origin}${me.avatar_url}` : me.avatar_url;
  let links: string[] = [];
  try {
    const v = JSON.parse(me.links || '[]');
    if (Array.isArray(v)) links = v.filter((x) => typeof x === 'string');
  } catch {}

  const now = new Date();
  const doc = {
    format: 'emera-export',
    version: FORMAT,
    exportedAt: now.toISOString(),
    note: `Lists are capped at ${CAP} items each, newest first.`,
    profile: { handle: me.handle, displayName: me.display_name, bio: me.bio, links, avatarUrl: avatar, email: me.email, createdAt: iso(me.created_at) },
    posts: posts.map((p) => ({ id: p.id, caption: p.caption, createdAt: iso(p.created_at), url: `${site}/p/${p.id}`, media: mediaByPost.get(p.id) ?? [] })),
    comments: comments.map((x) => ({ id: x.id, postId: x.post_id, postUrl: `${site}/p/${x.post_id}`, parentId: x.parent_id, body: x.body, createdAt: iso(x.created_at) })),
    likes: likes.map((l) => ({ postId: l.post_id, postUrl: `${site}/p/${l.post_id}`, author: l.author, at: iso(l.created_at) })),
    following: handles(following),
    followers: handles(followers),
    blocks: handles(blocks),
    mutes: handles(mutes),
    messages,
    channelMessages: channelMessages.map((m) => ({ channel: m.channel_id, text: m.body, at: iso(m.created_at) })),
    reports: {
      copies: reports.map((r) => ({ id: r.id, postId: r.post_id, copyUrl: r.copy_url, note: r.note, status: r.status, createdAt: iso(r.created_at) })),
      flags: flags.map((f) => ({ id: f.id, targetType: f.target_type, targetId: f.target_id, reason: f.reason, note: f.note, createdAt: iso(f.created_at) })),
    },
    protect: {
      plan: live ? protect!.plan : 'free',
      planUntil: live && protect!.plan_until ? iso(protect!.plan_until) : null,
      optedIn: protect?.protect_opt_in_at != null,
      optedInAt: protect?.protect_opt_in_at ? iso(protect.protect_opt_in_at) : null,
      instagramUrl: protect?.protect_instagram_url ?? null,
      note: protect?.protect_note ?? null,
    },
    sources: sources.map((s) => ({ kind: s.kind, spec: s.spec, label: s.label, auto: s.auto === 1, since: iso(s.since), connectedAt: iso(s.created_at) })),
  };

  const name = `emera-${(me.handle ?? 'me').replace(/[^a-z0-9_.-]/gi, '')}-${now.toISOString().slice(0, 10)}.json`;
  return new Response(JSON.stringify(doc, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' },
  });
});
