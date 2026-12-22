import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { footer, footerCss } from "./footer.mjs";
import { funnelCss, funnelHtml, funnelScript } from "./funnel.mjs";
import { pages } from "./pages.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = JSON.parse(readFileSync(join(root, "../../packages/brand/brand.json"), "utf8"));
const markSvg = readFileSync(join(root, "../../brand/logo/final/mark-lit-symbol.svg"), "utf8");
const markVb = markSvg.match(/viewBox="([^"]+)"/)?.[1] || "0 0 100 100";
const markInner = markSvg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");

const API_ORIGIN = "https://api.emera.social";

const shell = ({ title, desc, path, body, script, github }) => `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | ${brand.name}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="https://${brand.domain}${path}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&family=Sora:wght@400;600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&display=swap" rel="stylesheet">
<script>(function(){var r=document.documentElement,m=matchMedia("(prefers-color-scheme: dark)"),s=null;try{s=localStorage.getItem("emera-theme")}catch(e){}r.setAttribute("data-theme",s||(m.matches?"dark":"light"))})()</script>
<style>
:root{--sun:#ff8a2b;--sun2:#ffc24a;--bg:#fbf5ea;--bg2:#f3e8d5;--ink:#2a1d14;--ink2:#6b5846;--ink3:#9a8672;--card:#fffaf1;--line:rgba(60,35,10,.12);--sunink:#9a4a00;--disp:"Sora",system-ui,sans-serif;--serif:"Instrument Serif",Georgia,serif;--mono:"JetBrains Mono",monospace;--body:"DM Sans",system-ui,sans-serif;--green:#2f9e44}
:root[data-theme=dark]{--bg:#0c0a09;--bg2:#14110f;--ink:#fbf3e8;--ink2:#bcae9d;--ink3:#8a7c6d;--card:#1a1613;--line:rgba(255,235,210,.12);--sunink:#ffc98a;--green:#5ce07a}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font-family:var(--body);font-size:17px;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:inherit}
.wrap{max-width:960px;margin:0 auto;padding:0 clamp(18px,4vw,40px)}
.nav{display:flex;align-items:center;justify-content:space-between;padding:20px 0;border-bottom:1px solid var(--line);gap:12px}
.mark{display:flex;align-items:center;gap:10px;font:700 1.35rem/1 var(--disp);letter-spacing:-.04em;text-decoration:none}
.mark svg{width:32px;height:32px}
.navr{display:flex;align-items:center;gap:12px;font-size:.9rem}
.navr a{text-decoration:none;color:var(--ink2);font-weight:600}
.navr .pill{background:var(--ink);color:var(--bg);padding:9px 16px;border-radius:99px}
main{padding:clamp(36px,6vw,72px) 0 64px}
.ey{font:600 .74rem var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--sunink)}
h1{font:800 clamp(2.1rem,4.6vw,3.4rem)/1.02 var(--disp);letter-spacing:-.045em;margin-top:10px;max-width:16em}
h1 em{font-family:var(--serif);font-style:italic;font-weight:400;color:var(--sunink)}
.sub{color:var(--ink2);font-size:1.08rem;margin-top:14px;max-width:38em}
.box{margin-top:28px;background:var(--card);border:1px solid var(--line);border-radius:24px;padding:clamp(20px,3vw,30px);display:grid;gap:14px}
.row{display:grid;grid-template-columns:1fr auto;gap:10px}
@media (max-width:600px){.row{grid-template-columns:1fr}}
input,select,textarea{width:100%;border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--ink);padding:13px 15px;font:inherit;font-size:1rem;outline:none}
input:focus,select:focus,textarea:focus{border-color:var(--sun);box-shadow:0 0 0 3px rgba(255,138,43,.2)}
.btn{border:0;border-radius:999px;padding:13px 24px;font:700 .98rem var(--body);background:linear-gradient(135deg,var(--sun2),var(--sun));color:#1a1008;cursor:pointer;white-space:nowrap}
.btn:disabled{opacity:.6;cursor:wait}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media (max-width:640px){.grid2{grid-template-columns:1fr}}
.res{margin-top:22px;display:grid;gap:14px}
.card{background:var(--bg2);border:1px solid var(--line);border-radius:18px;padding:18px;display:grid;gap:8px}
.score{font:800 2rem/1 var(--disp);color:var(--sunink)}
.mono{font:500 .8rem var(--mono);color:var(--ink3)}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{font:600 .82rem var(--mono);padding:5px 10px;border-radius:99px;background:var(--card);border:1px solid var(--line)}
.linkrow{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;background:var(--card);border:1px solid var(--line);border-radius:14px;text-decoration:none}
.linkrow b{display:block;font-size:.96rem}
.linkrow span{display:block;font-size:.84rem;color:var(--ink2)}
.linkrow em{font:700 .84rem var(--mono);font-style:normal;color:var(--sunink);white-space:nowrap}
.ok{color:var(--green);font-weight:700}
.err{color:#c2381f;font-weight:600}
${footerCss}
${funnelCss}
</style>
</head>
<body>
<svg style="display:none" aria-hidden="true"><symbol id="mark" viewBox="${markVb}">${markInner}</symbol></svg>
<div class="wrap">
<nav class="nav">
  <a class="mark" href="/"><svg viewBox="${markVb}"><use href="#mark"/></svg>emera</a>
  <div class="navr">
    <a href="/check/">Instant check</a>
    <a href="/report-impersonator/">Report fake</a>
    <a href="/protect/">Plans</a>
    <a class="pill" href="/sign-in?next=/protect">Get protected</a>
  </div>
</nav>
<main>${body}</main>
</div>
${footer({ pages, mark: `<svg viewBox="${markVb}" aria-hidden="true"><use href="#mark"/></svg>`, github, year: new Date().getFullYear() })}
${funnelHtml({ source: path.replace(/\//g, "") || "check", next: "/protect" })}
${funnelScript}
${script}
</body>
</html>`;

export function writeCheck(today, { github }) {
  const checkBody = `
<div class="ey">Free identity &amp; IP exposure check</div>
<h1>Check if someone is using your <em>face, handle, or work</em></h1>
<p class="sub">Enter your social handle, brand name, or website. In seconds we check common impersonator handles, paid ad libraries, knockoff merch stores, and Emera's takedown log.</p>
<form class="box" id="qcForm" novalidate>
  <div class="row">
    <input type="text" id="qcQuery" name="query" placeholder="@yourhandle or brand name" autocomplete="off" required>
    <button class="btn" type="submit" id="qcBtn">Run free check →</button>
  </div>
  <div class="grid2">
    <select id="qcPlatform" name="platform" aria-label="Main platform">
      <option value="instagram">Instagram</option>
      <option value="tiktok">TikTok</option>
      <option value="youtube">YouTube</option>
      <option value="x">X (Twitter)</option>
      <option value="website">Store / Brand website</option>
    </select>
    <input type="email" id="qcEmail" name="email" placeholder="Email for alerts (optional)" autocomplete="email">
  </div>
  <p class="mono">Honest scope: checks open web, Meta Ad Library, Etsy/Redbubble/Shopify search, and Emera's report log. Never scrapes private accounts.</p>
  <p id="qcErr" class="err" role="status"></p>
</form>
<section class="res" id="qcOut" hidden></section>`;

  const checkScript = `<script>(function(){
var f=document.getElementById("qcForm"),q=document.getElementById("qcQuery"),p=document.getElementById("qcPlatform"),em=document.getElementById("qcEmail"),btn=document.getElementById("qcBtn"),err=document.getElementById("qcErr"),out=document.getElementById("qcOut");
var sp=new URLSearchParams(location.search);
if(sp.get("q"))q.value=sp.get("q");
f.addEventListener("submit",function(e){
  e.preventDefault();
  err.textContent="";
  var val=q.value.trim();
  if(!val){err.textContent="Enter a handle or brand name first.";q.focus();return}
  btn.disabled=true;btn.textContent="Checking...";
  try{navigator.sendBeacon("/api/event",new Blob([JSON.stringify({path:location.pathname,placement:"check",action:"scan_preview"})],{type:"application/json"}))}catch(_){}
  fetch("${API_ORIGIN}/v1/protect/quick-check",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({query:val,platform:p.value,email:em.value.trim()||undefined,ref:sp.get("ref")||sp.get("utm_source")||"check",landingPath:location.pathname})})
  .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
  .then(function(x){
    btn.disabled=false;btn.textContent="Run free check →";
    if(!x.ok||!x.j.ok){err.textContent=(x.j&&x.j.error&&x.j.error.message)||"Could not run check right now.";return}
    var d=x.j;
    out.hidden=false;
    out.innerHTML='<div class="card"><div class="ey">Exposure score for @'+d.normalized+'</div><div class="score">'+d.exposureScore+' / 100 ('+d.riskLevel+')</div><div class="mono">'+d.signals.formula+'</div>'+(d.signals.existingFlags?'<p class="err">'+d.signals.existingFlags+' prior flag(s) already in Emera takedown log.</p>':'<p class="ok">0 prior flags in Emera log yet — check the live surfaces below and lock your free shield.</p>')+'<div class="chips">'+d.impersonatorVariants.map(function(v){return '<span class="chip">'+v+'</span>'}).join("")+'</div></div>'+
    d.actionLinks.map(function(a){return '<a class="linkrow" href="'+a.url+'" target="_blank" rel="noopener"><div><b>'+a.surface+'</b><span>'+a.detail+'</span></div><em>Inspect →</em></a>'}).join("")+
    '<div class="card"><h3>'+d.nextStep.headline+'</h3><p class="sub" style="margin-top:0">'+d.nextStep.detail+'</p><div><a class="btn" style="display:inline-block;text-decoration:none" href="'+d.nextStep.signupPath+(em.value.trim()?"&email="+encodeURIComponent(em.value.trim()):"")+'">Activate Free Shield →</a></div></div>';
    if(em.value.trim()&&window.tgTrack)try{window.tgTrack("signup",{email:em.value.trim()})}catch(_){}
  }).catch(function(){btn.disabled=false;btn.textContent="Run free check →";err.textContent="Network error. Try again in a moment."});
});
if(sp.get("q")&&sp.get("auto")==="1")f.dispatchEvent(new Event("submit"));
})()</script>`;

  const impBody = `
<div class="ey">1-tap impersonator &amp; AI clone takedown</div>
<h1>Report a <em>fake account, AI clone, or scam ad</em></h1>
<p class="sub">Log the impersonator into Emera's takedown desk and get the exact direct platform removal form immediately. Free for individuals.</p>
<form class="box" id="impForm" novalidate>
  <div class="grid2">
    <select id="impPlatform" name="platform" aria-label="Platform">
      <option value="instagram">Instagram</option>
      <option value="tiktok">TikTok</option>
      <option value="facebook">Facebook / Meta Ads</option>
      <option value="x">X (Twitter)</option>
      <option value="youtube">YouTube</option>
      <option value="shopify">Shopify knockoff store</option>
      <option value="etsy">Etsy listing</option>
      <option value="amazon">Amazon listing</option>
      <option value="web">Other website / Google</option>
    </select>
    <select id="impKind" name="kind" aria-label="Type of theft">
      <option value="fake_account">Fake / impersonator account</option>
      <option value="ai_face_clone">AI face clone / deepfake</option>
      <option value="ai_voice_clone">AI voice clone</option>
      <option value="fake_ad">Scam ad using my face or brand</option>
      <option value="knockoff_store">Knockoff store selling my product</option>
    </select>
  </div>
  <input type="text" id="impUrl" name="url" placeholder="Link or @handle of the fake account / ad / store" required>
  <input type="email" id="impEmail" name="email" placeholder="Your email (for case tracking and removal receipt)" required>
  <textarea id="impNotes" name="notes" rows="3" placeholder="Optional: link to your real account or what they are doing (e.g. running crypto scams or selling knockoffs)"></textarea>
  <div><button class="btn" type="submit" id="impBtn">Log case &amp; open takedown form →</button></div>
  <p id="impErr" class="err" role="status"></p>
</form>
<section class="res" id="impOut" hidden></section>`;

  const impScript = `<script>(function(){
var f=document.getElementById("impForm"),btn=document.getElementById("impBtn"),err=document.getElementById("impErr"),out=document.getElementById("impOut");
var sp=new URLSearchParams(location.search);
f.addEventListener("submit",function(e){
  e.preventDefault();
  err.textContent="";
  var url=document.getElementById("impUrl").value.trim();
  var email=document.getElementById("impEmail").value.trim();
  if(!url){err.textContent="Paste the fake account URL or @handle.";return}
  btn.disabled=true;btn.textContent="Logging case...";
  fetch("${API_ORIGIN}/v1/identity/impersonator",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({platform:document.getElementById("impPlatform").value,kind:document.getElementById("impKind").value,url:url,handle:url.indexOf("http")===0?undefined:url,email:email||undefined,notes:document.getElementById("impNotes").value.trim()||undefined,ref:sp.get("ref")||"report-impersonator"})})
  .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
  .then(function(x){
    btn.disabled=false;btn.textContent="Log case & open takedown form →";
    if(!x.ok||!x.j.ok){err.textContent=(x.j&&x.j.error&&x.j.error.message)||"Could not log report right now.";return}
    var d=x.j;
    out.hidden=false;
    out.innerHTML='<div class="card"><div class="ok">Case #'+d.id.slice(0,8)+' logged in Emera takedown desk</div><p>'+d.nextSteps.join(" ")+'</p><div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px"><a class="btn" style="text-decoration:none" href="'+d.filing.url+'" target="_blank" rel="noopener">Open '+d.filing.label+' →</a><a class="linkrow" style="padding:11px 16px" href="/sign-in?next=/protect'+(email?"&email="+encodeURIComponent(email):"")+'"><b>Finish Free Shield sign-in</b><em>Track removal →</em></a></div></div>';
    if(email&&window.tgTrack)try{window.tgTrack("signup",{email:email})}catch(_){}
  }).catch(function(){btn.disabled=false;btn.textContent="Log case & open takedown form →";err.textContent="Network error. Try again."});
});
})()</script>`;

  for (const [dir, title, desc, path, body, script] of [
    ["check", "Instant Identity & IP Check", "Check if someone is impersonating your handle, running fake ads with your face, or selling stolen copies of your work.", "/check/", checkBody, checkScript],
    ["report-impersonator", "Report an Impersonator or AI Clone", "Log a fake account, AI face/voice clone, or scam ad into Emera's takedown desk and file immediately.", "/report-impersonator/", impBody, impScript],
  ]) {
    const outDir = join(root, "public", dir);
    mkdirSync(outDir, { recursive: true });
    writeFileSync(join(outDir, "index.html"), shell({ title, desc, path, body, script, github }));
  }
  console.log("built public/check/ and public/report-impersonator/");
}
