import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { screenCss, screens, sprite, usedWork } from "./screens.mjs";
import { pages, writePages } from "./pages.mjs";
import { footer, footerCss, starButton } from "./footer.mjs";
import { funnelCss, funnelHtml, funnelScript } from "./funnel.mjs";
import { tagAll } from "./tag.mjs";
import { writeFund } from "./fund.mjs";
import { writeProtect } from "./protect.mjs";
import { writeTools } from "./tools.mjs";
import { writeBrands } from "./brands.mjs";
import { personaImages, writePersonas } from "./personas.mjs";
import { writeCheck } from "./check.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const brand = JSON.parse(readFileSync(join(root, "../../packages/brand/brand.json"), "utf8"));
const sources = JSON.parse(readFileSync(join(root, "../../brand/content/sources.json"), "utf8"));
const GITHUB_URL = process.env.GITHUB_URL || "https://github.com/royherma/emera";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const licenseName = (i) => (i.license === "BY" ? `CC BY ${i.license_version}` : i.license === "PDM" ? "Public domain" : `${i.license} ${i.license_version}`);
const credits = sources.openverse_items
  .filter((i) => [...usedWork, ...personaImages].includes(i.file.replace(/\.jpg$/, "")))
  .map((i) => {
    const by = i.original_creator ? ` by ${esc(i.original_creator)}` : "";
    return `<li><a href="${esc(i.landing_url)}" rel="noopener">${esc(i.title.replace(/[_\s]{3,}/g, "").slice(0, 70))}</a>${by}, <a href="${esc(i.license_url)}" rel="noopener">${licenseName(i)}</a></li>`;
  })
  .join("");

const vars = {
  name: brand.name,
  tagline: brand.tagline,
  line: brand.line,
  promise: brand.promise,
  domain: brand.domain,
  github: GITHUB_URL,
  sprite,
  screenCss,
  footerCss,
  funnelCss,
  funnelHtml: funnelHtml({ source: "home", barTitle: "Get free representation", barSub: "Free for creators and pros", barBtn: "Get represented", modalBtn: "Get free representation" }),
  funnelScript,
  star: starButton(GITHUB_URL),
  footer: footer({ pages, mark: `<svg viewBox="${readFileSync(join(root, "../../brand/logo/final/mark-lit-symbol.svg"), "utf8").match(/viewBox="([^"]+)"/)[1]}" aria-hidden="true"><use href="#mark"/></svg>`, github: GITHUB_URL, year: new Date().getFullYear() }),
  ld: JSON.stringify([
    { "@context": "https://schema.org", "@type": "Organization", name: brand.name, url: `https://${brand.domain}/`, logo: `https://${brand.domain}/assets/og.png`, description: "Open-source, nonprofit social network for people who make things and people sharing what is happening, with proof of who posted on every post." },
    { "@context": "https://schema.org", "@type": "WebSite", name: brand.name, url: `https://${brand.domain}/` },
  ]).replace(/</g, "\\u003c"),
};

const html = readFileSync(join(root, "src/index.template.html"), "utf8")
  .replace(/\{\{screen:(\w+):(day|night)\}\}/g, (_, n, t) => {
    if (!screens[n]) throw new Error(`unknown screen ${n}`);
    return screens[n](t);
  })
  .replace(/\{\{(\w+)\}\}/g, (_, k) => {
    if (!(k in vars)) throw new Error(`unknown template var ${k}`);
    return vars[k];
  });
writeFileSync(join(root, "public/index.html"), html);
console.log("built public/index.html", html.length, "bytes");
console.log("built", writePages(new Date().toISOString().slice(0, 10), { credits, github: GITHUB_URL }), "sitemap urls");
writeFund(new Date().toISOString().slice(0, 10), { github: GITHUB_URL });
writeProtect(new Date().toISOString().slice(0, 10), { github: GITHUB_URL });
writeTools(new Date().toISOString().slice(0, 10), { github: GITHUB_URL });
writeBrands(new Date().toISOString().slice(0, 10), { github: GITHUB_URL });
writePersonas(new Date().toISOString().slice(0, 10), { github: GITHUB_URL });
writeCheck(new Date().toISOString().slice(0, 10), { github: GITHUB_URL });
const tagged = tagAll(join(root, "public"));
console.log("tagged", tagged.total, "editable texts in", tagged.files, "pages");
