const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const funnelCss = `.em-inline{margin:24px 0 8px;padding:20px clamp(18px,3vw,26px);border-radius:22px;background:linear-gradient(135deg,color-mix(in srgb,var(--sun2) 18%,var(--card)),color-mix(in srgb,var(--sun) 10%,var(--card)));border:1px solid color-mix(in srgb,var(--sun) 34%,var(--line));display:grid;gap:12px}
.em-inline-h{font:700 clamp(1.12rem,2.2vw,1.35rem)/1.2 var(--disp);letter-spacing:-.03em;color:var(--ink)}
.em-inline-p{color:var(--ink2);font-size:.96rem;margin-top:2px}
.em-inline .em-f{display:flex;gap:8px;padding:5px;border-radius:999px;background:var(--bg);border:1px solid var(--line);max-width:520px}
.em-inline .em-f:focus-within{border-color:var(--sun);box-shadow:0 0 0 3px rgba(255,138,43,.2)}
.em-inline .em-f input[type=email]{flex:1;min-width:0;border:0;background:transparent;padding:10px 14px;font:inherit;font-size:.98rem;color:var(--ink);outline:none}
.em-inline .em-f button{border:0;border-radius:999px;padding:11px 20px;font:700 .95rem var(--body);background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;cursor:pointer;white-space:nowrap}
.em-inline .em-f button:disabled{opacity:.6;cursor:wait}
.em-inline .note{margin-top:0;padding-left:6px;font-size:.88rem;min-height:0}
.em-inline .note:empty{display:none}
@media (max-width:560px){.em-inline .em-f{flex-direction:column;border-radius:18px;padding:6px}.em-inline .em-f button{width:100%}}
.em-bar{position:fixed;left:0;right:0;bottom:0;z-index:80;display:none;align-items:center;gap:10px;padding:10px 14px max(10px,env(safe-area-inset-bottom));background:color-mix(in srgb,var(--card) 94%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid var(--line);box-shadow:0 -12px 32px -18px rgba(30,15,0,.35);transform:translateY(110%);transition:transform .25s cubic-bezier(.2,.8,.2,1)}
.em-bar.on{transform:none}
.em-bar-t{flex:1;min-width:0;font-size:.88rem;line-height:1.25;color:var(--ink)}
.em-bar-t b{display:block;font:700 .92rem/1.2 var(--disp);letter-spacing:-.02em}
.em-bar-t span{color:var(--ink2);font-size:.8rem}
.em-bar-go{flex:none;border:0;border-radius:999px;padding:10px 16px;font:700 .88rem var(--body);background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;cursor:pointer;white-space:nowrap}
.em-bar-x{flex:none;width:30px;height:30px;border:0;border-radius:50%;background:transparent;color:var(--ink3);font:600 1.2rem/1 var(--body);cursor:pointer;display:grid;place-items:center}
@media (max-width:768px){.em-bar{display:flex}}
.em-mbg{position:fixed;inset:0;z-index:90;display:grid;place-items:center;padding:16px;background:rgba(12,10,9,.62);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.em-mbg[hidden]{display:none!important}
.em-m{position:relative;width:100%;max-width:460px;padding:28px 24px 24px;border-radius:26px;background:var(--card);color:var(--ink);border:1px solid var(--line);box-shadow:0 36px 80px -24px rgba(0,0,0,.55)}
.em-mx{position:absolute;top:14px;right:14px;width:34px;height:34px;border:1px solid var(--line);border-radius:50%;background:var(--bg);color:var(--ink2);font:600 1.2rem/1 var(--body);cursor:pointer;display:grid;place-items:center}
.em-m .em-ey{font:700 .72rem var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--sunink)}
.em-m h2{margin:8px 0 0;font:800 clamp(1.45rem,4vw,1.9rem)/1.08 var(--disp);letter-spacing:-.04em;color:var(--ink)}
.em-m .em-mp{margin-top:8px;color:var(--ink2);font-size:.98rem}
.em-m .em-mf{display:grid;gap:10px;margin-top:18px}
.em-m .em-mf input[type=email]{width:100%;border:1px solid var(--line);border-radius:14px;background:var(--bg);padding:14px 16px;font:inherit;font-size:1rem;color:var(--ink);outline:none}
.em-m .em-mf input[type=email]:focus{border-color:var(--sun);box-shadow:0 0 0 3px rgba(255,138,43,.2)}
.em-m .em-mf button{width:100%;border:0;border-radius:999px;padding:14px 20px;font:700 1rem var(--body);background:linear-gradient(180deg,var(--sun2),var(--sun));color:#2a1406;cursor:pointer}
.em-m .em-mf button:disabled{opacity:.6;cursor:wait}
.em-m .note{margin-top:8px;padding-left:2px;font-size:.9rem;min-height:0}
.em-m .note:empty{display:none}
.em-m .em-fine{margin-top:10px;font-size:.82rem;color:var(--ink3)}`;

export function inlineCta({ source, h, p, button = "Get free representation", next = "" } = {}) {
  return `<aside class="em-inline" aria-label="Get free representation on Emera">
<div><div class="em-inline-h">${esc(h || "Get free representation")}</div><p class="em-inline-p">${esc(p || "Free for creators, creatives and pros. We spot copies and file takedowns as your agent.")}</p></div>
<form class="em-f" data-signup data-placement="inline" data-source="${esc(source || "inline")}"${next ? ` data-next="${esc(next)}"` : ""} novalidate>
<input type="email" name="email" placeholder="you@email.com" autocomplete="email" aria-label="Email address" required>
<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button type="submit">${esc(button)}</button>
</form>
<p class="note" data-note role="status" aria-live="polite"></p>
</aside>`;
}

export function funnelHtml({ source = "site", barTitle = "Get free representation", barSub = "Free for creators. No card", barBtn = "Get started", modalTitle = "Get free representation", modalSub = "Enter your email once. We send a sign-in link straight to your inbox.", modalBtn = "Get free representation", next = "" } = {}) {
  return `<div class="em-bar" data-em-bar role="region" aria-label="Quick sign-up">
<div class="em-bar-t"><b>${esc(barTitle)}</b><span>${esc(barSub)}</span></div>
<button class="em-bar-go" type="button" data-open-signup="sticky"${next ? ` data-next="${esc(next)}"` : ""}>${esc(barBtn)}</button>
<button class="em-bar-x" type="button" data-em-bar-x aria-label="Dismiss">&times;</button>
</div>
<div class="em-mbg" data-em-modal hidden role="dialog" aria-modal="true" aria-labelledby="em-mh">
<div class="em-m">
<button class="em-mx" type="button" data-em-mx aria-label="Close">&times;</button>
<div class="em-ey">Emera</div>
<h2 id="em-mh">${esc(modalTitle)}</h2>
<p class="em-mp">${esc(modalSub)}</p>
<form class="em-mf" data-signup data-placement="modal" data-source="${esc(source)}"${next ? ` data-next="${esc(next)}"` : ""} novalidate>
<input type="email" name="email" placeholder="you@email.com" autocomplete="email" aria-label="Email address" required>
<input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
<button type="submit">${esc(modalBtn)}</button>
</form>
<p class="note" data-note role="status" aria-live="polite"></p>
<p class="em-fine">Free forever for 10 posts. Open source, no ads, no card needed.</p>
</div>
</div>`;
}

export const funnelScript = `<script defer src="https://tg-events.techguyver1337.workers.dev/b.js?p=emera"></script><script>(function(){
var EMAIL=/^[^\\s@]+@[^\\s@.]+(\\.[^\\s@.]+)+$/;
var q=new URLSearchParams(location.search);
var pageSource=q.get("utm_source")||q.get("ref")||"site";
var defaultNext=/^protect/.test(q.get("ref")||"")||q.get("plan")||location.pathname.indexOf("/protect")===0?"/protect":"";
function track(placement,action){
  try{
    var d=JSON.stringify({path:location.pathname,placement:placement,action:action});
    if(navigator.sendBeacon)navigator.sendBeacon("/api/event",new Blob([d],{type:"application/json"}));
    else fetch("/api/event",{method:"POST",headers:{"content-type":"application/json"},body:d,keepalive:true}).catch(function(){});
  }catch(e){}
}
var modal=document.querySelector("[data-em-modal]");
var mForm=modal&&modal.querySelector("[data-signup]");
var bar=document.querySelector("[data-em-bar]");
var dismissed=false,signedUp=false,exitShown=false,loadedAt=Date.now(),lastTrigger="modal";
try{dismissed=sessionStorage.getItem("em_cta_dismissed")==="1";signedUp=sessionStorage.getItem("em_signed_up")==="1"}catch(e){}
function openModal(placement,nextOverride){
  if(!modal||!mForm)return;
  lastTrigger=placement||"modal";
  mForm.setAttribute("data-placement",lastTrigger==="exit"?"exit":lastTrigger==="sticky"?"sticky":"modal");
  if(nextOverride)mForm.setAttribute("data-next",nextOverride);
  modal.hidden=false;
  track(lastTrigger,"modal_open");
  setTimeout(function(){var i=mForm.querySelector("input[type=email]");if(i)i.focus()},30);
}
function closeModal(record){
  if(!modal||modal.hidden)return;
  modal.hidden=true;
  if(record){dismissed=true;try{sessionStorage.setItem("em_cta_dismissed","1")}catch(e){}track(lastTrigger,"dismiss")}
}
document.addEventListener("click",function(e){
  var t=e.target.closest("[data-open-signup]");
  if(t){
    e.preventDefault();
    var p=t.getAttribute("data-open-signup")||"nav";
    track(p,"click");
    openModal(p,t.getAttribute("data-next")||"");
    return;
  }
  var c=e.target.closest("[data-cta]");
  if(c)track(c.getAttribute("data-cta")||"nav","click");
});
if(modal){
  modal.addEventListener("click",function(e){if(e.target===modal||e.target.closest("[data-em-mx]"))closeModal(true)});
  document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!modal.hidden)closeModal(true)});
}
if(bar){
  var bx=bar.querySelector("[data-em-bar-x]");
  if(bx)bx.addEventListener("click",function(){
    dismissed=true;bar.classList.remove("on");
    try{sessionStorage.setItem("em_cta_dismissed","1")}catch(e){}
    track("sticky","dismiss");
  });
  var visibleForms=0;
  var inlineForms=[].slice.call(document.querySelectorAll("[data-signup]")).filter(function(f){return !modal||!modal.contains(f)});
  function syncBar(){
    if(dismissed||signedUp||visibleForms>0||window.scrollY<220){bar.classList.remove("on");return}
    bar.classList.add("on");
  }
  if("IntersectionObserver" in window&&inlineForms.length){
    var io=new IntersectionObserver(function(es){
      es.forEach(function(en){en.target.__emVis=en.isIntersecting});
      visibleForms=inlineForms.filter(function(f){return f.__emVis}).length;
      syncBar();
    },{threshold:.15});
    inlineForms.forEach(function(f){io.observe(f)});
  }
  window.addEventListener("scroll",syncBar,{passive:true});
  syncBar();
}
if(modal&&!dismissed&&!signedUp&&window.matchMedia&&window.matchMedia("(pointer: fine)").matches){
  document.addEventListener("mouseout",function(e){
    if(exitShown||dismissed||signedUp||!modal.hidden)return;
    if(e.clientY>4||e.relatedTarget)return;
    if(Date.now()-loadedAt<8000)return;
    var active=document.activeElement;
    if(active&&(active.tagName==="INPUT"||active.tagName==="TEXTAREA"))return;
    exitShown=true;
    openModal("exit","");
  });
}
document.querySelectorAll("[data-signup]").forEach(function(form){
  var note=form.parentElement.querySelector("[data-note]");
  var btn=form.querySelector("button[type=submit],button");
  form.addEventListener("submit",function(e){
    e.preventDefault();
    var em=form.email.value.trim();
    if(note){note.className="note";note.textContent=""}
    if(!EMAIL.test(em)){
      if(note){note.textContent="That email does not look right. Check it and try again.";note.classList.add("err")}
      form.email.focus();
      return;
    }
    var placement=form.getAttribute("data-placement")||"bottom";
    var src=form.getAttribute("data-source")||pageSource;
    var nextPath=form.getAttribute("data-next")||defaultNext;
    if(btn)btn.disabled=true;
    track(placement,"submit");
    fetch("/api/early",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:em,website:form.website?form.website.value:"",source:src,placement:placement,path:location.pathname,referrer:document.referrer||null})})
      .then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})})
      .then(function(x){
        if(x.ok&&x.j.ok){
          signedUp=true;try{sessionStorage.setItem("em_signed_up","1")}catch(e){}
          try{if(window.tgTrack)window.tgTrack("signup",{email:em})}catch(e){}
          if(note){note.textContent="Opening Emera...";note.classList.add("ok")}
          location.href="/sign-in?email="+encodeURIComponent(em)+(nextPath?"&next="+encodeURIComponent(nextPath):"");
        }else{
          if(note){note.textContent=(x.j&&x.j.error==="invalid_email")?"That email does not look right. Check it and try again.":"Something went wrong on our side. Try again in a moment.";note.classList.add("err")}
          if(btn)btn.disabled=false;
        }
      })
      .catch(function(){
        if(note){note.textContent="Something went wrong on our side. Try again in a moment.";note.classList.add("err")}
        if(btn)btn.disabled=false;
      });
  });
});
})()</script>`;
