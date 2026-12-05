// Welcome screen: shown once per browser session over the first page, then it closes into the logo and reveals the app.
import { esc } from './ui.js';

const KEY = 'lucid.welcomed';
const LOGO = `<svg class="wl-logo wl-face on" viewBox="0 0 32 32" aria-hidden="true">
  <path class="wl-drop" pathLength="1" d="M16 4c-5.5 5.5-8 10-8 14a8 8 0 0 0 16 0c0-4-2.5-8.5-8-14z"/>
  <path class="wl-stem" pathLength="1" d="M16 12v14"/></svg>`;
// What Lucid is for, shown in turn after the logo: a place to stay, a city to explore, help in your language.
const FACES = [
  '<path d="M4 25V8M4 19.5h24V25M28 25v-6.5a4 4 0 0 0-4-4h-9.5v5"/><circle cx="9" cy="15" r="2.6"/>',
  '<circle cx="16" cy="16" r="12"/><path class="fill" d="M21 11l-3 7-7 3 3-7z"/><path d="M16 4v2.5M16 25.5V28M4 16h2.5M25.5 16H28"/>',
  '<path d="M5 9a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v6.5a3 3 0 0 1-3 3h-6l-5.5 4.5v-4.5H8a3 3 0 0 1-3-3z"/><path d="M23 11.5h1a3 3 0 0 1 3 3V21a3 3 0 0 1-3 3h-.5v3.5L19 24h-3.5a3 3 0 0 1-2.4-1.2"/><path class="dot" d="M10 12.2h.01M14 12.2h.01M18 12.2h.01"/>',
].map(d => `<svg class="wl-icon wl-face" viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`).join('');

export function showWelcome(appName) {
  if (sessionStorage.getItem(KEY) || location.hash.startsWith('#/staff')) return;
  const touch = matchMedia('(hover: none)').matches;
  const el = document.createElement('div');
  el.className = 'welcome';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', `Welcome to ${appName}`);
  el.innerHTML = `<div class="wl-center"><div class="wl-mark">${LOGO}${FACES}</div><p class="wl-name notranslate">${esc(appName)}</p><p class="wl-hello">Welcome</p></div>
    <button class="wl-go" type="button"><span aria-hidden="true">&gt;</span> <span>${touch ? 'Tap to Continue' : 'Click to Continue'}</span> <span aria-hidden="true">&lt;</span></button>`;
  document.body.append(el);
  document.documentElement.classList.add('welcoming');
  const go = el.querySelector('.wl-go');
  go.focus({ preventScroll: true });

  const faces = [...el.querySelectorAll('.wl-face')];
  let face = 0;
  let swap;
  const show = i => {
    faces[face].classList.replace('on', 'off');
    face = i;
    faces[face].classList.remove('off'); faces[face].classList.add('on', 'back');
  };
  // First cycle starts 3 s after opening; after that the logo rests 10 s, then the three icons pass by at 2.5 s each (7.5 s).
  const cycle = (i = 0, rest = 10000) => { swap = setTimeout(() => { show((i + 1) % faces.length); cycle((i + 1) % faces.length); }, i === 0 ? rest : 2500); };
  cycle(0, 3000);

  let closing = false;
  const close = () => {
    if (closing) return; closing = true;
    clearTimeout(swap);
    sessionStorage.setItem(KEY, '1');
    el.classList.add('out');
    document.documentElement.classList.remove('welcoming');
    document.documentElement.classList.add('revealing');
    const done = () => { el.remove(); document.documentElement.classList.remove('revealing'); window.removeEventListener('keydown', onKey); };
    el.addEventListener('animationend', e => { if (e.target === el) done(); });
    setTimeout(done, 1200); // in case animations are off
  };
  const onKey = e => { if (['Enter', ' ', 'Escape'].includes(e.key)) { e.preventDefault(); close(); } };
  el.addEventListener('click', close);
  window.addEventListener('keydown', onKey);
}
