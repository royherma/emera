import type { Env } from './env';
import { notify } from './notifications';

export const MAX_TAGS = 30;
export const MAX_TAG_LENGTH = 50;
export const MAX_MENTIONS = 10;

const TAG_RE = /(?<![\p{L}\p{N}_&#/])#([\p{L}\p{N}_]{1,50})(?![\p{L}\p{N}_])/gu;
const MENTION_RE = /(?<![\p{L}\p{N}_@])@([a-z0-9_]{3,20})(?![a-z0-9_])/giu;
export const TAG_PARAM_RE = /^[\p{L}\p{N}_]{1,50}$/u;

export function extractTags(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(TAG_RE)) {
    const tag = m[1].toLowerCase();
    if (/^\d+$/.test(tag)) continue;
    out.add(tag);
    if (out.size >= MAX_TAGS) break;
  }
  return [...out];
}

export function extractHandles(text: string, max = MAX_MENTIONS): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(MENTION_RE)) {
    out.add(m[1].toLowerCase());
    if (out.size >= max) break;
  }
  return [...out];
}

export function tagStatements(db: D1Database, postId: string, caption: string, createdAt: number) {
  return extractTags(caption).map((t) => db.prepare('INSERT INTO post_tags (post_id, tag, created_at) VALUES (?, ?, ?)').bind(postId, t, createdAt));
}

export async function notifyMentions(env: Env, o: { text: string; actorId: string; postId: string; commentId?: string; skip?: string[] }) {
  const handles = extractHandles(o.text);
  if (!handles.length) return;
  const ph = handles.map(() => '?').join(',');
  const rows = (await env.DB.prepare(
    `SELECT id FROM users WHERE handle IN (${ph})
       AND id NOT IN (SELECT blocked_id FROM blocks WHERE blocker_id = ?)
       AND id NOT IN (SELECT blocker_id FROM blocks WHERE blocked_id = ?)`,
  ).bind(...handles, o.actorId, o.actorId).all<{ id: string }>()).results;
  const skip = new Set([o.actorId, ...(o.skip ?? [])]);
  for (const r of rows) {
    if (skip.has(r.id)) continue;
    await notify(env, { userId: r.id, kind: 'mention', actorId: o.actorId, postId: o.postId, commentId: o.commentId });
  }
}
