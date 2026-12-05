// The stable Windows Piper build (2023.11.14-2) rejects phoneme_id_map keys longer than one codepoint,
// which newer voice configs on Hugging Face include (e.g. "aɪ"). That build never produces them, so they are dropped.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = join(dirname(fileURLToPath(import.meta.url)), 'voices');
for (const f of readdirSync(dir).filter(f => f.endsWith('.onnx.json'))) {
  const p = join(dir, f), j = JSON.parse(readFileSync(p, 'utf8'));
  const keys = Object.keys(j.phoneme_id_map || {}), bad = keys.filter(k => [...k].length !== 1);
  if (!bad.length) continue;
  for (const k of bad) delete j.phoneme_id_map[k];
  writeFileSync(p, JSON.stringify(j));
  console.log(`${f}: removed ${bad.length} multi-codepoint phonemes`);
}
