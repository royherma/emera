import { afterEach, describe, expect, it } from 'vitest';
import { Client, ORIGIN, makeEnv, pngBytes } from './helpers';
import { setNet } from '../src/ingest';

const png = pngBytes(12, 9);
afterEach(() => setNet((i, init) => fetch(i, init)));

async function agentToken(c: Client) {
  const reg = await c.json('POST', '/oauth/register', { client_name: 'Claude', redirect_uris: ['https://claude.ai/api/mcp/auth_callback'] });
  const verifier = 'v'.repeat(50);
  const challenge = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const appr = await c.json('POST', '/oauth/approve', { client_id: reg.body.client_id, redirect_uri: 'https://claude.ai/api/mcp/auth_callback', code_challenge: challenge });
  const code = new URL(appr.body.redirect).searchParams.get('code')!;
  const { default: worker } = await import('../src/index');
  const res = await worker.fetch!(new Request(`${ORIGIN}/oauth/token`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code, code_verifier: verifier, client_id: reg.body.client_id, redirect_uri: 'https://claude.ai/api/mcp/auth_callback' }) }) as any, c.env, {} as any);
  return ((await res.json()) as any).access_token as string;
}

describe('automated labels', () => {
  it('self-declare shows on the user, the public page and the post proof', async () => {
    const c = new Client();
    await c.signIn('bot1@example.test');
    await c.withHandle('botone', 'Bot One');
    expect((await c.json('GET', '/v1/me')).body.user.automated).toBe(false);
    expect((await c.json('PATCH', '/v1/me', { automated: 'yes' })).status).toBe(400);
    const r = await c.json('PATCH', '/v1/me', { automated: true });
    expect(r.body.user.automated).toBe(true);

    const up = await c.upload(png);
    const post = await c.json('POST', '/v1/posts', { mediaIds: [up.body.media.id], caption: 'hello' });
    expect(post.status).toBe(201);
    expect(post.body.post.via).toBe('app');
    expect(post.body.post.author.automated).toBe(true);
    const proof = await c.json('GET', `/v1/posts/${post.body.post.id}/proof`);
    expect(proof.body.proof.author.automated).toBe(true);
    expect(proof.body.proof.via).toBe('app');

    const html = await (await c.call('GET', '/@botone')).text();
    expect(html).toContain('<span class="auto">Automated</span>');
    const page = await (await c.call('GET', `/p/${post.body.post.id}`)).text();
    expect(page).toContain('<span class="auto">Automated</span>');

    const off = await c.json('PATCH', '/v1/me', { automated: false });
    expect(off.body.user.automated).toBe(false);
    expect(await (await c.call('GET', '/@botone')).text()).not.toContain('class="auto"');
  });

  it('only moderators can label an account', async () => {
    const env = makeEnv();
    const target = new Client(env);
    await target.signIn('target@example.test');
    await target.withHandle('target1');
    const plain = new Client(env);
    await plain.signIn('plain@example.test');
    await plain.withHandle('plain1');
    expect((await plain.json('PUT', '/v1/mod/users/target1/automated', { automated: true })).status).toBe(403);

    const mod = new Client(env);
    await mod.signIn('mod@example.test');
    await mod.withHandle('mod1');
    await env.DB.prepare("UPDATE users SET role = 'mod' WHERE handle = 'mod1'").run();
    expect((await mod.json('PUT', '/v1/mod/users/target1/automated', { automated: 'x' })).status).toBe(400);
    expect((await mod.json('PUT', '/v1/mod/users/nobody/automated', { automated: true })).status).toBe(404);
    const r = await mod.json('PUT', '/v1/mod/users/target1/automated', { automated: true });
    expect(r.status).toBe(200);
    expect(r.body.user.automated).toBe(true);
    expect((await target.json('GET', '/v1/me')).body.user.automated).toBe(true);
    expect((await target.json('PATCH', '/v1/me', { automated: false })).body.user.automated).toBe(true);
    expect(await (await target.call('GET', '/@target1')).text()).toContain('class="auto"');
  });

  it('a post made through MCP says it came from an agent', async () => {
    setNet((async (input: RequestInfo | URL) => {
      const u = String(input instanceof Request ? input.url : input);
      if (u.startsWith('https://pix.test/img/')) return new Response(png, { headers: { 'Content-Type': 'image/png', 'Content-Length': String(png.length) } });
      return new Response('nope', { status: 404 });
    }) as typeof fetch);
    const c = new Client();
    await c.signIn('agent@example.test');
    await c.withHandle('agentuser');
    const token = await agentToken(c);
    const saved = c.token; c.token = token;
    const res = await c.json('POST', '/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'create_post', arguments: { media_urls: ['https://pix.test/img/1.png'], caption: 'from an agent' } } });
    c.token = saved;
    const id = res.body.result.structuredContent.id as string;
    const post = await c.json('GET', `/v1/posts/${id}`);
    expect(post.body.post.via).toBe('agent');
    expect((await c.json('GET', `/v1/posts/${id}/proof`)).body.proof.via).toBe('agent');
    expect(await (await c.call('GET', `/p/${id}`)).text()).toContain('Posted through an agent');
  });
});
