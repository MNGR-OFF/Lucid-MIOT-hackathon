// Settings: app language, AI status, city (pilot) and read-aloud voices; plus the photo credits page. Everything is saved in this browser.
import { $, esc, icon, api, LANGS } from './ui.js';
import { state } from './app.js';
import { voices } from './guide.js';
import { appLang, setAppLang } from './i18n.js';

const NEXT_CITIES = ['Fes', 'Casablanca', 'Chefchaouen', 'Agadir', 'Paris', 'Istanbul'];

export async function page(main) {
  const city = state.config.city, cur = appLang();
  main.innerHTML = `<section class="guide-hero explore-hero"><div class="in"><h1>Settings</h1>
      <p class="lede">Language, voices and city. Saved in this browser only.</p></div></section>
    <div class="wrap page stack settings">
      <section class="card"><div class="bd">
        <h2>${icon('translate', 'sm')} App language</h2>
        <p class="muted small" style="max-width:70ch">Changes every screen of Lucid for travelers. The first view of a page in a new language is translated ${state.config.ai?.live ? 'by the OpenAI agent' : 'offline on this computer (NLLB-200)'} and then remembered, so it is instant next time. The staff workspace stays in French.</p>
        <div class="row" style="margin-top:12px"><label class="field" style="min-width:260px"><span>Language</span>
          <select class="select notranslate" id="applang">${LANGS.map(([c, l]) => `<option value="${c}" ${c === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
          <button class="btn primary" id="applyl">Apply</button></div>
        ${['ar', 'ary'].includes(cur) ? '<p class="small muted" style="margin-top:8px">Arabic layouts read right to left.</p>' : ''}
        ${cur === 'ary' ? '<p class="small muted">Darija is machine-translated and marked beta.</p>' : ''}
      </div></section>
      <section class="card"><div class="bd">
        <h2>${icon('spark', 'sm')} AI assistant</h2>
        <p style="margin-top:10px"><span class="ai-chip ${state.config.ai?.live ? 'live' : 'off'}">${state.config.ai?.live ? 'AI agent live' : 'AI offline'}</span></p>
        <p class="muted small" style="margin-top:8px;max-width:70ch">${state.config.ai?.live ? `Connected to OpenAI (${esc(state.config.ai.model)}). Search, Explore, My Stay and translation use the agent.` : 'No OpenAI key: search, Explore and My Stay use built-in rules; translation and voices still work offline.'}</p>
      </div></section>
      <section class="card"><div class="bd">
        <h2>${icon('pin', 'sm')} City</h2>
        <p class="muted small" style="max-width:70ch">Lucid is a universal travel and hospitality platform. Each city is a data pack: hotels and riads, places and menus, taxi fare rules, local phrases, currency and language. This prototype ships the <b>${esc(city.name)}</b> pack as its pilot city.</p>
        <div class="chips" style="margin-top:12px"><span class="chip" aria-pressed="true">${icon('check', 'sm')} ${esc(city.name)} · pilot</span>
          ${NEXT_CITIES.map(c => `<span class="chip" aria-disabled="true" title="Planned city pack">${esc(c)} · planned</span>`).join('')}</div>
      </div></section>
      <div id="voicebox"></div>
    </div>`;
  $('#applyl').onclick = () => setAppLang($('#applang').value);
  await voices($('#voicebox'));
}

// Photo licences (CC BY / BY-SA) require attribution, so credits live on their own page, linked from the footer.
export async function creditsPage(main) {
  main.innerHTML = `<div class="wrap page"><section class="card"><div class="bd"><h1>${icon('image', 'sm')} Photo credits</h1><ul class="small credits" id="creditl"><li class="muted">Loading…</li></ul></div></section></div>`;
  const { credits } = await api('/api/credits');
  $('#creditl').innerHTML = credits.map(c => `<li class="notranslate"><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.title)}</a> · ${esc(c.author)} · ${esc(c.license)}</li>`).join('');
}
