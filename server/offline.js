// Offline translation (Meta NLLB-200, quantized ONNX via transformers.js) and speech (Piper voices).
// Both run on this machine with no API key. Models live in models/ (see models/download.sh).
import { existsSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODELS = join(dirname(fileURLToPath(import.meta.url)), '..', 'models');
const NLLB_DIR = join(MODELS, 'nllb');
const PIPER = join(MODELS, 'piper', 'piper', 'piper.exe');

/* ---------- translation ---------- */
const NLLB = { en: 'eng_Latn', fr: 'fra_Latn', ar: 'arb_Arab', ary: 'ary_Arab', es: 'spa_Latn', de: 'deu_Latn', it: 'ita_Latn', pt: 'por_Latn', nl: 'nld_Latn', ja: 'jpn_Jpan', zh: 'zho_Hans' };
export const translatorReady = () => existsSync(join(NLLB_DIR, 'onnx', 'decoder_model_merged_quantized.onnx')) && existsSync(join(NLLB_DIR, 'tokenizer.json'));

let pipe = null;
async function translator() {
  if (!pipe) pipe = (async () => {
    const t = await import('@huggingface/transformers');
    t.env.localModelPath = MODELS; t.env.allowRemoteModels = false; t.env.allowLocalModels = true;
    return t.pipeline('translation', 'nllb', { dtype: 'q8' });
  })().catch(e => { pipe = null; throw e; });
  return pipe;
}

// shortcut: keyword/script heuristics for "Detect language"; good enough for travel phrases, upgrade to a language-ID model if needed.
export function detectLang(s) {
  if (/\p{Script=Arabic}/u.test(s)) return /(ديال|بزاف|كاين|واش|فين|شحال|غادي|بغيت|ماشي|دابا|عافاك)/u.test(s) ? 'ary' : 'ar';
  if (/[぀-ヿ]/u.test(s)) return 'ja';
  if (/\p{Script=Han}/u.test(s)) return 'zh';
  const w = ` ${s.toLowerCase()} `;
  const score = {
    fr: /[àâçéèêëîïôûù]| (le|la|les|est|je|vous|pas|une|des|et|merci|où|bonjour) /g,
    es: /[ñ¿¡]| (el|los|las|es|por|favor|gracias|dónde|qué|una|muy|hola) /g,
    de: /[äöüß]| (der|die|das|ist|nicht|und|ich|bitte|danke|wo|ein) /g,
    it: / (il|gli|della|sono|grazie|dove|per|favore|una|buongiorno|che) /g,
    pt: /[ãõ]| (não|obrigad[oa]|onde|uma|você|por|favor|está) /g,
    nl: / (het|een|niet|ik|bedankt|waar|alstublieft|is|de|van) /g,
    en: / (the|is|are|you|please|where|how|thank|my|not|i|a|it|to) /g,
  };
  let best = 'en', n = 0;
  for (const [l, re] of Object.entries(score)) { const c = (w.match(re) || []).length; if (c > n) { best = l; n = c; } }
  return best;
}

// Load the model at startup so the first translation is fast (about 15 s to load on a laptop CPU).
export const warmUp = () => translatorReady() && translateOffline('hello', 'fr', 'en').catch(e => console.error('Offline translator failed to load:', e.message));
let queue = Promise.resolve(); // one translation at a time on the CPU
export function translateOffline(text, to, from = 'auto') {
  const job = queue.then(() => doTranslate(text, to, from));
  queue = job.catch(() => {});
  return job;
}
async function doTranslate(text, to, from) {
  if (!translatorReady() || !NLLB[to]) return null;
  const src = from === 'auto' || !NLLB[from] ? detectLang(text) : from;
  if (src === to) return { text, from: src };
  const t = await translator();
  // NLLB works best sentence by sentence; long input is split so nothing is dropped.
  const parts = String(text).match(/[^.!?؟。\n]+[.!?؟。]*\s*|\n+/gu) || [text];
  const out = [];
  for (const p of parts) {
    if (!p.trim()) { out.push(p); continue; }
    const [r] = await t(p.trim(), { src_lang: NLLB[src], tgt_lang: NLLB[to], max_new_tokens: 256 });
    out.push(r.translation_text + (/\s$/.test(p) ? ' ' : ''));
  }
  return { text: out.join('').trim(), from: src };
}

/* ---------- speech (Piper) ---------- */
export const VOICES = [
  { id: 'en_US-lessac-medium', lang: 'en', label: 'Lessac (English, US)', gender: 'female' },
  { id: 'en_US-ryan-medium', lang: 'en', label: 'Ryan (English, US)', gender: 'male' },
  { id: 'fr_FR-siwis-medium', lang: 'fr', label: 'Siwis (Français)', gender: 'female' },
  { id: 'fr_FR-tom-medium', lang: 'fr', label: 'Tom (Français)', gender: 'male' },
  { id: 'ar_JO-kareem-medium', lang: 'ar', label: 'Kareem (Arabic)', gender: 'male' },
];
const voicePath = id => join(MODELS, 'voices', `${id}.onnx`);
export const speechReady = () => existsSync(PIPER);
export const offlineVoices = () => speechReady() ? VOICES.filter(v => existsSync(voicePath(v.id)) && existsSync(voicePath(v.id) + '.json')) : [];

const cache = new Map(); // small LRU so replaying a phrase is instant
export function synthesize(text, voiceId, speed = 1) {
  const v = offlineVoices().find(x => x.id === voiceId);
  if (!v) return Promise.reject(Object.assign(new Error('That offline voice is not installed.'), { status: 404 }));
  text = String(text).replace(/\s+/g, ' ').trim().slice(0, 800);
  speed = Math.min(2, Math.max(0.5, Number(speed) || 1));
  const key = `${voiceId}|${speed}|${text}`;
  if (cache.has(key)) { const b = cache.get(key); cache.delete(key); cache.set(key, b); return Promise.resolve(b); }
  return new Promise((resolve, reject) => {
    const p = spawn(PIPER, ['--model', voicePath(voiceId), '--output_raw', '--length_scale', String(+(1 / speed).toFixed(2)), '--sentence_silence', '0.25'], { cwd: dirname(PIPER), windowsHide: true });
    const chunks = []; let err = '';
    p.stdout.on('data', d => chunks.push(d));
    p.stderr.on('data', d => { err += d; });
    p.on('error', reject);
    p.on('close', code => {
      if (code !== 0) return reject(new Error('Speech engine failed: ' + err.slice(-200)));
      const rate = JSON.parse(readFileSync(voicePath(voiceId) + '.json', 'utf8')).audio?.sample_rate || 22050;
      const wav = toWav(Buffer.concat(chunks), rate);
      cache.set(key, wav); if (cache.size > 60) cache.delete(cache.keys().next().value);
      resolve(wav);
    });
    p.stdin.end(text + '\n', 'utf8');
  });
}
function toWav(pcm, rate) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24);
  h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}
