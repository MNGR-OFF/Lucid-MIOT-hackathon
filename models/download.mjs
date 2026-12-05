// Downloads the offline translator (NLLB-200) and Piper voices into models/. Re-runnable: finished files are skipped.
import { createWriteStream, existsSync, mkdirSync, renameSync, statSync } from 'node:fs';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const H = 'https://huggingface.co';
const N = `${H}/Xenova/nllb-200-distilled-600M/resolve/main`;
const V = `${H}/rhasspy/piper-voices/resolve/main`;
const VOICES = ['en/en_US/lessac/medium/en_US-lessac-medium', 'en/en_US/ryan/medium/en_US-ryan-medium', 'fr/fr_FR/siwis/medium/fr_FR-siwis-medium', 'fr/fr_FR/tom/medium/fr_FR-tom-medium', 'ar/ar_JO/kareem/medium/ar_JO-kareem-medium'];
const FILES = [
  ...['config.json', 'generation_config.json', 'tokenizer.json', 'tokenizer_config.json', 'special_tokens_map.json'].map(f => [`${N}/${f}`, `nllb/${f}`]),
  [`${N}/onnx/encoder_model_quantized.onnx`, 'nllb/onnx/encoder_model_quantized.onnx'],
  [`${N}/onnx/decoder_model_merged_quantized.onnx`, 'nllb/onnx/decoder_model_merged_quantized.onnx'],
  ...VOICES.flatMap(p => { const n = p.split('/').pop(); return [[`${V}/${p}.onnx`, `voices/${n}.onnx`], [`${V}/${p}.onnx.json`, `voices/${n}.onnx.json`]]; }),
  ['https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_windows_amd64.zip', 'piper/piper.zip'],
];

async function get(url, rel) {
  const out = join(ROOT, rel);
  if (existsSync(out) && statSync(out).size > 0) return console.log(`  have ${rel}`);
  mkdirSync(dirname(out), { recursive: true });
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const total = Number(res.headers.get('content-length')) || 0; let done = 0, shown = -1;
      const body = Readable.fromWeb(res.body);
      body.on('data', c => { done += c.length; const p = total ? Math.floor(done / total * 100) : 0; if (p !== shown && p % 10 === 0) { shown = p; process.stdout.write(`\r  get  ${rel} ${total ? p + '%' : (done / 1e6).toFixed(0) + ' MB'}   `); } });
      await pipeline(body, createWriteStream(out + '.part'));
      renameSync(out + '.part', out); process.stdout.write('\n'); return;
    } catch (e) {
      if (attempt >= 3) throw new Error(`Could not download ${rel}: ${e.message}`);
      console.log(`\n  retry ${rel} (${e.message})`);
    }
  }
}

console.log('Downloading offline translator and voices (about 1.3 GB the first time)...');
for (const [url, rel] of FILES) await get(url, rel);
if (!existsSync(join(ROOT, 'piper', 'piper', 'piper.exe'))) {
  const cwd = join(ROOT, 'piper');
  // Windows' own tar.exe reads zip files; a Git Bash tar on PATH does not, so call it by path and fall back to PowerShell.
  try { execFileSync(join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', 'piper.zip'], { cwd, stdio: 'inherit' }); }
  catch { execFileSync('powershell', ['-NoProfile', '-Command', "Expand-Archive -Force -Path piper.zip -DestinationPath ."], { cwd, stdio: 'inherit' }); }
}
await import('./fix-voices.mjs');
console.log('Models ready.');
