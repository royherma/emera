import type { Context } from 'hono';
import type { AppEnv, UserRow } from './env';
import { originOf, siteOrigin } from './http';
import { socialFor, viewerOf, type SocialInfo } from './viewer';
import { loadEngagement } from './engagement';

export type MediaRow = {
  id: string; user_id: string; kind: string; content_type: string; width: number; height: number;
  sha256: string | null; r2_key: string; signed_at: number | null; signer: string | null; signature: string | null;
  post_id: string | null; position: number; alt: string;
  source_sha256?: string | null;
  poster_key?: string | null;
  captions_key?: string | null;
};
export type PostRow = { id: string; user_id: string; caption: string; created_at: number; edited_at?: number | null; via?: string | null; ai_made?: number; sensitive?: number };

export const iso = (ms: number) => new Date(ms).toISOString();

function parseLinks(raw: string | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function userJson(u: UserRow, social?: SocialInfo) {
  return { id: u.id, handle: u.handle, displayName: u.display_name, bio: u.bio, links: parseLinks(u.links), avatarUrl: u.avatar_url, role: u.role ?? null, createdAt: iso(u.created_at), onWall: u.on_wall !== 0, automated: !!(u.automated || u.automated_by_mod), ...social };
}

export async function usersJson(c: Context<AppEnv>, rows: UserRow[]) {
  const viewer = await viewerOf(c);
  const info = await socialFor(c, rows.map((r) => r.id), viewer?.id);
  return rows.map((u) => userJson(u, info.get(u.id)));
}

export function mediaJson(origin: string, m: MediaRow) {
  return {
    id: m.id,
    kind: m.kind,
    contentType: m.content_type,
    width: m.width,
    height: m.height,
    alt: m.alt ?? '',
    url: `${origin}/media/${m.r2_key}`,
    posterUrl: m.poster_key ? `${origin}/media/${m.poster_key}` : null,
    captionsUrl: m.captions_key ? `${origin}/media/${m.captions_key}` : null,
    sha256: m.sha256,
    proof: {
      sha256: m.sha256,
      signedAt: m.signed_at ? iso(m.signed_at) : null,
      signer: m.signer,
      signature: m.signature,
      alg: 'hmac-sha256',
      sourceSha256: m.source_sha256 ?? null,
    },
  };
}

export async function loadPosts(c: Context<AppEnv>, rows: PostRow[]) {
  if (!rows.length) return [];
  const origin = originOf(c);
  const site = siteOrigin(c);
  const ph = rows.map(() => '?').join(',');
  const ids = rows.map((r) => r.id);
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const uph = userIds.map(() => '?').join(',');
  const viewer = await viewerOf(c);
  const [media, users, info, engagement] = await Promise.all([
    c.env.DB.prepare(`SELECT * FROM media WHERE post_id IN (${ph}) ORDER BY position`).bind(...ids).all<MediaRow>(),
    c.env.DB.prepare(`SELECT * FROM users WHERE id IN (${uph})`).bind(...userIds).all<UserRow>(),
    socialFor(c, userIds, viewer?.id),
    loadEngagement(c, ids),
  ]);
  const byPost = new Map<string, ReturnType<typeof mediaJson>[]>();
  for (const m of media.results) {
    const list = byPost.get(m.post_id!) ?? [];
    list.push(mediaJson(origin, m));
    byPost.set(m.post_id!, list);
  }
  const byUser = new Map(users.results.map((u) => [u.id, userJson(u, info.get(u.id))]));
  return rows.map((p) => ({
    id: p.id,
    author: byUser.get(p.user_id)!,
    caption: p.caption,
    media: byPost.get(p.id) ?? [],
    labels: { aiMade: !!p.ai_made, sensitive: !!p.sensitive },
    createdAt: iso(p.created_at),
    editedAt: p.edited_at ? iso(p.edited_at) : null,
    via: p.via === 'mcp' ? 'agent' as const : 'app' as const,
    url: `${site}/p/${p.id}`,
    likeCount: engagement.likeCount.get(p.id) ?? 0,
    commentCount: engagement.commentCount.get(p.id) ?? 0,
    viewCount: engagement.viewCount.get(p.id) ?? 0,
    repostCount: engagement.repostCount.get(p.id) ?? 0,
    viewer: { liked: engagement.liked.has(p.id), saved: engagement.saved.has(p.id), reposted: engagement.reposted.has(p.id) },
  }));
}

export const encodeCursor = (p: PostRow) => btoa(`${p.created_at}_${p.id}`).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function decodeCursor(raw: string | undefined): { at: number; id: string } | null {
  if (!raw) return null;
  try {
    const [at, id] = atob(raw.replace(/-/g, '+').replace(/_/g, '/')).split('_');
    const n = Number(at);
    return Number.isFinite(n) && id ? { at: n, id } : null;
  } catch {
    return null;
  }
}
