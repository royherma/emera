import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const R = (p) => resolve(root, p);
const atlas = JSON.parse(readFileSync(R('data/atlas.json'), 'utf8'));
const doc = R('docs/feature-comparison.md');
const old = readFileSync(doc, 'utf8');
const sources = old.slice(old.indexOf('## Sources'));

const { items, platforms, coverage } = atlas.features;
const short = { instagram: 'IG', tiktok: 'TT', youtube: 'YT', pinterest: 'Pin', bluesky: 'Bsky', cara: 'Cara', pixelfed: 'Pxl', vsco: 'VSCO' };
const long = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', pinterest: 'Pinterest', bluesky: 'Bluesky', cara: 'Cara', pixelfed: 'Pixelfed', vsco: 'VSCO' };
const AREAS = ['account', 'profile', 'posting', 'media', 'feed', 'discovery', 'social', 'messaging', 'creator-tools', 'protection', 'money', 'safety', 'platform'];
const TIERS = ['core', 'next', 'later', 'unique'];
const title = (a) => a === 'creator-tools' ? 'Creator tools' : a[0].toUpperCase() + a.slice(1);
const mark = (v) => v === 'yes' ? 'yes' : v === 'partial' ? 'part' : '-';
const who = (f) => {
  const v = platforms.map((p) => f.platforms?.[p]);
  const yes = v.filter((x) => x === 'yes').length, part = v.filter((x) => x === 'partial').length;
  return `${yes} of ${platforms.length}${part ? ` (+${part} part)` : ''}`;
};
const pts = (list) => list.reduce((a, f) => a + (f.status === 'built' ? 1 : f.status === 'partial' ? 0.5 : 0), 0);
const n = (list, s) => list.filter((f) => f.status === s).length;
const missingCode = (f) => [...f.mapped.screens, ...f.mapped.endpoints].filter((x) => !x.ok).map((x) => `\`${x.ref}\``).join(', ');
const date = new Date().toISOString().slice(0, 10);
const core = items.filter((f) => f.tier === 'core');
const cell = (s) => String(s ?? '').replace(/\|/g, '/');

const out = [];
out.push('# Emera feature comparison', '');
out.push(`> Generated ${date} by \`node tools/atlas/comparison.mjs\` from \`data/atlas.json\` (atlas built from \`${atlas.git.sha}\`). Edit \`docs/features.yaml\`, run \`npm run atlas\`, then this script; never edit the status columns by hand.`, '');
out.push(`Source of truth: \`docs/features.yaml\` (${items.length} features). Emera status comes from the code map \`data/atlas.json\` and \`docs/stories.yaml\`, so this page changes when the code does. The Features tab in the atlas reads the same file.`, '');
out.push('Emera is welcome to everyone who makes things, and this list is a map of what people already do every day on the networks they use, plus a few things only Emera does. It is a to-do list for building, not a scorecard against anyone.', '');
out.push('## How to read it', '');
out.push('| Tier | Meaning | Count | Built | Partial | Not built | Coverage |', '| --- | --- | --- | --- | --- | --- | --- |');
const meaning = { core: 'The Pareto 20: the features that cover most daily use and are needed for launch', next: 'Common on the big platforms, built after the core', later: 'Real but lower daily use, or expensive', unique: 'Emera-only twists from the mission (proof of maker, open ranking, and others)' };
for (const t of TIERS) {
  const l = items.filter((f) => f.tier === t);
  out.push(`| ${t} | ${meaning[t]} | ${l.length} | ${n(l, 'built')} | ${n(l, 'partial')} | ${n(l, 'not built')} | ${Math.round((pts(l) / l.length) * 100)}% |`);
}
out.push(`| all | | ${items.length} | ${n(items, 'built')} | ${n(items, 'partial')} | ${n(items, 'not built')} | ${coverage.all}% |`, '');
out.push('Emera status rule, computed from the mapping in the yaml: **built** means every mapped screen and endpoint exists in the atlas. **partial** means a story or some of the code exists but something is missing. **not built** means nothing is mapped. Coverage counts built as 1 and partial as 0.5. Platform marks: yes, part (partly or in some regions or tiers), - (not offered).', '');
out.push('## Pareto core', '');
out.push(`Core coverage for Emera: **${coverage.core}%**.`, '');
out.push(`\`(${n(core, 'built')} built x 1 + ${n(core, 'partial')} partial x 0.5 + ${n(core, 'not built')} not built x 0) / ${core.length} core features = ${pts(core).toFixed(1)} / ${core.length} = ${coverage.core}%\``, '');
out.push('| Feature | Who has it | Emera status | Why core, and our twist |', '| --- | --- | --- | --- |');
for (const f of core) out.push(`| ${cell(f.name)} | ${who(f)} | ${f.status} | ${cell([f.why_core, f.emera?.twist].filter(Boolean).join('. '))} |`);
out.push('');
const gaps = items.filter((f) => f.status !== 'built' && (f.tier === 'core' || f.tier === 'next'))
  .sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || (b.status === 'partial') - (a.status === 'partial') || platforms.filter((p) => b.platforms?.[p] === 'yes').length - platforms.filter((p) => a.platforms?.[p] === 'yes').length);
out.push('## Biggest gaps (core, then next, most common first)', '');
out.push('| # | Feature | Tier | Who has it | Status | What is missing |', '| --- | --- | --- | --- | --- | --- |');
gaps.slice(0, 15).forEach((f, i) => out.push(`| ${i + 1} | ${cell(f.name)} | ${f.tier} | ${who(f)} | ${f.status} | ${f.status === 'partial' ? `Missing: ${missingCode(f) || 'a mapped screen or endpoint'}` : 'Nothing mapped yet'} |`));
out.push('');
out.push('## Full matrix by area', '');
out.push(`Columns: ${platforms.map((p) => long[p] ?? p).join(', ')}, then Emera status.`, '');
for (const a of AREAS) {
  const l = items.filter((f) => f.area === a && f.tier !== 'unique');
  if (!l.length) continue;
  out.push(`### ${title(a)}`, '');
  out.push(`| Feature | Tier | ${platforms.map((p) => short[p] ?? p).join(' | ')} | Emera |`, `| --- | --- | ${platforms.map(() => '---').join(' | ')} | --- |`);
  for (const f of l) out.push(`| ${cell(f.name)} | ${f.tier} | ${platforms.map((p) => mark(f.platforms?.[p])).join(' | ')} | ${f.status} |`);
  out.push('');
}
const uniq = items.filter((f) => f.tier === 'unique');
out.push('## Emera-only twists', '');
out.push('| Feature | Emera status | Twist |', '| --- | --- | --- |');
for (const f of uniq) out.push(`| ${cell(f.name)} | ${f.status} | ${cell(f.emera?.twist)} |`);
out.push('', `Unique features are built toward the mission: ${n(uniq, 'built')} built, ${n(uniq, 'partial')} partial, ${n(uniq, 'not built')} not built.`, '');
const first = items.filter((f) => f.status === 'not built' && f.emera?.help_wanted && f.emera?.effort === 'S');
out.push('## Good first features to build', '');
out.push('Small (effort S), no code yet, and an outside contributor can own them. Pick one, open an issue naming its `id` from `docs/features.yaml`, and read `CONTRIBUTING.md`.', '');
out.push('| Feature id | Tier | Why it matters |', '| --- | --- | --- |');
for (const f of first) out.push(`| \`${f.id}\` | ${f.tier} | ${cell(f.usage)} |`);
out.push('', 'Medium features that are also open to contributors are the rest of the `help_wanted: true` rows in the yaml, `effort: M`.', '');
out.push(sources.trimEnd(), '');
writeFileSync(doc, out.join('\n'));
console.log(`feature-comparison.md: core ${coverage.core}%, all ${coverage.all}%, ${gaps.length} core+next gaps`);
