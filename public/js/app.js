import { $, esc, icon, api, store } from './ui.js';
import * as stays from './stays.js';
import * as mystay from './mystay.js';
import * as staff from './staff.js';
import * as guide from './guide.js';
import * as demo from './demo.js';
import * as explore from './explore.js';
import * as settings from './settings.js';
import { startI18n } from './i18n.js';
import { showWelcome } from './welcome.js';

export const state = { config: null, cleanup: [] };
const app = $('#app');

const ROUTES = [
  [/^\/?$/, stays.searchPage], [/^\/stays$/, stays.searchPage], [/^\/property\/([\w-]+)$/, stays.propertyPage],
  [/^\/checkout\/([\w-]+)$/, stays.checkoutPage], [/^\/confirmation\/([\w-]+)$/, stays.confirmationPage],
  [/^\/my-stay$/, mystay.page], [/^\/find-booking$/, mystay.findPage],
  [/^\/guide$/, guide.page], [/^\/guide\/(\w+)$/, guide.page],
  [/^\/staff$/, staff.page], [/^\/staff\/(\w+)$/, staff.page],
  [/^\/demo$/, demo.page], [/^\/explore$/, explore.page], [/^\/settings$/, settings.page], [/^\/credits$/, settings.creditsPage],
];

export function parseHash() {
  const [path, qs] = location.hash.replace(/^#/, '').split('?');
  return { path: path || '/', q: Object.fromEntries(new URLSearchParams(qs || '')) };
}
export const go = (h) => { if (location.hash === '#' + h) render(); else location.hash = h; };  // same hash fires no hashchange

function topbar(area) {
  const stayLink = store.guest
    ? `<a class="pill stay" href="#/my-stay">${icon('door', 'sm')} My Stay${store.stayRef ? `<span class="ref"> · ${esc(store.stayRef)}</span>` : ''}</a>`
    : `<a class="pill ghost" href="#/find-booking">${icon('door', 'sm')} My Stay</a>`;
  return `<header class="topbar"><div class="in">
    <a class="logo" href="#/" aria-label="${esc(state.config.app_name)} home"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 4c-5.5 5.5-8 10-8 14a8 8 0 0 0 16 0c0-4-2.5-8.5-8-14z" fill="#C9A24A"/><path d="M16 12v14" stroke="#1F4D3F" stroke-width="2.2" stroke-linecap="round"/></svg>${esc(state.config.app_name)}</a>
    <nav class="switch" aria-label="Area"><a href="#/" aria-current="${area === 'stays'}">Stays</a><a href="#/explore" aria-current="${area === 'explore'}">Explore</a><a href="#/guide" aria-current="${area === 'guide'}">Guide</a></nav>
    <div class="right">
      ${stayLink}
      <a class="pill ghost" href="#/settings" aria-label="Settings" aria-current="${area === 'settings'}">${icon('gear', 'sm')}</a>
      <a class="staff-link" href="#/staff" aria-label="Hotel staff workspace">${icon('tasks', 'sm')}<span class="hide-sm">Hotel staff</span></a>
    </div></div></header>`;
}
const footer = () => `<footer class="footer"><div class="wrap spread"><span>${esc(state.config.app_name)} prototype · Codex AI Hackathon, AI WEEK 2026 · Universal platform, ${esc(state.config.city.name)} pilot. All properties, prices, menus, flights and fares are demo data.</span><span><a href="#/demo">Demo access</a> · <a href="#/credits">Photo credits</a></span></div></footer>`;

async function render() {
  state.cleanup.forEach(fn => { try { fn(); } catch { /* ignore */ } }); state.cleanup = [];
  const { path, q } = parseHash();
  const hit = ROUTES.map(([re, fn]) => [path.match(re), fn]).find(([m]) => m);
  const [m, fn] = hit || [null, stays.searchPage];
  const area = path.startsWith('/guide') ? 'guide' : path.startsWith('/staff') ? 'staff' : path.startsWith('/explore') ? 'explore' : path.startsWith('/settings') ? 'settings' : 'stays';
  app.toggleAttribute('translate', false); if (area === 'staff') { app.innerHTML = '<div id="main" tabindex="-1"></div>'; app.setAttribute('translate', 'no'); }
  else app.innerHTML = `${topbar(area)}<main id="main" tabindex="-1"></main>${footer()}`;
  const main = $('#main');
  document.title = `${state.config.app_name} — ${({ guide: 'Guide', staff: 'Espace équipe', explore: 'Explore', settings: 'Settings' })[area] || 'Stays'}`;
  try { await fn(main, { params: m ? m.slice(1) : [], q, state }); }
  catch (e) { console.error(e); main.innerHTML = `<div class="wrap page"><div class="notice bad" role="alert">${icon('alert')}<div><b>This page could not load.</b> ${esc(e.message)} <a href="#/">Back to search</a></div></div></div>`; }
  if (!q.keepScroll) window.scrollTo(0, 0);
}

export function onCleanup(fn) { state.cleanup.push(fn); }
export function rerenderTop() { const p = parseHash().path, area = p.startsWith('/guide') ? 'guide' : p.startsWith('/explore') ? 'explore' : p.startsWith('/settings') ? 'settings' : 'stays'; const t = $('.topbar'); if (t) t.outerHTML = topbar(area); }

history.scrollRestoration = 'manual';
(async function start() {
  try { state.config = await api('/api/config'); }
  catch (e) { app.innerHTML = `<div class="wrap page">${esc(e.message)}</div>`; return; }
  await startI18n();
  window.addEventListener('hashchange', render);
  render();
  showWelcome(state.config.app_name);
})();
