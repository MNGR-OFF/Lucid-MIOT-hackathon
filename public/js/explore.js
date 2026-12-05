// Explore: an interactive city map of restaurants (with menus), shops, activities, sights and stays, plus an AI place finder.
import { $, $$, esc, icon, api, busy, errorBox, aiNotice, speak, canListen, listen, thinking } from './ui.js';
import { onCleanup, state } from './app.js';
import { loadLeaflet } from './guide.js';
import { appLang } from './i18n.js';

const CAT = {
  restaurant: { icon: 'utensils', color: '#1F4D3F' }, shop: { icon: 'bag', color: '#A8432A' },
  activity: { icon: 'spark', color: '#2E7D8C' }, sight: { icon: 'eye', color: '#2B4C7E' }, stay: { icon: 'bed', color: '#16211C' },
};
const PRICE = n => ['', 'Budget', 'Mid-range', 'Upscale', 'Fine dining'][n] || '';
const DIET = { vegan: 'Vegan', vegetarian: 'Vegetarian', gluten_free: 'Gluten-free', fish: 'Fish' };
const SAMPLES = ['Vegetarian dinner in the Medina under 100 MAD', 'Where can I buy a rug at a fixed price?', 'Something fun to do with kids', 'Rooftop with mint tea, open now'];

export async function page(main, { q }) {
  const data = await api('/api/explore');
  const city = state.config.city;
  main.innerHTML = `<section class="guide-hero explore-hero"><div class="in">
      <p class="eyebrow">${icon('pin', 'sm')} ${esc(city.name)} · pilot city</p>
      <h1>Explore ${esc(city.name)}</h1>
      <p class="lede">Restaurants with their menus, shops, activities and sights on one map. Ask in your own words.</p>
      <form class="ask" id="xask" role="search"><label class="field"><span class="label">${icon('spark', 'sm')} Ask</span>
        <input id="xq" maxlength="300" autocomplete="off" placeholder="e.g. vegetarian tagine near Jemaa el-Fna under 100 MAD" aria-label="Ask the AI to find places"></label>
        ${canListen ? `<button type="button" class="btn sm ask-go" id="xmic" aria-label="Speak your question">${icon('mic', 'sm')}</button>` : ''}
        <button class="btn sm ask-go" id="xgo">Find</button></form>
      <div class="xsamples">${SAMPLES.map(s => `<button type="button" class="xsample">${esc(s)}</button>`).join('')}</div>
    </div></section>
    <div class="wrap page explore">
      <div class="xside">
        <div class="chips" role="group" aria-label="Show on map">${Object.entries(data.categories).map(([k, l]) =>
          `<button class="chip xcat" aria-pressed="true" data-cat="${k}"><span class="dot" style="background:${CAT[k].color}"></span>${esc(l)}</button>`).join('')}</div>
        <div id="xanswer" aria-live="polite"></div>
        <div id="xdetail"></div>
        <ol class="xlist" id="xlist"></ol>
        <p class="small muted">${icon('alert', 'sm')} ${esc(data.data_status)}</p>
      </div>
      <div class="map xmap" id="xmap" role="region" aria-label="Map of ${esc(city.name)}"></div>
    </div>`;

  const places = data.places;
  const byId = new Map(places.map(p => [p.id, p]));
  const shown = new Set(Object.keys(data.categories));
  let highlight = null, selected = null, L, map, markers = new Map();

  const markerHtml = (p) => `<span class="xpin ${p.id === selected ? 'on' : ''} ${highlight && !highlight.has(p.id) ? 'dim' : ''}" style="--c:${CAT[p.cat].color}">${icon(CAT[p.cat].icon, 'sm')}</span>`;
  try {
    L = await loadLeaflet();
    map = L.map('xmap', { zoomControl: true });
    map.fitBounds(L.latLngBounds(places.filter(p => p.area !== 'Palmeraie' && p.area !== 'Agdal').map(p => [p.lat, p.lng])).pad(0.05));
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map);
    for (const p of places) {
      const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ className: 'xmk', html: markerHtml(p), iconSize: [34, 34], iconAnchor: [17, 17] }), title: p.name, keyboard: true });
      m.on('click', () => select(p.id, false));
      markers.set(p.id, m);
    }
  } catch (e) { $('#xmap').innerHTML = `<div class="empty">${icon('pin')}<p>${esc(e.message)} The list still works.</p></div>`; }
  onCleanup(() => map?.remove());

  const visible = () => places.filter(p => shown.has(p.cat) && (!highlight || highlight.has(p.id)));
  function drawMarkers() {
    if (!map) return;
    for (const p of places) {
      const m = markers.get(p.id), on = shown.has(p.cat);
      if (on && !map.hasLayer(m)) m.addTo(map); else if (!on && map.hasLayer(m)) m.remove();
      if (on) { m.setIcon(L.divIcon({ className: 'xmk', html: markerHtml(p), iconSize: [34, 34], iconAnchor: [17, 17] })); m.setZIndexOffset(p.id === selected ? 1000 : highlight?.has(p.id) ? 500 : 0); }
    }
  }
  function drawList(reasons = {}) {
    const order = highlight ? [...highlight].map(id => byId.get(id)).filter(p => p && shown.has(p.cat)) : visible();
    $('#xlist').innerHTML = order.map(p => `<li><button class="xitem ${p.id === selected ? 'on' : ''}" data-id="${p.id}">
      <span class="xpin sm" style="--c:${CAT[p.cat].color}">${icon(CAT[p.cat].icon, 'sm')}</span>
      <span><b>${esc(p.name)}</b><span class="small muted">${esc(p.cuisine || p.kind)} · ${esc(p.area)}${p.price ? ` · ${PRICE(p.price)}` : ''}${p.real ? '' : p.cat === 'stay' ? '' : ' · demo'}</span>
      ${reasons[p.id] ? `<span class="small xwhy">${esc(reasons[p.id])}</span>` : ''}</span></button></li>`).join('') || '<li class="muted">Nothing to show. Turn a category back on.</li>';
  }
  const openNow = p => { const h = new Date().getHours(); return p.hours[0] <= h && h < p.hours[1]; };
  const hrs = p => p.hours[1] - p.hours[0] >= 24 ? 'Open 24 hours' : `${String(p.hours[0]).padStart(2, '0')}:00–${String(p.hours[1] % 24).padStart(2, '0')}:00`;

  function select(id, fly = true) {
    const p = byId.get(id); if (!p) return;
    selected = id;
    $('#xdetail').innerHTML = `<article class="sheet xcard" aria-label="${esc(p.name)}">
      <div class="spread"><span class="tag" style="background:${CAT[p.cat].color};color:#fff">${icon(CAT[p.cat].icon, 'sm')} ${esc(data.categories[p.cat])}</span>
        <button class="btn quiet sm" id="xclose" aria-label="Close details">${icon('x', 'sm')}</button></div>
      <h2>${esc(p.name)}</h2>
      <p class="small muted">${esc(p.cuisine || p.kind)} · ${esc(p.area)} · ${hrs(p)} · <b class="${openNow(p) ? 'okc' : 'badc'}">${openNow(p) ? 'Open now' : 'Closed now'}</b>${p.price ? ` · ${PRICE(p.price)}` : ''}${p.price_from ? ` · from ${p.price_from} MAD` : ''}</p>
      <p>${esc(p.blurb)}</p>
      ${p.menu ? `<div class="xmenu"><div class="spread"><h3>Menu</h3><button class="btn quiet sm" id="xread">${icon('speaker', 'sm')} Read aloud</button></div>
        ${p.menu.map(s => `<h4>${esc(s.section)}</h4><ul>${s.items.map(i => `<li><span>${esc(i.name)} ${i.tags.filter(t => DIET[t]).map(t => `<span class="tag green">${DIET[t]}</span>`).join(' ')}</span><b>${i.price} MAD</b></li>`).join('')}</ul>`).join('')}
        <p class="small muted">Demo menu and prices, invented for this prototype.</p></div>` : ''}
      <div class="row">${p.cat === 'stay' ? `<a class="btn primary sm" href="#/property/${p.property_id}">See rooms and prices</a>` : ''}
        <a class="btn quiet sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=18/${p.lat}/${p.lng}">${icon('locate', 'sm')} Open in OpenStreetMap</a></div>
    </article>`;
    $('#xclose').onclick = () => { selected = null; $('#xdetail').innerHTML = ''; drawMarkers(); drawList(lastReasons); };
    // Read the menu as shown (translated into the app language), in that language's voice.
    $('#xread') && ($('#xread').onclick = () => speak(`${p.name}. ${$$('#xdetail .xmenu li').map(li => `${li.querySelector('span').firstChild.textContent.trim()}, ${li.querySelector('b').textContent}`).join('. ')}`, appLang()));
    drawMarkers(); drawList(lastReasons);
    if (fly && map) map.flyTo([p.lat, p.lng], Math.max(map.getZoom(), 16), { duration: .6 });
    if (matchMedia('(max-width: 900px)').matches) $('#xdetail').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  let lastReasons = {};
  $('#xlist').addEventListener('click', e => { const b = e.target.closest('.xitem'); if (b) select(b.dataset.id); });
  $$('.xcat').forEach(c => c.onclick = () => {
    const on = c.getAttribute('aria-pressed') !== 'true'; c.setAttribute('aria-pressed', on);
    on ? shown.add(c.dataset.cat) : shown.delete(c.dataset.cat); drawMarkers(); drawList(lastReasons);
  });

  async function ask(text) {
    const btn = $('#xgo'); busy(btn, true);
    $('#xanswer').innerHTML = `<div class="notice small">${thinking('Looking for places…')}</div>`;
    try {
      const r = await api('/api/agent/explore', { method: 'POST', body: { prompt: text } });
      lastReasons = Object.fromEntries(r.matches.map(m => [m.id, m.reason]));
      highlight = new Set(r.matches.map(m => m.id));
      for (const m of r.matches) { const p = byId.get(m.id); if (p) shown.add(p.cat); }
      $$('.xcat').forEach(c => c.setAttribute('aria-pressed', shown.has(c.dataset.cat)));
      $('#xanswer').innerHTML = `<div class="notice agent">${icon('spark', 'sm')}<div><b>${esc(r.summary)}</b>
        <span class="small">${r.mode === 'live' ? 'OpenAI agent' : 'Rule-based search'}</span>
        ${r.matches.length ? '<button class="btn quiet sm" id="xclear">Show everything again</button>' : ''}</div></div>${aiNotice(r.mode, r.ai_error)}`;
      $('#xclear') && ($('#xclear').onclick = () => { highlight = null; lastReasons = {}; $('#xanswer').innerHTML = ''; drawMarkers(); drawList(); });
      drawMarkers(); drawList(lastReasons);
      const pts = r.matches.map(m => byId.get(m.id)).filter(Boolean);
      if (map && pts.length) map.flyToBounds(L.latLngBounds(pts.map(p => [p.lat, p.lng])).pad(0.3), { maxZoom: 16, duration: .6 });
      if (pts[0]) select(pts[0].id, false);
    } catch (e) { $('#xanswer').innerHTML = errorBox(e); }
    finally { busy(btn, false); }
  }
  $('#xask').onsubmit = e => { e.preventDefault(); const t = $('#xq').value.trim(); if (t.length >= 3) ask(t); };
  $$('.xsample').forEach(b => b.onclick = () => { $('#xq').value = b.textContent; ask(b.textContent); });
  $('#xmic') && ($('#xmic').onclick = () => listen(appLang() !== 'en' ? appLang() : navigator.language || 'en-US', { onText: t => { if (t) $('#xq').value = t; }, onEnd: () => { const t = $('#xq').value.trim(); if (t.length >= 3) ask(t); } }));

  drawMarkers(); drawList();
  if (q.ask) { $('#xq').value = q.ask; ask(q.ask); } else if (q.place) select(q.place);
}
