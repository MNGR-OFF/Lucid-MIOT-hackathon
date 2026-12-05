// Shared UI helpers: escaping, API client, icons, formatting, toasts, speech.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

export const store = {
  get guest() { return localStorage.getItem('lucid.guest'); }, set guest(v) { v ? localStorage.setItem('lucid.guest', v) : localStorage.removeItem('lucid.guest'); },
  get staff() { return localStorage.getItem('lucid.staff'); }, set staff(v) { v ? localStorage.setItem('lucid.staff', v) : localStorage.removeItem('lucid.staff'); },
  get stayRef() { return localStorage.getItem('lucid.stayRef'); }, set stayRef(v) { v ? localStorage.setItem('lucid.stayRef', v) : localStorage.removeItem('lucid.stayRef'); },
};

export class ApiError extends Error { constructor(status, body) { super(body?.message || 'Request failed'); this.status = status; this.body = body; } }
export async function api(path, { method = 'GET', body, auth } = {}) {
  const headers = { 'content-type': 'application/json' };
  const tok = auth === 'guest' ? store.guest : auth === 'staff' ? store.staff : null;
  if (tok) headers.authorization = 'Bearer ' + tok;
  let res;
  try { res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined }); }
  catch { throw new ApiError(0, { message: 'You appear to be offline. Check your connection and try again.' }); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}

const P = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bed: '<path d="M3 18V7m0 7h18v4M21 18v-5a3 3 0 0 0-3-3h-7v4"/><circle cx="7" cy="11" r="2"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  plane: '<path d="M10.5 13.5 4 12l-1.5 1.5 6 3 3 6L13 21l-1.5-6.5L16 10l3.5-3.5a2.1 2.1 0 0 0-3-3L13 7 6.5 5.5 5 7l6 3z"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  translate: '<path d="M4 5h9M8.5 3v2M6 5c.5 3 2.5 6 6 7.5M11 5c-.8 3.5-3.5 6.5-7 8"/><path d="m12 21 4-9 4 9M13.5 18h5"/>',
  ear: '<path d="M7 9a5 5 0 0 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 .5"/><path d="M10 9.5a2 2 0 0 1 4 0c0 1.5-2 1.5-2 3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  speaker: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  camera: '<path d="M3 8a2 2 0 0 1 2-2h2l2-2.5h6L17 6h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="4"/>',
  check: '<path d="m4.5 12.5 5 5L20 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  car: '<path d="M5 17h14M3 17v-4l2-5a2 2 0 0 1 1.9-1.3h10.2A2 2 0 0 1 19 8l2 5v4"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/><path d="M3 13h18"/>',
  broom: '<path d="M14 4 9.5 12.5M6 13h7l1 8H4z"/><path d="m7 17 .5 4M10 17v4"/>',
  wrench: '<path d="M14.5 6.5a4 4 0 0 0 5 5L12 19a2.1 2.1 0 0 1-3-3l7.5-7.5a4 4 0 0 1-2-2z"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 14 6 9zM10 19a2 2 0 0 0 4 0"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  megaphone: '<path d="M3 10v4l3 .5L17 19V5L6 9.5zM6 9.5v5M20 10v4"/><path d="m7 14.7 1.2 4.3h2.5l-1.1-3.7"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  coffee: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3"/>',
  utensils: '<path d="M6 3v8a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M8 13v8M17 21V3c-2 1-3 4-3 8h3"/>',
  pool: '<path d="M2 18c2 0 2-1.5 4-1.5S8 18 10 18s2-1.5 4-1.5 2 1.5 4 1.5 2-1.5 4-1.5M8 14V5a2 2 0 0 1 4 0M16 14V5a2 2 0 0 0-4 0M8 8h8M8 11h8"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M9 16a4.5 4.5 0 0 1 6 0"/><circle cx="12" cy="19" r="1"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  phone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  door: '<path d="M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18"/><circle cx="15" cy="12" r="1"/>',
  locate: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="8"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/>',
  turnL: '<path d="M9 14 4 9l5-5"/><path d="M4 9h9a7 7 0 0 1 7 7v4"/>',
  turnR: '<path d="m15 14 5-5-5-5"/><path d="M20 9h-9a7 7 0 0 0-7 7v4"/>',
  up: '<path d="M12 20V4M6 10l6-6 6 6"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h11"/>',
  tasks: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 12 2.5 2.5L16 9"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.5"/>',
  feedback: '<path d="M4 5h16v11H9l-5 4z"/><path d="M9 9.5h6M9 12.5h4"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14-5L4 8M4 4v4h4M4 13a8 8 0 0 0 14 5l2-2M20 20v-4h-4"/>',
  play: '<path d="M7 4v16l13-8z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  snow: '<path d="M12 2v20M4 7l16 10M4 17 20 7"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/>',
  terrace: '<path d="M3 21h18M5 21V11h14v10M3 11l9-6 9 6M9 21v-5h6v5"/>',
  steam: '<path d="M8 4c-1.5 1.5 1.5 3 0 4.5M12 3c-1.5 1.5 1.5 3 0 4.5M16 4c-1.5 1.5 1.5 3 0 4.5"/><path d="M3 12h18v2a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7z"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19 13 11"/>',
  dumbbell: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  croissant: '<path d="M4 15c1-6 5-9 8-9s7 3 8 9c-2 1-4 1-5-1-1 2-5 2-6 0-1 2-3 2-5 1z"/>',
  bag: '<path d="M5 8h14l-1 13H6zM9 8V6a3 3 0 0 1 6 0v2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
};
export const icon = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

export const AMENITY = {
  breakfast: ['Breakfast', 'croissant'], buffet: ['Breakfast buffet', 'utensils'], restaurant: ['Restaurant', 'utensils'], cafe: ['Café', 'coffee'],
  pool: ['Pool', 'pool'], plunge_pool: ['Plunge pool', 'pool'], spa: ['Spa', 'leaf'], hammam: ['Hammam', 'steam'], rooftop: ['Rooftop', 'terrace'], wifi: ['Wi-Fi', 'wifi'],
  air_conditioning: ['Air conditioning', 'snow'], elevator: ['Elevator', 'up'], parking: ['Parking', 'car'], gym: ['Gym', 'dumbbell'],
};
export const dateField = (attrs, value) => `<span class="datef"><input type="date" ${attrs} value="${value || ''}"><span class="dlabel" aria-hidden="true">${value ? fmtDate(value) : 'Add date'}</span></span>`;
document.addEventListener('input', e => { const l = e.target.closest?.('.datef')?.querySelector('.dlabel'); if (l) l.textContent = e.target.value ? fmtDate(e.target.value) : 'Add date'; });
export const amenityLabel = a => AMENITY[a]?.[0] || a.replace(/_/g, ' ');

export const money = (n, c = 'MAD') => `${Math.round(n).toLocaleString('en-US')} ${c}`;
export const fmtDate = (s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => s ? new Date(s.length === 10 ? s + 'T12:00:00' : s).toLocaleDateString('en-GB', opts) : '';
export const fmtTime = s => new Date(s).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const fmtDT = s => new Date(s).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
export const nights = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));

export function toast(text, kind = '') {
  const el = document.createElement('div'); el.className = 'toast ' + kind; el.innerHTML = text;
  $('#toasts').append(el); setTimeout(() => el.remove(), 5200);
}
export function busy(btn, on) { if (!btn) return; btn.classList.toggle('busy', on); btn.disabled = on; btn.setAttribute('aria-busy', on); }
export const errorBox = (e) => `<div class="notice bad" role="alert">${icon('alert')}<div>${esc(e.message || e)}</div></div>`;
export const aiNotice = (mode, err) => mode === 'live' ? '' :
  `<div class="notice warn small" role="note">${icon('alert', 'sm')}<div><b>AI assistant unavailable</b>, so this used ${mode === 'phrasebook' ? 'the offline phrasebook' : 'built-in rules'}${err ? ' (the live agent returned an error)' : ''}.</div></div>`;

/* speech */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = Boolean(SR);
// The AI spark, looping while an agent works. Pass text to show a label beside it.
export const thinking = (text = '') => `<span class="ai-think" role="status">${icon('spark')}${text ? `<span>${esc(text)}</span>` : '<span class="sr-only">Thinking</span>'}</span>`;
export const canSpeak = true; // offline voices play as audio in any browser; browser voices are optional
const hasSS = 'speechSynthesis' in window;
const BCP = { en: 'en-US', fr: 'fr-FR', es: 'es-ES', de: 'de-DE', it: 'it-IT', ar: 'ar-SA', ary: 'ar-MA', ja: 'ja-JP', pt: 'pt-PT', nl: 'nl-NL', zh: 'zh-CN' };
export function listen(lang, { onText, onEnd, continuous = false, interim = false }) {
  if (!SR) return null;
  const r = new SR(); r.lang = BCP[lang] || lang; r.continuous = continuous; r.interimResults = interim;
  r.onresult = ev => { let fin = '', tmp = ''; for (let i = ev.resultIndex; i < ev.results.length; i++) { const t = ev.results[i][0].transcript; ev.results[i].isFinal ? fin += t : tmp += t; } onText(fin, tmp); };
  r.onerror = ev => onEnd?.(ev.error); r.onend = () => onEnd?.();
  try { r.start(); } catch { return null; }
  return r;
}
// Voice per language and accent: exact locale first (ar-MA for Darija), then same language, preferring natural/online voices.
const AR = /\p{Script=Arabic}/u;
let voices = hasSS ? speechSynthesis.getVoices() : [];
if (hasSS) speechSynthesis.addEventListener?.('voiceschanged', () => { voices = speechSynthesis.getVoices(); });
const ACCENT = { ary: ['ar-MA', 'ar-DZ', 'ar-TN', 'ar'], ar: ['ar-SA', 'ar-EG', 'ar-AE', 'ar'], fr: ['fr-FR', 'fr-CA', 'fr'], en: ['en-US', 'en-GB', 'en'] };
export function pickVoice(lang) {
  const want = ACCENT[lang] || [BCP[lang] || lang, (BCP[lang] || lang).slice(0, 2)];
  const score = v => /natural|online|neural|premium|enhanced/i.test(v.name) ? 1 : 0;
  for (const tag of want) {
    const t = tag.toLowerCase();
    const hits = voices.filter(v => { const l = (v.lang || '').toLowerCase().replace('_', '-'); return t.length === 2 ? l.startsWith(t) : l === t; });
    if (hits.length) return hits.sort((a, b) => score(b) - score(a))[0];
  }
  return null;
}
// Split into script runs so Arabic-script words go to an Arabic voice and Latin words to the target-language voice.
export function speechParts(text, lang) {
  const runs = [];
  // "Afak dir l-compteur (عافاك دير الكونتور)": the Latin words before the bracketed Arabic are a transliteration, so they are not read
  // by the target-language voice. shortcut: the transliteration is taken to start after the last sentence mark; fine for phrasebook/agent output.
  text = text.replace(/(^|[.:!?;—–"“«]\s*)[^.:!?;—–"“«()\p{Script=Arabic}]+\(\s*(?=\p{Script=Arabic})/gu, '$1');
  for (const m of text.matchAll(/\p{Script=Arabic}[\p{Script=Arabic}\s\d.,!?-]*|[^\p{Script=Arabic}]+/gu)) {
    const s = m[0].replace(/[()«»"“”]/g, ' ').trim(); if (!/[\p{L}\p{N}]/u.test(s)) continue;
    runs.push({ text: s, lang: AR.test(s) ? (lang === 'ar' ? 'ar' : 'ary') : lang });
  }
  // Arabic/Darija output written as "transliteration (Arabic script)": read only the Arabic script, with the Arabic voice.
  if ((lang === 'ar' || lang === 'ary') && runs.some(r => AR.test(r.text))) return runs.filter(r => AR.test(r.text));
  return runs;
}
/* Voice settings: per language "auto" | "offline:<piper id>" | "browser:<voice name>", plus speed and volume. */
const VKEY = 'lucid.voice';
export const voicePrefs = () => { try { return { speed: 1, volume: 1, by: {}, ...JSON.parse(localStorage.getItem(VKEY) || '{}') }; } catch { return { speed: 1, volume: 1, by: {} }; } };
export const saveVoicePrefs = p => localStorage.setItem(VKEY, JSON.stringify(p));
let offlineP = null;
export const offlineVoices = () => (offlineP ||= fetch('/api/speech/voices').then(r => r.json()).then(j => j.offline || []).catch(() => []));
export const browserVoices = () => { if (!voices.length && hasSS) voices = speechSynthesis.getVoices(); return voices; };
const offlineFor = (list, lang) => list.filter(v => v.lang === (lang === 'ary' ? 'ar' : lang));
const browserFor = lang => browserVoices().filter(v => { const l = (v.lang || '').toLowerCase(); return (ACCENT[lang] || [BCP[lang] || lang]).some(t => l.startsWith(t.toLowerCase().slice(0, 2))) && (lang !== 'ary' && lang !== 'ar' || l.startsWith('ar')); });
export const voiceChoices = async lang => ({ offline: offlineFor(await offlineVoices(), lang), browser: browserFor(lang) });

// Resolve who reads a language: the user's choice if still available, else the best match for the accent.
export async function resolveVoice(lang, prefs = voicePrefs()) {
  const list = await offlineVoices(); const want = prefs.by?.[lang] || 'auto';
  if (want.startsWith('offline:')) { const v = list.find(x => x.id === want.slice(8)); if (v) return { kind: 'offline', id: v.id, label: v.label + ' · offline' }; }
  if (want.startsWith('browser:')) { const v = browserVoices().find(x => x.name === want.slice(8)); if (v) return { kind: 'browser', voice: v, label: v.name }; }
  const moroccan = lang === 'ary' && browserVoices().find(v => /^ar-MA/i.test(v.lang)); // a real Moroccan accent beats the Jordanian offline voice
  if (moroccan) return { kind: 'browser', voice: moroccan, label: moroccan.name };
  const off = offlineFor(list, lang)[0]; if (off) return { kind: 'offline', id: off.id, label: off.label + ' · offline' };
  const v = pickVoice(lang); return v ? { kind: 'browser', voice: v, label: v.name } : null;
}

let current = { stopped: true };
export function stopSpeaking() { current.stopped = true; current.audio?.pause(); if (hasSS) speechSynthesis.cancel(); }
async function playOffline(text, id, prefs, me) {
  const r = await fetch('/api/speech', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, voice: id, speed: prefs.speed }) });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Speech failed');
  if (me.stopped) return;
  const url = URL.createObjectURL(await r.blob()); const a = new Audio(url); a.volume = prefs.volume; me.audio = a;
  await new Promise(res => { a.onended = a.onerror = res; a.play().catch(res); }); URL.revokeObjectURL(url);
}
function playBrowser(text, voice, prefs) {
  return new Promise(res => { const u = new SpeechSynthesisUtterance(text); u.voice = voice; u.lang = voice.lang; u.rate = prefs.speed; u.volume = prefs.volume; u.onend = u.onerror = res; speechSynthesis.speak(u); });
}
// Reads text aloud part by part, each part with the voice for its language; never with the wrong language's voice.
export async function speak(text, lang, { prefs = voicePrefs(), quiet = false } = {}) {
  if (!text) return [];
  stopSpeaking(); const me = current = { stopped: false };
  const used = [], missing = new Set();
  for (const part of speechParts(String(text), lang)) {
    if (me.stopped) break;
    const v = await resolveVoice(part.lang, prefs);
    if (!v) { missing.add(part.lang); continue; }
    used.push(v.label);
    try { v.kind === 'offline' ? await playOffline(part.text, v.id, prefs, me) : await playBrowser(part.text, v.voice, prefs); }
    catch (e) { if (!quiet) toast(esc(e.message), 'warn'); }
  }
  if (missing.size && !quiet) toast(`No ${[...missing].map(l => ({ ary: 'Moroccan Arabic', ar: 'Arabic' })[l] || (LANGS.find(([c]) => c === l)?.[1] ?? l)).join(', ')} voice is available, so that part was not read aloud. See Guide → Voices.`, 'warn');
  return [...new Set(used)];
}

export const LANGS = [['en', 'English'], ['fr', 'Français'], ['ar', 'العربية (Arabic)'], ['ary', 'Darija (Moroccan Arabic)'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['nl', 'Nederlands'], ['ja', '日本語'], ['zh', '中文']];
export const STATUS = {
  en: { new: 'Received', acknowledged: 'Acknowledged', in_progress: 'In progress', resolved: 'Resolved' },
  fr: { new: 'Reçue', acknowledged: 'Prise en compte', in_progress: 'En cours', resolved: 'Résolue' },
  es: { new: 'Recibida', acknowledged: 'Confirmada', in_progress: 'En curso', resolved: 'Resuelta' },
  de: { new: 'Eingegangen', acknowledged: 'Bestätigt', in_progress: 'In Bearbeitung', resolved: 'Erledigt' },
  it: { new: 'Ricevuta', acknowledged: 'Presa in carico', in_progress: 'In corso', resolved: 'Risolta' },
  ar: { new: 'تم الاستلام', acknowledged: 'تم التأكيد', in_progress: 'قيد التنفيذ', resolved: 'تم الحل' },
};
export const ORDER = ['new', 'acknowledged', 'in_progress', 'resolved'];
// Signature: the stay thread. Same component on the guest and staff side.
export function thread(status, lang = 'en') {
  const L = STATUS[lang] || STATUS.en, i = ORDER.indexOf(status);
  const pct = i <= 0 ? 0 : (i / 3) * 75;
  return `<ol class="thread" aria-label="Request status: ${esc(L[status])}"><span class="fill" style="width:${pct}%"></span>${ORDER.map((s, k) =>
    `<li class="${k < i || (k === i && s === 'resolved') ? 'done' : ''} ${k === i && s !== 'resolved' ? 'now' : ''} ${s === 'resolved' && i === 3 ? 'final' : ''}" ${k === i ? 'aria-current="step"' : ''}><i>${k < i || (k === 3 && i === 3) ? icon('check') : ''}</i>${esc(L[s])}</li>`).join('')}</ol>`;
}
