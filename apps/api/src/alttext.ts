import type { Env } from './env';

const MODEL = '@cf/moondream/moondream3.1-9B-A2B';
const MAX_BYTES = 8 * 1024 * 1024;
const MAX_CHARS = 150;

function base64(bytes: Uint8Array) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function tidyAlt(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let t = raw.replace(/\s+/g, ' ').trim().replace(/^(an? )?(image|photo|picture|photograph) (of|showing|shows) /i, '');
  if (!t) return '';
  t = t[0].toUpperCase() + t.slice(1);
  if (t.length > MAX_CHARS) {
    const cut = t.slice(0, MAX_CHARS);
    t = cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).replace(/[,;:\s]+$/, '');
  }
  return t;
}

async function photoOf(env: Env, key: string, type: string): Promise<string | null> {
  const obj = await env.MEDIA.get(key);
  if (!obj) return null;
  let bytes = new Uint8Array(await obj.arrayBuffer());
  let mime = obj.httpMetadata?.contentType ?? type;
  if (env.IMAGES) {
    try {
      const out = await env.IMAGES.input(new Response(bytes).body!).transform({ width: 1024, height: 1024, fit: 'scale-down' }).output({ format: 'image/jpeg', quality: 80 });
      bytes = new Uint8Array(await out.response().arrayBuffer());
      mime = 'image/jpeg';
    } catch {
      if (bytes.length > MAX_BYTES) return null;
    }
  } else if (bytes.length > MAX_BYTES) return null;
  return `data:${mime};base64,${base64(bytes)}`;
}

export async function describeImage(env: Env, key: string, type: string): Promise<string> {
  if (!env.AI) return '';
  const image = await photoOf(env, key, type);
  if (!image) return '';
  const out = (await env.AI.run(MODEL, { task: 'caption', image, caption_length: 'short' })) as { caption?: string | null };
  return tidyAlt(out?.caption);
}

export async function writeAltText(env: Env, postId: string): Promise<number> {
  if (!env.AI) return 0;
  try {
    const rows = (await env.DB.prepare(`SELECT id, r2_key, content_type FROM media WHERE post_id = ? AND kind = 'image' AND alt = '' ORDER BY position`).bind(postId).all<{ id: string; r2_key: string; content_type: string }>()).results;
    let wrote = 0;
    for (const r of rows) {
      let alt = '';
      try { alt = await describeImage(env, r.r2_key, r.content_type); } catch (e) { console.error('alt text failed', e); }
      if (!alt) continue;
      const res = await env.DB.prepare(`UPDATE media SET alt = ? WHERE id = ? AND post_id = ? AND alt = ''`).bind(alt, r.id, postId).run();
      wrote += res.meta?.changes ?? 0;
    }
    if (wrote) {
      await env.DB.prepare('UPDATE posts_fts SET alt = (SELECT group_concat(alt, \' \') FROM media WHERE post_id = ? AND alt != \'\') WHERE post_id = ?').bind(postId, postId).run();
    }
    return wrote;
  } catch (e) {
    console.error('alt text failed', e);
    return 0;
  }
}
