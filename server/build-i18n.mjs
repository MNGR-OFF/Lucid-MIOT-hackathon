// Pre-builds the app-language catalogs (i18n/<lang>.json) so travelers see their language instantly, with no live translation wait.
// Collects interface strings from the front-end source and demo data from the running server, then asks that server
// to translate whatever each catalog is missing (it saves the files itself, so its in-memory cache stays in step).
// Usage: start the server (npm start), then `npm run i18n` [lang ...]. Re-run after adding UI text.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.LUCID_URL || 'http://localhost:3000';
const ROOT = join(import.meta.dirname, '..');
const LANGS = process.argv.slice(2).length ? process.argv.slice(2) : ['fr', 'ar', 'ary', 'es', 'de', 'it', 'pt', 'nl', 'ja', 'zh'];
const get = async p => { const r = await fetch(BASE + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r.json(); };

const strings = new Set();
const add = s => {
  s = String(s).replace(/\s+/g, ' ').trim();
  if (s.length < 2 || s.length > 400 || !/\p{L}/u.test(s)) return;
  if (/[=;<>`]|\{(?!\d\})|(?<!\{\d)\}|=>|\$\(|\.js\b|^#|^https?:|^[a-z0-9_.-]+$|^[\d\s.,:·–\-+%/]+$/.test(s)) return; // code, ids, urls, numbers
  strings.add(s);
  const t = s.replace(/\d(?:[\d,.:]*\d)?/g, (() => { let i = 0; return () => `{${i++}}`; })()); // same templating as public/js/i18n.js
  if (t !== s) strings.add(t);
};

// 1. Front-end source: text between tags, translatable attributes, and quoted labels. The staff workspace is French already.
for (const f of readdirSync(join(ROOT, 'public/js')).filter(f => f.endsWith('.js') && f !== 'staff.js')) {
  const src = readFileSync(join(ROOT, 'public/js', f), 'utf8');
  for (const m of src.matchAll(/>([^<>`$]{2,})(?=<|\$\{)/g)) add(m[1]);
  for (const m of src.matchAll(/\}([^<>`${}]{2,})</g)) add(m[1]);
  for (const m of src.matchAll(/(?:placeholder|aria-label|title)="([^"$]+)"/g)) add(m[1]);
  for (const m of src.matchAll(/'([A-Z][^'\\]{1,200})'/g)) add(m[1]);
  for (const m of src.matchAll(/`([A-Z][^`$<>]{1,200})`/g)) add(m[1]);
}
// Strings the existing catalogs already know (collected from real page views).
for (const f of readdirSync(join(ROOT, 'i18n')).filter(f => f.endsWith('.json'))) Object.keys(JSON.parse(readFileSync(join(ROOT, 'i18n', f), 'utf8'))).forEach(add);

// 2. Demo data the pages show: properties, rooms, amenities, places, menus, guide.
const walkData = (v, k = '') => {
  if (typeof v === 'string') { if (!/^(id|url|image|img|photo|lat|lng|email|phone|ref|.*_id|token|code)$/.test(k)) add(v); }
  else if (Array.isArray(v)) v.forEach(x => walkData(x, k));
  else if (v && typeof v === 'object') for (const [kk, x] of Object.entries(v)) walkData(x, kk);
};
const cfg = await get('/api/config');
const day = d => new Date(Date.parse(cfg.today) + d * 864e5).toISOString().slice(0, 10);
const found = await get(`/api/search?check_in=${day(7)}&check_out=${day(9)}&guests=2`);
walkData(found);
for (const p of found.results || []) walkData(await get(`/api/properties/${p.id}?check_in=${day(7)}&check_out=${day(9)}&guests=2`));
walkData(await get('/api/explore'));
walkData(await get('/api/guide/places'));
walkData(cfg);

const all = [...strings];
console.log(`${all.length} source strings`);

// 3. Translate what each language is missing: 60 strings per request, 6 requests in flight.
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) await fn(items[i++]); })); }
for (const lang of LANGS) {
  const have = (await get(`/api/i18n/${lang}`)).strings || {};
  const missing = all.filter(s => !(s in have));
  const chunks = []; for (let i = 0; i < missing.length; i += 60) chunks.push(missing.slice(i, i + 60));
  let done = 0; const t0 = Date.now();
  await pool(chunks, 6, async c => {
    const r = await fetch(`${BASE}/api/i18n/${lang}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ strings: c }) });
    if (r.ok) done += Object.keys((await r.json()).strings || {}).length;
  });
  console.log(`${lang}: ${missing.length} missing, ${done} translated in ${Math.round((Date.now() - t0) / 1000)} s`);
}
