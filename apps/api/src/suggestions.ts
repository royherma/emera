import { Hono } from 'hono';
import type { AppEnv, UserRow } from './env';
import { requireAuth } from './auth';
import { usersJson } from './serialize';

const LIMIT = 20;
const WEEK = 7 * 86_400_000;
const MONTH = 30 * 86_400_000;
const NETWORK = 500;

const eligible = (col: string) => `${col} IS NOT NULL AND ${col} != ?1
  AND ${col} NOT IN (SELECT followee_id FROM follows WHERE follower_id = ?1)
  AND ${col} NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?1)
  AND ${col} NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?1)
  AND ${col} NOT IN (SELECT muted_id FROM mutes WHERE muter_id = ?1)
  AND EXISTS (SELECT 1 FROM posts WHERE user_id = ${col})
  AND ${col} NOT IN (SELECT id FROM users WHERE email LIKE '%@example.com' OR handle = 'review' OR handle LIKE 'e2e%')`;

export function followedBy(handles: string[]): string {
  const [first, ...rest] = handles;
  if (!rest.length) return `Followed by @${first}`;
  return `Followed by @${first} and ${rest.length} other${rest.length === 1 ? '' : 's'}`;
}

export const suggestionRoutes = new Hono<AppEnv>();

suggestionRoutes.get('/v1/suggestions', requireAuth, async (c) => {
  const me = c.get('user');
  const db = c.env.DB;
  const now = Date.now();
  const picked: { row: UserRow; reason: string }[] = [];

  const friends = (
    await db.prepare(
      `SELECT f2.followee_id AS uid, COUNT(*) AS n
       FROM (SELECT followee_id FROM follows WHERE follower_id = ?1 ORDER BY created_at DESC LIMIT ${NETWORK}) f1
       JOIN follows f2 ON f2.follower_id = f1.followee_id
       WHERE ${eligible('f2.followee_id')}
       GROUP BY f2.followee_id ORDER BY n DESC, f2.followee_id LIMIT ${LIMIT}`,
    ).bind(me.id).all<{ uid: string; n: number }>()
  ).results;

  if (friends.length) {
    const ids = friends.map((f) => f.uid);
    const ph = ids.map(() => '?').join(',');
    const [users, via] = await Promise.all([
      db.prepare(`SELECT * FROM users WHERE id IN (${ph})`).bind(...ids).all<UserRow>(),
      db.prepare(
        `SELECT f.followee_id AS uid, u.handle AS handle
         FROM follows f JOIN follows mine ON mine.followee_id = f.follower_id AND mine.follower_id = ?
         JOIN users u ON u.id = f.follower_id
         WHERE f.followee_id IN (${ph}) AND u.handle IS NOT NULL
         ORDER BY mine.created_at DESC, u.handle`,
      ).bind(me.id, ...ids).all<{ uid: string; handle: string }>(),
    ]);
    const byId = new Map(users.results.map((u) => [u.id, u]));
    const names = new Map<string, string[]>();
    for (const r of via.results) names.set(r.uid, [...(names.get(r.uid) ?? []), r.handle]);
    for (const f of friends) {
      const row = byId.get(f.uid);
      const list = names.get(f.uid);
      if (row?.handle && list?.length) picked.push({ row, reason: followedBy(list) });
    }
  }

  const have = () => picked.map((p) => p.row.id);
  const notPicked = () => (have().length ? `AND u.id NOT IN (${have().map(() => '?').join(',')})` : '');

  if (picked.length < LIMIT) {
    const rows = (
      await db.prepare(
        `SELECT u.*, MAX(p.created_at) AS last_post FROM posts p JOIN users u ON u.id = p.user_id
         WHERE p.created_at > ?2 AND u.handle IS NOT NULL AND ${eligible('u.id')} ${notPicked()}
         GROUP BY u.id ORDER BY last_post DESC, u.id DESC LIMIT ${LIMIT - picked.length}`,
      ).bind(me.id, now - WEEK, ...have()).all<UserRow>()
    ).results;
    for (const row of rows) picked.push({ row, reason: 'Posting this week' });
  }

  if (picked.length < LIMIT) {
    const rows = (
      await db.prepare(
        `SELECT u.* FROM users u
         WHERE u.created_at > ?2 AND u.handle IS NOT NULL AND ${eligible('u.id')} ${notPicked()}
         ORDER BY u.created_at DESC, u.id DESC LIMIT ${LIMIT - picked.length}`,
      ).bind(me.id, now - MONTH, ...have()).all<UserRow>()
    ).results;
    for (const row of rows) picked.push({ row, reason: 'New on Emera' });
  }

  const json = await usersJson(c, picked.map((p) => p.row));
  return c.json({ users: json.map((u, i) => ({ ...u, reason: picked[i].reason })) });
});
