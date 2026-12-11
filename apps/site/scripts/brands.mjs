import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { footer, footerCss, starButton } from "./footer.mjs";
import { funnelCss, funnelHtml, funnelScript } from "./funnel.mjs";
import { pages } from "./pages.mjs";
import { sprite } from "./screens.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = JSON.parse(readFileSync(join(root, "../../packages/brand/brand.json"), "utf8"));
const SITE = `https://${brand.domain}`;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const ROUTES = [
  {
    path: "/brands/",
    defaultView: "all",
    submitFirst: false,
    crumb: "Brand reviews",
    eyebrow: "Creator Brand Index",
    title: "Creator Wall of Shame & Wall of Fame | Emera",
    ogTitle: "Creator Wall of Shame & Wall of Fame",
    description: "100% human-moderated creator reviews of brands, agencies and sponsors. Personal details are blurred, receipts stay private, and companies are contacted before anything goes live.",
    h1: "Know who pays creators fairly before you sign",
    lead: "The crowdsourced Wall of Shame and Wall of Fame for creator deals. Every report is checked by a real person on our team, personal details are blurred out, and named companies are contacted before anything goes public.",
  },
  {
    path: "/wall-of-shame/",
    defaultView: "shame",
    submitFirst: false,
    crumb: "Wall of Shame",
    eyebrow: "Creator Wall of Shame",
    title: "Creator Wall of Shame: Shady Brands & Unpaid Deals | Emera",
    ogTitle: "Creator Wall of Shame",
    description: "100% human-moderated Wall of Shame for brands, agencies and sponsors that skip invoices, ghost creators or abuse usage rights. Receipts verified privately, companies contacted before publication.",
    h1: "The Wall of Shame for creator companies",
    lead: "Brands, agencies and sponsors reported by creators for unpaid invoices, ghosting or stolen usage rights. Every report is checked by a human, personal info is redacted, and we contact the company before it goes live.",
  },
  {
    path: "/wall-of-fame/",
    defaultView: "fame",
    submitFirst: false,
    crumb: "Wall of Fame",
    eyebrow: "Creator Wall of Fame",
    title: "Creator Wall of Fame: Brands That Pay Creators Fairly | Emera",
    ogTitle: "Creator Wall of Fame",
    description: "100% human-moderated Wall of Fame for brands, agencies and sponsors that pay creators on time, respect usage rights and keep their word.",
    h1: "The Wall of Fame for creator companies",
    lead: "Companies that pay on time, stick to the brief and respect usage rights. Every review is verified by a human on the Emera team with personal details kept private.",
  },
  {
    path: "/report-a-brand/",
    defaultView: "all",
    submitFirst: true,
    crumb: "Report a brand",
    eyebrow: "100% human moderated",
    title: "Report a Brand, Agency or Sponsor | Emera",
    ogTitle: "Report a brand or sponsor on Emera",
    description: "Submit a creator review to the Wall of Shame or Wall of Fame. Personal details are blurred, receipts stay private, and we contact the company before publishing.",
    h1: "Report a company you worked with",
    lead: "Good deal or bad deal, put the facts on record so the next creator knows before they sign. A human reviews every claim, blurs personal details and contacts the company before anything goes public.",
  },
];

const litSvg = readFileSync(join(root, "../../brand/logo/final/mark-lit-symbol.svg"), "utf8");
const litBox = litSvg.match(/viewBox="([^"]+)"/)[1];
const mark = `<svg viewBox="${litBox}" aria-hidden="true"><use href="#mark"/></svg>`;

const css = `:root{--sun:#ff8a2b;--sun2:#ffc24a;--bg:#fbf5ea;--bg2:#f3e8d5;--ink:#2a1d14;--ink2:#6b5846;--ink3:#857260;--card:#fffaf1;--line:rgba(60,35,10,.12);--sunink:#9a4a00;--dark:#14100d;--darkink:#fbf3e8;--ok:#2f7a3d;--okbg:rgba(47,122,61,.12);--err:#a3240f;--errbg:rgba(163,36,15,.11);--warn:#9a5b00;--warnbg:rgba(255,170,60,.16);--disp:"Sora",ui-sans-serif,system-ui,sans-serif;--body:"DM Sans",ui-sans-serif,system-ui,sans-serif;--gutter:clamp(16px,5vw,72px);color-scheme:light}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--bg:#0c0a09;--bg2:#14110f;--ink:#fbf3e8;--ink2:#bcae9d;--ink3:#8a7c6d;--card:#1a1613;--line:rgba(255,235,210,.12);--sunink:#ffc98a;--dark:#201a16;--ok:#7bd68a;--okbg:rgba(123,214,138,.14);--err:#ff8e7a;--errbg:rgba(255,142,122,.15);--warn:#ffc24a;--warnbg:rgba(255,194,74,.14);color-scheme:dark}}
:root[data-theme=dark]{--bg:#0c0a09;--bg2:#14110f;--ink:#fbf3e8;--ink2:#bcae9d;--ink3:#8a7c6d;--card:#1a1613;--line:rgba(255,235,210,.12);--sunink:#ffc98a;--dark:#201a16;--ok:#7bd68a;--okbg:rgba(123,214,138,.14);--err:#ff8e7a;--errbg:rgba(255,142,122,.15);--warn:#ffc24a;--warnbg:rgba(255,194,74,.14);color-scheme:dark}
*{box-sizing:border-box;margin:0;padding:0}
body{background:var(--bg);color:var(--ink);font:17px/1.55 var(--body);-webkit-font-smoothing:antialiased;overflow-x:hidden}
a{color:inherit;text-underline-offset:3px}
.wrap{max-width:1120px;margin:0 auto;padding:0 var(--gutter)}
.nav{display:flex;align-items:center;justify-content:space-between;padding:22px 0}
.mk{display:flex;align-items:center;gap:10px;font:700 1.35rem var(--disp);letter-spacing:-.04em;text-decoration:none}
.mk svg{width:38px;height:38px;color:var(--ink)}
.pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;font-weight:700;text-decoration:none;padding:12px 20px;border-radius:999px;font-size:.96rem;border:0;cursor:pointer;font-family:var(--body);text-align:center}
.ghost{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 20px;border-radius:999px;border:1px solid var(--line);background:transparent;color:var(--ink);text-decoration:none;font-weight:600;font-size:.96rem;cursor:pointer;font-family:var(--body)}
.ghost.shame-btn{border-color:color-mix(in srgb,var(--err) 45%,transparent);color:var(--err)}
.ghost.fame-btn{border-color:color-mix(in srgb,var(--ok) 45%,transparent);color:var(--ok)}
.tab.fame.on{background:var(--ok);color:#fff}
.eyebrow{font:600 .78rem var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--sunink);margin-top:20px}
h1{font:800 clamp(2.2rem,5vw,3.9rem)/1.02 var(--disp);letter-spacing:-.05em;margin-top:12px;max-width:16em;text-wrap:balance}
.lead{text-wrap:pretty;color:var(--ink2);max-width:40em;margin-top:18px;font-size:clamp(1.02rem,1.4vw,1.15rem)}
.cta{display:flex;flex-wrap:wrap;gap:10px;margin-top:24px}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:34px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 20px}
.stat b{display:block;font:800 clamp(1.7rem,3.5vw,2.3rem)/1 var(--disp);letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.stat.bad b{color:var(--err)}
.stat.ok b{color:var(--ok)}
.stat span{display:block;margin-top:6px;color:var(--ink2);font-size:.9rem}
section{margin-top:clamp(44px,6vw,72px)}
h2{font:700 clamp(1.5rem,3vw,2.1rem)/1.12 var(--disp);letter-spacing:-.035em;text-wrap:balance}
.sub{color:var(--ink2);margin-top:8px;max-width:42em}
.toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:22px}
.tabs{display:inline-flex;background:var(--bg2);border:1px solid var(--line);border-radius:999px;padding:4px;gap:4px}
.tab{border:0;background:transparent;color:var(--ink2);font:600 .88rem var(--body);padding:8px 14px;border-radius:999px;cursor:pointer;white-space:nowrap}
.tab.on{background:var(--card);color:var(--ink);box-shadow:0 2px 8px rgba(0,0,0,.08)}
.tab.shame.on{background:var(--err);color:#fff}
.controls{display:flex;flex-wrap:wrap;gap:8px;margin-left:auto;flex:1;justify-content:flex-end;min-width:240px}
.controls input,.controls select{border:1px solid var(--line);border-radius:999px;background:var(--card);color:var(--ink);padding:8px 13px;font:500 .88rem var(--body);outline:none}
.controls input{min-width:170px;flex:1;max-width:220px}
.controls input:focus,.controls select:focus{border-color:var(--sun)}
.chipbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:14px}
.chipbar[hidden]{display:none}
.chip{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:var(--bg2);border:1px solid var(--line);font-size:.88rem;font-weight:600}
.chip button{border:0;background:none;color:var(--ink2);cursor:pointer;font-size:1rem;line-height:1}
.cos{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:12px;margin-top:18px}
.cos[hidden]{display:none}
.co{text-align:left;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px;cursor:pointer;font:inherit;color:var(--ink);display:grid;gap:8px;transition:border-color .15s,transform .15s}
.co:hover{border-color:var(--sun);transform:translateY(-1px)}
.co.shame{border-color:color-mix(in srgb,var(--err) 40%,transparent)}
.co.active{border-color:var(--sun);box-shadow:0 0 0 2px color-mix(in srgb,var(--sun) 35%,transparent)}
.co-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.co-name{font:700 1.02rem var(--disp);letter-spacing:-.02em}
.co-dom{font-size:.84rem;color:var(--ink3);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.co-meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.82rem;color:var(--ink2)}
.feed{display:grid;gap:14px;margin-top:20px}
.rev{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:clamp(18px,2.5vw,26px);display:grid;gap:12px}
.rev.shame{border-left:4px solid var(--err)}
.rev-hd{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px}
.rev-co{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px}
.rev-co strong{font:700 1.15rem var(--disp);letter-spacing:-.025em}
.rev-co a{font-size:.88rem;color:var(--ink3)}
.badges{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.bdg{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font:700 .78rem var(--body);letter-spacing:.02em;border:1px solid var(--line);background:var(--bg2);color:var(--ink2)}
.bdg.bad{background:var(--errbg);color:var(--err);border-color:transparent}
.bdg.ok{background:var(--okbg);color:var(--ok);border-color:transparent}
.bdg.warn{background:var(--warnbg);color:var(--warn);border-color:transparent}
.rev h3{font:700 1.12rem/1.3 var(--disp);letter-spacing:-.02em}
.rev p.body{color:var(--ink);white-space:pre-wrap;line-height:1.6}
.reply{background:var(--bg2);border-radius:14px;padding:12px 14px;border:1px solid var(--line);font-size:.93rem}
.reply b{display:block;font-size:.76rem;text-transform:uppercase;letter-spacing:.1em;color:var(--ink3);margin-bottom:4px}
.rev-ft{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding-top:10px;border-top:1px solid var(--line);font-size:.86rem;color:var(--ink3)}
.votes{display:flex;flex-wrap:wrap;gap:8px}
.vbtn{border:1px solid var(--line);background:var(--bg);color:var(--ink2);border-radius:999px;padding:6px 12px;font:600 .84rem var(--body);cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.vbtn:hover{border-color:var(--sun);color:var(--ink)}
.vbtn.done{border-color:var(--sun);background:color-mix(in srgb,var(--sun) 14%,transparent);color:var(--ink)}
.empty{background:var(--card);border:1px dashed var(--line);border-radius:22px;padding:36px 24px;text-align:center;color:var(--ink2)}
.empty h3{font:700 1.2rem var(--disp);color:var(--ink);margin-bottom:8px}
.empty .cta{justify-content:center;margin-top:18px}
.submit-box{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.25fr);gap:clamp(22px,4vw,48px);padding:clamp(22px,4vw,42px);border-radius:28px;background:var(--dark);color:var(--darkink);position:relative;overflow:hidden}
.submit-box::before{content:"";position:absolute;inset:-40% auto auto -15%;width:380px;height:380px;background:radial-gradient(circle,rgba(255,140,43,.28),transparent 65%);pointer-events:none}
.submit-box>*{position:relative}
.submit-box .eyebrow{color:var(--sun2);margin-top:0}
.submit-box h2{margin-top:10px;color:var(--darkink)}
.submit-box p{color:rgba(251,243,232,.78);margin-top:12px}
.rules{list-style:none;margin-top:20px;display:grid;gap:12px}
.rules li{position:relative;padding-left:20px;font-size:.94rem;color:rgba(251,243,232,.86);line-height:1.5}
.rules li::before{content:"";position:absolute;left:0;top:9px;width:8px;height:8px;border-radius:50%;background:var(--sun2)}
.form{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.form label{display:grid;gap:6px;font-weight:600;font-size:.9rem;color:var(--darkink)}
.form label[hidden]{display:none}
.form label small{font-weight:400;color:rgba(251,243,232,.62)}
.form input,.form select,.form textarea{width:100%;border:1px solid rgba(255,235,210,.2);border-radius:14px;background:rgba(255,250,241,.07);padding:12px 14px;font:inherit;font-weight:400;color:#fbf3e8;outline:none}
.form select option{background:#1a1613;color:#fbf3e8}
.form input::placeholder,.form textarea::placeholder{color:rgba(251,243,232,.42)}
.form input:focus,.form select:focus,.form textarea:focus{border-color:var(--sun2)}
.form textarea{min-height:110px;resize:vertical}
.form .wide{grid-column:1/-1}
.stars{display:flex;gap:6px;flex-wrap:wrap}
.sbtn{border:1px solid rgba(255,235,210,.2);background:rgba(255,250,241,.06);color:#fbf3e8;border-radius:12px;padding:9px 13px;font:700 .9rem var(--body);cursor:pointer;flex:1;min-width:46px}
.sbtn.on{background:var(--sun2);color:#2a1406;border-color:var(--sun2)}
.sbtn.shame.on{background:#e04832;color:#fff;border-color:#e04832}
.drop{border:1px dashed rgba(255,235,210,.3);border-radius:14px;padding:16px;text-align:center;background:rgba(255,250,241,.04);cursor:pointer}
.drop.over{border-color:var(--sun2);background:rgba(255,194,74,.1)}
.drop input{display:none}
.drop small{display:block;color:rgba(251,243,232,.62);margin-top:4px;font-size:.84rem}
.flist{list-style:none;margin-top:8px;display:grid;gap:6px}
.flist li{display:flex;align-items:center;justify-content:space-between;gap:8px;background:rgba(255,250,241,.08);padding:7px 10px;border-radius:10px;font-size:.86rem}
.flist button{border:0;background:none;color:#ff9a85;cursor:pointer;font-weight:700}
.chk{display:flex !important;align-items:flex-start;gap:10px;font-weight:500 !important;font-size:.9rem;line-height:1.4}
.chk input{width:18px;height:18px;margin-top:2px;flex:none;accent-color:var(--sun)}
.hp{position:absolute;left:-9999px}
.note{font-size:.94rem;min-height:1.4em;margin-top:10px;font-weight:600;grid-column:1/-1}
.note.ok{color:#7bd68a}
.note.err{color:#ff9a85}
.fine{color:var(--ink3);font-size:.88rem;margin:28px 0 64px;max-width:48em}
.agent-box{margin-top:22px;padding:16px 18px;border-radius:16px;background:rgba(255,250,241,.06);border:1px solid rgba(255,235,210,.18);display:grid;gap:10px}
.agent-box strong{font-size:.94rem;color:var(--sun2)}
.agent-box p{margin:0;font-size:.88rem;color:rgba(251,243,232,.78)}
.agent-acts{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.agent-acts .ghost{border-color:rgba(255,235,210,.26);color:#fbf3e8;padding:8px 14px;font-size:.86rem}
.faqs{display:grid;gap:10px;margin-top:18px}
.faqs details{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:15px 18px}
.faqs summary{cursor:pointer;font-weight:700;font-size:1rem}
.faqs details p{margin-top:8px;color:var(--ink2);font-size:.95rem}
.co-link{font-size:.82rem;color:var(--sunink);text-decoration:none;font-weight:600}
.trust{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin-top:26px}
.trust .tc{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px 18px}
.trust .tc b{display:block;font:700 .95rem var(--disp);letter-spacing:-.02em}
.trust .tc p{margin-top:6px;font-size:.88rem;color:var(--ink2);line-height:1.45}
@media (max-width:900px){.stats,.trust{grid-template-columns:1fr 1fr}.submit-box{grid-template-columns:1fr}}
@media (max-width:600px){.form{grid-template-columns:1fr}.controls{margin-left:0;width:100%}.controls input{max-width:none}}`;

const themeBoot = `<script>(function(){try{var s=localStorage.getItem("emera-theme");if(s)document.documentElement.setAttribute("data-theme",s)}catch(e){}})()</script>`;

const script = `<script>(function(){
var main=document.querySelector("main[data-api]");
var api=(main&&main.dataset.api||"").replace(/\\/$/,"");
var CAT={
  unpaid:"Unpaid invoice",
  ghosted:"Ghosted after delivery",
  rights_grab:"Stolen / expanded rights",
  shady_contract:"Shady contract",
  late_payment:"Late payment",
  scope_creep:"Scope creep",
  misleading:"Misleading brief",
  great_partner:"Great partner",
  other:"Other"
};
var defaultView=(main&&main.dataset.defaultView)||"all";
var state={view:defaultView,q:"",category:"",company:"",sort:"recent"};
var params=new URLSearchParams(location.search);
var pv=params.get("view");
if(pv==="recommended")pv="fame";
if(["all","shame","fame"].indexOf(pv)>=0)state.view=pv;
if(params.get("q"))state.q=params.get("q");
if(params.get("category"))state.category=params.get("category");
if(params.get("company"))state.company=params.get("company");
if(["recent","worst","reports"].indexOf(params.get("sort"))>=0)state.sort=params.get("sort");

var esc=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")};
var fmtDate=function(s){try{return new Date(s).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})}catch(e){return ""}};

function syncUrl(){
  var u=new URL(location.href);
  ["view","q","category","company","sort"].forEach(function(k){
    if(state[k]&&!(k==="view"&&state[k]===defaultView)&&!(k==="sort"&&state[k]==="recent"))u.searchParams.set(k,state[k]);
    else u.searchParams.delete(k);
  });
  history.replaceState(null,"",u.pathname+(u.search||"")+u.hash);
}

var qEl=document.getElementById("f-q");
var catEl=document.getElementById("f-cat");
var sortEl=document.getElementById("f-sort");
var tabs=document.querySelectorAll("[data-view]");
var chipbar=document.getElementById("chipbar");
var cosEl=document.getElementById("cos");
var feedEl=document.getElementById("feed");

function syncControls(){
  tabs.forEach(function(t){
    var on=t.dataset.view===state.view;
    t.classList.toggle("on",on);
    t.setAttribute("aria-selected",on?"true":"false");
  });
  qEl.value=state.q;
  catEl.value=state.category;
  sortEl.value=state.sort;
}

function render(data){
  var st=data.stats||{};
  document.getElementById("st-rev").textContent=String(st.totalReviews||0);
  document.getElementById("st-shame").textContent=String(st.shameCompanies||0);
  document.getElementById("st-fame").textContent=String(st.fameCompanies||0);
  document.getElementById("st-ver").textContent=String(st.verifiedReceipts||0);

  if(state.company){
    chipbar.hidden=false;
    chipbar.innerHTML='<span class="chip">Company: '+esc(state.company)+' <button type="button" id="clr-co" aria-label="Clear company filter">&times;</button></span>';
    document.getElementById("clr-co").onclick=function(){state.company="";syncUrl();load()};
  }else{
    chipbar.hidden=true;
    chipbar.innerHTML="";
  }

  var cos=data.companies||[];
  if(cos.length){
    cosEl.hidden=false;
    cosEl.innerHTML=cos.slice(0,12).map(function(co){
      var cls="co"+(co.wallOfShame?" shame":"")+(state.company===co.slug?" active":"");
      var badge=co.wallOfShame?'<span class="bdg bad">Wall of Shame</span>':co.wallOfFame?'<span class="bdg ok">Wall of Fame · '+co.avgRating+'/5</span>':'<span class="bdg warn">'+co.avgRating+' / 5</span>';
      return '<div class="'+cls+'" data-co="'+esc(co.slug)+'" role="button" tabindex="0"><div class="co-top"><span class="co-name">'+esc(co.name)+'</span>'+badge+'</div>'+
        (co.domain?'<div class="co-dom">'+esc(co.domain)+'</div>':'')+
        '<div class="co-meta"><span>'+co.reviewCount+(co.reviewCount===1?' review':' reviews')+'</span>'+(co.verifiedCount?'<span>&middot; '+co.verifiedCount+' verified</span>':'')+'<a class="co-link" href="/brands/'+encodeURIComponent(co.slug)+'" onclick="event.stopPropagation()">SEO page &rarr;</a></div></div>';
    }).join("");
    cosEl.querySelectorAll("[data-co]").forEach(function(b){
      b.onclick=function(){
        state.company=state.company===b.dataset.co?"":b.dataset.co;
        syncUrl();load();
      };
    });
  }else{
    cosEl.hidden=true;
    cosEl.innerHTML="";
  }

  var list=data.reviews||[];
  if(!list.length){
    var emptyTitle=st.totalReviews? "No reviews match those filters" : "No published reviews yet";
    var emptySub=st.totalReviews? "Try clearing your search or switching tabs." : "Be the first creator to review a brand, agency or sponsor. Receipts stay private and every submission is moderated before going live.";
    feedEl.innerHTML='<div class="empty"><h3>'+esc(emptyTitle)+'</h3><p>'+esc(emptySub)+'</p><div class="cta"><a class="pill" href="#submit">Submit a review</a>'+(st.totalReviews?'<button type="button" class="ghost" id="rst-f">Reset filters</button>':'')+'</div></div>';
    var rst=document.getElementById("rst-f");
    if(rst)rst.onclick=function(){state={view:"all",q:"",category:"",company:"",sort:"recent"};syncControls();syncUrl();load()};
    return;
  }

  feedEl.innerHTML=list.map(function(r){
    var isShame=r.rating<=2;
    var isFame=r.rating>=4;
    var rCls=isShame?"bad":isFame?"ok":"warn";
    var rLbl=isShame?r.rating+"/5 · Wall of Shame":isFame?r.rating+"/5 · Wall of Fame":r.rating+"/5";
    var ver=r.evidenceVerified?'<span class="bdg ok">Receipts verified</span>':(r.evidenceCount?'<span class="bdg">Receipts on file</span>':'');
    var deal=r.dealValueUsd?'<span class="bdg">$'+Number(r.dealValueUsd).toLocaleString()+' deal</span>':'';
    var dom=r.companyDomain?'<a href="https://'+esc(r.companyDomain)+'" rel="noopener nofollow" target="_blank">'+esc(r.companyDomain)+'</a>':'';
    var reply=r.companyReply?'<div class="reply"><b>Company response</b>'+esc(r.companyReply)+'</div>':(r.companyNotifiedAt?'<div class="reply"><b>Company contacted before publishing</b>Emera reached out to this company for a response before this review went live.</div>':'');
    return '<article class="rev'+(isShame?' shame':'')+'"><div class="rev-hd"><div class="rev-co"><strong>'+esc(r.companyName)+'</strong>'+dom+'</div>'+
      '<div class="badges"><span class="bdg '+rCls+'">'+esc(rLbl)+'</span><span class="bdg">'+esc(CAT[r.category]||r.category)+'</span>'+deal+ver+'</div></div>'+
      '<h3>'+esc(r.summary)+'</h3><p class="body">'+esc(r.details)+'</p>'+reply+
      '<div class="rev-ft"><span>'+esc(r.creatorDisplay)+(r.creatorHandle?' (@'+esc(r.creatorHandle)+')':'')+' &middot; '+esc(fmtDate(r.createdAt))+'</span>'+
      '<div class="votes"><button type="button" class="vbtn" data-vote="helpful" data-id="'+esc(r.id)+'">Helpful (<span>'+r.helpfulCount+'</span>)</button>'+
      (isShame?'<button type="button" class="vbtn" data-vote="me_too" data-id="'+esc(r.id)+'">Happened to me too (<span>'+r.meTooCount+'</span>)</button>':'')+
      '</div></div></article>';
  }).join("");

  feedEl.querySelectorAll("[data-vote]").forEach(function(btn){
    btn.onclick=function(){
      btn.disabled=true;
      fetch(api+"/v1/brands/reviews/"+encodeURIComponent(btn.dataset.id)+"/vote",{
        method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({kind:btn.dataset.vote})
      }).then(function(r){return r.json()}).then(function(j){
        if(!j.ok)return;
        btn.classList.add("done");
        btn.querySelector("span").textContent=String(btn.dataset.vote==="me_too"?j.meTooCount:j.helpfulCount);
      }).catch(function(){}).finally(function(){btn.disabled=false});
    };
  });
}

var timer=null;
function load(){
  var q=new URLSearchParams();
  if(state.view&&state.view!=="all")q.set("view",state.view);
  if(state.q)q.set("q",state.q);
  if(state.category)q.set("category",state.category);
  if(state.company)q.set("company",state.company);
  if(state.sort&&state.sort!=="recent")q.set("sort",state.sort);
  fetch(api+"/v1/brands"+(q.toString()?"?"+q.toString():""))
    .then(function(r){return r.json()})
    .then(render)
    .catch(function(){
      feedEl.innerHTML='<div class="empty"><h3>Could not load reviews right now</h3><p>Refresh in a moment, or submit a review below.</p></div>';
    });
}

tabs.forEach(function(t){
  t.onclick=function(){state.view=t.dataset.view;syncControls();syncUrl();load()};
});
document.querySelectorAll("[data-jump-shame]").forEach(function(el){
  el.onclick=function(){state.view="shame";syncControls();syncUrl();load()};
});
qEl.addEventListener("input",function(){
  state.q=qEl.value.trim();
  clearTimeout(timer);
  timer=setTimeout(function(){syncUrl();load()},220);
});
catEl.addEventListener("change",function(){state.category=catEl.value;syncUrl();load()});
sortEl.addEventListener("change",function(){state.sort=sortEl.value;syncUrl();load()});

// Submission form logic
var form=document.getElementById("brand-form");
var note=document.getElementById("form-note");
var ratingInput=form.querySelector('input[name="rating"]');
var starBtns=form.querySelectorAll("[data-star]");
var anonChk=document.getElementById("f-anon");
var idFields=document.querySelectorAll("[data-id-field]");
var drop=document.getElementById("drop");
var fileInput=document.getElementById("f-files");
var flist=document.getElementById("flist");
var pickedFiles=[];

function setRating(n){
  ratingInput.value=String(n);
  starBtns.forEach(function(b){
    var v=Number(b.dataset.star);
    b.classList.toggle("on",v===n);
    b.setAttribute("aria-pressed",v===n?"true":"false");
  });
}
starBtns.forEach(function(b){b.onclick=function(){setRating(Number(b.dataset.star))}});
setRating(1);

function syncAnon(){
  var hide=anonChk.checked;
  idFields.forEach(function(el){el.hidden=hide});
}
anonChk.addEventListener("change",syncAnon);
syncAnon();

function renderFiles(){
  flist.innerHTML=pickedFiles.map(function(f,idx){
    return '<li><span>'+esc(f.name)+' ('+Math.max(1,Math.round(f.size/1024))+' KB)</span><button type="button" data-rm="'+idx+'">Remove</button></li>';
  }).join("");
  flist.querySelectorAll("[data-rm]").forEach(function(b){
    b.onclick=function(){pickedFiles.splice(Number(b.dataset.rm),1);renderFiles()};
  });
}
function addFiles(list){
  for(var i=0;i<list.length;i++){
    if(pickedFiles.length>=5)break;
    pickedFiles.push(list[i]);
  }
  renderFiles();
}
drop.onclick=function(){fileInput.click()};
fileInput.addEventListener("change",function(){addFiles(fileInput.files);fileInput.value=""});
drop.addEventListener("dragover",function(e){e.preventDefault();drop.classList.add("over")});
drop.addEventListener("dragleave",function(){drop.classList.remove("over")});
drop.addEventListener("drop",function(e){e.preventDefault();drop.classList.remove("over");addFiles(e.dataTransfer.files)});

form.addEventListener("submit",function(e){
  e.preventDefault();
  note.className="note";note.textContent="";
  var fd=new FormData(form);
  fd.delete("files");
  fd.set("anonymous",anonChk.checked?"1":"0");
  fd.set("attestation",document.getElementById("f-att").checked?"1":"0");
  pickedFiles.forEach(function(f){fd.append("files",f)});
  var btn=form.querySelector('button[type="submit"]');
  btn.disabled=true;
  fetch(api+"/v1/brands/reviews",{method:"POST",body:fd})
    .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})})
    .then(function(res){
      if(!res.ok||!res.j.ok)throw new Error((res.j.error&&res.j.error.message)||"Could not submit review.");
      form.reset();pickedFiles=[];renderFiles();setRating(1);syncAnon();
      note.className="note ok";
      note.textContent="Submitted for review. Your documents stay private for verification and your review goes live once approved.";
    })
    .catch(function(err){
      note.className="note err";
      note.textContent=err.message||"Something went wrong. Check your fields and try again.";
    })
    .finally(function(){btn.disabled=false});
});

var copyAgentBtn=document.getElementById("copy-agent");
var schemaLink=document.getElementById("schema-link");
if(schemaLink&&api)schemaLink.href=api+"/v1/brands/schema";
if(copyAgentBtn){
  copyAgentBtn.onclick=function(){
    var ep=(api||"https://api.emera.social")+"/v1/brands/reviews";
    var prompt="Help me submit a creator brand review to Emera's Brand Index ("+ep+").\\n\\n"+
      "1. Fetch the schema at "+(api||"https://api.emera.social")+"/v1/brands/schema\\n"+
      "2. Ask me which company, what happened, rating (1-5), category, deal value, and which local files (PDF contracts, invoices, email screenshots) to attach.\\n"+
      "3. Compute the SHA-256 hash of each attached file, base64-encode it, and show me the draft summary + filenames before sending.\\n"+
      "4. Once I confirm, POST JSON to "+ep+" with attestation: true and evidence: [{ filename, contentType, base64, sha256 }].\\n"+
      "Note: Documents are stored privately for Emera moderators and never published publicly.";
    navigator.clipboard.writeText(prompt).then(function(){
      copyAgentBtn.textContent="Copied agent prompt!";
      setTimeout(function(){copyAgentBtn.textContent="Copy prompt for your AI agent"},2500);
    }).catch(function(){window.prompt("Copy this prompt for your AI agent:",prompt)});
  };
}

syncControls();
load();
})();</script>`;

const FAQS = [
  { q: "How does Emera moderate and verify every review?", a: "100% of submissions are reviewed by a real person on our team. We check uploaded contracts, invoices or screenshots privately, blur or strip any personal details, and verify the claim before anything goes live." },
  { q: "Do you blur personal details and keep documents private?", a: "Yes. Supporting files are hashed (SHA-256) and stored privately for our moderators only. They are never published. We also redact private emails, phone numbers, home addresses and personal names before publishing any review." },
  { q: "Do you contact the company before publishing a Wall of Shame report?", a: "Yes. Before a Wall of Shame report goes live, we send the core claim to the named company so they can respond, correct the record or pay what they owe. Their verified response is published alongside the review." },
  { q: "Can I submit a claim through my AI agent or via API?", a: "Yes. POST JSON (with base64 receipts and optional SHA-256 hashes) or multipart/form-data to /v1/brands/reviews. Use the Copy prompt for your AI agent button in the form above." },
];

function html(github, route) {
  const ld = [
    { "@context": "https://schema.org", "@type": "CollectionPage", name: route.title, url: `${SITE}${route.path}`, description: route.description },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: FAQS.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) },
    { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: brand.name, item: `${SITE}/` }, { "@type": "ListItem", position: 2, name: route.crumb, item: `${SITE}${route.path}` }] },
  ];

  const directorySection = `<section id="directory" aria-labelledby="h-dir">
  <h2 id="h-dir">Crowdsourced creator reviews</h2>
  <p class="sub">Switch between the Wall of Shame (1–2 star warnings) and Wall of Fame (4–5 star fair partners), or search a company before you sign.</p>
  <div class="toolbar">
    <div class="tabs" role="tablist" aria-label="Filter reviews">
      <button type="button" class="tab${route.defaultView === "all" ? " on" : ""}" role="tab" aria-selected="${route.defaultView === "all"}" data-view="all">All reviews</button>
      <button type="button" class="tab shame${route.defaultView === "shame" ? " on" : ""}" role="tab" aria-selected="${route.defaultView === "shame"}" data-view="shame">Wall of Shame</button>
      <button type="button" class="tab fame${route.defaultView === "fame" ? " on" : ""}" role="tab" aria-selected="${route.defaultView === "fame"}" data-view="fame">Wall of Fame</button>
    </div>
    <div class="controls">
      <input id="f-q" type="search" placeholder="Search company or keyword" aria-label="Search company or keyword">
      <select id="f-cat" aria-label="Filter by issue">
        <option value="">All categories</option>
        <option value="unpaid">Unpaid invoice</option>
        <option value="ghosted">Ghosted after delivery</option>
        <option value="rights_grab">Stolen / expanded rights</option>
        <option value="shady_contract">Shady contract</option>
        <option value="late_payment">Late payment</option>
        <option value="scope_creep">Scope creep</option>
        <option value="misleading">Misleading brief</option>
        <option value="great_partner">Great partner</option>
        <option value="other">Other</option>
      </select>
      <select id="f-sort" aria-label="Sort reviews">
        <option value="recent">Most recent</option>
        <option value="worst">Lowest rated</option>
        <option value="reports">Most corroborated</option>
      </select>
    </div>
  </div>
  <div class="chipbar" id="chipbar" hidden></div>
  <div class="cos" id="cos" hidden></div>
  <div class="feed" id="feed"><div class="empty"><h3>Loading reviews...</h3></div></div>
</section>`;

  const submitSection = `<section id="submit" class="submit-box" aria-labelledby="h-sub">
  <div>
    <div class="eyebrow">100% human moderated</div>
    <h2 id="h-sub">Put the deal on record</h2>
    <p>Worked with a company that ripped you off, or one that treated you right? Share the facts with private receipts.</p>
    <ul class="rules">
      <li><strong>100% human reviewed.</strong> Nothing auto-publishes. A real person on the Emera team checks every claim.</li>
      <li><strong>Personal details blurred and redacted.</strong> We strip private emails, phone numbers, addresses and personal identifiers before anything goes live.</li>
      <li><strong>Receipts stay strictly private.</strong> Contracts, invoices and screenshots are hashed (SHA-256) and only seen by moderators for verification.</li>
      <li><strong>Company contacted before publishing.</strong> We send Wall of Shame claims to the named company first so they can respond or fix it before the report goes public.</li>
    </ul>
    <div class="agent-box">
      <strong>Send this to your AI agent instead</strong>
      <p>Let Claude, Codex or your local agent gather the deal details, hash your PDFs/screenshots (SHA-256) and submit directly via API.</p>
      <div class="agent-acts">
        <button type="button" class="ghost" id="copy-agent">Copy prompt for your AI agent</button>
        <a class="ghost" id="schema-link" href="https://api.emera.social/v1/brands/schema" target="_blank" rel="noopener">API schema JSON</a>
      </div>
    </div>
  </div>
  <form class="form" id="brand-form" novalidate>
    <label>Company or agency name<input name="companyName" required maxlength="120" placeholder="Acme Media"></label>
    <label>Company website <small>optional</small><input name="companyDomain" maxlength="120" placeholder="acmemedia.com"></label>
    <div class="wide">
      <label>Rating</label>
      <input type="hidden" name="rating" value="1">
      <div class="stars" style="margin-top:6px">
        <button type="button" class="sbtn shame" data-star="1">1 ★ Shame</button>
        <button type="button" class="sbtn shame" data-star="2">2 ★ Bad</button>
        <button type="button" class="sbtn" data-star="3">3 ★ Mixed</button>
        <button type="button" class="sbtn" data-star="4">4 ★ Good</button>
        <button type="button" class="sbtn" data-star="5">5 ★ Fame</button>
      </div>
    </div>
    <label>Main issue or outcome
      <select name="category" required>
        <option value="unpaid">Unpaid invoice</option>
        <option value="ghosted">Ghosted after delivery</option>
        <option value="rights_grab">Stolen / expanded usage rights</option>
        <option value="shady_contract">Shady contract terms</option>
        <option value="late_payment">Late payment</option>
        <option value="scope_creep">Scope creep</option>
        <option value="misleading">Misleading brief</option>
        <option value="great_partner">Great partner</option>
        <option value="other">Other</option>
      </select>
    </label>
    <label>Deal value (USD) <small>optional</small><input name="dealValueUsd" inputmode="numeric" maxlength="12" placeholder="2500"></label>
    <label class="wide">One-line summary<input name="summary" required maxlength="140" placeholder="Never paid $2,500 invoice after two reels went live"></label>
    <label class="wide">What happened? <small>dates, deliverables, payment terms, communication</small><textarea name="details" required maxlength="4000" placeholder="Share the facts clearly so other creators know what to watch out for."></textarea></label>
    <div class="wide">
      <label>Supporting documents <small>optional, private (PDF, PNG, JPG, WebP, up to 5 files, 10 MB each)</small></label>
      <div class="drop" id="drop" style="margin-top:6px">
        <strong>Click or drop contracts, invoices or screenshots</strong>
        <small>Kept private for Emera moderators. Personal details are blurred before anything goes live.</small>
        <input id="f-files" type="file" name="files" multiple accept="application/pdf,image/png,image/jpeg,image/webp">
      </div>
      <ul class="flist" id="flist"></ul>
    </div>
    <label class="wide">Your email <small>private, never published, used only to verify your report</small><input type="email" name="contactEmail" required maxlength="254" placeholder="you@domain.com"></label>
    <label class="wide chk"><input id="f-anon" type="checkbox" checked><span>Publish anonymously (recommended)</span></label>
    <label data-id-field hidden>Your name <small>public</small><input name="creatorName" maxlength="80" placeholder="Your name"></label>
    <label data-id-field hidden>Your @handle <small>optional, public</small><input name="creatorHandle" maxlength="40" placeholder="@handle"></label>
    <label class="wide chk"><input id="f-att" type="checkbox" required><span>I confirm this reflects my firsthand experience working with this company and is accurate to the best of my knowledge.</span></label>
    <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
    <div class="wide"><button class="pill" type="submit" style="width:100%">Submit for human review</button></div>
    <p class="note" id="form-note" role="status" aria-live="polite"></p>
  </form>
</section>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(route.title)}</title>
<meta name="description" content="${esc(route.description)}">
<link rel="canonical" href="${SITE}${route.path}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(brand.name)}">
<meta property="og:title" content="${esc(route.ogTitle)}">
<meta property="og:description" content="${esc(route.description)}">
<meta property="og:url" content="${SITE}${route.path}">
<meta property="og:image" content="${SITE}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(route.ogTitle)}">
<meta name="twitter:description" content="${esc(route.description)}">
<meta name="twitter:image" content="${SITE}/assets/og.png">
<meta name="color-scheme" content="light dark">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
${themeBoot}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@600;700;800&family=DM+Sans:opsz,wght@9..40,400;9..40,600;9..40,700&display=swap" rel="stylesheet">
<style>${css}
${footerCss}
${funnelCss}</style>
${ld.map((x) => `<script type="application/ld+json">${JSON.stringify(x).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head>
<body>${sprite}<div class="wrap">
<nav class="nav"><a class="mk" href="/" aria-label="${esc(brand.name)}">${mark}${esc(brand.name.toLowerCase())}</a><div class="navr">${starButton(github)}<a class="pill" href="/#join" data-open-signup="nav">Create your account</a></div></nav>
<main data-api="" data-default-view="${esc(route.defaultView)}">
<div class="eyebrow">${esc(route.eyebrow)}</div>
<h1>${esc(route.h1)}</h1>
<p class="lead">${esc(route.lead)}</p>
<div class="cta"><a class="pill" href="${route.submitFirst ? "#submit" : "/report-a-brand/"}">Report a brand</a><a class="ghost shame-btn" href="/wall-of-shame/">Wall of Shame</a><a class="ghost fame-btn" href="/wall-of-fame/">Wall of Fame</a></div>

<div class="stats" aria-label="Index stats">
  <div class="stat"><b id="st-rev">0</b><span>Published reviews</span></div>
  <div class="stat bad"><b id="st-shame">0</b><span>On Wall of Shame</span></div>
  <div class="stat ok"><b id="st-fame">0</b><span>On Wall of Fame</span></div>
  <div class="stat"><b id="st-ver">0</b><span>Verified receipts</span></div>
</div>

<div class="trust" aria-label="Moderation standards">
  <div class="tc"><b>100% human moderated</b><p>A real person on the Emera team reviews every submission. Nothing publishes automatically.</p></div>
  <div class="tc"><b>Personal details blurred</b><p>Private emails, phone numbers, addresses and personal identifiers are redacted before publication.</p></div>
  <div class="tc"><b>Receipts stay private</b><p>Contracts, invoices and screenshots are hashed (SHA-256) and seen only by moderators.</p></div>
  <div class="tc"><b>Company notified first</b><p>We send Wall of Shame claims to the company for a response before making anything public.</p></div>
</div>

${route.submitFirst ? `${submitSection}\n${directorySection}` : `${directorySection}\n${submitSection}`}

<section aria-labelledby="h-faq">
  <h2 id="h-faq">Questions</h2>
  <div class="faqs">
    ${FAQS.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("\n    ")}
  </div>
</section>

<p class="fine">Reviews reflect the firsthand experiences of individual creators and are moderated before publishing. Supporting documents are never shared publicly. Represent a company listed here and want to submit a verified response or correction? Email <a href="mailto:support@emera.social">support@emera.social</a>.</p>
</main>
</div>${footer({ pages, mark, github, year: new Date().getFullYear() })}${funnelHtml({ source: route.path.replace(/\//g, "") || "brands" })}${funnelScript}${script}</body></html>`;
}

export function writeBrands(today, { github }) {
  const sitemap = join(root, "public/sitemap.xml");
  let xml = readFileSync(sitemap, "utf8");
  for (const route of ROUTES) {
    const dir = join(root, "public", route.path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), html(github, route));
    if (!xml.includes(`${SITE}${route.path}<`)) {
      xml = xml.replace("</urlset>", `<url><loc>${SITE}${route.path}</loc><lastmod>${today}</lastmod></url>\n</urlset>`);
    }
  }
  writeFileSync(sitemap, xml);
}
