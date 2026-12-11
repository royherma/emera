import { describe, expect, it } from 'vitest';
import { Client, ORIGIN, makeEnv, pngBytes } from './helpers';
import app from '../src/index';

describe('brand reviews & wall of shame', () => {
  it('submits a review with private evidence, keeps it hidden until moderated, and publishes on approval', async () => {
    const env = makeEnv();
    const form = new FormData();
    form.set('companyName', 'Shady Talent Co');
    form.set('companyDomain', 'https://www.shadytalent.example/deals');
    form.set('rating', '1');
    form.set('category', 'unpaid');
    form.set('dealValueUsd', '3500');
    form.set('summary', 'Never paid $3,500 invoice after deliverables went live');
    form.set('details', 'Delivered two sponsored reels on time. They approved both, ran them as paid ads, and ghosted every invoice follow-up for 90 days.');
    form.set('contactEmail', 'creator@example.com');
    form.set('anonymous', '1');
    form.set('attestation', '1');
    form.append('files', new File([pngBytes(16, 16)], 'invoice.png', { type: 'image/png' }));

    const submit = await app.fetch(new Request(`${ORIGIN}/v1/brands/reviews`, { method: 'POST', body: form }), env);
    expect(submit.status).toBe(201);
    const created = (await submit.json()) as { ok: boolean; id: string; status: string; evidenceCount: number };
    expect(created.ok).toBe(true);
    expect(created.status).toBe('pending');
    expect(created.evidenceCount).toBe(1);

    // Public directory should NOT show pending review
    const pubBefore = await app.fetch(new Request(`${ORIGIN}/v1/brands`), env);
    expect(pubBefore.status).toBe(200);
    const beforeData = (await pubBefore.json()) as { reviews: unknown[]; stats: { totalReviews: number } };
    expect(beforeData.reviews.find((r: any) => r.id === created.id)).toBeUndefined();

    // Unauthenticated mod queue is rejected
    const unauth = await app.fetch(new Request(`${ORIGIN}/v1/mod/brand-reviews`), env);
    expect(unauth.status).toBe(401);

    // Admin key can inspect pending queue + private evidence
    const adminHeaders = { Authorization: `Bearer ${env.FUND_ADMIN_KEY}` };
    const queueRes = await app.fetch(new Request(`${ORIGIN}/v1/mod/brand-reviews?status=pending`, { headers: adminHeaders }), env);
    expect(queueRes.status).toBe(200);
    const queue = (await queueRes.json()) as { items: any[] };
    const item = queue.items.find((i) => i.id === created.id);
    expect(item).toBeTruthy();
    expect(item.contactEmail).toBe('creator@example.com');
    expect(item.evidence).toHaveLength(1);

    // Evidence file streams for moderator, 401 for public
    const evUrl = `${ORIGIN}${item.evidence[0].url}`;
    const evUnauth = await app.fetch(new Request(evUrl), env);
    expect(evUnauth.status).toBe(401);
    const evOk = await app.fetch(new Request(evUrl, { headers: adminHeaders }), env);
    expect(evOk.status).toBe(200);
    expect(evOk.headers.get('content-type')).toBe('image/png');
    expect(evOk.headers.get('cache-control')).toContain('no-store');

    // Approve + mark receipts verified + attach verified company reply
    const approve = await app.fetch(
      new Request(`${ORIGIN}/v1/mod/brand-reviews/${created.id}`, {
        method: 'POST',
        headers: { ...adminHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          evidenceVerified: true,
          modNote: 'Checked invoice + email thread',
          companyReply: 'We are reviewing this billing issue with our accounting team.',
        }),
      }),
      env,
    );
    expect(approve.status).toBe(200);

    // Public directory now includes it, strips contactEmail & modNote, and flags Wall of Shame
    const pubAfter = await app.fetch(new Request(`${ORIGIN}/v1/brands?view=shame`), env);
    expect(pubAfter.status).toBe(200);
    const afterData = (await pubAfter.json()) as { reviews: any[]; companies: any[] };
    const pubItem = afterData.reviews.find((r) => r.id === created.id);
    expect(pubItem).toBeTruthy();
    expect(pubItem.companyDomain).toBe('shadytalent.example');
    expect(pubItem.creatorDisplay).toBe('Anonymous creator');
    expect(pubItem.evidenceVerified).toBe(true);
    expect(pubItem.companyReply).toContain('accounting team');
    expect(pubItem.contactEmail).toBeUndefined();
    expect(pubItem.modNote).toBeUndefined();

    const co = afterData.companies.find((c) => c.slug === 'shady-talent-co');
    expect(co).toBeTruthy();
    expect(co.wallOfShame).toBe(true);
    expect(co.avgRating).toBe(1);

    // Crowdsourced vote works and deduplicates per client
    const vote1 = await app.fetch(
      new Request(`${ORIGIN}/v1/brands/reviews/${created.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.10' },
        body: JSON.stringify({ kind: 'me_too' }),
      }),
      env,
    );
    expect(vote1.status).toBe(200);
    expect((await vote1.json()) as any).toMatchObject({ ok: true, voted: true, meTooCount: 1 });

    const vote2 = await app.fetch(
      new Request(`${ORIGIN}/v1/brands/reviews/${created.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.10' },
        body: JSON.stringify({ kind: 'me_too' }),
      }),
      env,
    );
    expect((await vote2.json()) as any).toMatchObject({ ok: true, voted: false, meTooCount: 1 });
  });

  it('rejects missing attestation and bad file types', async () => {
    const env = makeEnv();
    const client = new Client(env);
    const bad = await client.call('POST', '/v1/brands/reviews', {
      companyName: 'Test Brand',
      rating: 2,
      category: 'ghosted',
      summary: 'Ghosted after contract signed',
      details: 'They signed the brief and then stopped answering every single email.',
      contactEmail: 'me@example.com',
      attestation: false,
    });
    expect(bad.status).toBe(400);
    const badJson = (await bad.json()) as { error: { code: string } };
    expect(badJson.error.code).toBe('missing_attestation');

    const form = new FormData();
    form.set('companyName', 'Test Brand');
    form.set('rating', '2');
    form.set('category', 'ghosted');
    form.set('summary', 'Ghosted after contract signed');
    form.set('details', 'They signed the brief and then stopped answering every single email.');
    form.set('contactEmail', 'me@example.com');
    form.set('attestation', '1');
    form.append('files', new File([new TextEncoder().encode('hello')], 'notes.txt', { type: 'text/plain' }));
    const badFile = await app.fetch(new Request(`${ORIGIN}/v1/brands/reviews`, { method: 'POST', body: form }), env);
    expect(badFile.status).toBe(415);
  });

  it('supports programmatic JSON submission with base64 evidence + SHA-256 verification, schema, SSR SEO page and sitemap', async () => {
    const env = makeEnv();
    const schemaRes = await app.fetch(new Request(`${ORIGIN}/v1/brands/schema`), env);
    expect(schemaRes.status).toBe(200);
    const schema = (await schemaRes.json()) as { endpoint: { method: string; url: string }; fields: Record<string, unknown> };
    expect(schema.endpoint.method).toBe('POST');
    expect(schema.fields.evidence).toBeTruthy();

    const bytes = pngBytes(8, 8);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    const base64 = btoa(bin);
    const digestBuf = await crypto.subtle.digest('SHA-256', bytes);
    const sha256 = [...new Uint8Array(digestBuf)].map((b) => b.toString(16).padStart(2, '0')).join('');

    // Mismatched hash is rejected
    const badHash = await app.fetch(
      new Request(`${ORIGIN}/v1/brands/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Agent Verified Co',
          rating: 1,
          category: 'rights_grab',
          summary: 'Used my video in paid ads without paying for usage rights',
          details: 'Contract only covered organic posting for 30 days, but they ran paid Meta ads for six months without permission or payment.',
          contactEmail: 'agent-creator@example.com',
          attestation: true,
          evidence: [{ filename: 'contract.png', contentType: 'image/png', base64, sha256: '0'.repeat(64) }],
        }),
      }),
      env,
    );
    expect(badHash.status).toBe(400);

    // Valid JSON + base64 + SHA-256 succeeds
    const okSub = await app.fetch(
      new Request(`${ORIGIN}/v1/brands/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: 'Agent Verified Co',
          companyDomain: 'agentverified.example',
          rating: 1,
          category: 'rights_grab',
          summary: 'Used my video in paid ads without paying for usage rights',
          details: 'Contract only covered organic posting for 30 days, but they ran paid Meta ads for six months without permission or payment.',
          contactEmail: 'agent-creator@example.com',
          attestation: true,
          evidence: [{ filename: 'contract.png', contentType: 'image/png', base64, sha256 }],
        }),
      }),
      env,
    );
    expect(okSub.status).toBe(201);
    const created = (await okSub.json()) as { id: string; companySlug: string; evidence: { sha256: string }[] };
    expect(created.companySlug).toBe('agent-verified-co');
    expect(created.evidence[0].sha256).toBe(sha256);

    // SEO page is 404 before approval
    const seoBefore = await app.fetch(new Request(`${ORIGIN}/brands/agent-verified-co`), env);
    expect(seoBefore.status).toBe(404);

    // Approve via admin key
    const approve = await app.fetch(
      new Request(`${ORIGIN}/v1/mod/brand-reviews/${created.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.FUND_ADMIN_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', evidenceVerified: true }),
      }),
      env,
    );
    expect(approve.status).toBe(200);

    // SEO page is now 200 with AggregateRating + Review JSON-LD
    const seoAfter = await app.fetch(new Request(`${ORIGIN}/brands/agent-verified-co`), env);
    expect(seoAfter.status).toBe(200);
    const html = await seoAfter.text();
    expect(html).toContain('Agent Verified Co creator reviews');
    expect(html).toContain('"@type":"AggregateRating"');
    expect(html).toContain('Receipts verified');

    // Dynamic brands sitemap lists it
    const sm = await app.fetch(new Request(`${ORIGIN}/sitemap-brands.xml`), env);
    expect(sm.status).toBe(200);
    expect(await sm.text()).toContain('/brands/agent-verified-co</loc>');
  });
});
