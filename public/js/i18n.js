// App language: the UI is written in English; this layer swaps visible text for the chosen language using a cached server catalog.
// The catalogs in i18n/<lang>.json ship pre-built, so almost every string is swapped before the browser paints (observer callbacks run first).
// A string not in the catalog yet stays hidden (never shown in English) until its batch comes back from the server.
const KEY = 'lucid.lang';
const ATTRS = ['placeholder', 'aria-label', 'title'];
const NO_TR = '.notranslate,[translate="no"]';
const SKIP = `script,style,code,textarea,${NO_TR}`; // text content only: what a guest types is never translated
export const RTL = new Set(['ar', 'ary']);
const BUSY = { fr: 'Traduction…', ar: 'جارٍ الترجمة…', ary: 'كنترجمو…', es: 'Traduciendo…', de: 'Wird übersetzt…', it: 'Traduzione…', pt: 'Traduzindo…', nl: 'Vertalen…', ja: '翻訳中…', zh: '翻译中…' };
export const appLang = () => localStorage.getItem(KEY) || 'en';

let lang = 'en', dict = {}, pending = new Set(), timer = null, inflight = 0;
const origAttr = new WeakMap();  // element -> {attr: English source, wait: {attr: 1} while blanked}
const shownT = new WeakMap();    // text node -> the translation we wrote (so our own writes are ignored)

const want = s => s && s.length <= 400 && /\p{L}/u.test(s) && !/^[\d\s.,:·–\-+%/]+$/.test(s);
const skipped = el => !el || el.closest?.(SKIP);
// Numbers become placeholders, so "1,905 MAD for 2 nights" and "980 MAD for 3 nights" share one catalog entry "{0} MAD for {1} nights".
const template = s => { const n = []; return [s.replace(/\d(?:[\d,.:]*\d)?/g, m => `{${n.push(m) - 1}}`), n]; };
// Returns the translation, or null after queueing the string (or its template) for translation.
function lookup(src) {
  if (dict[src] != null) return dict[src];
  const [t, n] = template(src);
  if (n.length && dict[t] != null) return dict[t].replace(/\{(\d+)\}/g, (m, i) => n[i] ?? m);
  pending.add(n.length ? t : src);
  return null;
}

function trText(node) {
  const el = node.parentElement;
  if (skipped(el)) return;
  if (shownT.get(node) === node.data) return;
  const raw = node.data, src = raw.trim();
  if (!want(src)) return;
  const t = lookup(src);
  if (t == null) { el.setAttribute('data-i18n-wait', ''); return; }
  const out = raw.replace(src, t); shownT.set(node, out); node.data = out;
}
function trAttrs(el) {
  if (!el.closest || el.closest(NO_TR)) return;
  const o = origAttr.get(el) || {};
  for (const a of ATTRS) {
    let v = el.getAttribute(a);
    if (v === '' && o.wait?.[a]) v = o[a]; // we blanked it while its translation loads
    if (!v) continue;
    if (o[a] && o.shown?.[a] === v) continue;
    const src = v.trim(); if (!want(src)) continue;
    o[a] = src;
    const t = lookup(src);
    if (t == null) { (o.wait ||= {})[a] = 1; if (el.getAttribute(a) !== '') el.setAttribute(a, ''); }  // only write when it changes: every write re-triggers the observer
    else { if (o.wait) delete o.wait[a]; (o.shown ||= {})[a] = t; if (t !== v) el.setAttribute(a, t); }
  }
  origAttr.set(el, o);
}
function walk(root) {
  if (root.nodeType === 3) return trText(root);
  if (root.nodeType !== 1) return;
  trAttrs(root);
  if (skipped(root)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeType === 3 ? trText(n) : trAttrs(n);
}
function rewalk() {
  document.querySelectorAll('[data-i18n-wait]').forEach(e => e.removeAttribute('data-i18n-wait'));
  walk(document.body); // re-marks anything still waiting
}
// Every pending string goes out at once, in small parallel batches: 40 strings take ~15 s in one call, ~3.5 s as 8 calls of 5.
function flush() {
  timer = null;
  const all = [...pending]; pending.clear();
  for (let i = 0; i < all.length; i += 8) {
    const batch = all.slice(i, i + 8);
    inflight++; progress();
    fetch(`/api/i18n/${lang}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ strings: batch }) })
      .then(r => r.json()).then(j => { Object.assign(dict, j.strings || {}); batch.forEach(s => { if (!(s in dict)) dict[s] = s; }); })
      .catch(() => batch.forEach(s => { dict[s] = s; }))
      .finally(() => { inflight--; rewalk(); progress(); schedule(); });
  }
}
const schedule = () => { if (pending.size && !timer) timer = setTimeout(flush, 30); };
function progress() {
  let el = document.getElementById('i18n-progress');
  if (!inflight && !pending.size) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'i18n-progress'; el.className = 'i18n-progress notranslate'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = BUSY[lang] || 'Translating…';
}

export async function setAppLang(next, { reload = true } = {}) {
  localStorage.setItem(KEY, next);
  if (reload) location.reload();
}

export async function startI18n() {
  lang = appLang();
  document.documentElement.lang = lang === 'ary' ? 'ar-MA' : lang;
  document.documentElement.dir = RTL.has(lang) ? 'rtl' : 'ltr';
  if (lang === 'en') return;
  try { dict = (await (await fetch(`/api/i18n/${lang}`)).json()).strings || {}; } catch { dict = {}; }
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'characterData') trText(m.target);
      else if (m.type === 'attributes') trAttrs(m.target);
      else m.addedNodes.forEach(walk);
    }
    schedule();
  }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  walk(document.body); schedule();
}
