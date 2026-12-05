// App-language catalog: English UI strings are translated once (OpenAI agent if a key is set, otherwise offline NLLB-200)
// and cached in i18n/<lang>.json, so later page views are instant and work offline.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { translateBatchLive } from './agent.js';
import { translateOffline, translatorReady } from './offline.js';
import { db } from './db.js';
import { POIS } from './explore.js';

export const UI_LANGS = ['en', 'fr', 'ar', 'ary', 'es', 'de', 'it', 'pt', 'nl', 'ja', 'zh'];
const DIR = join(import.meta.dirname, '..', 'i18n');
const cache = new Map();
const file = lang => join(DIR, `${lang}.json`);

export function catalog(lang) {
  if (!cache.has(lang)) cache.set(lang, existsSync(file(lang)) ? JSON.parse(readFileSync(file(lang), 'utf8')) : {});
  return cache.get(lang);
}
const save = lang => { mkdirSync(DIR, { recursive: true }); writeFileSync(file(lang), JSON.stringify(catalog(lang), null, 1)); };

// Proper names stay as they are (hotels, places, the product).
const names = () => new Set(['Lucid', 'Marrakech', 'MAD', 'Darija', 'OpenStreetMap', ...POIS.map(p => p.name), ...db.prepare('SELECT name FROM properties').all().map(r => r.name)]);

export function translateUi(lang, strings) {
  if (!UI_LANGS.includes(lang) || lang === 'en') return Promise.resolve({});
  const want = [...new Set((Array.isArray(strings) ? strings : []).map(s => String(s).trim()).filter(s => s && s.length <= 400 && /\p{L}/u.test(s)))].slice(0, 60);
  const run = async () => {
    const cat = catalog(lang), keep = names(), out = {};
    const missing = want.filter(s => !(s in cat));
    for (const s of missing.filter(s => keep.has(s))) cat[s] = s;
    const todo = missing.filter(s => !keep.has(s));
    if (todo.length) {
      const live = await translateBatchLive(todo, lang);
      for (let i = 0; i < todo.length; i++) {
        let t = live?.[i];
        if (!t && translatorReady()) { try { t = (await translateOffline(todo[i], lang, 'en'))?.text; } catch (e) { console.error('[i18n]', e.message); } }
        if (t) cat[todo[i]] = t;
      }
      save(lang);
    }
    for (const s of want) if (s in cat) out[s] = cat[s];
    return out;
  };
  return run();  // batches run in parallel; the catalog file is written synchronously, so writes never interleave
}
