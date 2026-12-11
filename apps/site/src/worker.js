import { isKnownRoute } from "./appRoutes.js";

const EMAIL = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const clip = (v, n) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null);

const BOT = /bot|crawl|spider|slurp|preview|fetch|monitor|uptime|curl|wget|python|axios|node-fetch|go-http|java\/|headless|lighthouse|facebookexternalhit|whatsapp|telegram|discord|slack|scan|measurement|heritrix|dataprovider|techguyver|nomorevibe|^mozilla\/5\.0$/i;
const CLOUD = /amazon|aws|google llc|google cloud|microsoft|digitalocean|hetzner|ovh|linode|vultr|oracle|alibaba|tencent|contabo|leaseweb|scaleway|choopa|m247|datacamp|censys|shodan|palo alto|collyer quay|custodiandc|feo prest|ucloud|datacenter|hostpapa|hostgnome|ethernet servers|fbw networks|interserver|web2objects|virtual systems|subnet digital|driftnet|tzulo|dataprovider/i;
const FAKE_UA = /iPhone OS 13_2_3|Windows NT 10\.0.*Chrome\/117\.0\.0\.0|Android 10; K\).*Chrome\/131\.|Chrome\/\d+\.0 Safari/;

export function isBot(ua, network) {
  return !ua || BOT.test(ua) || FAKE_UA.test(ua) || !!(network && CLOUD.test(network));
}

function cookie(request, name) {
  const m = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${name}=([\\w-]{8,64})`));
  return m ? m[1] : null;
}

function seen(request) {
  const cf = request.cf || {};
  const ua = clip(request.headers.get("user-agent"), 300) || "";
  const network = typeof cf.asOrganization === "string" ? cf.asOrganization.slice(0, 120) : null;
  return {
    country: typeof cf.country === "string" ? cf.country : null,
    region: typeof cf.region === "string" ? cf.region.slice(0, 80) : null,
    city: typeof cf.city === "string" ? cf.city.slice(0, 80) : null,
    timezone: typeof cf.timezone === "string" ? cf.timezone : null,
    network,
    ua,
    lang: clip((request.headers.get("accept-language") || "").split(",")[0], 20),
    bot: isBot(ua, network) ? 1 : 0,
    tester: request.headers.get("x-tg-tester") ? 1 : 0,
  };
}

function utmOf(url) {
  const parts = ["utm_source", "utm_medium", "utm_campaign", "ref"].map((k) => url.searchParams.get(k) && `${k}=${url.searchParams.get(k).slice(0, 60)}`).filter(Boolean);
  return parts.length ? parts.join("&") : null;
}

async function logVisit(env, request, url, visitor) {
  const s = seen(request);
  const ref = clip(request.headers.get("referer"), 300);
  const external = ref && !/^https?:\/\/(www\.)?emera\.social(\/|$)/i.test(ref) ? ref : null;
  await env.DB.prepare(
    "INSERT INTO visits (created_at, visitor, path, referrer, utm, country, region, city, timezone, network, ua, lang, bot, tester) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(new Date().toISOString(), visitor, url.pathname.slice(0, 200), external, utmOf(url), s.country, s.region, s.city, s.timezone, s.network, s.ua, s.lang, s.bot, s.tester)
    .run()
    .catch((e) => console.log("[visit]", String(e)));
}

const BEACON = `<script>(()=>{try{const n=navigator,c=n.connection||{},q=(x)=>matchMedia(x).matches,s=screen,d={path:location.pathname,sw:s.width,sh:s.height,vw:innerWidth,vh:innerHeight,dpr:devicePixelRatio,dark:q("(prefers-color-scheme: dark)"),touch:q("(pointer: coarse)"),type:c.type,speed:c.effectiveType,mbps:c.downlink,rtt:c.rtt,save:c.saveData,tz:Intl.DateTimeFormat().resolvedOptions().timeZone,langs:(n.languages||[]).slice(0,3),mem:n.deviceMemory,cores:n.hardwareConcurrency},go=()=>n.sendBeacon("/api/seen",JSON.stringify(d)),u=n.userAgentData;u&&u.getHighEntropyValues?u.getHighEntropyValues(["platformVersion","model"]).then((h)=>{d.pv=h.platformVersion;d.model=h.model;go()},go):go()}catch(e){}})()</script>`;

const num = (v, max) => (typeof v === "number" && v > 0 && v <= max ? Math.round(v * 100) / 100 : undefined);
const pick = (v, re) => (typeof v === "string" && re.test(v) ? v : undefined);

export function screenProps(o) {
  o = o && typeof o === "object" ? o : {};
  const bool = (v) => (typeof v === "boolean" ? v : undefined);
  const langs = Array.isArray(o.langs) ? o.langs.filter((l) => pick(l, /^[A-Za-z]{2,3}(-[\w]{2,8}){0,2}$/)).slice(0, 3) : [];
  return {
    sw: num(o.sw, 20000), sh: num(o.sh, 20000), vw: num(o.vw, 20000), vh: num(o.vh, 20000), dpr: num(o.dpr, 10),
    dark: bool(o.dark), touch: bool(o.touch),
    type: pick(o.type, /^(wifi|cellular|ethernet|bluetooth|wimax|other|none)$/), speed: pick(o.speed, /^(slow-2g|2g|3g|4g)$/),
    mbps: num(o.mbps, 10000), rtt: num(o.rtt, 60000), save: o.save === true || undefined,
    tz: pick(o.tz, /^[\w+-]+(\/[\w+-]+){0,2}$/), langs: langs.length ? langs : undefined,
    mem: num(o.mem, 1024), cores: num(o.cores, 512),
    pv: pick(o.pv, /^[\d.]{1,20}$/), model: pick(o.model, /^[\w .,()+-]{1,40}$/),
  };
}

const CTA_PLACEMENT = /^(nav|hero|inline|sticky|modal|exit|bottom|tool|protect)$/;
const CTA_ACTION = /^(click|modal_open|dismiss|submit)$/;

async function eventApi(request, env) {
  const visitor = cookie(request, "em_v");
  if (request.method !== "POST" || !visitor || !env.DB) return new Response(null, { status: 204 });
  const s = seen(request);
  if (s.bot) return new Response(null, { status: 204 });
  let body;
  try {
    body = JSON.parse((await request.text()).slice(0, 1000));
  } catch {
    return new Response(null, { status: 204 });
  }
  const placement = pick(body.placement, CTA_PLACEMENT);
  const action = pick(body.action, CTA_ACTION);
  if (!placement || !action) return new Response(null, { status: 204 });
  const path = clip(body.path, 200) || "/";
  await env.DB.prepare(
    "INSERT INTO cta_events (created_at, visitor, path, placement, action, tester) VALUES (?, ?, ?, ?, ?, ?)"
  )
    .bind(new Date().toISOString(), visitor, path, placement, action, s.tester)
    .run()
    .catch((e) => console.log("[event]", String(e)));
  return new Response(null, { status: 204 });
}

async function seenApi(request, env) {
  const visitor = cookie(request, "em_v");
  if (request.method !== "POST" || !visitor || !env.DB) return new Response(null, { status: 204 });
  let body;
  try {
    body = JSON.parse((await request.text()).slice(0, 4000));
  } catch {
    return new Response(null, { status: 204 });
  }
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const update = env.DB.prepare(
    "UPDATE visits SET screen = ? WHERE id = (SELECT id FROM visits WHERE visitor = ? AND path = ? AND screen IS NULL AND created_at > ? ORDER BY id DESC LIMIT 1)"
  ).bind(JSON.stringify(screenProps(body)), visitor, clip(body.path, 200) || "/", since);
  const res = await update.run().catch(() => null);
  if (!res?.meta?.changes) await new Promise((r) => setTimeout(r, 1500)).then(() => update.run()).catch(() => null);
  return new Response(null, { status: 204 });
}

const pageKey = (pathname) => pathname.replace(/\/index\.html$/, "/").replace(/\/+$/, "") || "/";

async function adminToken(env) {
  if (!env.ADMIN_KEY) return null;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`emera-edit:${env.ADMIN_KEY}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function isAdmin(request, env) {
  const token = await adminToken(env);
  return !!token && cookie(request, "em_admin") === token;
}

const liveCache = new Map();

async function overrides(env, page, admin) {
  if (admin) {
    const { results } = await env.DB.prepare("SELECT key, COALESCE(draft, live) AS html FROM copy WHERE page = ?").bind(page).all();
    return results;
  }
  const hit = liveCache.get(page);
  if (hit && hit.at > Date.now() - 15000) return hit.rows;
  const { results } = await env.DB.prepare("SELECT key, live AS html FROM copy WHERE page = ? AND live IS NOT NULL").bind(page).all();
  liveCache.set(page, { at: Date.now(), rows: results });
  return results;
}

async function withCopy(res, env, url, admin) {
  const rows = await overrides(env, pageKey(url.pathname), admin).catch((e) => (console.log("[copy]", String(e)), []));
  if (!rows.length && !admin) return res;
  const map = new Map(rows.map((r) => [r.key, r.html]));
  let rw = new HTMLRewriter().on("[data-e]", {
    element(el) {
      const html = map.get(el.getAttribute("data-e"));
      if (html != null) el.setInnerContent(html, { html: true });
    },
  });
  if (admin) rw = rw.on("body", { element(el) { el.append('<script src="/assets/edit.js" defer></script>', { html: true }); } });
  const out = new Response(rw.transform(res).body, res);
  out.headers.delete("etag");
  out.headers.delete("last-modified");
  if (admin) out.headers.set("cache-control", "no-store");
  return out;
}

async function login(request, env, url) {
  const token = await adminToken(env);
  if (url.searchParams.has("off")) {
    return new Response(null, { status: 302, headers: { location: "/", "set-cookie": "em_admin=; Path=/; Max-Age=0; SameSite=Lax; Secure; HttpOnly" } });
  }
  if (!token || url.searchParams.get("key") !== env.ADMIN_KEY) return new Response("Wrong key", { status: 401, headers: { "x-robots-tag": "noindex" } });
  return new Response(null, {
    status: 302,
    headers: { location: "/?edit=1", "set-cookie": `em_admin=${token}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`, "x-robots-tag": "noindex" },
  });
}

const UNSAFE = /<\s*\/?\s*(script|style|iframe|object|embed|form|input|link|meta)\b|\son\w+\s*=|javascript:/i;

async function copyApi(request, env, url) {
  if (!(await isAdmin(request, env))) return json({ ok: false, error: "not_admin" }, 401);
  const now = new Date().toISOString();
  if (request.method === "GET") {
    const { results } = await env.DB.prepare("SELECT page, key, original, draft, live, updated_at FROM copy ORDER BY updated_at DESC").all();
    return json({ ok: true, rows: results, drafts: results.filter((r) => r.draft != null).length });
  }
  if (request.method !== "POST") return json({ ok: false, error: "method_not_allowed" }, 405);
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }
  const action = url.pathname.slice("/api/copy".length) || "/save";
  if (action === "/publish") {
    const res = await env.DB.prepare("UPDATE copy SET live = draft, draft = NULL, published_at = ?, updated_at = ? WHERE draft IS NOT NULL").bind(now, now).run();
    await env.DB.prepare("DELETE FROM copy WHERE live IS NOT NULL AND live = original AND draft IS NULL").run();
    liveCache.clear();
    return json({ ok: true, published: res.meta?.changes ?? 0 });
  }
  if (action === "/discard") {
    await env.DB.prepare("DELETE FROM copy WHERE live IS NULL").run();
    const res = await env.DB.prepare("UPDATE copy SET draft = NULL, updated_at = ? WHERE draft IS NOT NULL").bind(now).run();
    return json({ ok: true, discarded: res.meta?.changes ?? 0 });
  }
  if (action !== "/save") return json({ ok: false, error: "not_found" }, 404);
  const page = typeof body.page === "string" ? pageKey(body.page.slice(0, 200)) : null;
  const key = typeof body.key === "string" && /^[\w-]{1,20}$/.test(body.key) ? body.key : null;
  const html = typeof body.html === "string" ? body.html.trim() : null;
  const original = typeof body.original === "string" ? body.original.slice(0, 20000) : null;
  if (!page || !key || html == null) return json({ ok: false, error: "missing_fields" }, 400);
  if (html.length > 20000) return json({ ok: false, error: "too_long" }, 400);
  if (UNSAFE.test(html)) return json({ ok: false, error: "unsafe_html" }, 400);
  const row = await env.DB.prepare("SELECT original, live FROM copy WHERE page = ? AND key = ?").bind(page, key).first();
  const base = row ? row.live ?? row.original : original;
  if (html === base) {
    if (row && row.live == null) await env.DB.prepare("DELETE FROM copy WHERE page = ? AND key = ?").bind(page, key).run();
    else if (row) await env.DB.prepare("UPDATE copy SET draft = NULL, updated_at = ? WHERE page = ? AND key = ?").bind(now, page, key).run();
  } else {
    await env.DB.prepare(
      "INSERT INTO copy (page, key, original, draft, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (page, key) DO UPDATE SET draft = excluded.draft, updated_at = excluded.updated_at"
    )
      .bind(page, key, original, html, now)
      .run();
  }
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM copy WHERE draft IS NOT NULL").first();
  return json({ ok: true, drafts: n?.n ?? 0 });
}

const SIGNED_IN = /(?:^|;\s*)em_in=1(?:;|$)/;

function app(request, env, url) {
  if (env.APP) return env.APP.fetch(request);
  if (env.APP_ORIGIN) return fetch(new Request(env.APP_ORIGIN.replace(/\/$/, "") + url.pathname + url.search, request));
  return new Response("Not found", { status: 404 });
}

async function appPage(request, env, url) {
  if (isKnownRoute(url.pathname)) return app(request, env, url);
  const plain = new Request(request);
  plain.headers.delete("if-none-match");
  plain.headers.delete("if-modified-since");
  const res = await app(plain, env, url);
  if (res.status !== 200 || !(res.headers.get("content-type") || "").includes("text/html")) return res;
  const out = new Response(res.body, { status: 404, headers: res.headers });
  out.headers.delete("etag");
  out.headers.delete("last-modified");
  out.headers.set("x-robots-tag", "noindex");
  return out;
}

async function page(request, env, ctx, url) {
  const plain = new Request(request);
  plain.headers.delete("if-none-match");
  plain.headers.delete("if-modified-since");
  let res = await env.ASSETS.fetch(plain);
  if (res.status === 404 && (request.method === "GET" || request.method === "HEAD")) return appPage(request, env, url);
  const isDoc = request.method === "GET" && res.status === 200 && (res.headers.get("content-type") || "").includes("text/html");
  if (isDoc) res = fundRewrite(res, env, url);
  if (!isDoc || !env.DB) return res;
  const admin = await isAdmin(request, env);
  res = await withCopy(res, env, url, admin);
  if (admin) return res;
  let visitor = cookie(request, "em_v");
  const fresh = !visitor;
  if (fresh) visitor = crypto.randomUUID().replace(/-/g, "").slice(0, 20);
  ctx.waitUntil(logVisit(env, request, url, visitor));
  const out = new Response(new HTMLRewriter().on("body", { element(el) { el.append(BEACON, { html: true }); } }).transform(res).body, res);
  if (!fresh) return out;
  out.headers.append("set-cookie", `em_v=${visitor}; Path=/; Max-Age=31536000; SameSite=Lax; Secure; HttpOnly`);
  return out;
}

async function ops(request, env) {
  if (!env.OPS) return json({ ok: false, error: "ops_not_bound" }, 503);
  return env.OPS.fetch(request);
}

async function readBody(request) {
  const type = request.headers.get("content-type") || "";
  if (type.includes("application/json")) return request.json();
  if (type.includes("form")) return Object.fromEntries(await request.formData());
  return {};
}

async function signup(request, env) {
  let body;
  try {
    body = await readBody(request);
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }
  if (clip(body.website, 200)) return json({ ok: true, already: false });
  const email = clip(body.email, 254)?.toLowerCase();
  if (!email || !EMAIL.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
  const source = clip(body.source, 80) || "site";
  const referrer = clip(body.referrer, 500) || clip(request.headers.get("referer"), 500);
  const landingPath = clip(body.path, 200) || (() => {
    try {
      const u = new URL(request.headers.get("referer") || "");
      return /^https?:$/.test(u.protocol) && /(^|\.)emera\.social$/i.test(u.hostname) ? u.pathname.slice(0, 200) : null;
    } catch {
      return null;
    }
  })();
  const placement = pick(body.placement, CTA_PLACEMENT) || null;
  const s = seen(request);
  const res = await env.DB.prepare(
    "INSERT OR IGNORE INTO early_access (email, created_at, source, referrer, visitor, country, city, ua, tester, landing_path, placement) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(email, new Date().toISOString(), source, referrer, cookie(request, "em_v"), s.country, s.city, s.ua, s.tester, landingPath, placement)
    .run();
  const added = (res.meta?.changes ?? 0) > 0;
  return json({ ok: true, already: !added });
}

const fundingOn = (env) => env.FUNDING === "on";
const FUND_PAGE = /^\/fund(\/(index\.html)?)?$/;
const API_DATA_PAGE = /^\/(fund|brands)(\/(index\.html)?)?$/;

function fundRewrite(res, env, url) {
  const needsApi = API_DATA_PAGE.test(url.pathname);
  const stripFund = !fundingOn(env);
  if (!needsApi && !stripFund) return res;
  let rw = new HTMLRewriter();
  if (needsApi) rw = rw.on("[data-api]", { element(el) { el.setAttribute("data-api", env.API_ORIGIN || ""); } });
  if (stripFund) rw = rw.on("[data-fund]", { element(el) { el.remove(); } });
  return new Response(rw.transform(res).body, res);
}

const notFound = (request, env, url) => env.ASSETS.fetch(new Request(new URL("/__not_found__/", url), { headers: request.headers }));

async function sitemap(request, env) {
  const res = await env.ASSETS.fetch(request);
  if (fundingOn(env) || !res.ok) return res;
  const xml = (await res.text()).replace(/<url><loc>[^<]*\/fund\/<\/loc>.*?<\/url>\n?/g, "");
  return new Response(xml, res);
}

function dollarsToCents(v) {
  const s = String(v ?? "").replace(/[$,\s]/g, "").replace(/(\/|per).*$/i, "");
  if (!s) return null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(s)) return NaN;
  const c = Math.round(Number(s) * 100);
  return c >= 100 ? c : NaN;
}

function linkOf(v) {
  const raw = clip(v, 300);
  if (!raw) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href.slice(0, 300) : NaN;
  } catch {
    return NaN;
  }
}

async function sponsor(request, env) {
  let body;
  try {
    body = await readBody(request);
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }
  if (clip(body.website, 200)) return json({ ok: true });
  const company = clip(body.company, 120);
  if (!company) return json({ ok: false, error: "missing_company" }, 400);
  const email = clip(body.email, 254)?.toLowerCase();
  if (!email || !EMAIL.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
  const monthly = dollarsToCents(body.monthly);
  if (Number.isNaN(monthly)) return json({ ok: false, error: "invalid_amount" }, 400);
  const link = linkOf(body.url);
  if (Number.isNaN(link)) return json({ ok: false, error: "invalid_url" }, 400);
  const visitor = cookie(request, "em_v");
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM sponsor_interest WHERE (email = ? OR visitor = ?) AND created_at > ?").bind(email, visitor, since).first();
  if ((recent?.n ?? 0) >= 3) return json({ ok: false, error: "too_many" }, 429);
  const s = seen(request);
  await env.DB.prepare(
    "INSERT INTO sponsor_interest (created_at, company, email, monthly_cents, url, referrer, visitor, country, city, ua, tester) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(new Date().toISOString(), company, email, monthly, link, clip(body.referrer, 500) || clip(request.headers.get("referer"), 500), visitor, s.country, s.city, s.ua, s.tester)
    .run();
  return json({ ok: true });
}

async function enterprise(request, env) {
  let body;
  try {
    body = await readBody(request);
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }
  if (clip(body.website, 200)) return json({ ok: true });
  const name = clip(body.name, 120);
  if (!name) return json({ ok: false, error: "missing_name" }, 400);
  const email = clip(body.email, 254)?.toLowerCase();
  if (!email || !EMAIL.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
  const company = clip(body.company, 120);
  if (!company) return json({ ok: false, error: "missing_company" }, 400);
  const n = Math.round(Number(String(body.creators ?? "").replace(/[,\s]/g, "")));
  const creators = Number.isFinite(n) && n > 0 ? Math.min(n, 10000000) : null;
  const visitor = cookie(request, "em_v");
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM enterprise_interest WHERE (email = ? OR visitor = ?) AND created_at > ?").bind(email, visitor, since).first();
  if ((recent?.n ?? 0) >= 3) return json({ ok: false, error: "too_many" }, 429);
  const s = seen(request);
  await env.DB.prepare(
    "INSERT INTO enterprise_interest (created_at, name, email, company, creators, referrer, visitor, country, city, ua, tester) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
  )
    .bind(new Date().toISOString(), name, email, company, creators, clip(body.referrer, 500) || clip(request.headers.get("referer"), 500), visitor, s.country, s.city, s.ua, s.tester)
    .run();
  return json({ ok: true });
}

async function recoveryCase(request, env) {
  let body;
  try {
    body = await readBody(request);
  } catch {
    return json({ ok: false, error: "invalid_body" }, 400);
  }
  if (clip(body.website, 200)) return json({ ok: true });
  const email = clip(body.email, 254)?.toLowerCase();
  if (!email || !EMAIL.test(email)) return json({ ok: false, error: "invalid_email" }, 400);
  const link = (v) => {
    const t = clip(v, 500);
    if (!t) return null;
    try {
      const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
      return u.hostname.includes(".") ? u.href : null;
    } catch {
      return null;
    }
  };
  const copyUrl = link(body.copy_url);
  if (!copyUrl) return json({ ok: false, error: "invalid_copy_url" }, 400);
  const originalUrl = link(body.original_url);
  if (!originalUrl) return json({ ok: false, error: "invalid_original_url" }, 400);
  if (!body.owns) return json({ ok: false, error: "missing_owns" }, 400);
  const visitor = cookie(request, "em_v");
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const recent = await env.DB.prepare("SELECT COUNT(*) AS n FROM recovery_cases WHERE (email = ? OR visitor = ?) AND created_at > ?").bind(email, visitor, since).first();
  if ((recent?.n ?? 0) >= 3) return json({ ok: false, error: "too_many" }, 429);
  const s = seen(request);
  await env.DB.prepare(
    "INSERT INTO recovery_cases (created_at, email, copy_url, original_url, note, owns, referrer, visitor, country, city, ua, tester) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)"
  )
    .bind(new Date().toISOString(), email, copyUrl, originalUrl, clip(body.note, 1000), clip(body.referrer, 500) || clip(request.headers.get("referer"), 500), visitor, s.country, s.city, s.ua, s.tester)
    .run();
  return json({ ok: true });
}

const REPO = "royherma/emera";

async function stars(ctx) {
  const cache = caches.default;
  const key = new Request(`https://emera.social/__stars/${REPO}`);
  const hit = await cache.match(key);
  if (hit) return hit;
  const gh = await fetch(`https://api.github.com/repos/${REPO}`, { headers: { "user-agent": "emera-site", accept: "application/vnd.github+json" } }).catch(() => null);
  const data = gh?.ok ? await gh.json() : null;
  const res = new Response(JSON.stringify({ stars: data?.stargazers_count ?? null }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": `public, max-age=${data ? 900 : 60}` },
  });
  if (data) ctx.waitUntil(cache.put(key, res.clone()));
  return res;
}

const NOINDEX = /^\/(sign-in|sign-up|signin|login)(\/|$)/;

const HOST_LIMIT = new Map();
const CDNS = [[/cloudflare/i, "Cloudflare", "https://abuse.cloudflare.com/"], [/akamai/i, "Akamai", null], [/fastly/i, "Fastly", null], [/sucuri/i, "Sucuri", null]];

function limited(ip) {
  const now = Date.now();
  const hits = (HOST_LIMIT.get(ip) || []).filter((t) => t > now - 60_000);
  hits.push(now);
  HOST_LIMIT.set(ip, hits);
  if (HOST_LIMIT.size > 2000) HOST_LIMIT.clear();
  return hits.length > 12;
}

const timed = (url, accept) => fetch(url, { headers: { accept, "user-agent": "emera-site/1.0 (+https://emera.social/tools/who-hosts/)" }, signal: AbortSignal.timeout(5000), redirect: "follow" }).then((r) => (r.ok ? r.json() : (console.log("[who-hosts]", url, r.status), null))).catch((e) => (console.log("[who-hosts]", url, String(e)), null));

function vcardValue(entity, field) {
  const row = (entity?.vcardArray?.[1] || []).find((r) => r[0] === field);
  return typeof row?.[3] === "string" ? row[3] : null;
}

function findEntity(entities, role) {
  for (const e of entities || []) {
    if ((e.roles || []).includes(role)) return e;
    const inner = findEntity(e.entities, role);
    if (inner) return inner;
  }
  return null;
}

function abuseEmail(rdap) {
  const e = findEntity(rdap?.entities, "abuse");
  const mail = vcardValue(e, "email");
  return mail && EMAIL.test(mail) ? mail.slice(0, 254) : null;
}

function hostTarget(raw) {
  const t = clip(raw, 500);
  if (!t) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
    const h = u.hostname.toLowerCase().replace(/\.$/, "");
    if (!/^https?:$/.test(u.protocol) || !h.includes(".") || /^[\d.]+$/.test(h) || !/^[a-z0-9.-]+$/.test(h)) return null;
    return { host: h, url: u.href.slice(0, 500) };
  } catch {
    return null;
  }
}

async function whoHosts(request, ctx, url) {
  if (request.method !== "GET") return json({ ok: false, error: "method_not_allowed" }, 405);
  const target = hostTarget(url.searchParams.get("url"));
  if (!target) return json({ ok: false, error: "invalid_url" }, 400);
  const ipKey = request.headers.get("cf-connecting-ip") || "local";
  const cache = caches.default;
  const key = new Request(`https://emera.social/__whohosts/${encodeURIComponent(target.host)}`);
  const hit = await cache.match(key);
  if (hit) return json({ ...(await hit.json()), url: target.url });
  if (limited(ipKey)) return json({ ok: false, error: "rate_limited" }, 429);
  const dns = await timed(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(target.host)}&type=A`, "application/dns-json");
  let ip = (dns?.Answer || []).find((a) => a.type === 1 && /^\d{1,3}(\.\d{1,3}){3}$/.test(a.data))?.data;
  if (!ip) {
    const v6 = await timed(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(target.host)}&type=AAAA`, "application/dns-json");
    ip = (v6?.Answer || []).find((a) => a.type === 28 && /^[0-9a-f:]+$/i.test(a.data))?.data;
  }
  if (!ip) return json({ ok: false, error: "no_address" }, 404);
  const parts = target.host.split(".");
  const apex = parts.length > 2 && !/^(co|com|org|net|gov|ac)$/.test(parts[parts.length - 2]) ? parts.slice(-2).join(".") : parts.length > 3 ? parts.slice(-3).join(".") : target.host;
  const [ipInfo, domInfo] = await Promise.all([timed(`https://rdap.org/ip/${ip}`, "application/rdap+json"), timed(`https://rdap.org/domain/${apex}`, "application/rdap+json")]);
  const registrar = vcardValue(findEntity(domInfo?.entities, "registrar"), "fn");
  const org = vcardValue(findEntity(ipInfo?.entities, "registrant"), "fn") || ipInfo?.name || null;
  const cdn = CDNS.find(([re]) => re.test(`${org || ""} ${ipInfo?.name || ""}`));
  const out = {
    ok: true, domain: target.host, ip, host: org ? String(org).slice(0, 120) : null, network: ipInfo?.name ? String(ipInfo.name).slice(0, 80) : null,
    registrar: registrar ? String(registrar).slice(0, 120) : null, abuseEmail: abuseEmail(ipInfo), cdn: cdn ? cdn[1] : null, cdnForm: cdn ? cdn[2] : null,
  };
  if (ipInfo) ctx.waitUntil(cache.put(key, new Response(JSON.stringify(out), { headers: { "cache-control": "public, max-age=600", "content-type": "application/json" } })));
  return json({ ...out, url: target.url });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === "www.emera.social" || (url.protocol === "http:" && url.hostname === "emera.social")) return Response.redirect(`https://emera.social${url.pathname}${url.search}`, 301);
    const res = await this.route(request, env, ctx);
    if (!NOINDEX.test(url.pathname) && !url.searchParams.has("email")) return res;
    const out = new Response(res.body, res);
    out.headers.set("x-robots-tag", "noindex");
    return out;
  },
  async route(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    if (url.hostname === "app.emera.social") return Response.redirect(`https://emera.social${pathname}${url.search}`, 301);
    if (pathname === "/" && !url.searchParams.has("home") && SIGNED_IN.test(request.headers.get("cookie") || "")) return app(request, env, url);
    if (pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/api/ledger") return ops(request, env);
    if (pathname === "/api/early") {
      if (request.method === "POST") return signup(request, env);
      return json({ ok: false, error: "method_not_allowed" }, 405);
    }
    if (pathname === "/api/sponsor") {
      if (!fundingOn(env)) return json({ ok: false, error: "not_found" }, 404);
      if (request.method === "POST") return sponsor(request, env);
      return json({ ok: false, error: "method_not_allowed" }, 405);
    }
    if (pathname === "/api/enterprise") {
      if (request.method === "POST") return enterprise(request, env);
      return json({ ok: false, error: "method_not_allowed" }, 405);
    }
    if (pathname === "/api/case") {
      if (request.method === "POST") return recoveryCase(request, env);
      return json({ ok: false, error: "method_not_allowed" }, 405);
    }
    if (pathname === "/wall-of-shame" || pathname === "/wall-of-shame/") return Response.redirect(`${url.origin}/brands/?view=shame`, 301);
    if (pathname === "/sitemap-brands.xml" && env.API_ORIGIN) {
      return fetch(`${env.API_ORIGIN.replace(/\/$/, "")}/sitemap-brands.xml`);
    }
    const brandSlug = pathname.match(/^\/brands\/([a-z0-9-]+)\/?$/i);
    if (brandSlug && brandSlug[1] !== "index.html" && env.API_ORIGIN) {
      return fetch(`${env.API_ORIGIN.replace(/\/$/, "")}/brands/${encodeURIComponent(brandSlug[1].toLowerCase())}`);
    }
    if (FUND_PAGE.test(pathname) && !fundingOn(env)) return notFound(request, env, url);
    if (pathname === "/sitemap.xml") return sitemap(request, env);
    if (pathname === "/edit") return login(request, env, url);
    if (pathname === "/api/stars") return stars(ctx);
    if (pathname === "/api/seen") return seenApi(request, env);
    if (pathname === "/api/event") return eventApi(request, env);
    if (pathname === "/api/copy" || pathname.startsWith("/api/copy/")) return copyApi(request, env, url);
    if (pathname === "/api/tools/who-hosts") return whoHosts(request, ctx, url);
    if (pathname.startsWith("/api/")) return json({ ok: false, error: "not_found" }, 404);
    return page(request, env, ctx, url);
  },
};
