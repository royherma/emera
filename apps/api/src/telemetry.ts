import { Hono } from 'hono';
import type { AppEnv, Env } from './env';
import { requireAuth } from './auth';
import { fail, readJson } from './http';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
const EVENTS = new Set([
  'app_open_first',
  'scan_preview',
  'protect_opt_in',
  'asset_protected',
  'receipt_shared',
  'onboarding_step',
  'impersonator_report',
  'quick_check',
  'share_sheet_used',
]);
const PLATFORMS = new Set(['ios', 'android', 'web', 'api']);
const IDENTITY_PLATFORMS = new Set(['instagram', 'tiktok', 'x', 'youtube', 'linkedin', 'threads', 'website']);
const IMPERSONATOR_KINDS = new Set(['fake_account', 'ai_face_clone', 'ai_voice_clone', 'fake_ad', 'knockoff_store']);

const clip = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

function normalizeHandle(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram\.com|tiktok\.com|x\.com|twitter\.com|youtube\.com|linkedin\.com\/in)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 60);
}

const PLATFORM_REPORT_URLS: Record<string, { label: string; url: string }> = {
  instagram: { label: 'Meta Impersonation & IP Form', url: 'https://help.instagram.com/contact/636276399721841' },
  facebook: { label: 'Meta Impersonation & IP Form', url: 'https://www.facebook.com/help/contact/295309487309948' },
  tiktok: { label: 'TikTok Impersonation Report', url: 'https://www.tiktok.com/legal/report/impersonation' },
  x: { label: 'X Impersonation Report', url: 'https://help.x.com/en/forms/authenticity/impersonation' },
  youtube: { label: 'YouTube Impersonation / Privacy', url: 'https://support.google.com/youtube/answer/2801947' },
  shopify: { label: 'Shopify DMCA & Trademark Form', url: 'https://www.shopify.com/legal/tools/report-an-issue/dmca' },
  etsy: { label: 'Etsy IP Reporting Portal', url: 'https://www.etsy.com/ipreporting' },
  amazon: { label: 'Amazon Report Infringement', url: 'https://www.amazon.com/report/infringement' },
  google: { label: 'Google Search Legal Removal', url: 'https://reportcontent.google.com/' },
  web: { label: 'Google Search Legal Removal', url: 'https://reportcontent.google.com/' },
};

export async function forwardTgEvent(
  env: Env,
  payload: { kind: 'signup' | 'customer'; email: string; name?: string; amount_cents?: number; plan?: string; source?: string },
) {
  if (!env.TG_EVENTS_TOKEN) return;
  try {
    await fetch('https://tg-events.techguyver1337.workers.dev/e', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${env.TG_EVENTS_TOKEN}`,
      },
      body: JSON.stringify({ project: 'emera', ...payload }),
    });
  } catch (e) {
    console.error('[tg-events]', String(e));
  }
}

export const telemetryRoutes = new Hono<AppEnv>();

telemetryRoutes.post('/v1/events', async (c) => {
  const body = await readJson(c);
  const event = clip(body.event, 48);
  const platform = clip(body.platform, 16) || 'web';
  if (!event || !EVENTS.has(event)) throw fail(400, 'bad_event', 'Unknown event.');
  if (!PLATFORMS.has(platform)) throw fail(400, 'bad_platform', 'Unknown platform.');
  const id = crypto.randomUUID();
  const now = Date.now();
  const tester = c.req.header('X-TG-Tester') === '1' ? 1 : 0;
  const meta = body.meta && typeof body.meta === 'object' ? JSON.stringify(body.meta).slice(0, 2000) : null;
  await c.env.DB.prepare(
    `INSERT INTO app_events (id, created_at, user_id, anon_id, platform, app_version, event, ref, landing_path, meta_json, tester)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      now,
      clip(body.userId, 64),
      clip(body.anonId, 64),
      platform,
      clip(body.appVersion, 32),
      event,
      clip(body.ref, 80),
      clip(body.landingPath, 200),
      meta,
      tester,
    )
    .run();
  return c.json({ ok: true, id }, 201);
});

telemetryRoutes.post('/v1/protect/quick-check', async (c) => {
  const body = await readJson(c);
  const rawQuery = clip(body.query, 200);
  if (!rawQuery) throw fail(400, 'bad_query', 'Enter a handle, name, or URL to check.');
  const kind = body.kind === 'url' || body.kind === 'name' ? body.kind : 'handle';
  const platform = clip(body.platform, 32) || 'instagram';
  const email = clip(body.email, 160)?.toLowerCase() || null;
  if (email && !EMAIL_RE.test(email)) throw fail(400, 'bad_email', 'That email does not look right.');
  const normalized = normalizeHandle(rawQuery) || rawQuery.toLowerCase().slice(0, 60);
  const tester = c.req.header('X-TG-Tester') === '1' ? 1 : 0;

  const [priorReports, priorImpersonators] = await Promise.all([
    c.env.DB.prepare(`SELECT COUNT(*) AS n FROM reports WHERE lower(copy_url) LIKE ?`).bind(`%${normalized}%`).first<{ n: number }>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS n FROM impersonator_reports WHERE lower(impersonator_handle) LIKE ? OR lower(impersonator_url) LIKE ?`)
      .bind(`%${normalized}%`, `%${normalized}%`)
      .first<{ n: number }>(),
  ]);

  const variants = normalized.length >= 3
    ? [
        `${normalized}_official`,
        `${normalized}.official`,
        `${normalized}_backup`,
        `real${normalized}`,
        `${normalized}__`,
      ]
    : [];

  const qEnc = encodeURIComponent(`"${rawQuery.replace(/^@/, '')}"`);
  const handleEnc = encodeURIComponent(normalized);
  const actionLinks = [
    {
      surface: 'Open web copies',
      detail: 'Search blogs, stores, and repost sites using your name or handle',
      url: `https://www.google.com/search?q=${qEnc}+-site:instagram.com+-site:tiktok.com`,
    },
    {
      surface: 'Meta Ad Library',
      detail: 'Check if anyone is running paid ads using your name or brand',
      url: `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=ALL&q=${handleEnc}`,
    },
    {
      surface: 'Knockoff merch & stores',
      detail: 'Check Etsy, Redbubble, and Shopify stores for stolen designs',
      url: `https://www.google.com/search?q=${qEnc}+(site:etsy.com+OR+site:redbubble.com+OR+site:myshopify.com)`,
    },
    {
      surface: 'Impersonator handles',
      detail: `Check common copycat handles (${variants.slice(0, 3).map((v) => '@' + v).join(', ')})`,
      url: `https://www.google.com/search?q=${encodeURIComponent(variants.slice(0, 3).map((v) => `"${v}"`).join(' OR '))}`,
    },
  ];

  const existingFlags = (priorReports?.n ?? 0) + (priorImpersonators?.n ?? 0);
  const exposureScore = Math.min(95, 45 + (normalized.length <= 12 ? 15 : 5) + Math.min(35, existingFlags * 15));
  const signals = {
    existingFlags,
    priorReports: priorReports?.n ?? 0,
    priorImpersonators: priorImpersonators?.n ?? 0,
    variantsChecked: variants.length,
    formula: 'Base 45 (public social exposure) + handle impersonation surface (+15 short / +5 long) + prior Emera flags (+15 each, cap 95)',
  };

  const id = crypto.randomUUID();
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO quick_checks (id, created_at, kind, query, normalized, platform, risk_score, signals_json, email, ref, landing_path, tester)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      id,
      now,
      kind,
      rawQuery,
      normalized,
      platform,
      exposureScore,
      JSON.stringify(signals),
      email,
      clip(body.ref, 80),
      clip(body.landingPath, 200),
      tester,
    )
    .run();

  await c.env.DB.prepare(
    `INSERT INTO app_events (id, created_at, platform, event, ref, landing_path, meta_json, tester)
     VALUES (?, ?, 'web', 'quick_check', ?, ?, ?, ?)`,
  )
    .bind(crypto.randomUUID(), now, clip(body.ref, 80), clip(body.landingPath, 200), JSON.stringify({ checkId: id, normalized, exposureScore }), tester)
    .run();

  return c.json({
    ok: true,
    checkId: id,
    query: rawQuery,
    normalized,
    exposureScore,
    riskLevel: exposureScore >= 70 ? 'high' : 'elevated',
    signals,
    impersonatorVariants: variants.map((v) => `@${v}`),
    actionLinks,
    nextStep: {
      headline: `Lock your free Identity & IP Shield for @${normalized}`,
      detail: 'Sign in once to register your official handles, watch the open web for copies, and file 1-tap takedowns.',
      signupPath: `/sign-in?next=/protect&handle=${encodeURIComponent(normalized)}`,
    },
  });
});

telemetryRoutes.get('/v1/identity/handles', requireAuth, async (c) => {
  const user = c.get('user');
  const rows = (
    await c.env.DB.prepare('SELECT id, platform, handle, url, created_at FROM identity_handles WHERE user_id = ? ORDER BY created_at ASC')
      .bind(user.id)
      .all()
  ).results;
  return c.json({ handles: rows });
});

telemetryRoutes.post('/v1/identity/handles', requireAuth, async (c) => {
  const user = c.get('user');
  const body = await readJson(c);
  const platform = clip(body.platform, 24)?.toLowerCase();
  const handle = normalizeHandle(String(body.handle ?? ''));
  if (!platform || !IDENTITY_PLATFORMS.has(platform)) throw fail(400, 'bad_platform', 'Pick a supported platform.');
  if (!handle) throw fail(400, 'bad_handle', 'Add your handle.');
  const url = clip(body.url, 300);
  const id = crypto.randomUUID();
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO identity_handles (id, user_id, platform, handle, url, created_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, platform, handle) DO UPDATE SET url = excluded.url`,
  )
    .bind(id, user.id, platform, handle, url, now)
    .run();
  return c.json({ ok: true, id, platform, handle, url }, 201);
});

telemetryRoutes.delete('/v1/identity/handles/:id', requireAuth, async (c) => {
  const user = c.get('user');
  await c.env.DB.prepare('DELETE FROM identity_handles WHERE id = ? AND user_id = ?').bind(c.req.param('id'), user.id).run();
  return c.json({ ok: true });
});

telemetryRoutes.get('/v1/identity/public/:handle', async (c) => {
  const h = normalizeHandle(c.req.param('handle'));
  const u = await c.env.DB.prepare('SELECT id, handle, display_name, bio, avatar_url, protect_opt_in_at FROM users WHERE lower(handle) = ?')
    .bind(h)
    .first<{ id: string; handle: string; display_name: string; bio: string; avatar_url: string | null; protect_opt_in_at: number | null }>();
  if (!u) throw fail(404, 'not_found', 'No Emera profile for that handle.');
  const handles = (
    await c.env.DB.prepare('SELECT platform, handle, url FROM identity_handles WHERE user_id = ? ORDER BY created_at ASC')
      .bind(u.id)
      .all()
  ).results;
  return c.json({
    handle: u.handle,
    displayName: u.display_name,
    protected: !!u.protect_opt_in_at,
    officialAccounts: handles,
    statement: `These are @${u.handle}'s only official accounts. Any other account using their face, voice, or name is unauthorized.`,
  });
});

telemetryRoutes.post('/v1/identity/impersonator', async (c) => {
  const body = await readJson(c);
  const targetPlatform = clip(body.platform, 32)?.toLowerCase() || 'instagram';
  const impersonatorUrl = clip(body.url, 500);
  const impersonatorHandle = clip(body.handle, 80);
  const kind = clip(body.kind, 32) || 'fake_account';
  const reporterEmail = clip(body.email, 160)?.toLowerCase() || null;
  const notes = clip(body.notes, 1000);
  if (!impersonatorUrl && !impersonatorHandle) throw fail(400, 'missing_target', 'Add the fake account URL or handle.');
  if (!IMPERSONATOR_KINDS.has(kind)) throw fail(400, 'bad_kind', 'Pick what kind of impersonation this is.');
  if (reporterEmail && !EMAIL_RE.test(reporterEmail)) throw fail(400, 'bad_email', 'That email does not look right.');

  const id = crypto.randomUUID();
  const now = Date.now();
  const tester = c.req.header('X-TG-Tester') === '1' ? 1 : 0;
  await c.env.DB.prepare(
    `INSERT INTO impersonator_reports (id, created_at, updated_at, user_id, reporter_email, target_platform, impersonator_url, impersonator_handle, kind, notes, status, tester)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
  )
    .bind(
      id,
      now,
      now,
      clip(body.userId, 64),
      reporterEmail,
      targetPlatform,
      impersonatorUrl || `https://${targetPlatform}.com/${normalizeHandle(impersonatorHandle || '')}`,
      impersonatorHandle ? normalizeHandle(impersonatorHandle) : null,
      kind,
      notes,
      tester,
    )
    .run();

  await c.env.DB.prepare(
    `INSERT INTO app_events (id, created_at, platform, event, ref, meta_json, tester)
     VALUES (?, ?, 'web', 'impersonator_report', ?, ?, ?)`,
  )
    .bind(crypto.randomUUID(), now, clip(body.ref, 80), JSON.stringify({ reportId: id, targetPlatform, kind }), tester)
    .run();

  const filing = PLATFORM_REPORT_URLS[targetPlatform] || PLATFORM_REPORT_URLS.web;
  return c.json(
    {
      ok: true,
      id,
      status: 'open',
      filing,
      nextSteps: [
        `Logged in Emera's takedown desk (case #${id.slice(0, 8)}).`,
        `File immediately via ${filing.label} while Emera prepares your agent notice.`,
        'Sign in to Emera Free Shield so we track removal and publish your Taken-Down Receipt.',
      ],
    },
    201,
  );
});
