import { Hono, type Context } from 'hono';
import type { AppEnv, UserRow } from './env';
import { newId, sha256Hex } from './crypto';
import { fail, readJson, siteOrigin } from './http';
import { isAdmin } from './roles';
import { iso } from './serialize';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
};

export const BRAND_CATEGORIES = [
  'unpaid',
  'ghosted',
  'rights_grab',
  'shady_contract',
  'late_payment',
  'scope_creep',
  'misleading',
  'great_partner',
  'other',
] as const;
type Category = (typeof BRAND_CATEGORIES)[number];
const CATEGORY_SET = new Set<string>(BRAND_CATEGORIES);

type BrandReviewRow = {
  id: string;
  company_name: string;
  company_slug: string;
  company_domain: string | null;
  rating: number;
  category: string;
  deal_value_usd: number | null;
  summary: string;
  details: string;
  creator_name: string | null;
  creator_handle: string | null;
  anonymous: number;
  contact_email: string;
  evidence_count: number;
  evidence_verified: number;
  pii_redacted: number;
  company_notified_at: number | null;
  status: string;
  mod_note: string | null;
  company_reply: string | null;
  company_replied_at: number | null;
  reviewed_by: string | null;
  reviewed_at: number | null;
  helpful_count: number;
  me_too_count: number;
  created_at: number;
  updated_at: number;
};

type EvidenceRow = {
  id: string;
  review_id: string;
  r2_key: string;
  filename: string;
  content_type: string;
  size_bytes: number;
  sha256: string;
  created_at: number;
};

type UploadedEvidence = {
  filename: string;
  contentType: string;
  bytes: Uint8Array;
  expectedSha256?: string;
};

const CAT_LABELS: Record<string, string> = {
  unpaid: 'Unpaid invoice',
  ghosted: 'Ghosted after delivery',
  rights_grab: 'Stolen / expanded rights',
  shady_contract: 'Shady contract',
  late_payment: 'Late payment',
  scope_creep: 'Scope creep',
  misleading: 'Misleading brief',
  great_partner: 'Great partner',
  other: 'Other',
};

const escHtml = (s: unknown) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function decodeBase64(b64: string): Uint8Array {
  const cleaned = b64.replace(/^data:[^;]+;base64,/, '').replace(/\s+/g, '');
  const bin = atob(cleaned);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function slugifyCompany(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'company';
}

export function cleanDomain(raw: string | null | undefined): string | null {
  const s = (raw ?? '').trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    if (!host.includes('.') || !/^[a-z0-9.-]+$/.test(host)) return null;
    return host.slice(0, 120);
  } catch {
    return null;
  }
}

function clip(v: unknown, max: number): string {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function truthy(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v === 1;
  if (typeof v === 'string') return v === '1' || v.toLowerCase() === 'true' || v.toLowerCase() === 'on';
  return false;
}

function publicReviewJson(r: BrandReviewRow) {
  const isAnon = r.anonymous !== 0;
  return {
    id: r.id,
    companyName: r.company_name,
    companySlug: r.company_slug,
    companyDomain: r.company_domain,
    rating: r.rating,
    category: r.category,
    dealValueUsd: r.deal_value_usd,
    summary: r.summary,
    details: r.details,
    creatorDisplay: isAnon ? 'Anonymous creator' : (r.creator_name || (r.creator_handle ? `@${r.creator_handle}` : 'Creator')),
    creatorHandle: isAnon ? null : r.creator_handle,
    evidenceCount: r.evidence_count,
    evidenceVerified: r.evidence_verified === 1,
    piiRedacted: r.pii_redacted === 1,
    companyNotifiedAt: r.company_notified_at ? iso(r.company_notified_at) : null,
    companyReply: r.company_reply,
    companyRepliedAt: r.company_replied_at ? iso(r.company_replied_at) : null,
    helpfulCount: r.helpful_count,
    meTooCount: r.me_too_count,
    createdAt: iso(r.created_at),
  };
}

function modReviewJson(r: BrandReviewRow, evidence: EvidenceRow[]) {
  return {
    ...publicReviewJson(r),
    anonymous: r.anonymous !== 0,
    rawCreatorName: r.creator_name,
    rawCreatorHandle: r.creator_handle,
    contactEmail: r.contact_email,
    status: r.status,
    modNote: r.mod_note,
    reviewedBy: r.reviewed_by,
    reviewedAt: r.reviewed_at ? iso(r.reviewed_at) : null,
    updatedAt: iso(r.updated_at),
    evidence: evidence.map((e) => ({
      id: e.id,
      filename: e.filename,
      contentType: e.content_type,
      sizeBytes: e.size_bytes,
      sha256: e.sha256 || null,
      url: `/v1/mod/brand-reviews/${r.id}/evidence/${e.id}`,
    })),
  };
}

async function resolveModActor(c: Context<AppEnv>): Promise<string> {
  const header = c.req.header('Authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw fail(401, 'unauthorized', 'Sign in first.');
  const adminKey = c.env.FUND_ADMIN_KEY ?? '';
  if (adminKey && (await sha256Hex(token)) === (await sha256Hex(adminKey))) {
    return 'admin_key';
  }
  const user = await c.env.DB.prepare(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).bind(await sha256Hex(token), Date.now()).first<UserRow>();
  if (!user) throw fail(401, 'unauthorized', 'That sign-in has expired.');
  if (user.role !== 'mod' && !isAdmin(c.env, user)) {
    throw fail(403, 'not_moderator', 'Only moderators can review brand submissions.');
  }
  return user.id;
}

async function clientHash(c: Context<AppEnv>, scope: string): Promise<string> {
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For')?.split(',')[0]?.trim() || 'local';
  return sha256Hex(`${scope}:${ip}:${c.env.PROOF_SECRET}`);
}

export const brandRoutes = new Hono<AppEnv>();

// Public directory + Wall of Shame
brandRoutes.get('/v1/brands', async (c) => {
  const view = (c.req.query('view') ?? 'all').toLowerCase();
  const q = (c.req.query('q') ?? '').trim().toLowerCase();
  const category = (c.req.query('category') ?? '').trim().toLowerCase();
  const company = (c.req.query('company') ?? '').trim().toLowerCase();
  const sort = (c.req.query('sort') ?? 'recent').toLowerCase();

  const allApproved = (await c.env.DB.prepare(
    `SELECT * FROM brand_reviews WHERE status = 'approved' ORDER BY created_at DESC LIMIT 300`,
  ).all<BrandReviewRow>()).results;

  // Aggregate company directory across all approved reviews
  const companyMap = new Map<string, {
    slug: string;
    name: string;
    domain: string | null;
    reviewCount: number;
    ratingSum: number;
    shameCount: number;
    fameCount: number;
    verifiedCount: number;
    categories: Map<string, number>;
    latestAt: number;
  }>();

  let verifiedReceipts = 0;
  for (const r of allApproved) {
    if (r.evidence_verified === 1) verifiedReceipts++;
    let entry = companyMap.get(r.company_slug);
    if (!entry) {
      entry = {
        slug: r.company_slug,
        name: r.company_name,
        domain: r.company_domain,
        reviewCount: 0,
        ratingSum: 0,
        shameCount: 0,
        fameCount: 0,
        verifiedCount: 0,
        categories: new Map(),
        latestAt: r.created_at,
      };
      companyMap.set(r.company_slug, entry);
    }
    entry.reviewCount++;
    entry.ratingSum += r.rating;
    if (r.rating <= 2) entry.shameCount++;
    if (r.rating >= 4) entry.fameCount++;
    if (r.evidence_verified === 1) entry.verifiedCount++;
    if (!entry.domain && r.company_domain) entry.domain = r.company_domain;
    if (r.created_at > entry.latestAt) entry.latestAt = r.created_at;
    entry.categories.set(r.category, (entry.categories.get(r.category) ?? 0) + 1);
  }

  let companies = [...companyMap.values()].map((e) => {
    const avgRating = Math.round((e.ratingSum / e.reviewCount) * 10) / 10;
    let topCategory = 'other';
    let topCount = 0;
    for (const [cat, n] of e.categories.entries()) {
      if (n > topCount) { topCategory = cat; topCount = n; }
    }
    return {
      slug: e.slug,
      name: e.name,
      domain: e.domain,
      reviewCount: e.reviewCount,
      avgRating,
      shameCount: e.shameCount,
      fameCount: e.fameCount,
      verifiedCount: e.verifiedCount,
      topCategory,
      wallOfShame: avgRating <= 2.5 && e.shameCount > 0,
      wallOfFame: avgRating >= 4 && e.fameCount > 0,
      latestAt: iso(e.latestAt),
    };
  });

  const shameCompanies = companies.filter((co) => co.wallOfShame).length;
  const fameCompanies = companies.filter((co) => co.wallOfFame).length;

  // Filter reviews
  let filtered = allApproved;
  if (view === 'shame') filtered = filtered.filter((r) => r.rating <= 2);
  else if (view === 'fame' || view === 'recommended') filtered = filtered.filter((r) => r.rating >= 4);

  if (category && CATEGORY_SET.has(category)) {
    filtered = filtered.filter((r) => r.category === category);
  }
  if (company) {
    filtered = filtered.filter((r) => r.company_slug === company);
  }
  if (q) {
    filtered = filtered.filter((r) =>
      r.company_name.toLowerCase().includes(q)
      || (r.company_domain?.toLowerCase().includes(q) ?? false)
      || r.summary.toLowerCase().includes(q)
      || r.details.toLowerCase().includes(q),
    );
  }

  // Filter companies to match view & query
  if (view === 'shame') companies = companies.filter((co) => co.shameCount > 0);
  else if (view === 'fame' || view === 'recommended') companies = companies.filter((co) => co.avgRating >= 4);
  if (q) {
    companies = companies.filter((co) =>
      co.name.toLowerCase().includes(q) || (co.domain?.toLowerCase().includes(q) ?? false),
    );
  }

  // Sort reviews & companies
  if (sort === 'worst') {
    filtered = [...filtered].sort((a, b) => a.rating - b.rating || b.me_too_count - a.me_too_count || b.created_at - a.created_at);
    companies = [...companies].sort((a, b) => a.avgRating - b.avgRating || b.reviewCount - a.reviewCount);
  } else if (sort === 'reports') {
    filtered = [...filtered].sort((a, b) => (b.me_too_count + b.helpful_count) - (a.me_too_count + a.helpful_count) || b.created_at - a.created_at);
    companies = [...companies].sort((a, b) => b.reviewCount - a.reviewCount || a.avgRating - b.avgRating);
  } else {
    companies = [...companies].sort((a, b) => (b.wallOfShame ? 1 : 0) - (a.wallOfShame ? 1 : 0) || b.reviewCount - a.reviewCount || b.latestAt.localeCompare(a.latestAt));
  }

  return c.json({
    stats: {
      totalReviews: allApproved.length,
      totalCompanies: companyMap.size,
      shameCompanies,
      fameCompanies,
      verifiedReceipts,
    },
    companies,
    reviews: filtered.map(publicReviewJson),
  });
});

// Machine-readable schema & instructions for programmatic / AI-agent submissions
brandRoutes.get('/v1/brands/schema', (c) => {
  const origin = siteOrigin(c);
  const apiOrigin = new URL(c.req.url).origin;
  return c.json({
    name: 'Emera Creator Brand Reviews API',
    description: 'Programmatically submit creator brand reviews and private supporting receipts (contracts, invoices, screenshots) to Emera for moderation and publication.',
    directoryUrl: `${origin}/brands/`,
    endpoint: {
      method: 'POST',
      url: `${apiOrigin}/v1/brands/reviews`,
      contentTypes: ['application/json', 'multipart/form-data'],
    },
    fields: {
      companyName: { type: 'string', required: true, minLength: 2, maxLength: 120 },
      companyDomain: { type: 'string', required: false, example: 'acmemedia.com' },
      rating: { type: 'integer', required: true, min: 1, max: 5, note: '1-2 = Wall of Shame / warning, 3 = mixed, 4-5 = recommended' },
      category: { type: 'string', required: true, enum: BRAND_CATEGORIES },
      dealValueUsd: { type: 'integer', required: false, min: 0, max: 10000000 },
      summary: { type: 'string', required: true, minLength: 8, maxLength: 140 },
      details: { type: 'string', required: true, minLength: 20, maxLength: 4000 },
      contactEmail: { type: 'string', required: true, private: true, note: 'Never published; used only for private verification' },
      anonymous: { type: 'boolean', required: false, default: true },
      creatorName: { type: 'string', required: false, maxLength: 80 },
      creatorHandle: { type: 'string', required: false, maxLength: 40 },
      attestation: { type: 'boolean', required: true, mustBeTrue: true, note: 'Confirms firsthand experience' },
      evidence: {
        type: 'array',
        required: false,
        maxItems: MAX_FILES,
        maxFileBytes: MAX_FILE_BYTES,
        allowedContentTypes: Object.keys(ALLOWED_TYPES),
        note: 'For application/json: array of { filename, contentType, base64, sha256? }. For multipart/form-data: upload as "files". Files are hashed (SHA-256) and stored privately for moderators only.',
      },
    },
    exampleCurl: `curl -X POST ${apiOrigin}/v1/brands/reviews -H "Content-Type: application/json" -d '{"companyName":"Acme Media","companyDomain":"acmemedia.com","rating":1,"category":"unpaid","dealValueUsd":2500,"summary":"Unpaid $2,500 invoice 90 days after reels went live","details":"Delivered two sponsored reels on time. Brand approved both and stopped replying after invoice was sent.","contactEmail":"you@example.com","anonymous":true,"attestation":true,"evidence":[{"filename":"invoice.pdf","contentType":"application/pdf","base64":"<BASE64>","sha256":"<OPTIONAL_SHA256_HEX>"}]}'`,
  });
});

// Public review submission (supports multipart/form-data OR application/json with base64 evidence + SHA-256)
brandRoutes.post('/v1/brands/reviews', async (c) => {
  const ct = c.req.header('Content-Type') ?? '';
  let fields: Record<string, unknown> = {};
  const uploads: UploadedEvidence[] = [];

  if (ct.includes('multipart/form-data')) {
    let form: FormData;
    try {
      form = await c.req.formData();
    } catch {
      throw fail(400, 'bad_form', 'Could not read form upload.');
    }
    for (const [k, v] of form.entries()) {
      if (typeof v === 'string') {
        fields[k] = v;
      } else {
        const f = v as File;
        if (f && typeof f.arrayBuffer === 'function' && f.size > 0) {
          uploads.push({
            filename: f.name || 'evidence',
            contentType: f.type,
            bytes: new Uint8Array(await f.arrayBuffer()),
          });
        }
      }
    }
  } else {
    fields = await readJson(c);
    if (Array.isArray(fields.evidence)) {
      if (fields.evidence.length > MAX_FILES) {
        throw fail(400, 'too_many_files', `Upload at most ${MAX_FILES} supporting files.`);
      }
      for (const item of fields.evidence) {
        if (!item || typeof item !== 'object') throw fail(400, 'bad_evidence', 'Each evidence entry must be an object.');
        const e = item as Record<string, unknown>;
        const contentType = clip(e.contentType, 80).toLowerCase();
        const filename = clip(e.filename, 120) || 'evidence';
        const b64 = typeof e.base64 === 'string' ? e.base64 : '';
        if (!b64) throw fail(400, 'bad_evidence', `Missing base64 data for "${filename}".`);
        let bytes: Uint8Array;
        try {
          bytes = decodeBase64(b64);
        } catch {
          throw fail(400, 'bad_evidence', `Invalid base64 data for "${filename}".`);
        }
        const expectedSha256 = typeof e.sha256 === 'string' && e.sha256.trim() ? e.sha256.trim().toLowerCase() : undefined;
        uploads.push({ filename, contentType, bytes, expectedSha256 });
      }
    }
  }

  // Honeypot
  if (clip(fields.website, 200)) {
    return c.json({ ok: true, id: newId(12), status: 'pending', evidenceCount: 0, evidence: [] }, 201);
  }

  const companyName = clip(fields.companyName, 120);
  if (companyName.length < 2) throw fail(400, 'bad_company', 'Enter the company or brand name.');
  const companyDomain = cleanDomain(typeof fields.companyDomain === 'string' ? fields.companyDomain : null);
  const rating = Number(fields.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw fail(400, 'bad_rating', 'Pick a rating from 1 to 5.');
  }
  const category = clip(fields.category, 40).toLowerCase() as Category;
  if (!CATEGORY_SET.has(category)) {
    throw fail(400, 'bad_category', 'Pick a category for this review.');
  }
  const summary = clip(fields.summary, 140);
  if (summary.length < 8) throw fail(400, 'bad_summary', 'Write a short one-line summary (at least 8 characters).');
  const details = clip(fields.details, 4000);
  if (details.length < 20) throw fail(400, 'bad_details', 'Share what happened (at least 20 characters).');

  const contactEmail = clip(fields.contactEmail, 254).toLowerCase();
  if (!EMAIL_RE.test(contactEmail)) {
    throw fail(400, 'bad_email', 'Enter a valid email so we can verify your submission privately.');
  }
  if (!truthy(fields.attestation)) {
    throw fail(400, 'missing_attestation', 'Confirm this reflects your firsthand experience.');
  }

  const anonymous = fields.anonymous === undefined ? true : truthy(fields.anonymous);
  const creatorName = clip(fields.creatorName, 80) || null;
  const rawHandle = clip(fields.creatorHandle, 40).replace(/^@/, '').toLowerCase();
  const creatorHandle = rawHandle && /^[a-z0-9_.-]{2,30}$/.test(rawHandle) ? rawHandle : null;

  let dealValueUsd: number | null = null;
  const rawDeal = clip(fields.dealValueUsd, 20).replace(/[$,\s]/g, '');
  if (rawDeal) {
    const n = Math.round(Number(rawDeal));
    if (!Number.isFinite(n) || n < 0 || n > 10_000_000) {
      throw fail(400, 'bad_deal_value', 'Deal value must be a dollar amount up to $10,000,000.');
    }
    dealValueUsd = n;
  }

  if (uploads.length > MAX_FILES) {
    throw fail(400, 'too_many_files', `Upload at most ${MAX_FILES} supporting files.`);
  }
  const prepared: { filename: string; contentType: string; bytes: Uint8Array; sha256: string }[] = [];
  for (const u of uploads) {
    if (u.bytes.byteLength === 0) continue;
    if (u.bytes.byteLength > MAX_FILE_BYTES) {
      throw fail(400, 'file_too_large', `"${u.filename}" is larger than 10 MB.`);
    }
    if (!ALLOWED_TYPES[u.contentType]) {
      throw fail(415, 'bad_file_type', 'Supporting documents must be PDF, PNG, JPEG or WebP.');
    }
    const sha256 = await sha256Hex(u.bytes);
    if (u.expectedSha256 && u.expectedSha256 !== sha256) {
      throw fail(400, 'hash_mismatch', `SHA-256 hash mismatch for "${u.filename}".`);
    }
    prepared.push({ filename: u.filename, contentType: u.contentType, bytes: u.bytes, sha256 });
  }

  const submitterHash = await clientHash(c, 'brand-submit');
  const since = Date.now() - 24 * 3600 * 1000;
  const recent = await c.env.DB.prepare(
    `SELECT COUNT(*) AS n FROM brand_reviews WHERE (contact_email = ? OR submitter_hash = ?) AND created_at > ?`,
  ).bind(contactEmail, submitterHash, since).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 5) {
    throw fail(429, 'rate_limited', 'You have reached the daily submission limit. Try again tomorrow.');
  }

  const id = newId(12);
  const now = Date.now();
  const companySlug = slugifyCompany(companyName);

  await c.env.DB.prepare(
    `INSERT INTO brand_reviews (
      id, company_name, company_slug, company_domain, rating, category, deal_value_usd,
      summary, details, creator_name, creator_handle, anonymous, contact_email,
      evidence_count, evidence_verified, status, submitter_hash, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending', ?, ?, ?)`,
  ).bind(
    id, companyName, companySlug, companyDomain, rating, category, dealValueUsd,
    summary, details, creatorName, creatorHandle, anonymous ? 1 : 0, contactEmail,
    prepared.length, submitterHash, now, now,
  ).run();

  // Store supporting documents privately in R2 (never reachable via public /media/:key)
  const storedEvidence: { id: string; filename: string; contentType: string; sizeBytes: number; sha256: string }[] = [];
  for (const f of prepared) {
    const evId = newId(10);
    const ext = ALLOWED_TYPES[f.contentType] || 'bin';
    const r2Key = `brand-evidence/${id}/${evId}.${ext}`;
    const safeName = (f.filename || `evidence.${ext}`).replace(/[^A-Za-z0-9._ -]/g, '_').slice(0, 120);
    await c.env.MEDIA.put(r2Key, f.bytes, {
      httpMetadata: { contentType: f.contentType },
    });
    await c.env.DB.prepare(
      `INSERT INTO brand_review_evidence (id, review_id, r2_key, filename, content_type, size_bytes, sha256, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(evId, id, r2Key, safeName, f.contentType, f.bytes.byteLength, f.sha256, now).run();
    storedEvidence.push({ id: evId, filename: safeName, contentType: f.contentType, sizeBytes: f.bytes.byteLength, sha256: f.sha256 });
  }

  return c.json({ ok: true, id, companySlug, status: 'pending', evidenceCount: storedEvidence.length, evidence: storedEvidence }, 201);
});

// Dynamic SEO sitemap for approved company review pages
brandRoutes.get('/sitemap-brands.xml', async (c) => {
  const origin = siteOrigin(c);
  const rows = (await c.env.DB.prepare(
    `SELECT company_slug, MAX(updated_at) AS last FROM brand_reviews WHERE status = 'approved' GROUP BY company_slug ORDER BY last DESC LIMIT 5000`,
  ).all<{ company_slug: string; last: number }>()).results;
  const urls = rows.map(
    (r) => `<url><loc>${escHtml(`${origin}/brands/${r.company_slug}`)}</loc><lastmod>${new Date(r.last).toISOString().slice(0, 10)}</lastmod></url>`,
  );
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' } });
});

// Server-rendered SEO page per company (/brands/:slug)
brandRoutes.get('/brands/:slug', async (c) => {
  const slug = c.req.param('slug').toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (!slug) return c.text('Not found', 404);
  const rows = (await c.env.DB.prepare(
    `SELECT * FROM brand_reviews WHERE company_slug = ? AND status = 'approved' ORDER BY created_at DESC LIMIT 100`,
  ).bind(slug).all<BrandReviewRow>()).results;
  if (!rows.length) return c.text('Not found', 404);

  const origin = siteOrigin(c);
  const companyName = rows[0].company_name;
  const domain = rows.find((r) => r.company_domain)?.company_domain ?? null;
  const avg = Math.round((rows.reduce((s, r) => s + r.rating, 0) / rows.length) * 10) / 10;
  const shameCount = rows.filter((r) => r.rating <= 2).length;
  const fameCount = rows.filter((r) => r.rating >= 4).length;
  const isShame = avg <= 2.5 && shameCount > 0;
  const isFame = avg >= 4 && fameCount > 0;
  const verifiedCount = rows.filter((r) => r.evidence_verified === 1).length;
  const pageUrl = `${origin}/brands/${slug}`;
  const title = isShame
    ? `${companyName} Creator Reviews (${avg}/5 - Wall of Shame) | Emera`
    : isFame
      ? `${companyName} Creator Reviews (${avg}/5 - Wall of Fame) | Emera`
      : `${companyName} Creator Reviews (${avg}/5) | Emera`;
  const description = `${rows.length} moderated creator ${rows.length === 1 ? 'review' : 'reviews'} of ${companyName} on Emera (${avg}/5 average${verifiedCount ? `, ${verifiedCount} with verified receipts` : ''}). Read firsthand reports before you sign.`;

  const ld = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: companyName,
      ...(domain ? { url: `https://${domain}` } : {}),
      aggregateRating: {
        '@type': 'AggregateRating',
        ratingValue: avg,
        bestRating: 5,
        worstRating: 1,
        reviewCount: rows.length,
      },
      review: rows.slice(0, 20).map((r) => {
        const pub = publicReviewJson(r);
        return {
          '@type': 'Review',
          name: pub.summary,
          reviewBody: pub.details,
          datePublished: pub.createdAt.slice(0, 10),
          author: { '@type': 'Person', name: pub.creatorDisplay },
          reviewRating: { '@type': 'Rating', ratingValue: pub.rating, bestRating: 5, worstRating: 1 },
        };
      }),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Emera', item: `${origin}/` },
        { '@type': 'ListItem', position: 2, name: 'Brand reviews', item: `${origin}/brands/` },
        { '@type': 'ListItem', position: 3, name: companyName, item: pageUrl },
      ],
    },
  ];

  const cards = rows.map((r) => {
    const pub = publicReviewJson(r);
    const bad = pub.rating <= 2;
    return `<article class="rev${bad ? ' shame' : ''}">
      <div class="hd">
        <span class="bdg ${bad ? 'bad' : pub.rating >= 4 ? 'ok' : 'warn'}">${pub.rating}/5${bad ? ' · Wall of Shame' : ''}</span>
        <span class="bdg">${escHtml(CAT_LABELS[pub.category] || pub.category)}</span>
        ${pub.dealValueUsd ? `<span class="bdg">$${pub.dealValueUsd.toLocaleString()} deal</span>` : ''}
        ${pub.evidenceVerified ? '<span class="bdg ok">Receipts verified</span>' : pub.evidenceCount ? '<span class="bdg">Receipts on file</span>' : ''}
      </div>
      <h2>${escHtml(pub.summary)}</h2>
      <p class="body">${escHtml(pub.details)}</p>
      ${pub.companyReply ? `<div class="reply"><b>Company response</b>${escHtml(pub.companyReply)}</div>` : pub.companyNotifiedAt ? '<div class="reply"><b>Company contacted before publishing</b>Emera reached out to this company for a response before this review went live.</div>' : ''}
      <div class="ft">${escHtml(pub.creatorDisplay)}${pub.creatorHandle ? ` (@${escHtml(pub.creatorHandle)})` : ''} · ${escHtml(pub.createdAt.slice(0, 10))}</div>
    </article>`;
  }).join('\n');

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escHtml(title)}</title>
<meta name="description" content="${escHtml(description)}">
<link rel="canonical" href="${escHtml(pageUrl)}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Emera">
<meta property="og:title" content="${escHtml(title)}"><meta property="og:description" content="${escHtml(description)}">
<meta property="og:url" content="${escHtml(pageUrl)}"><meta property="og:image" content="${escHtml(origin)}/assets/og.png">
<meta name="twitter:card" content="summary_large_image"><meta name="color-scheme" content="light dark">
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,600;9..40,700&display=swap" rel="stylesheet">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>
:root{--sun:#ff8a2b;--sun2:#ffc24a;--bg:#fbf5ea;--bg2:#f3e8d5;--ink:#2a1d14;--ink2:#6b5846;--ink3:#857260;--card:#fffaf1;--line:rgba(60,35,10,.12);--ok:#2f7a3d;--okbg:rgba(47,122,61,.12);--err:#a3240f;--errbg:rgba(163,36,15,.11);--warn:#9a5b00;--warnbg:rgba(255,170,60,.16)}
@media (prefers-color-scheme:dark){:root{--bg:#0c0a09;--bg2:#14110f;--ink:#fbf3e8;--ink2:#bcae9d;--ink3:#8a7c6d;--card:#1a1613;--line:rgba(255,235,210,.12);--ok:#7bd68a;--okbg:rgba(123,214,138,.14);--err:#ff8e7a;--errbg:rgba(255,142,122,.15);--warn:#ffc24a;--warnbg:rgba(255,194,74,.14)}}
*{box-sizing:border-box;margin:0;padding:0}body{background:var(--bg);color:var(--ink);font:17px/1.6 "DM Sans",system-ui,sans-serif;padding:0 20px 64px}
.wrap{max-width:860px;margin:0 auto}.nav{display:flex;justify-content:space-between;align-items:center;padding:22px 0}
.nav a{text-decoration:none;color:inherit;font-weight:700}.crumbs{font-size:.9rem;color:var(--ink3);margin-top:8px}.crumbs a{color:inherit}
h1{font:800 clamp(2rem,4.5vw,3.1rem)/1.05 "Sora",system-ui,sans-serif;letter-spacing:-.04em;margin-top:10px}
.meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:14px}
.bdg{display:inline-block;padding:4px 10px;border-radius:999px;font:700 .8rem inherit;background:var(--bg2);color:var(--ink2);border:1px solid var(--line)}
.bdg.bad{background:var(--errbg);color:var(--err);border-color:transparent}.bdg.ok{background:var(--okbg);color:var(--ok);border-color:transparent}.bdg.warn{background:var(--warnbg);color:var(--warn);border-color:transparent}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.pill{background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;font-weight:700;text-decoration:none;padding:11px 18px;border-radius:999px}
.ghost{border:1px solid var(--line);padding:11px 18px;border-radius:999px;text-decoration:none;color:inherit;font-weight:600}
.feed{display:grid;gap:14px;margin-top:32px}
.rev{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:22px;display:grid;gap:10px}
.rev.shame{border-left:4px solid var(--err)}.hd{display:flex;flex-wrap:wrap;gap:6px}
.rev h2{font:700 1.15rem/1.3 "Sora",system-ui,sans-serif}.body{white-space:pre-wrap}
.reply{background:var(--bg2);border-radius:12px;padding:12px 14px;font-size:.93rem}.reply b{display:block;font-size:.75rem;text-transform:uppercase;letter-spacing:.08em;color:var(--ink3);margin-bottom:4px}
.ft{font-size:.86rem;color:var(--ink3);padding-top:8px;border-top:1px solid var(--line)}
</style></head><body><div class="wrap">
<nav class="nav"><a href="/">emera</a><a class="pill" href="/report-a-brand/">Report a brand</a></nav>
<div class="crumbs"><a href="/">Emera</a> / <a href="/brands/">Brand reviews</a> / ${escHtml(companyName)}</div>
<h1>${escHtml(companyName)} creator reviews</h1>
<div class="meta">
  <span class="bdg ${isShame ? 'bad' : isFame ? 'ok' : 'warn'}">${avg} / 5 average${isShame ? ' · Wall of Shame' : isFame ? ' · Wall of Fame' : ''}</span>
  <span class="bdg">${rows.length} ${rows.length === 1 ? 'review' : 'reviews'}</span>
  ${verifiedCount ? `<span class="bdg ok">${verifiedCount} with verified receipts</span>` : ''}
  ${domain ? `<a class="bdg" href="https://${escHtml(domain)}" rel="noopener nofollow" target="_blank">${escHtml(domain)}</a>` : ''}
</div>
<div class="cta"><a class="pill" href="/report-a-brand/?company=${encodeURIComponent(slug)}">Worked with ${escHtml(companyName)}? Add your review</a><a class="ghost" href="/wall-of-shame/">Wall of Shame</a><a class="ghost" href="/wall-of-fame/">Wall of Fame</a></div>
<section class="feed">${cards}</section>
</div></body></html>`;

  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
});

// Crowdsourced Helpful / Happened to me too votes
brandRoutes.post('/v1/brands/reviews/:id/vote', async (c) => {
  const id = c.req.param('id');
  const body = await readJson(c);
  const kind = body.kind === 'me_too' ? 'me_too' : body.kind === 'helpful' ? 'helpful' : null;
  if (!kind) throw fail(400, 'bad_vote', 'Vote kind must be helpful or me_too.');

  const review = await c.env.DB.prepare(
    `SELECT id, helpful_count, me_too_count FROM brand_reviews WHERE id = ? AND status = 'approved'`,
  ).bind(id).first<{ id: string; helpful_count: number; me_too_count: number }>();
  if (!review) throw fail(404, 'not_found', 'Review not found.');

  const voterHash = await clientHash(c, 'brand-vote');
  const inserted = await c.env.DB.prepare(
    `INSERT OR IGNORE INTO brand_review_votes (review_id, kind, voter_hash, created_at) VALUES (?, ?, ?, ?)`,
  ).bind(id, kind, voterHash, Date.now()).run();

  if ((inserted.meta?.changes ?? 0) > 0) {
    const col = kind === 'me_too' ? 'me_too_count' : 'helpful_count';
    await c.env.DB.prepare(`UPDATE brand_reviews SET ${col} = ${col} + 1 WHERE id = ?`).bind(id).run();
  }

  const updated = await c.env.DB.prepare(
    `SELECT helpful_count, me_too_count FROM brand_reviews WHERE id = ?`,
  ).bind(id).first<{ helpful_count: number; me_too_count: number }>();

  return c.json({
    ok: true,
    voted: (inserted.meta?.changes ?? 0) > 0,
    helpfulCount: updated?.helpful_count ?? review.helpful_count,
    meTooCount: updated?.me_too_count ?? review.me_too_count,
  });
});

// Admin / Moderator Queue: list submissions
brandRoutes.get('/v1/mod/brand-reviews', async (c) => {
  await resolveModActor(c);
  const status = (c.req.query('status') ?? 'pending').toLowerCase();
  const rows = status === 'all'
    ? (await c.env.DB.prepare(`SELECT * FROM brand_reviews ORDER BY created_at DESC LIMIT 200`).all<BrandReviewRow>()).results
    : (await c.env.DB.prepare(`SELECT * FROM brand_reviews WHERE status = ? ORDER BY created_at DESC LIMIT 200`).bind(status).all<BrandReviewRow>()).results;

  const countsRow = await c.env.DB.prepare(
    `SELECT
       SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
       SUM(CASE WHEN status = 'company_notified' THEN 1 ELSE 0 END) AS company_notified,
       SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
       SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected
     FROM brand_reviews`,
  ).first<{ pending: number | null; company_notified: number | null; approved: number | null; rejected: number | null }>();

  const evRows = rows.length
    ? (await c.env.DB.prepare(
        `SELECT * FROM brand_review_evidence WHERE review_id IN (${rows.map(() => '?').join(',')}) ORDER BY created_at`,
      ).bind(...rows.map((r) => r.id)).all<EvidenceRow>()).results
    : [];

  const evByReview = new Map<string, EvidenceRow[]>();
  for (const e of evRows) {
    const list = evByReview.get(e.review_id) ?? [];
    list.push(e);
    evByReview.set(e.review_id, list);
  }

  return c.json({
    counts: {
      pending: countsRow?.pending ?? 0,
      companyNotified: countsRow?.company_notified ?? 0,
      approved: countsRow?.approved ?? 0,
      rejected: countsRow?.rejected ?? 0,
    },
    items: rows.map((r) => modReviewJson(r, evByReview.get(r.id) ?? [])),
  });
});

// Admin / Moderator Queue: approve / reject / notify company / verify receipts / redact PII / attach company reply
brandRoutes.post('/v1/mod/brand-reviews/:id', async (c) => {
  const actor = await resolveModActor(c);
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT * FROM brand_reviews WHERE id = ?`).bind(id).first<BrandReviewRow>();
  if (!existing) throw fail(404, 'not_found', 'Review not found.');

  const body = await readJson(c);
  const actionMap: Record<string, string> = {
    approve: 'approved',
    reject: 'rejected',
    pending: 'pending',
    notify_company: 'company_notified',
  };
  const nextStatus = typeof body.action === 'string' && body.action in actionMap ? actionMap[body.action] : existing.status;
  if (typeof body.action === 'string' && !(body.action in actionMap)) {
    throw fail(400, 'bad_action', 'Action must be approve, reject, pending or notify_company.');
  }

  const evidenceVerified = body.evidenceVerified === undefined
    ? existing.evidence_verified
    : (truthy(body.evidenceVerified) ? 1 : 0);
  const piiRedacted = body.piiRedacted === undefined
    ? existing.pii_redacted
    : (truthy(body.piiRedacted) ? 1 : 0);
  const modNote = body.modNote === undefined ? existing.mod_note : (clip(body.modNote, 1000) || null);
  const hasReplyField = body.companyReply !== undefined;
  const companyReply = hasReplyField ? (clip(body.companyReply, 2000) || null) : existing.company_reply;
  const now = Date.now();
  const companyRepliedAt = hasReplyField ? (companyReply ? now : null) : existing.company_replied_at;
  const companyNotifiedAt = body.action === 'notify_company'
    ? now
    : (body.companyNotified !== undefined ? (truthy(body.companyNotified) ? (existing.company_notified_at ?? now) : null) : existing.company_notified_at);

  await c.env.DB.prepare(
    `UPDATE brand_reviews
     SET status = ?, evidence_verified = ?, pii_redacted = ?, company_notified_at = ?, mod_note = ?, company_reply = ?, company_replied_at = ?,
         reviewed_by = ?, reviewed_at = ?, updated_at = ?
     WHERE id = ?`,
  ).bind(nextStatus, evidenceVerified, piiRedacted, companyNotifiedAt, modNote, companyReply, companyRepliedAt, actor, now, now, id).run();

  const updated = (await c.env.DB.prepare(`SELECT * FROM brand_reviews WHERE id = ?`).bind(id).first<BrandReviewRow>())!;
  const ev = (await c.env.DB.prepare(`SELECT * FROM brand_review_evidence WHERE review_id = ? ORDER BY created_at`).bind(id).all<EvidenceRow>()).results;
  return c.json({ item: modReviewJson(updated, ev) });
});

// Admin / Moderator Queue: stream private evidence document from R2
brandRoutes.get('/v1/mod/brand-reviews/:id/evidence/:evidenceId', async (c) => {
  await resolveModActor(c);
  const ev = await c.env.DB.prepare(
    `SELECT * FROM brand_review_evidence WHERE id = ? AND review_id = ?`,
  ).bind(c.req.param('evidenceId'), c.req.param('id')).first<EvidenceRow>();
  if (!ev) throw fail(404, 'not_found', 'Evidence file not found.');

  const obj = await c.env.MEDIA.get(ev.r2_key);
  if (!obj) throw fail(404, 'not_found', 'Stored file missing.');

  const headers = new Headers({
    'Content-Type': ev.content_type,
    'Cache-Control': 'private, no-store',
    'Content-Disposition': `inline; filename="${ev.filename.replace(/"/g, '')}"`,
    'X-Content-Type-Options': 'nosniff',
  });
  return new Response(obj.body, { status: 200, headers });
});

// Self-contained Admin / Moderator Review UI for Brand Reviews
brandRoutes.get('/mod/brands', (c) => c.html(MOD_BRANDS_PAGE));

const MOD_BRANDS_PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Brand reviews queue | Emera</title><meta name="robots" content="noindex">
<style>
:root{--bg:#f6f4ef;--card:#fff;--ink:#1d1b18;--mute:#6f6a62;--line:#e4dfd6;--bad:#b42318;--ok:#2f7a4a;--sun:#ff8a2b}
@media (prefers-color-scheme:dark){:root{--bg:#141311;--card:#1e1c19;--ink:#f1ede6;--mute:#a19a8f;--line:#2f2c27;--bad:#ff8070;--ok:#7bd68a}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,sans-serif}
header{display:flex;flex-wrap:wrap;align-items:center;gap:14px;padding:16px 24px;border-bottom:1px solid var(--line)}
h1{font-size:20px;margin:0}.tabs{display:flex;gap:8px;margin-left:auto}
.tab{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:999px;padding:6px 14px;font:600 13px inherit;cursor:pointer}
.tab.on{background:var(--ink);color:var(--bg);border-color:var(--ink)}
main{padding:20px 24px;display:grid;gap:16px;max-width:1040px;margin:0 auto}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:18px;display:grid;gap:10px}
.top{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.co{font-weight:700;font-size:17px}.pill{font-size:12px;font-weight:700;padding:3px 9px;border-radius:999px;border:1px solid var(--line)}
.pill.bad{background:rgba(180,35,24,.12);color:var(--bad);border-color:transparent}
.pill.ok{background:rgba(47,122,74,.12);color:var(--ok);border-color:transparent}
.meta{color:var(--mute);font-size:13px}.details{white-space:pre-wrap;background:var(--bg);padding:12px;border-radius:10px;font-size:14px}
.ev{display:flex;flex-wrap:wrap;gap:8px}.ev button{font-size:13px;padding:5px 10px}
.edit{display:grid;gap:8px;margin-top:4px}textarea{width:100%;min-height:64px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink);font:inherit}
.acts{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
button{border:1px solid var(--line);background:var(--card);color:var(--ink);border-radius:8px;padding:7px 14px;font:600 14px inherit;cursor:pointer}
button.approve{background:var(--ok);border-color:var(--ok);color:#fff}
button.reject{color:var(--bad);border-color:var(--bad)}
label.chk{display:inline-flex;align-items:center;gap:6px;font-size:14px}
.empty,.err{padding:40px 24px;color:var(--mute)}
form.auth{padding:40px 24px;display:flex;gap:8px;max-width:600px;margin:0 auto}
form.auth input{flex:1;padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink)}
</style></head><body>
<header><h1>Brand reviews queue</h1><span id="counts" class="meta"></span><div class="tabs" id="tabs"></div></header>
<div id="root"></div>
<script>
const K='emera.mod.token';const root=document.getElementById('root');
let curStatus='pending';
const tok=()=>{try{return localStorage.getItem(K)}catch{return null}};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
async function api(p,o={}){const r=await fetch(p,{...o,headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok()}});return{status:r.status,body:await r.json().catch(()=>({}))}}
function signin(msg){root.innerHTML='<form class="auth" id="f"><input id="t" type="password" placeholder="Mod session token or FUND_ADMIN_KEY" autocomplete="off"><button>Open queue</button></form>'+(msg?'<p class="err">'+esc(msg)+'</p>':'');
document.getElementById('f').onsubmit=e=>{e.preventDefault();try{localStorage.setItem(K,document.getElementById('t').value.trim())}catch{}load()}}
async function openEv(url){const r=await fetch(url,{headers:{Authorization:'Bearer '+tok()}});if(!r.ok)return alert('Could not open file ('+r.status+')');const b=await r.blob();window.open(URL.createObjectURL(b),'_blank','noopener')}
async function act(id,action,btn){const card=btn.closest('.card');const verified=card.querySelector('[data-ver]').checked;const modNote=card.querySelector('[data-note]').value;const companyReply=card.querySelector('[data-reply]').value;
card.style.opacity=.5;const r=await api('/v1/mod/brand-reviews/'+id,{method:'POST',body:JSON.stringify({action,evidenceVerified:verified,modNote,companyReply})});
if(r.status===200)load();else{card.style.opacity=1;alert(r.body.error?.message||r.status)}}
function renderTabs(c){document.getElementById('tabs').innerHTML=['pending','approved','rejected','all'].map(s=>'<button class="tab'+(curStatus===s?' on':'')+'" onclick="curStatus=\\''+s+'\\';load()">'+s+(c&&c[s]!=null?' ('+c[s]+')':'')+'</button>').join('')}
async function load(){if(!tok())return signin();const r=await api('/v1/mod/brand-reviews?status='+encodeURIComponent(curStatus));
if(r.status===401)return signin('Sign-in expired or key invalid.');if(r.status===403)return signin('Not a moderator.');
const c=r.body.counts||{};document.getElementById('counts').textContent=(c.pending||0)+' pending · '+(c.approved||0)+' approved · '+(c.rejected||0)+' rejected';
renderTabs(c);
const items=r.body.items||[];if(!items.length){root.innerHTML='<p class="empty">No '+esc(curStatus)+' brand reviews.</p>';return}
root.innerHTML='<main>'+items.map(i=>'<div class="card"><div class="top"><span class="co">'+esc(i.companyName)+'</span>'+(i.companyDomain?'<span class="meta">'+esc(i.companyDomain)+'</span>':'')+
'<span class="pill '+(i.rating<=2?'bad':i.rating>=4?'ok':'')+'">'+i.rating+'/5 · '+esc(i.category.replace(/_/g,' '))+'</span>'+(i.dealValueUsd?'<span class="pill">$'+i.dealValueUsd.toLocaleString()+'</span>':'')+'<span class="pill">'+esc(i.status)+'</span></div>'+
'<div><strong>'+esc(i.summary)+'</strong></div><div class="details">'+esc(i.details)+'</div>'+
'<div class="meta">Private email: '+esc(i.contactEmail)+' · Public as: '+esc(i.creatorDisplay)+(i.rawCreatorHandle?' (@'+esc(i.rawCreatorHandle)+')':'')+' · Submitted '+esc(i.createdAt.slice(0,10))+'</div>'+
(i.evidence.length?'<div class="ev">'+i.evidence.map(e=>'<button type="button" onclick="openEv(\\''+esc(e.url)+'\\')">📎 '+esc(e.filename)+' ('+Math.round(e.sizeBytes/1024)+' KB)</button>').join('')+'</div>':'<div class="meta">No supporting files uploaded</div>')+
'<div class="edit"><textarea data-reply placeholder="Optional verified company right-of-reply (shown publicly if set)">'+esc(i.companyReply||'')+'</textarea>'+
'<textarea data-note placeholder="Private moderator note">'+esc(i.modNote||'')+'</textarea></div>'+
'<div class="acts"><label class="chk"><input type="checkbox" data-ver'+(i.evidenceVerified?' checked':'')+'> Receipts verified</label>'+
'<button class="approve" onclick="act(\\''+esc(i.id)+'\\',\\'approve\\',this)">Approve &amp; publish</button>'+
'<button class="reject" onclick="act(\\''+esc(i.id)+'\\',\\'reject\\',this)">Reject</button>'+
(i.status!=='pending'?'<button onclick="act(\\''+esc(i.id)+'\\',\\'pending\\',this)">Move to pending</button>':'')+'</div></div>').join('')+'</main>'}
load();
</script></body></html>`;
