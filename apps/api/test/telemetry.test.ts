import { describe, expect, it } from 'vitest';
import { Client } from './helpers';

describe('protect growth telemetry & identity shield', () => {
  it('logs /v1/events for ios and web', async () => {
    const c = new Client();
    const res = await c.json('POST', '/v1/events', { event: 'app_open_first', platform: 'ios', appVersion: '1.1.0', ref: 'ig-shield' });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.id).toBeTruthy();
  });

  it('runs instant quick-check and returns honest exposure score, variants, and action links', async () => {
    const c = new Client();
    const res = await c.json('POST', '/v1/protect/quick-check', {
      query: '@techguyver',
      platform: 'instagram',
      email: 'lead@example.test',
      ref: 'home-hero',
    });
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.normalized).toBe('techguyver');
    expect(res.body.exposureScore).toBeGreaterThanOrEqual(45);
    expect(res.body.impersonatorVariants).toContain('@techguyver_official');
    expect(res.body.actionLinks.length).toBeGreaterThanOrEqual(4);
    expect(res.body.nextStep.signupPath).toContain('handle=techguyver');
  });

  it('registers official identity handles and serves public identity card', async () => {
    const c = new Client();
    await c.signIn('shield_creator@example.test');
    await c.withHandle('shieldcreator', 'Shield Creator');

    const add = await c.json('POST', '/v1/identity/handles', {
      platform: 'instagram',
      handle: '@shieldcreator',
      url: 'https://instagram.com/shieldcreator',
    });
    expect(add.status).toBe(201);

    const pub = await c.json('GET', '/v1/identity/public/shieldcreator');
    expect(pub.status).toBe(200);
    expect(pub.body.handle).toBe('shieldcreator');
    expect(pub.body.officialAccounts.length).toBe(1);
    expect(pub.body.officialAccounts[0].platform).toBe('instagram');
  });

  it('logs impersonator report and returns direct platform filing link', async () => {
    const c = new Client();
    const res = await c.json('POST', '/v1/identity/impersonator', {
      platform: 'instagram',
      kind: 'ai_face_clone',
      handle: '@fake_creator_99',
      email: 'victim@example.test',
      notes: 'Running fake crypto giveaway using my face',
    });
    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.filing.url).toContain('help.instagram.com');
  });
});
