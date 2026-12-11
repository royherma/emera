import { fail } from '../http';

export type Media = { url: string; type: 'image' | 'video' | null; alt: string };
export type Item = { id: string; url: string; caption: string; createdAt: string | null; media: Media[] };

export type ReadCtx = { env: import('../env').Env; userId: string };

export type Connector = {
  id: string;
  name: string;
  example: string;
  match(input: string): string | null;
  label(spec: string): string;
  from(spec: string): string;
  read(spec: string, limit: number, ctx?: ReadCtx): Promise<Item[]>;
};

let netFn: typeof fetch = (input, init) => fetch(input, init);
export const setNet = (f: typeof fetch) => { netFn = f; };
export const net: typeof fetch = (input, init) => netFn(input, init);

export const UA = { 'User-Agent': 'EmeraImporter/1.0 (+https://emera.social)' };

const PRIVATE_HOST_RE = /^(localhost|.*\.localhost|.*\.local|.*\.internal|metadata\.google\.internal)$/i;
const IPV4_RE = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const HEX_OR_INT_HOST_RE = /^(0x[0-9a-f]+|\d+)$/i;

export function assertSafeFetchUrl(raw: string): URL {
  let u: URL;
  try { u = new URL(raw); } catch { throw fail(400, 'bad_url', 'Invalid URL.'); }
  if (u.protocol !== 'https:') throw fail(400, 'bad_url', 'Only https URLs are allowed.');
  if (u.username || u.password) throw fail(400, 'bad_url', 'URL credentials are not allowed.');
  if (u.port && u.port !== '443') throw fail(400, 'bad_url', 'Non-standard ports are not allowed.');
  const host = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || !host.includes('.') || PRIVATE_HOST_RE.test(host) || host.startsWith('[') || host.includes(':') || IPV4_RE.test(host) || HEX_OR_INT_HOST_RE.test(host)) {
    throw fail(400, 'bad_url', 'Host is not allowed.');
  }
  return u;
}

export async function safeNet(rawUrl: string, init: RequestInit = {}): Promise<Response> {
  let current = assertSafeFetchUrl(rawUrl).toString();
  for (let hop = 0; hop < 5; hop++) {
    const res = await net(current, { ...init, redirect: 'manual' });
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return res;
      current = assertSafeFetchUrl(new URL(loc, current).toString()).toString();
      continue;
    }
    return res;
  }
  throw fail(502, 'too_many_redirects', 'Too many redirects.');
}

export async function getJson(url: string): Promise<any> {
  const res = await safeNet(url, { headers: UA });
  if (!res.ok) throw fail(502, 'source_failed', 'The source could not be read.');
  return res.json();
}

export function typeOf(url: string, declared = ''): Media['type'] {
  const d = declared.toLowerCase();
  if (d.startsWith('image')) return 'image';
  if (d.startsWith('video')) return 'video';
  const ext = new URL(url).pathname.split('.').pop()?.toLowerCase() ?? '';
  if (['jpg', 'jpeg', 'png', 'webp', 'heic'].includes(ext)) return 'image';
  if (['mp4', 'mov', 'm4v'].includes(ext)) return 'video';
  return null;
}
