import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { footer, footerCss, starButton } from "./footer.mjs";
import { funnelCss, funnelHtml, funnelScript } from "./funnel.mjs";
import { pages } from "./pages.mjs";
import { sprite } from "./screens.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = JSON.parse(readFileSync(join(root, "../../packages/brand/brand.json"), "utf8"));
const data = JSON.parse(readFileSync(join(root, "../../docs/launch/personas.json"), "utf8"));
const SITE = `https://${brand.domain}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const { groups, useCases } = data;
const byId = Object.fromEntries(useCases.map((u) => [u.id, u]));
const NEXT = "/protect?optin=1";
export const personaImages = groups.map((g) => g.image?.credit).filter(Boolean);

for (const g of groups) for (const t of g.threats) if (!byId[t.id]) throw new Error(`personas: ${g.slug} uses unknown threat ${t.id}`);

const litSvg = readFileSync(join(root, "../../brand/logo/final/mark-lit-symbol.svg"), "utf8");
const mark = `<svg viewBox="${litSvg.match(/viewBox="([^"]+)"/)[1]}" aria-hidden="true"><use href="#mark"/></svg>`;

const css = `:root{--sun:#ff8a2b;--sun2:#ffc24a;--bg:#fbf5ea;--bg2:#f3e8d5;--ink:#2a1d14;--ink2:#6b5846;--ink3:#857260;--card:#fffaf1;--line:rgba(60,35,10,.12);--sunink:#9a4a00;--dark:#14100d;--darkink:#fbf3e8;--ok:#2f7a3d;--okbg:rgba(47,122,61,.12);--warn:#9a5b00;--warnbg:rgba(255,170,60,.16);--disp:"Sora",ui-sans-serif,system-ui,sans-serif;--body:"DM Sans",ui-sans-serif,system-ui,sans-serif;--gutter:clamp(16px,5vw,72px);color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0c0a09;--bg2:#14110f;--ink:#fbf3e8;--ink2:#bcae9d;--ink3:#8a7c6d;--card:#1a1613;--line:rgba(255,235,210,.12);--sunink:#ffc98a;--dark:#201a16;--ok:#7bd68a;--okbg:rgba(123,214,138,.14);--warn:#ffc98a;color-scheme:dark}}
:root[data-theme=dark]{--bg:#0c0a09;--bg2:#14110f;--ink:#fbf3e8;--ink2:#bcae9d;--ink3:#8a7c6d;--card:#1a1613;--line:rgba(255,235,210,.12);--sunink:#ffc98a;--dark:#201a16;--ok:#7bd68a;--okbg:rgba(123,214,138,.14);--warn:#ffc98a;color-scheme:dark}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font:17px/1.55 var(--body);-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-underline-offset:3px}
.wrap{max-width:1180px;margin:0 auto;padding:0 var(--gutter)}
.nav{display:flex;align-items:center;justify-content:space-between;padding:20px 0}
.mk{display:flex;align-items:center;gap:10px;font:700 1.35rem var(--disp);letter-spacing:-.04em;text-decoration:none}
.mk svg{width:38px;height:38px;color:var(--ink)}
.pill{display:inline-block;background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;font-weight:700;text-decoration:none;padding:13px 22px;border-radius:999px;font-size:1rem;border:0;cursor:pointer;font-family:var(--body);text-align:center}
.ghost{display:inline-block;padding:12px 20px;border-radius:999px;border:1px solid var(--line);text-decoration:none;font-weight:600;font-size:.98rem}
.eyebrow{font:600 .78rem var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--sunink)}
.crumb{font-size:.88rem;color:var(--ink3);margin-top:4px}.crumb a{text-decoration:none}.crumb a:hover{text-decoration:underline}
.hero{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr);gap:clamp(24px,5vw,64px);align-items:center;padding:clamp(14px,3vw,36px) 0 0}
h1{font:800 clamp(2.2rem,4.4vw,3.8rem)/1.02 var(--disp);letter-spacing:-.05em;margin-top:14px;text-wrap:balance}
.lead{text-wrap:pretty;color:var(--ink2);max-width:33em;margin-top:18px;font-size:clamp(1.02rem,1.5vw,1.16rem)}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px;align-items:center}
.cta small{color:var(--ink3);font-size:.9rem}
.shot{position:relative;margin:0;border-radius:28px;overflow:hidden;background:var(--bg2);box-shadow:0 40px 60px -36px rgba(120,60,10,.55);height:clamp(300px,46vh,440px)}
.shot img{width:100%;height:100%;object-fit:cover;object-position:center 25%;display:block}
.shot figcaption{position:absolute;left:12px;bottom:12px;font:600 .72rem var(--body);background:rgba(20,16,13,.72);color:#fbf3e8;padding:5px 10px;border-radius:999px}
.shot figcaption a{color:inherit}
.trk{background:var(--dark);color:var(--darkink);border-radius:28px;padding:clamp(20px,3vw,30px);box-shadow:0 40px 60px -34px rgba(120,60,10,.6);position:relative;overflow:hidden;min-height:clamp(300px,46vh,440px);display:flex;flex-direction:column;justify-content:center}
.trk::before{content:"";position:absolute;inset:-40% -30% auto auto;width:320px;height:320px;background:radial-gradient(circle,rgba(255,170,60,.38),transparent 65%)}
.trk h2{font:600 .75rem var(--body);letter-spacing:.14em;text-transform:uppercase;color:rgba(251,243,232,.6);position:relative}
.trk .big{font:800 clamp(1.9rem,3.6vw,2.8rem)/1 var(--disp);letter-spacing:-.05em;margin-top:10px;position:relative;color:var(--sun2)}
.trk ol{list-style:none;margin-top:20px;display:grid;gap:10px;position:relative}
.trk li{display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;padding:12px 14px;border-radius:14px;background:rgba(255,235,210,.07);font-size:.95rem}
.st{font:700 .72rem var(--body);letter-spacing:.08em;text-transform:uppercase;padding:5px 10px;border-radius:999px;white-space:nowrap}
.st.rm{background:#7bd68a;color:#0f2a14}.st.fl{background:var(--sun2);color:#2a1406}
section{margin-top:clamp(48px,7vw,84px)}
h2.t{font:700 clamp(1.5rem,3vw,2.2rem)/1.1 var(--disp);letter-spacing:-.035em;text-wrap:balance}
.sub{color:var(--ink2);margin-top:10px;max-width:40em}
.threats{list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px;margin-top:24px}
.threats li{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px;display:flex;flex-direction:column;gap:12px;justify-content:space-between}
.threats b{font:700 1.08rem/1.25 var(--disp);letter-spacing:-.02em}
.threats p{color:var(--ink2);font-size:.95rem}
.tag{align-self:flex-start;font:700 .7rem var(--body);letter-spacing:.08em;text-transform:uppercase;border-radius:999px;padding:4px 10px}
.tag.watch{background:var(--okbg);color:var(--ok)}.tag.report{background:var(--warnbg);color:var(--warn)}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:24px;counter-reset:s}
.step{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px}
.step::before{counter-increment:s;content:counter(s);display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;font:800 1rem var(--disp)}
.step h3{font:700 1.08rem/1.2 var(--disp);letter-spacing:-.02em;margin-top:14px}
.step p{color:var(--ink2);margin-top:6px;font-size:.95rem}
.proofband{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(20px,4vw,48px);padding:clamp(24px,4vw,40px);border-radius:28px;background:var(--dark);color:var(--darkink);position:relative;overflow:hidden}
.proofband::before{content:"";position:absolute;inset:-40% auto auto -10%;width:360px;height:360px;background:radial-gradient(circle,rgba(255,170,60,.28),transparent 65%)}
.proofband>*{position:relative}
.proofband .eyebrow{color:var(--sun2)}
.proofband p{color:rgba(251,243,232,.85);margin-top:10px}
.stat b{display:block;font:800 clamp(2.6rem,6vw,4.2rem)/1 var(--disp);letter-spacing:-.05em;color:var(--sun2)}
.stat span{display:block;margin-top:8px;color:rgba(251,243,232,.88)}
.stat a{color:var(--sun2)}
.final{text-align:center;padding:clamp(28px,5vw,52px) 16px;border-radius:28px;background:linear-gradient(180deg,#fff2dc,#f8d3a6);color:#2a1d14}
.final h2{font:800 clamp(1.7rem,3.6vw,2.6rem)/1.05 var(--disp);letter-spacing:-.045em;text-wrap:balance}
.final p{margin:10px auto 0;max-width:34em;color:#5a4634}
.final .pill{margin-top:20px}
.others{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
.others a{border:1px solid var(--line);border-radius:999px;padding:8px 14px;font-size:.92rem;text-decoration:none;background:var(--card)}
.others a:hover{border-color:var(--sun)}
.fine{color:var(--ink3);font-size:.88rem;margin:28px 0 64px;max-width:46em}
.gal{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-top:26px}
.gc{display:flex;flex-direction:column;background:var(--card);border:1px solid var(--line);border-radius:22px;overflow:hidden;text-decoration:none;transition:transform .15s,border-color .15s}
.gc:hover{transform:translateY(-3px);border-color:var(--sun)}
.gc .pic{height:150px;background:var(--bg2);position:relative}
.gc .pic img{width:100%;height:100%;object-fit:cover;object-position:center 25%;display:block}
.gc .pic.ty{background:var(--dark);color:var(--sun2);display:flex;flex-direction:column;align-items:center;justify-content:center;font:800 2.4rem var(--disp);letter-spacing:-.05em}
.gc .tx{padding:16px 16px 18px;display:flex;flex-direction:column;gap:6px;flex:1}
.gc b{font:700 1.02rem/1.2 var(--disp);letter-spacing:-.02em}
.gc span{color:var(--ink2);font-size:.9rem;line-height:1.4}
.gc em{font-style:normal;color:var(--sunink);font-weight:700;font-size:.86rem;margin-top:auto;padding-top:6px}
.mx{overflow-x:auto;margin-top:22px;border:1px solid var(--line);border-radius:20px;background:var(--card)}
.mx table{border-collapse:collapse;width:100%;min-width:0;font-size:.84rem;table-layout:fixed}
.mx th,.mx td{padding:8px 2px;text-align:center;border-bottom:1px solid var(--line)}
.mx th:first-child,.mx td:first-child{text-align:left;padding-left:16px;width:24%;font-weight:600}
.mx thead th{font:600 .6rem var(--body);color:var(--ink2);vertical-align:bottom;line-height:1.2}
.mx thead th a{text-decoration:none}
.mx tr:last-child td{border-bottom:0}
@media (max-width:820px){.mx table{min-width:860px}}
.dot{display:inline-block;width:11px;height:11px;border-radius:50%;background:var(--sun)}
@media (max-width:980px){.gal{grid-template-columns:repeat(2,minmax(0,1fr))}.steps{grid-template-columns:1fr 1fr}}
@media (max-width:820px){.hero,.proofband{grid-template-columns:1fr}.shot,.trk{height:auto;min-height:0}.shot{height:260px}}
@media (max-width:520px){.steps,.gal{grid-template-columns:1fr}.cta a{flex:1 1 100%}}`;

const STEPS = [
  ["Signed at upload", "Everything you post carries your name and the date, so the original is provable."],
  ["The open web is watched", "Print shops, merch stores, blogs and boards are checked for copies of your work."],
  ["One tap to take it down", "We file as your authorized agent, from the signed original and your sworn statement."],
  ["A receipt when it is gone", "We recheck daily and send a Removed receipt you can share."],
];
const SCOPE = "Open-web watch covers what Google Lens can see: shops, marketplaces, blogs and boards. Copies inside Instagram, TikTok and Facebook come to us as links from you or your followers, and we file them. Emera is your authorized takedown agent, not a law firm.";

const head = ({ title, description, ogTitle, path, ld }) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}${path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(brand.name)}">
<meta property="og:title" content="${esc(ogTitle)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:image" content="${SITE}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(ogTitle)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}/assets/og.png">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<script>(function(){try{var s=localStorage.getItem("emera-theme");if(s)document.documentElement.setAttribute("data-theme",s)}catch(e){}})()</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,600;9..40,700&display=swap" rel="stylesheet">
<style>${css}
${footerCss}
${funnelCss}</style>
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head>`;

const nav = (github, source) => `<nav class="nav"><a class="mk" href="/" aria-label="${esc(brand.name)}">${mark}${esc(brand.name.toLowerCase())}</a><div class="navr">${starButton(github)}<a class="pill" href="/#join" data-open-signup="nav" data-next="${NEXT}">Create your account</a></div></nav>`;

const tail = (github, source) => `${footer({ pages, mark, github, year: new Date().getFullYear() })}${funnelHtml({ source, next: NEXT, barTitle: "Get free representation", barSub: "No card. Cancel any time", barBtn: "Get represented", modalTitle: "Turn on free representation", modalSub: "Enter your email once. We send a sign-in link and open Protect." })}${funnelScript}`;

const crumbs = (items) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: `${SITE}${path}` })) });

const credit = (g) => (g.image?.ai ? "Demo image made with AI" : g.image?.credit ? `Photo credits on <a href="/credits/">Image credits</a>` : "Demo image");

function visual(g) {
  if (g.image) return `<figure class="shot"><img src="/assets/work/${esc(g.image.file)}" alt="${esc(g.image.alt)}" width="560" height="440" fetchpriority="high"><figcaption>${credit(g)}</figcaption></figure>`;
  const [a, b] = g.threats;
  return `<div class="trk" role="img" aria-label="Example: a report about ${esc(g.label.toLowerCase())} goes from filed to removed"><h2>${esc(g.who || g.label)}</h2><div class="big">${esc(byId[a.id].label)}</div><ol><li><div>${esc(byId[a.id].example)}</div><span class="st fl">Filed</span></li><li><div>${esc(byId[b.id].example)}</div><span class="st rm">Removed</span></li></ol></div>`;
}

function groupHtml(g, github) {
  const path = `/for/${g.slug}/`;
  const title = `${g.label}: free protection from Emera`;
  const description = `${g.hook}. Emera signs what you make, watches the open web for copies and files takedowns as your agent. Free for ${g.label.toLowerCase()}.`;
  const seen = new Set();
  const threats = g.threats.filter((t) => !seen.has(t.id) && seen.add(t.id));
  const ld = [{ "@context": "https://schema.org", "@type": "WebPage", name: g.hook, description, url: `${SITE}${path}` }, crumbs([[brand.name, "/"], ["Who we protect", "/for/"], [g.label, path]])];
  const stat = g.stats[0];
  const others = groups.filter((x) => x.slug !== g.slug).map((x) => `<a href="/for/${x.slug}/">${esc(x.label)}</a>`).join("");
  return `${head({ title, description, ogTitle: g.hook, path, ld })}
<body>${sprite}<div class="wrap">
${nav(github)}
<main>
<p class="crumb"><a href="/for/">Who we protect</a> / ${esc(g.label)}</p>
<div class="hero">
<div>
<div class="eyebrow">${esc(g.label)}</div>
<h1>${esc(g.hook)}</h1>
<p class="lead">${esc(g.lead)}</p>
<div class="cta"><a class="pill" href="/#join" data-open-signup="for-hero" data-next="${NEXT}">Get free protection</a><small>No card. Turn it on in one tap</small></div>
</div>
${visual(g)}
</div>

<section aria-labelledby="h-threats">
<h2 class="t" id="h-threats">What happens to ${esc(g.label.toLowerCase())}</h2>
<ul class="threats">${threats.map((t) => `<li><div><b>${esc(byId[t.id].label)}</b><p>${esc(t.line)}</p></div><span class="tag ${byId[t.id].how}">${byId[t.id].how === "watch" ? "Open-web watch" : "You send the link, we file"}</span></li>`).join("")}</ul>
</section>

<section aria-labelledby="h-how">
<h2 class="t" id="h-how">How Emera handles it</h2>
<div class="steps">${STEPS.map(([h, p]) => `<div class="step"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`).join("")}</div>
</section>

<section class="proofband" aria-labelledby="h-proof">
<div><div class="eyebrow">Your proof</div><h2 class="t" id="h-proof" style="margin-top:8px">What you get when it is done</h2><p>${esc(g.takedownProof)}</p></div>
${stat ? `<div class="stat"><b>${esc(stat.value)}</b><span>${esc(stat.text)} (<a href="${esc(stat.url)}" rel="noopener">${esc(stat.source)}</a>)</span></div>` : `<div class="stat"><b>Free</b><span>Sign in, turn it on, no card. Paid plans watch more posts and more often.</span></div>`}
</section>

<section class="final" aria-labelledby="h-final">
<h2 id="h-final">${esc(g.label)} get free representation</h2>
<p>Studios have agents and lawyers. Now you do too.</p>
<a class="pill" href="/#join" data-open-signup="for-final" data-next="${NEXT}">Get free protection</a>
</section>

<section aria-labelledby="h-more">
<h2 class="t" id="h-more">Other people we protect</h2>
<div class="others">${others}</div>
</section>
<p class="fine">${esc(SCOPE)}</p>
</main>
</div>${tail(github, `for-${g.slug}`)}</body></html>`;
}

function indexHtml(github) {
  const path = "/for/";
  const title = "Who Emera protects: creators, brands, pros and more";
  const ogTitle = "Who we protect";
  const description = "Emera protects creators, brands, doctors, musicians, public figures and more from stolen content, fake accounts, knockoff stores, scam ads and AI clones. Find your page.";
  const ld = [
    { "@context": "https://schema.org", "@type": "CollectionPage", name: ogTitle, description, url: `${SITE}${path}`, mainEntity: { "@type": "ItemList", itemListElement: groups.map((g, i) => ({ "@type": "ListItem", position: i + 1, name: g.label, url: `${SITE}/for/${g.slug}/` })) } },
    crumbs([[brand.name, "/"], ["Who we protect", path]]),
  ];
  const card = (g) => `<a class="gc" href="/for/${g.slug}/">${g.image ? `<div class="pic"><img src="/assets/work/${esc(g.image.file)}" alt="${esc(g.image.alt)}" loading="lazy" width="300" height="150"></div>` : `<div class="pic ty" aria-hidden="true">${esc(g.label[0])}<small class="st rm" style="font-size:.62rem;margin-top:10px">Removed</small></div>`}<div class="tx"><b>${esc(g.label)}</b><span>${esc(g.hook)}</span><em>See your page</em></div></a>`;
  const row = (u) => `<tr><td>${esc(u.label)}</td>${groups.map((g) => `<td>${u.groups.includes(g.slug) ? `<span class="dot" title="${esc(g.label)}"></span><span style="position:absolute;left:-9999px">Yes</span>` : ""}</td>`).join("")}</tr>`;
  return `${head({ title, description, ogTitle, path, ld })}
<body>${sprite}<div class="wrap">
${nav(github)}
<main>
<div class="hero" style="grid-template-columns:minmax(0,1fr)">
<div>
<div class="eyebrow">Who we protect</div>
<h1>Whatever you make, someone is copying it. We go after them</h1>
<p class="lead">Emera signs what you create, watches the open web for copies and files takedowns as your agent. Pick the page that is about you.</p>
<div class="cta"><a class="pill" href="/#join" data-open-signup="for-index" data-next="${NEXT}">Get free protection</a><small>No card. Turn it on in one tap</small></div>
</div>
</div>

<section aria-labelledby="h-who">
<h2 class="t" id="h-who">Find your page</h2>
<div class="gal">${groups.map(card).join("")}</div>
</section>

<section aria-labelledby="h-map">
<h2 class="t" id="h-map">What happens to whom</h2>
<p class="sub">Every threat we handle, and who it hits. Pick a column for the full page.</p>
<div class="mx"><table><thead><tr><th>Threat</th>${groups.map((g) => `<th><a href="/for/${g.slug}/">${esc(g.label)}</a></th>`).join("")}</tr></thead><tbody>${useCases.map(row).join("")}</tbody></table></div>
</section>
<p class="fine">${esc(SCOPE)}</p>
</main>
</div>${tail(github, "for-index")}</body></html>`;
}

export function writePersonas(today, { github }) {
  const write = (p, h) => { const dir = join(root, "public", p); mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, "index.html"), h); };
  write("/for/", indexHtml(github));
  for (const g of groups) write(`/for/${g.slug}/`, groupHtml(g, github));
  const sitemap = join(root, "public/sitemap.xml");
  let xml = readFileSync(sitemap, "utf8");
  for (const p of ["/for/", ...groups.map((g) => `/for/${g.slug}/`)]) {
    if (!xml.includes(`${SITE}${p}<`)) xml = xml.replace("</urlset>", `<url><loc>${SITE}${p}</loc><lastmod>${today}</lastmod></url>\n</urlset>`);
  }
  writeFileSync(sitemap, xml);
}
