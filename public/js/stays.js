import { $, $$, esc, icon, api, store, money, fmtDate, addDays, nights, uid, busy, errorBox, aiNotice, amenityLabel, AMENITY, LANGS, dateField, canListen, listen, toast, thinking } from './ui.js';
import { go, parseHash, rerenderTop } from './app.js';
import { appLang } from './i18n.js';

const AMEN_FILTERS = ['breakfast', 'buffet', 'restaurant', 'cafe', 'pool', 'hammam', 'rooftop'];
const qs = o => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();

function stayFrom(q, config) {
  const d = config.demo_stay;
  let ci = q.ci || d.check_in, co = q.co || d.check_out;
  if (ci < config.today) ci = d.check_in;
  if (co <= ci) co = addDays(ci, 2);
  return { ci, co, g: Number(q.g) || d.guests };
}

const amenList = (list, max = 6) => `<div class="amen">${list.filter(a => AMENITY[a] && !(a === 'breakfast' && list.includes('buffet'))).slice(0, max).map(a => `<span>${icon(AMENITY[a][1])}${esc(amenityLabel(a))}</span>`).join('')}</div>`;
const typeTag = p => `<span class="tag">${p.type === 'riad' ? 'Riad' : 'Hotel'}${p.stars ? ` · ${p.stars}★` : ''} · ${esc(p.area)}</span>`;

/* ---------- search ---------- */
export async function searchPage(main, { q, state }) {
  const s = stayFrom(q, state.config);
  const amen = (q.amen || '').split(',').filter(Boolean);
  main.innerHTML = `
  <section class="band" aria-labelledby="search-h"><div class="in">
    <h1 id="search-h" class="tagline">Book your stay. Get help during it. <span>In your language.</span></h1>
    <form class="searchbar" id="sf" role="search" aria-label="Search stays">
      <label><span>Destination</span><select name="dest" aria-describedby="dest-note"><option>${esc(state.config.city.name)}</option>${['Fes', 'Casablanca', 'Chefchaouen', 'Paris'].map(c => `<option disabled>${c} · soon</option>`).join('')}</select></label>
      <label><span>Check-in</span>${dateField(`name="ci" min="${state.config.today}" required`, s.ci)}</label>
      <label><span>Check-out</span>${dateField(`name="co" min="${addDays(s.ci, 1)}" required`, s.co)}</label>
      <label><span>Guests</span><select name="g">${[1, 2, 3, 4, 5, 6].map(n => `<option ${n === s.g ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <button class="go" type="submit">${icon('search')} Search</button>
    </form>
    <span id="dest-note" class="sr-only">Lucid works for any city. ${esc(state.config.city.name)} is the pilot city loaded in this prototype; other cities are planned.</span>
    <form class="ask" id="askf">
      <span class="label">Or ask</span>
      <div class="field">${icon('spark')}<input name="ask" aria-label="Describe your ideal stay" value="${esc(q.ask || '')}" placeholder="${matchMedia('(max-width: 600px)').matches ? 'Ask: under 900 MAD, breakfast' : '“A hotel under 900 MAD a night for two, with breakfast and a restaurant”'}">${canListen ? `<button class="iconbtn ask-mic" type="button" id="askmic" aria-label="Speak your request" aria-pressed="false">${icon('mic', 'sm')}</button>` : ''}<button class="btn sm ask-go" type="submit">Ask</button></div>
    </form>
  </div></section>
  <div class="wrap page"><div class="results">
    <aside class="filters" aria-label="Filters"><details ${matchMedia('(max-width: 1100px)').matches ? '' : 'open'}><summary>${icon('list', 'sm')} Filters &amp; sort</summary><form id="ff">
      <h4>Property type</h4><div class="chips">${[['any', 'All'], ['hotel', 'Hotels'], ['riad', 'Riads']].map(([v, l]) => `<label class="chip"><input type="radio" name="type" value="${v}" ${(q.type || 'any') === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
      <h4>Nightly budget</h4><select class="select" name="max" aria-label="Nightly budget">${[['', 'Any price'], ['600', 'Up to 600 MAD'], ['900', 'Up to 900 MAD'], ['1200', 'Up to 1,200 MAD'], ['1600', 'Up to 1,600 MAD'], ['2500', 'Up to 2,500 MAD']].map(([v, l]) => `<option value="${v}" ${q.max === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <h4>Star rating (hotels)</h4><div class="chips">${[['', 'Any'], ['3', '3★+'], ['4', '4★+'], ['5', '5★']].map(([v, l]) => `<label class="chip"><input type="radio" name="stars" value="${v}" ${(q.stars || '') === v ? 'checked' : ''}>${l}</label>`).join('')}</div>
      <h4>Room type</h4><select class="select" name="room" aria-label="Room type">${[['', 'Any room'], ['single', 'Single'], ['double', 'Double'], ['twin', 'Twin'], ['suite', 'Suite'], ['room', 'Standard room']].map(([v, l]) => `<option value="${v}" ${q.room === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <h4>Amenities</h4><div class="chips">${AMEN_FILTERS.map(a => `<label class="chip"><input type="checkbox" name="amen" value="${a}" ${amen.includes(a) ? 'checked' : ''}>${amenityLabel(a)}</label>`).join('')}</div>
      <h4>Sort by</h4><select class="select" name="sort" aria-label="Sort results">${[['relevance', 'Relevance'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low']].map(([v, l]) => `<option value="${v}" ${(q.sort || 'relevance') === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <p class="small muted" style="margin-top:18px">Demo catalog: sample properties in ${esc(state.config.city.name)}, the pilot city. Prices in MAD, set by the server.</p>
    </form></details></aside>
    <section aria-live="polite" aria-busy="true" id="res">${q.ask ? `<div class="agent-answer">${thinking('Finding stays that match your request…')}</div>` : ''}${'<div class="skeleton" style="height:210px;margin-bottom:16px"></div>'.repeat(3)}</section>
  </div></div>`;

  const navTo = (extra = {}) => {
    const f = new FormData($('#sf')), ff = new FormData($('#ff'));
    const next = { ci: f.get('ci'), co: f.get('co'), g: f.get('g'), type: ff.get('type') === 'any' ? '' : ff.get('type'), max: ff.get('max'), stars: ff.get('stars'), room: ff.get('room'), amen: ff.getAll('amen').join(','), sort: ff.get('sort'), ...extra };
    go('/?' + qs(next) + '&keepScroll=1');
  };
  $('#sf').addEventListener('submit', e => { e.preventDefault(); navTo({ ask: '' }); });
  $('#sf [name=ci]').addEventListener('change', e => { const co = $('#sf [name=co]'); co.min = addDays(e.target.value, 1); if (co.value <= e.target.value) co.value = addDays(e.target.value, 2); });
  $('#ff').addEventListener('change', () => navTo({ ask: q.ask }));
  $('#askf').addEventListener('submit', e => { e.preventDefault(); const a = new FormData(e.target).get('ask').trim(); if (a) navTo({ ask: a, type: '', max: '', amen: '', stars: '', room: '' }); });
  if ($('#askmic')) {
    let rec = null;
    $('#askmic').onclick = () => {
      if (rec) { rec.stop(); return; }
      const box = $('#askf [name=ask]');
      rec = listen(appLang() !== 'en' ? appLang() : navigator.language || 'en-US', { interim: true,
        onText: (fin, tmp) => { box.value = (fin + tmp).trim(); },
        onEnd: err => { rec = null; $('#askmic').classList.remove('on'); $('#askmic').setAttribute('aria-pressed', 'false');
          if (err && err !== 'no-speech' && err !== 'aborted') toast('Microphone unavailable. You can type instead.');
          else if (box.value.trim().length >= 3) $('#askf').requestSubmit(); } });
      if (rec) { $('#askmic').classList.add('on'); $('#askmic').setAttribute('aria-pressed', 'true'); } else toast('Microphone unavailable. You can type instead.');
    };
  }
  if (q.ask) $('#askf').classList.add('thinking');

  const res = $('#res');
  try {
    let data, agent = null;
    if (q.ask) {
      agent = await api('/api/agent/discover', { method: 'POST', body: { prompt: q.ask, check_in: s.ci, check_out: s.co, guests: s.g } });
      data = { results: agent.results, stay: agent.stay || { check_in: s.ci, check_out: s.co, guests: s.g } };
    } else {
      data = await api('/api/search?' + qs({ check_in: s.ci, check_out: s.co, guests: s.g, type: q.type, max_price: q.max, stars_min: q.stars, room: q.room, amenities: amen.join(','), sort: q.sort }));
    }
    const stay = data.stay;
    const matchFor = id => agent?.matches.find(m => m.property_id === id);
    let list = data.results;
    if (agent) list = [...list].sort((a, b) => (matchFor(b.id) ? 1 : 0) - (matchFor(a.id) ? 1 : 0) || agent.matches.findIndex(m => m.property_id === a.id) - agent.matches.findIndex(m => m.property_id === b.id));
    const counts = { hotel: list.filter(p => p.type === 'hotel').length, riad: list.filter(p => p.type === 'riad').length };
    res.innerHTML = `
      ${agent ? `<div class="agent-answer"><header><span class="spark">${icon('spark', 'sm')}</span>Stay finder ${agent.mode === 'live' ? '<span class="tag green">OpenAI agent</span>' : '<span class="tag amber">Rule-based fallback</span>'}</header>
        <p>${esc(agent.summary)}</p>
        <p class="small muted">Understood: ${agent.criteria.guests} guest${agent.criteria.guests > 1 ? 's' : ''}${agent.criteria.max_price ? ` · up to ${money(agent.criteria.max_price)} / night` : ''}${agent.criteria.type && agent.criteria.type !== 'any' ? ` · ${agent.criteria.type}` : ''}${agent.criteria.amenities?.length ? ' · ' + agent.criteria.amenities.map(amenityLabel).join(', ') : ''}</p>
        ${aiNotice(agent.mode, agent.ai_error)}
        <p class="small"><a href="#/?${qs({ ci: s.ci, co: s.co, g: s.g })}">Clear and show all stays</a></p></div>` : ''}
      <div class="spread" style="margin-bottom:12px"><p class="muted"><b style="color:var(--ink)">${list.length} stay${list.length === 1 ? '' : 's'}</b></p><span class="tag demo">Demo data</span></div>
      ${list.length ? list.map(p => card(p, stay, matchFor(p.id))).join('') : `<div class="sheet empty">${icon('search')}<h3>No stays match</h3><p>Try fewer amenities, a higher budget or other dates. Availability is real: rooms already booked are not shown.</p><a class="btn quiet" href="#/?${qs({ ci: s.ci, co: s.co, g: s.g })}">Reset filters</a></div>`}`;
  } catch (e) { res.innerHTML = errorBox(e); }
  finally { $('#askf')?.classList.remove('thinking'); }
  res.setAttribute('aria-busy', 'false');
}

function card(p, stay, match) {
  const room = match ? p.rooms.find(r => r.id === match.room_type_id) || p.rooms[0] : p.rooms[0];
  const href = `#/property/${p.id}?${qs({ ci: stay.check_in, co: stay.check_out, g: stay.guests, room: room.id })}`;
  return `<a class="card" href="${href}" aria-label="${esc(p.name)}, ${p.type}, from ${room.quote.nightly_avg} MAD per night">
    <div class="ph">${p.images[0] ? `<img src="${esc(p.images[0])}" alt="" loading="lazy">` : ''}${match ? '<span class="matchbadge">Matches your request</span>' : ''}</div>
    <div class="bd">${typeTag(p)}<h3>${esc(p.name)}</h3>
      ${amenList(p.amenities)}
      <p class="mini">${icon('bed', 'sm')} ${p.rooms.map(r => esc(r.name)).join(' · ')}${p.activities?.length ? ` <span class="sep">·</span> ${icon('spark', 'sm')} ${p.activities.length} activit${p.activities.length > 1 ? 'ies' : 'y'}` : ''}</p>
      ${match ? `<p class="why"><b>Why it matches:</b> ${esc(match.reason)}</p>` : ''}
    </div>
    <div class="pr"><div class="price"><small>${esc(room.name)}</small><b>${money(room.quote.nightly_avg)}</b></div>
      ${room.quote.left <= 2 ? `<span class="left-badge">Only ${room.quote.left} left</span>` : ''}<span class="btn blue sm">View stay ${icon('arrow', 'sm')}</span></div></a>`;
}

/* ---------- property ---------- */
export async function propertyPage(main, { params: [id], q, state }) {
  const s = stayFrom(q, state.config);
  main.innerHTML = `<div class="wrap page"><div class="skeleton" style="height:420px"></div></div>`;
  let d;
  try { d = await api(`/api/properties/${id}?` + qs({ check_in: s.ci, check_out: s.co, guests: s.g })); }
  catch (e) { main.innerHTML = `<div class="wrap page">${errorBox(e)}<p style="margin-top:12px"><a href="#/">Back to search</a></p></div>`; return; }
  const p = d.property, stay = d.stay;
  let selected = q.room && d.rooms.find(r => r.id === q.room && r.fits && r.quote?.left > 0) ? q.room : (d.rooms.find(r => r.fits && r.quote?.left > 0)?.id || null);
  const info = p.info || {};
  const infoRows = [['breakfast', 'coffee', 'Breakfast'], ['restaurant', 'utensils', 'Restaurant'], ['dinner', 'utensils', 'Dinner'], ['cafe', 'coffee', 'Café'], ['pool', 'pool', 'Pool'], ['spa', 'spark', 'Spa'], ['hammam', 'spark', 'Hammam'], ['checkin', 'clock', 'Check-in & out'], ['chauffeur', 'car', 'Chauffeur'], ['wifi', 'wifi', 'Wi-Fi']].filter(([k]) => info[k]);

  main.innerHTML = `<div class="wrap page">
    <p style="margin-bottom:14px"><a href="#/?${qs({ ci: s.ci, co: s.co, g: s.g })}">${icon('back', 'sm')} All stays</a></p>
    <div class="gallery">${p.images.slice(0, 3).map((src, i) => `<img src="${esc(src)}" alt="${i ? '' : esc(p.name)}" ${i ? 'loading="lazy"' : ''}>`).join('')}</div>
    <div class="prop-layout"><div class="stack">
      <div class="row">${typeTag(p)}<span class="tag demo">Demo property</span></div>
      <h1>${esc(p.name)}</h1>
      <p class="muted">${icon('pin', 'sm')} ${esc(p.address)}</p>
      <p style="max-width:68ch">${esc(p.description)}</p>
      ${amenList(p.amenities, 20)}
      <hr class="rule">
      <div class="section-title"><h2>Choose your room</h2></div>
      <form class="searchbar" id="pf" style="grid-template-columns:1fr 1fr .7fr auto;box-shadow:none;border:1.5px solid var(--line)">
        <label><span>Check-in</span>${dateField(`name="ci" min="${state.config.today}"`, s.ci)}</label>
        <label><span>Check-out</span>${dateField(`name="co" min="${addDays(s.ci, 1)}"`, s.co)}</label>
        <label><span>Guests</span><select name="g">${[1, 2, 3, 4, 5, 6].map(n => `<option ${n === s.g ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        <button class="go" type="submit">Update</button></form>
      <div id="rooms" role="radiogroup" aria-label="Rooms">${d.rooms.map(r => roomRow(r, stay, selected)).join('')}</div>
      <hr class="rule">
      <h2>Good to know</h2>
      <div class="facts">${infoRows.map(([k, ic, l]) => `<div>${icon(ic)}<p><b>${l}</b><br><span class="muted small">${esc(info[k])}</span></p></div>`).join('')}</div>
      ${d.activities.length ? `<hr class="rule"><h2>Activities${stay ? ` on ${fmtDate(stay.check_in)}` : ''}</h2><div class="act-list">${d.activities.map(a => `<div class="act"><time>${a.time}</time><div><b>${esc(a.title)}</b> <span class="muted small">· ${esc(a.place)}</span><p class="small muted">${esc(a.description)}</p></div></div>`).join('')}</div>` : ''}
      <hr class="rule"><h2>Services during your stay</h2>
      <p class="muted">${p.services.map(x => ({ cleaning: 'Cleaning on request', chauffeur: 'Chauffeur', concierge: 'AI concierge', maintenance: 'Maintenance', room_service: 'Room service' }[x] || x)).join(' · ')}. Requests go straight to the team through My Stay.</p>
    </div>
    <aside class="summary-box"><div class="sheet" id="summary"></div></aside></div></div>`;

  const renderSummary = () => {
    const r = d.rooms.find(x => x.id === selected);
    const box = $('#summary');
    if (!stay) { box.innerHTML = `<p>Choose valid dates to see prices.</p>`; return; }
    if (!r) { box.innerHTML = `<h3>No room available</h3><p class="muted" style="margin-top:8px">Nothing fits ${stay.guests} guest${stay.guests > 1 ? 's' : ''} on these dates. Try other dates or fewer guests.</p>`; return; }
    box.innerHTML = summaryHtml(p, r, stay) + `<a class="btn primary lg" style="width:100%;margin-top:16px" href="#/checkout/${r.id}?${qs({ ci: stay.check_in, co: stay.check_out, g: stay.guests })}">Continue to checkout ${icon('arrow', 'sm')}</a>`;
  };
  renderSummary();
  $('#rooms').addEventListener('click', e => {
    const b = e.target.closest('[data-room]'); if (!b || b.disabled) return;
    selected = b.dataset.room; $$('.room').forEach(x => x.classList.toggle('selected', x.dataset.id === selected));
    $$('[data-room]').forEach(x => x.setAttribute('aria-checked', x.dataset.room === selected)); renderSummary();
    if (matchMedia('(max-width: 1100px)').matches) $('#summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#pf').addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target); go(`/property/${id}?` + qs({ ci: f.get('ci'), co: f.get('co'), g: f.get('g') })); });
}

function roomRow(r, stay, selected) {
  const ok = r.fits && r.quote && r.quote.left > 0;
  const why = !r.fits ? `Sleeps up to ${r.capacity}` : !r.quote ? 'Not bookable on these dates' : r.quote.left < 1 ? 'Sold out for these dates' : '';
  return `<div class="room ${ok ? '' : 'unavailable'} ${r.id === selected ? 'selected' : ''}" data-id="${r.id}">
    ${r.image ? `<img src="${esc(r.image)}" alt="" loading="lazy">` : '<div></div>'}
    <div><h4>${esc(r.name)}</h4><p class="small muted">${esc(r.beds)} · ${r.size_m2} m² · up to ${r.capacity} guest${r.capacity > 1 ? 's' : ''}</p><p class="small">${esc(r.description)}</p>
      ${ok && r.quote.left <= 2 ? `<p class="left-badge">Only ${r.quote.left} left</p>` : ''}${why ? `<p class="small err">${why}</p>` : ''}</div>
    <div class="price" style="text-align:right">${ok ? `<b>${money(r.quote.nightly_avg)}</b><small>avg. per night</small><small>${money(r.quote.total)} for ${stay.nights} night${stay.nights > 1 ? 's' : ''}</small>` : ''}
      <button class="btn ${r.id === selected ? 'blue' : 'quiet'} sm" style="margin-top:8px" data-room="${r.id}" role="radio" aria-checked="${r.id === selected}" ${ok ? '' : 'disabled'}>${ok ? 'Select' : 'Unavailable'}</button></div></div>`;
}

export function priceLines(price, guests) {
  return `<div class="lines">
    ${price.nights.map(n => `<div><span class="muted">${fmtDate(n.date)}</span><span>${money(n.price)}</span></div>`).join('')}
    <div><span>Room subtotal</span><span>${money(price.subtotal)}</span></div>
    <div><span>VAT ${Math.round(price.vat_rate * 100)}%</span><span>${money(price.vat)}</span></div>
    <div><span>City tax (${money(price.city_tax_rate)} × ${guests} guest${guests > 1 ? 's' : ''} × ${price.nights.length} night${price.nights.length > 1 ? 's' : ''})</span><span>${money(price.city_tax)}</span></div>
    <div><span>Service fees</span><span>${money(price.fees)}</span></div>
    <div class="total"><span>Total</span><span>${money(price.total)}</span></div></div>`;
}
function summaryHtml(p, r, stay) {
  return `<h3>${esc(r.name)}</h3><p class="muted small" style="margin:4px 0 14px">${esc(p.name)} · ${fmtDate(stay.check_in)} – ${fmtDate(stay.check_out)} · ${stay.guests} guest${stay.guests > 1 ? 's' : ''}</p>
    ${priceLines(r.quote, stay.guests)}
    <div class="notice ok small" style="margin-top:14px">${icon('shield', 'sm')}<div>${esc(p.terms.text)}</div></div>
    <p class="small muted" style="margin-top:8px">Taxes and rates are demo values.</p>`;
}

/* ---------- checkout ---------- */
export async function checkoutPage(main, { params: [roomId], q, state }) {
  const s = stayFrom(q, state.config);
  const pid = roomId.split('-')[0];
  main.innerHTML = `<div class="wrap page"><div class="skeleton" style="height:420px"></div></div>`;
  let d;
  try { d = await api(`/api/properties/${pid}?` + qs({ check_in: s.ci, check_out: s.co, guests: s.g })); }
  catch (e) { main.innerHTML = `<div class="wrap page">${errorBox(e)}</div>`; return; }
  const r = d.rooms.find(x => x.id === roomId), p = d.property, stay = d.stay;
  const idemKey = `lucid.idem.${roomId}.${s.ci}.${s.co}.${s.g}`;
  if (!sessionStorage.getItem(idemKey)) sessionStorage.setItem(idemKey, uid());
  let expected = r?.quote?.total;

  const soldOut = (msg) => {
    const alts = d.rooms.filter(x => x.id !== roomId && x.fits && x.quote?.left > 0);
    $('#co').innerHTML = `<div class="sheet stack" role="alert"><div class="notice bad">${icon('alert')}<div><b>Sold out.</b> ${esc(msg)}</div></div>
      <p>Nothing was charged and nothing was reserved. Pick another option:</p>
      ${alts.length ? alts.map(a => `<div class="spread"><span><b>${esc(a.name)}</b> · ${money(a.quote.nightly_avg)}/night · total ${money(a.quote.total)}</span><a class="btn blue sm" href="#/checkout/${a.id}?${qs({ ci: s.ci, co: s.co, g: s.g })}">Book this instead</a></div>`).join('') : '<p class="muted">No other room at this property is free for these dates.</p>'}
      <div class="row"><a class="btn quiet" href="#/property/${pid}?${qs({ ci: s.ci, co: s.co, g: s.g })}">Change dates</a><a class="btn line" href="#/?${qs({ ci: s.ci, co: s.co, g: s.g })}">See other stays</a></div></div>`;
  };

  main.innerHTML = `<section class="band"><div class="in">
      <div class="steps"><span>Search</span><span class="dot"></span><span>Room</span><span class="dot"></span><b>Guest details &amp; review</b><span class="dot"></span><span>Confirmation</span></div>
      <h1 style="margin-top:8px">Review and book</h1><p class="sub">${esc(p.name)} · ${esc(r?.name || '')}</p></div></section>
    <div class="wrap page"><div id="co"></div></div>`;
  if (!r || !r.quote || r.quote.left < 1 || !r.fits) { soldOut(!r ? 'This room no longer exists.' : !r.fits ? `${r.name} sleeps up to ${r.capacity}.` : `${r.name} is no longer available for these dates.`); return; }

  $('#co').innerHTML = `<div class="co-layout"><form class="sheet stack" id="cf" novalidate>
      <h2>Lead guest</h2>
      <div class="grid2">
        <label class="field"><span>Full name</span><input class="input" name="name" autocomplete="name" required></label>
        <label class="field"><span>Email</span><input class="input" type="email" name="email" autocomplete="email" required><small>Used with your reference to open My Stay.</small></label>
        <label class="field"><span>Phone (optional)</span><input class="input" type="tel" name="phone" autocomplete="tel"></label>
        <label class="field"><span>Country (optional)</span><input class="input" name="country" autocomplete="country-name"></label>
        <label class="field"><span>Language for updates from the hotel</span><select class="select" name="lang">${LANGS.filter(([c]) => c !== 'ary').map(([c, l]) => `<option value="${c}" ${c === 'en' ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      </div>
      <label class="field"><span>Special requests (optional)</span><textarea class="textarea" name="notes" placeholder="Arrival time, dietary needs…"></textarea></label>
      <hr class="rule">
      <h2>Payment</h2>
      <div class="paybox"><label class="row" style="align-items:flex-start;gap:12px"><input type="radio" name="pay" value="demo" checked style="margin-top:5px"><span><b>Demo payment</b> <span class="tag demo">Simulated</span><br><span class="small muted">This prototype does not take card details and charges nothing. Confirming creates a real reservation in the demo system and a payment reference marked DEMO.</span></span></label></div>
      <div id="formerr" aria-live="assertive"></div>
      <button class="btn primary lg" type="submit" id="confirm">Confirm booking · ${money(r.quote.total)}</button>
      <p class="small muted">By confirming you accept the cancellation terms shown on the right.</p>
    </form>
    <aside class="summary-box"><div class="sheet" id="rev">${reviewHtml(p, r, stay)}</div></aside></div>`;

  $('#cf').addEventListener('submit', async e => {
    e.preventDefault();
    const f = new FormData(e.target), btn = $('#confirm'), errEl = $('#formerr');
    errEl.innerHTML = '';
    const name = f.get('name').trim(), email = f.get('email').trim();
    $('[name=name]').setAttribute('aria-invalid', name.length < 2); $('[name=email]').setAttribute('aria-invalid', !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errEl.innerHTML = errorBox('Enter the lead guest\'s full name and a valid email.'); $('[aria-invalid=true]')?.focus(); return; }
    busy(btn, true);
    try {
      const out = await api('/api/bookings', { method: 'POST', body: { room_type_id: roomId, check_in: s.ci, check_out: s.co, guests: s.g, expected_total: expected, idem_key: sessionStorage.getItem(idemKey), payment: { method: 'demo' },
        guest: { name, email, phone: f.get('phone'), country: f.get('country'), lang: f.get('lang'), notes: f.get('notes') } } });
      store.guest = out.guest_token; store.stayRef = out.reservation.ref; sessionStorage.removeItem(idemKey);
      rerenderTop(); go('/confirmation/' + out.reservation.ref);
    } catch (err) {
      busy(btn, false);
      if (err.body?.error === 'sold_out') soldOut(err.message);
      else if (err.body?.error === 'price_changed') {
        expected = err.body.quote.total; r.quote = err.body.quote; $('#rev').innerHTML = reviewHtml(p, r, stay);
        btn.textContent = `Confirm new total · ${money(expected)}`; errEl.innerHTML = `<div class="notice warn" role="alert">${icon('alert')}<div>${esc(err.message)}</div></div>`;
      } else errEl.innerHTML = errorBox(err);
    }
  });
}
function reviewHtml(p, r, stay) {
  return `<h3>Your stay</h3>
    <div class="lines" style="margin:12px 0 16px">
      <div><span class="muted">Property</span><span>${esc(p.name)}</span></div>
      <div><span class="muted">Room</span><span>${esc(r.name)}</span></div>
      <div><span class="muted">Check-in</span><span>${fmtDate(stay.check_in)} · from 14:00</span></div>
      <div><span class="muted">Check-out</span><span>${fmtDate(stay.check_out)}</span></div>
      <div><span class="muted">Guests</span><span>${stay.guests}</span></div></div>
    ${priceLines(r.quote, stay.guests)}
    <div class="notice ok small" style="margin-top:14px">${icon('shield', 'sm')}<div>${esc(p.terms.text)}</div></div>`;
}

/* ---------- confirmation ---------- */
export async function confirmationPage(main, { params: [ref] }) {
  main.innerHTML = `<div class="wrap page"><div class="skeleton" style="height:300px"></div></div>`;
  let d;
  try { d = await api('/api/stay', { auth: 'guest' }); }
  catch (e) { main.innerHTML = `<div class="wrap page">${errorBox(e)}<p style="margin-top:12px"><a href="#/find-booking">Find my booking</a></p></div>`; return; }
  const r = d.reservation;
  if (r.ref !== ref) { main.innerHTML = `<div class="wrap page">${errorBox('This confirmation belongs to another booking.')}</div>`; return; }
  main.innerHTML = `<section class="band"><div class="in"><div class="steps"><span>Search</span><span class="dot"></span><span>Room</span><span class="dot"></span><span>Guest details &amp; review</span><span class="dot"></span><b>Confirmation</b></div></div></section>
  <div class="wrap page stack" style="margin-top:-30px">
    <div class="confirm-hero"><div class="tick">${icon('check')}</div>
      <div><p class="muted">Booking confirmed · ${esc(r.property.name)}</p><p class="bigref ref">${esc(r.ref)}</p><p>Confirmation sent to ${esc(r.email)} <span class="small muted">(demo: no email is actually sent)</span></p></div>
      <a class="btn primary lg" href="#/my-stay">${icon('door')} Open My Stay</a></div>
    <div class="co-layout"><div class="sheet stack"><h2>Booking summary</h2>
      <div class="lines">
        <div><span class="muted">Guest</span><span>${esc(r.guest_name)}</span></div>
        <div><span class="muted">Room</span><span>${esc(r.room.name)}</span></div>
        <div><span class="muted">Dates</span><span>${fmtDate(r.check_in)} – ${fmtDate(r.check_out)} (${r.nights} night${r.nights > 1 ? 's' : ''})</span></div>
        <div><span class="muted">Guests</span><span>${r.guests}</span></div>
        <div><span class="muted">Payment</span><span>${esc(r.payment_ref)} <span class="tag demo">Simulated</span></span></div></div>
      <div class="notice ok small">${icon('shield', 'sm')}<div>${esc(r.policy)}</div></div>
      <p class="small muted">Keep your reference: with your email it opens My Stay on any device.</p></div>
      <aside class="sheet">${priceLines(r.price, r.guests)}</aside></div></div>`;
}
void nights;
