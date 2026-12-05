import { $, $$, esc, icon, api, money, fmtDate, addDays, busy, errorBox, aiNotice, canListen, canSpeak, listen, speak, stopSpeaking, voicePrefs, saveVoicePrefs, voiceChoices, resolveVoice, toast, LANGS } from './ui.js';
import { onCleanup, state } from './app.js';
import { appLang } from './i18n.js';

const TOOLS = [['navigate', 'Navigate', 'locate'], ['flights', 'Flights', 'plane'], ['fares', 'Taxi fares', 'shield'], ['translate', 'Translate', 'translate'], ['access', 'Accessibility', 'ear']];
let placesCache = null;
const places = async () => placesCache || (placesCache = await api('/api/guide/places'));

export async function page(main, { params: [tool = 'navigate'], q }) {
  if (!TOOLS.some(t => t[0] === tool)) tool = 'navigate';
  main.innerHTML = `<section class="guide-hero"><div class="in">
      <h1 style="color:#fff;font-size:var(--step-3);margin-top:10px">Guide · ${esc(state.config.city.name)}</h1>
      <p style="color:var(--blue-mist)">Travel tools that work without a hotel booking. Location, language and currency are set for ${esc(state.config.city.name)}, the pilot city, ${esc(state.config.city.country)} (${esc(state.config.city.currency)}).</p>
      <nav class="guide-tabs" aria-label="Guide tools">${TOOLS.map(([k, l, ic]) => `<a href="#/guide/${k}" ${k === tool ? 'aria-current="page"' : ''}>${icon(ic, 'sm')}${l}</a>`).join('')}</nav></div></section>
    <div class="wrap page" id="gv"></div>`;
  await ({ navigate, flights, fares, translate, access })[tool]($('#gv'), q);
}

/* ---------- navigation ---------- */
// Seeded preview route (sample, hand-placed along Avenue Mohammed V) used when GPS or routing is unavailable.
const PREVIEW = {
  from: 'jemaa', to: 'majorelle',
  coords: [[31.62589, -7.98908], [31.62495, -7.99260], [31.62700, -7.99700], [31.63050, -8.00090], [31.63380, -8.00690], [31.63760, -8.00560], [31.64167, -8.00330]],
  steps: [
    { text: 'Head west from Jemaa el-Fna towards the Koutoubia minaret', dist: 350, turn: 'up' },
    { text: 'Turn right onto Avenue Mohammed V', dist: 450, turn: 'turnR' },
    { text: 'Continue straight through Bab Nkob', dist: 550, turn: 'up' },
    { text: 'Keep left at Place du 16 Novembre roundabout', dist: 700, turn: 'turnL' },
    { text: 'Turn right onto Avenue Yacoub El Mansour', dist: 450, turn: 'turnR' },
    { text: 'Arrive at Jardin Majorelle on your left', dist: 0, turn: 'flag' },
  ],
};
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  return new Promise((res, rej) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css'; document.head.append(css);
    const s = document.createElement('script'); s.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'; s.onload = () => res(window.L); s.onerror = () => rej(new Error('Map library could not load (offline?)')); document.head.append(s);
  });
}
const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r), x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r); return (Math.atan2(y, x) / r + 360) % 360; };
const distM = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[0] - a[0]) * r / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin((b[1] - a[1]) * r / 2) ** 2; return 12742e3 * Math.asin(Math.sqrt(h)); };
const turnIcon = m => (m?.modifier || '').includes('left') ? 'turnL' : (m?.modifier || '').includes('right') ? 'turnR' : m?.type === 'arrive' ? 'flag' : 'up';
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const fmtDist = m => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`;

async function navigate(gv, q) {
  const { places: P } = await places();
  gv.innerHTML = `<div class="nav-layout">
    <div class="stack">
      <div class="sheet stack"><h2>Walk somewhere</h2>
        <label class="field"><span>Destination</span><select class="select" id="dest">${P.filter(p => p.kind !== 'airport').map(p => `<option value="${p.id}" ${p.id === (q.to || 'majorelle') ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <div class="row"><button class="btn blue" id="mine">${icon('locate', 'sm')} Use my location</button><button class="btn quiet" id="prev">Show route preview</button></div>
        <p class="small muted" id="locmsg">Location is only used in your browser to draw the route. If you're not in ${esc(state.config.city.name)}, use the preview.</p></div>
      <div class="nextturn" id="next" aria-live="polite"><div class="arrow">${icon('locate')}</div><div><b>Choose a destination</b><span class="small" style="color:var(--blue-mist)">Next-turn instructions appear here.</span></div></div>
      <div class="sheet"><div class="spread" style="margin-bottom:6px"><h3>Directions</h3><div class="row"><button class="btn quiet sm" id="stepb" aria-label="Previous step">${icon('back', 'sm')}</button><button class="btn quiet sm" id="stepf">Next step ${icon('arrow', 'sm')}</button></div></div><ol class="steps-list" id="steps"><li class="muted">No route yet.</li></ol></div>
      <button class="btn primary lg" id="cam">${icon('camera')} Camera navigation</button>
      <p class="small muted">Camera mode overlays the next turn on your phone's camera. The product direction includes smart glasses; this prototype uses the phone camera with this map as fallback.</p>
    </div>
    <div><div class="map" id="map" role="region" aria-label="Map"><span class="preview-label" id="plabel" hidden>Route preview · sample</span></div><div id="camwrap" hidden></div></div></div>`;

  let L, map, layer, route = null, idx = 0, watch = null, here = null;
  try { L = await loadLeaflet(); map = L.map('map', { zoomControl: true }).setView(state.config.city.center, 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap contributors' }).addTo(map); }
  catch (e) { $('#map').innerHTML = `<div class="empty">${icon('pin')}<p>${esc(e.message)} Directions still work in the list.</p></div>`; }
  onCleanup(() => { if (watch != null) navigator.geolocation.clearWatch(watch); map?.remove(); });

  const draw = () => {
    if (!route) return;
    $('#steps').innerHTML = route.steps.map((s, i) => `<li class="${i === idx ? 'cur' : ''}">${icon(s.turn, 'sm')}<span>${esc(s.text)}${s.dist ? ` <span class="muted">· ${fmtDist(s.dist)}</span>` : ''}</span></li>`).join('');
    const s = route.steps[idx];
    $('#next').innerHTML = `<div class="arrow">${icon(s.turn)}</div><div><b>${esc(s.text)}</b><span class="small" style="color:var(--blue-mist)">${s.dist ? `then ${fmtDist(s.dist)}` : 'You have arrived'} · ${route.preview ? 'Preview' : 'Live GPS'} · ${fmtDist(route.total)} total</span></div>`;
    $('#plabel').hidden = !route.preview;
    if (map) {
      layer?.remove(); layer = L.layerGroup().addTo(map);
      L.polyline(route.coords, { color: '#1F4D3F', weight: 6, opacity: .9 }).addTo(layer);
      L.circleMarker(route.coords[0], { radius: 8, color: '#fff', weight: 3, fillColor: '#2F6B45', fillOpacity: 1 }).addTo(layer).bindTooltip(route.preview ? 'Preview start' : 'You');
      L.circleMarker(route.coords.at(-1), { radius: 9, color: '#16211C', weight: 3, fillColor: '#C9A24A', fillOpacity: 1 }).addTo(layer).bindTooltip(route.destName);
      const sp = route.stepPts?.[idx]; if (sp) L.circleMarker(sp, { radius: 7, color: '#C9A24A', weight: 4, fillOpacity: 0 }).addTo(layer);
      map.fitBounds(L.polyline(route.coords).getBounds(), { padding: [40, 40] });
    }
    updateCam();
  };
  async function routeFrom(start, preview) {
    const dest = P.find(p => p.id === $('#dest').value);
    const destPt = [dest.lat, dest.lng];
    try {
      const r = await fetch(`https://routing.openstreetmap.de/routed-foot/route/v1/foot/${start[1]},${start[0]};${dest.lng},${dest.lat}?steps=true&geometries=geojson&overview=full`).then(x => x.json());
      const leg = r.routes[0];
      route = { preview, destName: dest.name, total: leg.distance, coords: leg.geometry.coordinates.map(([a, b]) => [b, a]),
        steps: leg.legs[0].steps.map(s => ({ text: s.maneuver.type === 'arrive' ? `Arrive at ${dest.name}` : `${s.maneuver.type === 'depart' ? 'Head ' + COMPASS[Math.round((s.maneuver.bearing_after || 0) / 45) % 8] : (s.maneuver.modifier ? (s.maneuver.modifier === 'straight' ? 'Continue straight' : 'Turn ' + s.maneuver.modifier) : 'Continue')}${s.name ? ' onto ' + s.name : ''}`, dist: s.distance, turn: turnIcon(s.maneuver) })),
        stepPts: leg.legs[0].steps.map(s => [s.maneuver.location[1], s.maneuver.location[0]]) };
    } catch {
      if (preview && dest.id === 'majorelle') route = { preview, destName: dest.name, ...PREVIEW, total: PREVIEW.steps.reduce((s, x) => s + x.dist, 0), stepPts: PREVIEW.coords.slice(0, 6) };
      else { const d = distM(start, destPt); route = { preview, destName: dest.name, total: d, coords: [start, destPt], stepPts: [start, destPt], steps: [{ text: `Head ${['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(bearing(start, destPt) / 45) % 8]} towards ${dest.name} (straight line: routing offline)`, dist: d, turn: 'up' }, { text: `Arrive at ${dest.name}`, dist: 0, turn: 'flag' }] }; }
    }
    idx = 0; draw();
  }
  const startPreview = () => { const s = P.find(p => p.id === PREVIEW.from); here = null; routeFrom([s.lat, s.lng], true); $('#locmsg').textContent = 'Showing a labeled preview from Jemaa el-Fna. Use "Next step" to walk through it.'; };
  $('#prev').onclick = startPreview;
  $('#dest').onchange = () => route && (route.preview ? startPreview() : here && routeFrom(here, false));
  $('#stepf').onclick = () => { if (route) { idx = Math.min(idx + 1, route.steps.length - 1); draw(); } };
  $('#stepb').onclick = () => { if (route) { idx = Math.max(idx - 1, 0); draw(); } };
  $('#mine').onclick = () => {
    if (!navigator.geolocation) { $('#locmsg').textContent = 'Location is not available in this browser. Showing the preview instead.'; return startPreview(); }
    $('#locmsg').textContent = 'Asking for your location…';
    navigator.geolocation.getCurrentPosition(pos => {
      here = [pos.coords.latitude, pos.coords.longitude];
      if (distM(here, state.config.city.center) > 40000) { $('#locmsg').textContent = `You seem to be outside ${state.config.city.name}, so this is a preview from Jemaa el-Fna.`; return startPreview(); }
      $('#locmsg').textContent = 'Using your live location.'; routeFrom(here, false);
      watch = navigator.geolocation.watchPosition(p => { here = [p.coords.latitude, p.coords.longitude]; if (route?.stepPts) { let best = 0; route.stepPts.forEach((s, i) => { if (distM(here, s) < 25 && i > best) best = i; }); if (best !== idx && best > idx) { idx = best; draw(); } } }, null, { enableHighAccuracy: true });
    }, err => { $('#locmsg').textContent = `Location ${err.code === 1 ? 'permission was denied' : 'is unavailable'}. Showing the preview instead.`; startPreview(); }, { enableHighAccuracy: true, timeout: 10000 });
  };

  // camera mode
  let stream = null, heading = null;
  const onOrient = e => { heading = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : null); updateCam(); };
  function updateCam() {
    if ($('#camwrap').hidden || !route) return;
    const s = route.steps[idx], target = route.stepPts?.[Math.min(idx + 1, route.stepPts.length - 1)] || route.coords.at(-1);
    const from = here || route.stepPts?.[idx] || route.coords[0];
    const rel = heading == null ? ({ turnL: -90, turnR: 90, flag: 0, up: 0 }[s.turn] || 0) : bearing(from, target) - heading;
    const a = $('#camwrap .bigarrow'); if (a) a.style.transform = `rotate(${rel}deg)`;
    const h = $('#camwrap .hud'); if (h) h.innerHTML = `<b style="font-size:1.25rem">${esc(s.text)}</b><p class="small">${s.dist ? fmtDist(s.dist) : 'Arrived'} · ${route.preview ? 'Preview route' : 'Live GPS'} · ${stream ? 'Camera' : 'Camera unavailable: illustrated view'}${heading == null ? ' · compass off' : ''}</p>`;
  }
  $('#cam').onclick = async () => {
    const w = $('#camwrap');
    if (!w.hidden) { stream?.getTracks().forEach(t => t.stop()); stream = null; w.hidden = true; $('#map').hidden = false; $('#cam').innerHTML = `${icon('camera')} Camera navigation`; return; }
    if (!route) startPreview();
    w.hidden = false; $('#map').hidden = true; $('#cam').innerHTML = `${icon('x')} Back to map`;
    w.innerHTML = `<div class="camera"><div class="scene"></div><video playsinline muted autoplay aria-hidden="true"></video><svg class="bigarrow" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2 4 20l8-4 8 4z"/></svg><span class="preview-label">${route?.preview ? 'Route preview' : 'Live'}</span><div class="hud"></div></div>`;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      $('video', w).srcObject = stream;
    } catch { $('video', w).remove(); toast('Camera unavailable or permission denied. Showing an illustrated view with the same cues.'); }
    try { if (typeof DeviceOrientationEvent?.requestPermission === 'function') await DeviceOrientationEvent.requestPermission(); } catch { /* compass optional */ }
    window.addEventListener('deviceorientationabsolute', onOrient); window.addEventListener('deviceorientation', onOrient);
    onCleanup(() => { stream?.getTracks().forEach(t => t.stop()); window.removeEventListener('deviceorientationabsolute', onOrient); window.removeEventListener('deviceorientation', onOrient); });
    updateCam();
  };
  if (q.preview) startPreview();
}

/* ---------- flights ---------- */
async function flights(gv, q) {
  const { flight_cities } = await places();
  const d0 = addDays(state.config.today, 14);
  gv.innerHTML = `<form class="sheet" id="flf"><div class="grid2" style="grid-template-columns:repeat(6,1fr);align-items:end">
      <label class="field"><span>From</span><select class="select" name="from">${flight_cities.filter(c => c !== 'Marrakech').map(c => `<option ${c === (q.from || 'Paris') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="field"><span>To</span><select class="select" name="to">${flight_cities.map(c => `<option ${c === 'Marrakech' ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
      <label class="field"><span>Depart</span><input class="input" type="date" name="date" value="${d0}" min="${state.config.today}" required></label>
      <label class="field"><span>Return (optional)</span><input class="input" type="date" name="ret" min="${state.config.today}"></label>
      <label class="field"><span>Max budget (MAD)</span><input class="input" type="number" name="max" min="0" step="50" placeholder="Any"></label>
      <button class="btn primary">${icon('search', 'sm')} Search flights</button></div>
      <p class="small muted" style="margin-top:10px">No flight provider is connected in this prototype: fares below are <b>sample data</b>, and booking creates a simulated reservation only.</p></form>
    <div id="flr" style="margin-top:18px" aria-live="polite"></div>`;
  let last = null;
  const run = async (sort = 'price') => {
    const f = new FormData($('#flf')); last = Object.fromEntries(f);
    $('#flr').innerHTML = '<div class="skeleton" style="height:240px"></div>';
    try {
      const o = await api('/api/guide/flights?' + new URLSearchParams({ from: f.get('from'), to: f.get('to'), date: f.get('date'), ret: f.get('ret'), max_price: f.get('max'), sort }));
      $('#flr').innerHTML = `<div class="spread" style="margin-bottom:12px"><p><b>${o.offers.length} sample fares</b> · ${esc(f.get('from'))} → ${esc(f.get('to'))} · ${fmtDate(f.get('date'))}${f.get('ret') ? ' · return ' + fmtDate(f.get('ret')) : ''}</p>
        <div class="row"><span class="tag demo">Sample data</span><label class="small">Sort <select class="select" id="fsort" style="width:auto;padding:6px 10px;display:inline-block"><option value="price" ${sort === 'price' ? 'selected' : ''}>Cheapest first</option><option value="duration" ${sort === 'duration' ? 'selected' : ''}>Shortest first</option></select></label></div></div>
        ${o.offers.map(x => `<div class="flight"><div><b>${esc(x.airline)}</b><p class="small muted">${esc(x.flight)} · ${x.cabin}</p></div>
          <div><p class="times">${x.depart} · ${esc(x.from)} → ${esc(x.to)}</p><p class="small muted">${Math.floor(x.duration_min / 60)} h ${x.duration_min % 60} min · ${x.stops ? x.stops + ' stop' + (x.stops > 1 ? 's' : '') : 'Direct'}${x.return_date ? ' · round trip' : ''}</p></div>
          <div class="price"><b style="font-size:1.4rem">${money(x.price)}</b><small>${x.return_date ? 'round trip' : 'one way'}, per person</small></div>
          <button class="btn blue sm" data-offer="${esc(x.id)}">Select</button></div>`).join('') || `<div class="sheet empty">${icon('plane')}<p>No sample fares under this budget. Raise the budget or change the date.</p></div>`}`;
      $('#fsort').onchange = e => run(e.target.value);
      $$('[data-offer]').forEach(b => b.onclick = () => reserve(o.offers.find(x => x.id === b.dataset.offer)));
    } catch (e) { $('#flr').innerHTML = errorBox(e); }
  };
  const reserve = (x) => {
    $('#flr').innerHTML = `<div class="co-layout"><form class="sheet stack" id="fbk"><h2>Reserve this fare</h2>
      <p>${esc(x.airline)} ${esc(x.flight)} · ${esc(x.from)} → ${esc(x.to)} · ${fmtDate(x.date)} ${x.depart}</p>
      <label class="field"><span>Passenger name as on passport</span><input class="input" name="passenger" required autocomplete="name"></label>
      <div class="notice warn">${icon('alert')}<div><b>Simulation.</b> This creates a demo reference only. No ticket is issued and no airline is contacted.</div></div>
      <div id="fberr"></div><div class="row"><button class="btn primary">Create demo reservation</button><button class="btn line" type="button" id="fback">Back to results</button></div></form>
      <aside class="sheet"><p class="muted small">Sample fare</p><p class="price"><b>${money(x.price)}</b></p></aside></div>`;
    $('#fback').onclick = () => run();
    $('#fbk').onsubmit = async e => {
      e.preventDefault(); const btn = e.submitter; busy(btn, true);
      try { const o = await api('/api/guide/flights/book', { method: 'POST', body: { offer_id: x.id, from: last.from, to: last.to, date: last.date, ret: last.ret, passenger: new FormData(e.target).get('passenger') } });
        $('#flr').innerHTML = `<div class="sheet stack"><div class="notice ok">${icon('check')}<div>Demo reservation created.</div></div><p class="bigref ref">${esc(o.ref)}</p><p>${esc(o.offer.airline)} ${esc(o.offer.flight)} · ${fmtDate(o.offer.date)} ${o.offer.depart} · ${money(o.offer.price)}</p><div class="notice warn">${icon('alert')}<div>${esc(o.notice)}</div></div><a class="btn quiet" href="#/">Now find a stay in Marrakech</a></div>`; }
      catch (err) { busy(btn, false); $('#fberr').innerHTML = errorBox(err); }
    };
  };
  $('#flf').onsubmit = e => { e.preventDefault(); run(); };
}

/* ---------- anti-scam: taxi fares ---------- */
async function fares(gv, q) {
  const { places: P } = await places();
  const opt = sel => P.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
  gv.innerHTML = `<div class="co-layout" style="grid-template-columns:420px 1fr">
    <form class="sheet stack" id="ff"><div class="spread"><h2>Check a taxi fare</h2><span class="tag">Topic: transport</span></div>
      <p class="small muted">Anti-scam covers more topics later (souk prices, guides). Transport is live for ${esc(state.config.city.name)}.</p>
      <label class="field"><span>Pickup</span><select class="select" name="from">${opt(q.from || 'airport')}</select></label>
      <label class="field"><span>Drop-off</span><select class="select" name="to">${opt(q.to || 'jemaa')}</select></label>
      <fieldset class="row" style="border:0;padding:0;margin:0"><legend class="label-text" style="margin-bottom:6px">Time</legend><label class="chip"><input type="radio" name="night" value="" checked>Day</label><label class="chip"><input type="radio" name="night" value="1">Night (20:00–06:00)</label></fieldset>
      <label class="field"><span>Price you were quoted (MAD, optional)</span><input class="input" type="number" name="quote" min="0" step="5" value="${esc(q.quote || '')}"></label>
      <div class="row"><button class="btn primary">Compare</button><button class="btn quiet" type="button" id="ex">Try: airport → Jemaa el-Fna, 300 MAD at night</button></div></form>
    <div id="fr" aria-live="polite"><div class="sheet empty">${icon('shield')}<p>Pick a route to see an estimated fare range, then compare the price a driver quoted you.</p></div></div></div>`;
  const run = async () => {
    const f = new FormData($('#ff'));
    try {
      const o = await api('/api/guide/fare', { method: 'POST', body: { from: f.get('from'), to: f.get('to'), night: !!f.get('night'), quote: f.get('quote') } });
      const top = Math.max(o.high * 1.6, Number(o.verdict ? f.get('quote') : 0) * 1.1, 50);
      const pct = v => Math.min(100, (v / top) * 100);
      $('#fr').innerHTML = `<div class="sheet stack"><div class="spread"><h3>${esc(o.from.name)} → ${esc(o.to.name)}</h3><span class="tag amber">Illustrative estimate</span></div>
        <p class="price"><b>${o.low}–${o.high} MAD</b><small>estimated range · ${o.night ? 'night' : 'day'} · about ${o.km} km</small></p>
        <div class="fare-range" aria-hidden="true"><div class="track"></div><div class="rng" style="left:${pct(o.low)}%;width:${pct(o.high) - pct(o.low)}%"></div>
          <span class="lbl" style="left:${pct(o.low)}%">${o.low}</span><span class="lbl" style="left:${pct(o.high)}%">${o.high}</span>
          ${o.verdict ? `<span class="mark" style="left:${pct(Number(f.get('quote')))}%">${esc(f.get('quote'))}<i></i></span>` : ''}</div>
        ${o.verdict ? `<div class="verdict ${o.verdict.level}" role="status">${esc(o.verdict.text)}</div>` : ''}
        <p class="small"><b>Basis:</b> ${esc(o.basis)}</p>
        <div class="notice warn small">${icon('alert', 'sm')}<div><b>Data status:</b> ${esc(o.data_status)}</div></div>
        <h4>Before you get in</h4><ul class="small" style="margin:0;padding-left:20px;display:grid;gap:4px">${o.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
        <div class="row" style="background:var(--blue-wash);border-radius:var(--radius-sm);padding:10px 12px"><span><b>Say it in Darija:</b> “Afak dir l-compteur” <span class="muted small">(please use the meter)</span></span>${canSpeak ? `<button class="iconbtn" id="say" aria-label="Play phrase">${icon('speaker')}</button>` : ''}</div></div>`;
      $('#say') && ($('#say').onclick = () => speak('عافاك دير الكونتور', 'ary'));
    } catch (e) { $('#fr').innerHTML = errorBox(e); }
  };
  $('#ff').onsubmit = e => { e.preventDefault(); run(); };
  $('#ex').onclick = () => { $('[name=from]').value = 'airport'; $('[name=to]').value = 'jemaa'; $('[name=night][value="1"]').checked = true; $('[name=quote]').value = 300; run(); };
  if (q.from) run();
}

/* ---------- translation ---------- */
async function translate(gv) {
  const langOpts = (sel, auto) => (auto ? '<option value="auto">Detect language</option>' : '') + LANGS.map(([c, l]) => `<option value="${c}" ${c === sel ? 'selected' : ''}>${l}${c === 'ary' ? ' · beta' : ''}</option>`).join('');
  gv.innerHTML = `<div class="translate-pane">
      <div><div class="spread"><label class="sr-only" for="tfrom">From</label><select class="select" id="tfrom" style="width:auto">${langOpts('en', true)}</select>
        <button class="iconbtn" id="swap" aria-label="Swap languages">${icon('refresh', 'sm')}</button></div>
        <label class="sr-only" for="tin">Text to translate</label><textarea class="textarea" id="tin" style="min-height:150px;font-size:1.2rem" placeholder="Type or speak"></textarea>
        <div class="row">${canListen ? `<button class="btn quiet" id="tmic" aria-pressed="false">${icon('mic', 'sm')} Speak</button>` : '<span class="small muted">Microphone input isn\'t supported in this browser. Typing works.</span>'}<button class="btn primary" id="tgo">Translate</button></div>
        <div class="row">${['Please use the meter', 'How much is this?', 'Where is the toilet?', 'Thank you', 'I need help'].map(p => `<button class="chip" data-p="${esc(p)}">${esc(p)}</button>`).join('')}</div></div>
      <div><label class="sr-only" for="tto">To</label><select class="select" id="tto" style="width:auto">${langOpts('fr')}</select>
        <p class="translate-out" id="tout" aria-live="polite"><span class="muted" style="font-size:1rem;font-weight:500">Translation appears here.</span></p>
        <div class="row">${canSpeak ? `<button class="btn quiet" id="tplay" disabled>${icon('speaker', 'sm')} Play</button>` : '<span class="small muted">Spoken playback is not supported in this browser.</span>'}<button class="btn line" id="tcopy" disabled>Copy</button><a class="small" href="#/settings">${icon('speaker', 'sm')} Voice settings</a></div><p class="small muted" id="tvoice" aria-live="polite"></p>
        <div id="tnote"></div></div></div>
`;
  let out = '';
  const go = async () => {
    const text = $('#tin').value.trim(); if (!text) return $('#tin').focus();
    const btn = $('#tgo'); busy(btn, true);
    try {
      const o = await api('/api/guide/translate', { method: 'POST', body: { text, from: $('#tfrom').value, to: $('#tto').value } });
      out = o.text || '';
      $('#tout').innerHTML = out ? esc(out) : '<span class="muted" style="font-size:1rem">No translation available offline for this text. Try a phrase from the list, or connect the AI agent.</span>';
      $('#tout').dir = ['ar', 'ary'].includes($('#tto').value) && !/^[A-Za-z]/.test(out) ? 'rtl' : 'ltr';
      $('#tnote').innerHTML = o.mode === 'offline' ? `<p class="small muted">${icon('check', 'sm')} Translated offline on this computer (NLLB-200 model)${o.detected && $('#tfrom').value === 'auto' ? `, detected ${esc(LANGS.find(([c]) => c === o.detected)?.[1] || o.detected)}` : ''}. Check important messages with a person.</p>` : aiNotice(o.mode === 'live' ? 'live' : o.mode === 'phrasebook' ? 'phrasebook' : 'fallback', o.ai_error);
      if ($('#tplay')) $('#tplay').disabled = !out; $('#tcopy').disabled = !out;
      if (out) readOut();
    } catch (e) { $('#tnote').innerHTML = errorBox(e); }
    busy(btn, false);
  };
  $('#tgo').onclick = go;
  $('#tin').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) go(); });
  $$('[data-p]').forEach(b => b.onclick = () => { $('#tin').value = b.dataset.p; $('#tfrom').value = 'en'; go(); });
  $('#swap').onclick = () => { const f = $('#tfrom').value; if (f !== 'auto') { $('#tfrom').value = $('#tto').value; $('#tto').value = f; } if (out) { $('#tin').value = out; go(); } };
  async function readOut() { const used = await speak(out, $('#tto').value); $('#tvoice').textContent = used.length ? 'Read aloud by: ' + used.join(', ') : ''; }
  $('#tplay') && ($('#tplay').onclick = readOut);
  $('#tcopy').onclick = () => navigator.clipboard?.writeText(out).then(() => toast('Copied'));
  if ($('#tmic')) { let rec = null; $('#tmic').onclick = () => {
    if (rec) return rec.stop();
    const lang = $('#tfrom').value === 'auto' ? 'en' : $('#tfrom').value;
    rec = listen(lang, { interim: true, onText: (f, t) => { $('#tin').value = (f + t).trim(); }, onEnd: err => { rec = null; $('#tmic').setAttribute('aria-pressed', 'false'); $('#tmic').classList.remove('on'); if (err && err !== 'no-speech') toast('Microphone unavailable: ' + esc(err) + '. Type instead.'); else if ($('#tin').value) go(); } });
    if (rec) { $('#tmic').setAttribute('aria-pressed', 'true'); $('#tmic').classList.add('on'); } else toast('Microphone unavailable. Type instead.');
  }; }
}

/* ---------- accessibility ---------- */
const SAMPLE_TRANSCRIPT = ['Good morning, welcome to the riad.', 'Breakfast is served on the roof terrace until eleven.', 'The taxi to the airport is booked for 6 pm, please be at the door ten minutes early.', 'If you need anything tonight, ring the bell next to the courtyard door.'];
const SAMPLE_IMG = 'https://images.unsplash.com/photo-1587974928442-77dc3e0dba72?auto=format&fit=crop&w=900&q=70';
const SAMPLE_DESC = 'A wide, crowded open square seen from above in warm evening light, like Jemaa el-Fna. Hundreds of people walk between rows of food stalls under white canopies, with smoke rising from the grills. Low buildings line the far side. The ground is flat but very crowded; keep to the edges if you want a quieter path.';
async function access(gv) {
  gv.innerHTML = `<div class="grid2" style="align-items:start">
    <section class="sheet stack" aria-labelledby="cap-h"><div class="spread"><h2 id="cap-h">${icon('ear')} Live captions</h2><span class="tag">For deaf and hard-of-hearing travelers</span></div>
      <p class="muted small">Turns nearby speech into large text on your screen. Audio stays in your browser's speech service.</p>
      <div class="row"><label class="small">Speech language <select class="select" id="clang" style="width:auto;display:inline-block;padding:6px 10px">${LANGS.filter(([c]) => c !== 'ary').map(([c, l]) => `<option value="${c}">${l}</option>`).join('')}</select></label>
        <button class="btn primary" id="cstart" ${canListen ? '' : 'disabled'}>${icon('mic', 'sm')} Start captions</button><button class="btn line" id="csample">Show sample transcript</button></div>
      ${canListen ? '' : '<div class="notice warn small">' + icon('alert', 'sm') + '<div>Live captions need speech recognition, which this browser doesn\'t support (try Chrome or Edge). The sample transcript shows how it works.</div></div>'}
      <div class="captions" id="caps" aria-live="polite" aria-label="Captions"><span class="interim">Captions will appear here.</span></div>
      <p class="small muted" id="csrc"></p></section>
    <section class="sheet stack" aria-labelledby="desc-h"><div class="spread"><h2 id="desc-h">${icon('eye')} Describe what's around me</h2><span class="tag">For blind and low-vision travelers</span></div>
      <p class="muted small">Take or choose a photo; the assistant describes it and can read it aloud.</p>
      <label class="bigcam" for="dfile">${icon('camera')}<span>Take or choose photo</span></label><input id="dfile" type="file" accept="image/*" capture="environment" class="sr-only">
      <div id="dimg"></div><p id="dout" aria-live="polite" style="font-size:1.15rem"></p>
      <div id="dnote"></div>
      <div class="cam-actions"><button class="btn line" id="dsample">${icon('image', 'sm')} Use sample photo</button>${canSpeak ? `<button class="btn quiet" id="dplay" disabled>${icon('speaker', 'sm')} Read aloud</button><button class="btn line" id="dstop">${icon('stop', 'sm')} Stop</button>` : '<span class="small muted">Spoken playback isn\'t supported in this browser.</span>'}</div></section></div>`;
  let rec = null, lines = [];
  const show = (interim = '') => { $('#caps').innerHTML = lines.slice(-8).map(l => `<p>${esc(l)}</p>`).join('') + (interim ? `<p class="interim">${esc(interim)}</p>` : ''); $('#caps').scrollTop = 1e6; };
  const stopRec = () => { rec?.stop(); rec = null; $('#cstart').innerHTML = `${icon('mic', 'sm')} Start captions`; };
  onCleanup(stopRec);
  $('#cstart').onclick = () => {
    if (rec) return stopRec();
    lines = []; $('#csrc').textContent = 'Source: live microphone.';
    rec = listen($('#clang').value, { continuous: true, interim: true, onText: (f, t) => { if (f) lines.push(f.trim()); show(t); }, onEnd: err => { if (err && err !== 'no-speech') { toast('Microphone unavailable: ' + esc(err)); } if (rec) stopRec(); } });
    if (rec) $('#cstart').innerHTML = `${icon('stop', 'sm')} Stop captions`; else toast('Microphone unavailable.');
  };
  $('#csample').onclick = async () => { stopRec(); lines = []; $('#csrc').textContent = 'Source: sample transcript (pre-written, not live audio).'; for (const l of SAMPLE_TRANSCRIPT) { lines.push(l); show(); await new Promise(r => setTimeout(r, 900)); } };

  let desc = '';
  // Read out what is on screen, in the app language: the agent writes in that language, the English sample is translated by the app.
  const say = () => desc && speak($('#dout').textContent, appLang());
  const describe = async (dataUrl, fallbackText) => {
    $('#dout').removeAttribute('translate'); $('#dout').textContent = 'Describing…'; $('#dnote').innerHTML = '';
    if (!dataUrl) { desc = fallbackText; $('#dout').textContent = desc; $('#dnote').innerHTML = '<p class="small muted">Source: pre-written sample description.</p>'; if ($('#dplay')) $('#dplay').disabled = false; say(); return; }
    try {
      const o = await api('/api/guide/describe', { method: 'POST', body: { image: dataUrl, lang: appLang() } });
      if (o.text) { desc = o.text; $('#dout').setAttribute('translate', 'no'); $('#dout').textContent = desc; $('#dnote').innerHTML = '<p class="small muted">Source: OpenAI vision via the agent.</p>'; }
      else { desc = fallbackText || ''; $('#dout').textContent = desc || 'Image descriptions need the AI agent, which is offline right now.'; $('#dnote').innerHTML = aiNotice('fallback', o.ai_error) + (fallbackText ? '<p class="small muted">Source: pre-written sample description.</p>' : ''); }
    } catch (e) { desc = fallbackText || ''; $('#dout').textContent = desc; $('#dnote').innerHTML = errorBox(e); }
    if ($('#dplay')) $('#dplay').disabled = !desc; say();
  };
  const toDataUrl = (src) => new Promise((res, rej) => { const img = new Image(); img.crossOrigin = 'anonymous'; img.onload = () => { const c = document.createElement('canvas'); const s = Math.min(1, 1024 / img.width); c.width = img.width * s; c.height = img.height * s; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .8)); }; img.onerror = rej; img.src = src; });
  $('#dfile').onchange = async e => { const f = e.target.files[0]; if (!f) return; const url = URL.createObjectURL(f); $('#dimg').innerHTML = `<img src="${url}" alt="Your photo" style="border-radius:var(--radius-sm);max-height:260px">`; describe(await toDataUrl(url)); };
  $('#dsample').onclick = async () => { $('#dimg').innerHTML = `<img src="${SAMPLE_IMG}" alt="Sample photo: a Medina street" style="border-radius:var(--radius-sm);max-height:260px"><p class="small muted">Sample photo (Unsplash).</p>`; let d = ''; try { d = await toDataUrl(SAMPLE_IMG); } catch { /* CORS */ } describe(d, SAMPLE_DESC); };
  $('#dplay') && ($('#dplay').onclick = say); $('#dstop') && ($('#dstop').onclick = stopSpeaking);
}

/* ---------- voices ---------- */
const SAMPLES = { en: 'Welcome to Marrakech. Your room is ready.', fr: 'Bienvenue à Marrakech. Votre chambre est prête.', ary: 'مرحبا بيك فمراكش. البيت ديالك واجدة.', ar: 'مرحبا بكم في مراكش. غرفتكم جاهزة.', es: 'Bienvenido a Marrakech. Su habitación está lista.', de: 'Willkommen in Marrakesch. Ihr Zimmer ist bereit.', it: 'Benvenuto a Marrakech. La sua camera è pronta.', pt: 'Bem-vindo a Marraquexe. O seu quarto está pronto.', nl: 'Welkom in Marrakech. Uw kamer is klaar.', ja: 'マラケシュへようこそ。お部屋の準備ができました。', zh: '欢迎来到马拉喀什。您的房间已准备好。' };
export async function voices(gv) {
  const prefs = voicePrefs();
  const rows = await Promise.all(LANGS.map(async ([c, l]) => [c, l, await voiceChoices(c)]));
  const opt = (v, sel, text) => `<option value="${esc(v)}" ${v === sel ? 'selected' : ''}>${esc(text)}</option>`;
  gv.innerHTML = `<div class="card"><div class="bd">
    <h2>Read-aloud voices</h2>
    <p class="muted small" style="max-width:70ch">Choose who reads each language. <b>Offline</b> voices are installed in Lucid and work without internet in any browser. <b>Browser</b> voices come from this browser; Microsoft Edge adds natural online voices, including Moroccan Arabic (Jamal, Mouna). Words are always read by a voice of their own language.</p>
    <div class="grid2" style="margin:14px 0">
      <label class="field"><span>Speed <b id="vsv">${prefs.speed.toFixed(1)}×</b></span><input type="range" id="vspeed" min="0.6" max="1.6" step="0.1" value="${prefs.speed}"></label>
      <label class="field"><span>Volume <b id="vvv">${Math.round(prefs.volume * 100)}%</b></span><input type="range" id="vvol" min="0.2" max="1" step="0.05" value="${prefs.volume}"></label>
    </div>
    <div class="voice-list">${rows.map(([c, l, ch]) => {
      const sel = prefs.by[c] || 'auto'; const none = !ch.offline.length && !ch.browser.length;
      return `<div class="voice-row">
        <label for="v-${c}"><b>${esc(l)}</b>${c === 'ary' ? '<span class="small muted"> · read from Arabic script</span>' : ''}</label>
        <select class="select" id="v-${c}" data-lang="${c}" ${none ? 'disabled' : ''}>${none ? '<option>No voice on this device</option>' : opt('auto', sel, 'Automatic') +
          (ch.offline.length ? `<optgroup label="Offline (installed in Lucid)">${ch.offline.map(v => opt('offline:' + v.id, sel, `${v.label} · ${v.gender}`)).join('')}</optgroup>` : '') +
          (ch.browser.length ? `<optgroup label="This browser">${ch.browser.map(v => opt('browser:' + v.name, sel, `${v.name} (${v.lang})`)).join('')}</optgroup>` : '')}</select>
        <button class="btn quiet sm" data-try="${c}" ${none ? 'disabled' : ''}>${icon('play', 'sm')} Preview</button>
        <span class="small muted" id="vu-${c}"></span>
      </div>`; }).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="btn line sm" id="vstop">${icon('stop', 'sm')} Stop</button><button class="btn line sm" id="vreset">Reset to automatic</button></div>
    <p class="small muted" style="margin-top:10px">A language marked "No voice on this device" can be added in Windows Settings → Time &amp; language → Speech, or by opening Lucid in Microsoft Edge. Settings are saved in this browser.</p>
  </div></div>`;
  const save = () => saveVoicePrefs(prefs);
  const show = async c => { const v = await resolveVoice(c, prefs); $('#vu-' + c).textContent = v ? 'Uses: ' + v.label : ''; };
  $('#vspeed').oninput = e => { prefs.speed = +e.target.value; $('#vsv').textContent = prefs.speed.toFixed(1) + '×'; save(); };
  $('#vvol').oninput = e => { prefs.volume = +e.target.value; $('#vvv').textContent = Math.round(prefs.volume * 100) + '%'; save(); };
  $$('[data-lang]').forEach(s => s.onchange = () => { prefs.by[s.dataset.lang] = s.value; save(); show(s.dataset.lang); });
  LANGS.forEach(([c]) => show(c));
  $$('[data-try]').forEach(b => b.onclick = async () => { busy(b, true); await speak(SAMPLES[b.dataset.try], b.dataset.try, { prefs }); busy(b, false); });
  $('#vstop').onclick = stopSpeaking;
  $('#vreset').onclick = () => { saveVoicePrefs({ speed: 1, volume: 1, by: {} }); voices(gv); };
}
