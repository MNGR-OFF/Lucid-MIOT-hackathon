import { $, $$, esc, icon, api, store, money, fmtDate, fmtDT, busy, errorBox, aiNotice, thread, STATUS, canListen, listen, toast, thinking } from './ui.js';
import { go, onCleanup, rerenderTop } from './app.js';
import { priceLines } from './stays.js';
import { appLang } from './i18n.js';

/* ---------- find booking ---------- */
export async function findPage(main) {
  main.innerHTML = `<section class="band"><div class="in"><h1>My Stay</h1><p class="sub">Open your booking with its reference and the email you booked with.</p></div></section>
  <div class="wrap page"><div class="co-layout">
    <form class="sheet stack" id="lf"><h2>Find my booking</h2>
      <label class="field"><span>Booking reference</span><input class="input ref" name="ref" placeholder="LUC-XXXXXX" autocomplete="off" required></label>
      <label class="field"><span>Email</span><input class="input" type="email" name="email" autocomplete="email" required></label>
      <div id="lerr" aria-live="assertive"></div>
      <button class="btn primary lg" type="submit">Open My Stay</button></form>
    <aside class="sheet stack"><h3>Demo guests</h3><p class="muted small">Seeded for the jury showcase. Not real people.</p>
      <button class="btn quiet" data-demo="LUC-DEMO01|sarah@example.com">Sarah Miller · Hôtel Amandier</button>
      <button class="btn quiet" data-demo="LUC-DEMO02|kenji@example.com">Kenji Sato · Riad Les Trois Citronniers</button>
      <p class="small muted">After a booking, My Stay opens automatically on this device.</p></aside></div></div>`;
  const login = async (ref, email, btn) => {
    busy(btn, true);
    try { const o = await api('/api/guest/login', { method: 'POST', body: { ref, email } }); store.guest = o.guest_token; store.stayRef = o.reservation.ref; rerenderTop(); go('/my-stay'); }
    catch (e) { busy(btn, false); $('#lerr').innerHTML = errorBox(e); }
  };
  $('#lf').addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target); login(f.get('ref').trim(), f.get('email').trim(), e.submitter); });
  $$('[data-demo]').forEach(b => b.addEventListener('click', () => { const [r, m] = b.dataset.demo.split('|'); login(r, m, b); }));
}

/* ---------- my stay ---------- */
export async function page(main) {
  if (!store.guest) return go('/find-booking');
  main.innerHTML = `<div class="wrap page"><div class="skeleton" style="height:420px"></div></div>`;
  let d;
  try { d = await api('/api/stay', { auth: 'guest' }); }
  catch (e) { if (e.status === 401) { store.guest = null; store.stayRef = null; return go('/find-booking'); } main.innerHTML = `<div class="wrap page">${errorBox(e)}</div>`; return; }
  const r = d.reservation, p = d.property, L = STATUS[r.lang] ? r.lang : 'en';
  const cancelled = r.status === 'cancelled';
  const chat = []; // issue conversation: {role, text}
  let tab = 'concierge';
  const seen = new Map(d.tickets.map(t => [t.ref, t.status + t.updates.length]));

  main.innerHTML = `<section class="band"><div class="in stay-head">
      <div><p class="sub" style="margin:8px 0 4px">My Stay · <span class="ref">${esc(r.ref)}</span></p>
        <h1 style="margin:0 0 6px">Welcome, ${esc(r.guest_name.split(' ')[0])}</h1>
        <p style="color:var(--blue-mist)">${esc(p.name)} · ${esc(r.room.name)} · ${fmtDate(r.check_in)} – ${fmtDate(r.check_out)} · ${r.guests} guest${r.guests > 1 ? 's' : ''}</p></div>
      <div class="row"><a class="btn on-blue" href="tel:${esc(p.phone.replace(/\s/g, ''))}">${icon('phone', 'sm')} Call reception</a><button class="btn on-blue" id="signout">${icon('logout', 'sm')} Sign out</button></div></div></section>
  <div class="wrap page">
    ${cancelled ? `<div class="notice bad" role="status">${icon('alert')}<div><b>This booking was cancelled</b> on ${fmtDT(r.cancelled_at)}. Requests are closed. <a href="#/">Find another stay</a></div></div>` : ''}
    <div class="tabs stay-views" role="tablist" aria-label="My Stay">
      <button role="tab" id="v-req" aria-controls="view-req" aria-selected="true" data-view="req">${icon('tasks', 'sm')}Your requests</button>
      <button role="tab" id="v-ann" aria-controls="view-ann" aria-selected="false" data-view="ann">${icon('megaphone', 'sm')}Hotel announcements <span class="count" id="anncount" hidden></span></button></div>
    <section id="view-ann" role="tabpanel" aria-labelledby="v-ann" class="stack" hidden><div id="ann" class="stack"></div></section>
    <div class="stay-grid" id="view-req" role="tabpanel" aria-labelledby="v-req">
      <section class="stack" aria-labelledby="req-h">
        <div class="sheet stack">
          <div class="spread"><h2 id="req-h">Report an issue</h2>${d.ai ? '<span class="tag green">OpenAI agent</span>' : '<span class="tag amber">AI offline · rules</span>'}</div>
          <p class="muted small">Write or speak in your own language. The assistant asks if something is missing, then sends a task to the right team in French. You'll see every update here in your language.</p>
          <div class="chat" id="chat" aria-live="polite"></div>
          <form class="composer" id="issuef">
            <label class="sr-only" for="issue">Describe the issue</label>
            <textarea class="textarea" id="issue" name="text" rows="2" placeholder="e.g. The air conditioning in my room isn't working" ${cancelled ? 'disabled' : ''}></textarea>
            ${canListen ? `<button type="button" class="iconbtn" id="mic" aria-label="Speak your request" aria-pressed="false">${icon('mic')}</button>` : ''}
            <button class="btn primary" type="submit" ${cancelled ? 'disabled' : ''}>Send</button>
          </form>
          <p class="small muted">${canListen ? '' : 'Voice input is not supported in this browser; typing works everywhere. '}No AI? <button class="btn line sm" id="manual" type="button" ${cancelled ? 'disabled' : ''}>Send to staff as written</button></p>
        </div>
        <div><div class="section-title"><h2>Your requests</h2><span class="small muted" id="live">Live · updates every few seconds</span></div><div id="tickets"></div></div>
      </section>
      <section aria-label="Stay services">
        <div class="tabs" role="tablist" id="tabs">${[['concierge', 'Concierge', 'chat'], ['feedback', 'Feedback', 'feedback'], ['today', 'Today', 'sun'], ['cleaning', 'Cleaning', 'broom'], ...(p.services.includes('chauffeur') ? [['chauffeur', 'Chauffeur', 'car']] : []), ['booking', 'Booking', 'bed']]
          .map(([k, l, ic]) => `<button role="tab" id="tab-${k}" aria-controls="panel" aria-selected="${k === tab}" data-tab="${k}">${icon(ic, 'sm')}${l}</button>`).join('')}</div>
        <div class="sheet" id="panel" role="tabpanel" style="margin-top:12px"></div>
      </section>
    </div></div>`;

  $('#signout').onclick = async () => { try { await api('/api/logout', { method: 'POST', auth: 'guest' }); } catch { /* signed out locally anyway */ } store.guest = null; store.stayRef = null; rerenderTop(); go('/'); };

  $$('[data-view]').forEach(b => b.onclick = () => {
    $$('[data-view]').forEach(x => x.setAttribute('aria-selected', x === b));
    $('#view-req').hidden = b.dataset.view !== 'req'; $('#view-ann').hidden = b.dataset.view !== 'ann';
  });
  const renderAnn = () => { const n = d.announcements.length; $('#anncount').hidden = !n; $('#anncount').textContent = n;
    $('#ann').innerHTML = n ? d.announcements.map(a => `<div class="announce" role="note">${icon('megaphone')}<div><h4>${esc(a.title_en)}</h4><p>${esc(a.body_en)}</p><p class="small" style="margin-top:4px">Updated ${fmtDT(a.updated_at)}</p></div></div>`).join('') : `<div class="sheet empty">${icon('megaphone')}<p>No announcements from the hotel right now. News like a closed pool or a special dinner shows up here.</p></div>`; };
  const renderTickets = (fresh) => {
    $('#tickets').innerHTML = d.tickets.length ? d.tickets.map(t => `<article class="ticket ${t.ref === fresh ? 'fresh' : ''}" aria-label="${esc(t.title)}">
      <div class="spread"><div><span class="tag">${esc({ issue: 'Issue', cleaning: 'Cleaning', chauffeur: 'Chauffeur', service: 'Request' }[t.kind])}</span> <b>${esc(t.title)}</b></div><span class="ref small muted">${esc(t.ref)}</span></div>
      ${thread(t.status, L)}
      ${t.summary ? `<p class="small">${esc(t.summary)}</p>` : ''}
      ${t.scheduled_for ? `<p class="small muted">${icon('clock', 'sm')} ${esc(t.scheduled_for)}</p>` : ''}
      ${t.updates.length ? `<div class="updates">${t.updates.map(u => `<div class="update"><b>${esc((STATUS[L] || STATUS.en)[u.status])}</b> · ${fmtDT(u.at)}${u.note ? `<br>${esc(u.note)}` : u.note_original ? `<br><span lang="fr">${esc(u.note_original)}</span> <span class="small muted">(staff note in French; automatic translation unavailable)</span>` : ''}</div>`).join('')}</div>` : ''}
      <p class="small muted" style="margin-top:8px">Sent ${fmtDT(t.created_at)}${t.source === 'agent' ? ` · created by the assistant${t.ai_mode === 'fallback' ? ' (rules)' : ''}` : t.source === 'feedback' ? ' · from your feedback' : ''}</p></article>`).join('')
      : `<div class="sheet empty">${icon('tasks')}<p>No requests yet. Anything you report appears here with live status from the team.</p></div>`;
  };
  const renderChat = () => { $('#chat').innerHTML = chat.map(m => `<div class="msg ${m.role}"><span class="notranslate">${esc(m.text)}</span>${m.extra || ''}</div>`).join(''); $('#chat').scrollTop = 1e6; };

  const panels = {
    today: () => `<h3>Today at ${esc(p.name)}</h3>
      ${d.activities.length ? `<div class="act-list" style="margin-top:8px">${d.activities.map(a => `<div class="act"><time>${a.time}</time><div><b>${esc(a.title)}</b> <span class="small muted">· ${esc(a.place)}</span><p class="small muted">${esc(a.description)}</p></div></div>`).join('')}</div>` : '<p class="muted">No activities scheduled today.</p>'}
      <hr class="rule"><h4>Contact</h4><p class="small">${icon('phone', 'sm')} ${esc(p.phone)} · ${icon('mail', 'sm')} ${esc(p.email)}</p><p class="small muted">${esc(p.address)}</p>
      ${p.info.breakfast ? `<p class="small" style="margin-top:8px"><b>Breakfast:</b> ${esc(p.info.breakfast)}</p>` : ''}`,
    concierge: () => `<h3>Concierge</h3><p class="small muted">Ask about the hotel, the city or your plans. Private matters go to reception.</p>
      <div class="row" style="margin:12px 0">${['What time is breakfast?', 'What\'s on today?', 'What is the Wi-Fi password?', 'How much is an airport transfer?'].map(x => `<button class="chip" data-ask="${esc(x)}">${esc(x)}</button>`).join('')}</div>
      <div class="chat" id="cchat"></div>
      <form class="composer" id="cf" style="margin-top:10px"><label class="sr-only" for="cq">Ask the concierge</label><input class="input" id="cq" placeholder="Ask anything about your stay"><button class="btn blue">Ask</button></form>
      <p class="small muted" style="margin-top:8px">Need a person? Call reception: ${esc(p.phone)}</p>`,
    cleaning: () => `<h3>Room cleaning</h3><form class="stack" id="clf" style="margin-top:10px">
      <div class="row"><label class="chip"><input type="radio" name="when" value="now" checked>As soon as possible</label><label class="chip"><input type="radio" name="when" value="scheduled">At a time</label></div>
      <label class="field"><span>Preferred time</span><input class="input" type="time" name="time" value="11:00" min="08:00" max="18:00"></label>
      <label class="field"><span>Note for housekeeping (optional)</span><input class="input" name="note" placeholder="e.g. fresh towels too"></label>
      <div id="clerr"></div><button class="btn primary" ${cancelled ? 'disabled' : ''}>Request cleaning</button></form>`,
    chauffeur: () => `<h3>Chauffeur</h3><p class="small muted">${esc(p.info.chauffeur || '')}</p><form class="stack" id="chf" style="margin-top:10px">
      <label class="field"><span>Pickup</span><input class="input" name="pickup" value="${esc(p.name)}" required></label>
      <label class="field"><span>Destination</span><input class="input" name="destination" list="dests" placeholder="e.g. Marrakech Menara Airport" required>
        <datalist id="dests"><option>Marrakech Menara Airport (RAK)</option><option>Jemaa el-Fna</option><option>Jardin Majorelle</option><option>Marrakech train station</option></datalist></label>
      <div class="grid2"><label class="field"><span>Date and time</span><input class="input" type="datetime-local" name="time" required></label>
      <label class="field"><span>Passengers</span><input class="input" type="number" name="passengers" min="1" max="7" value="${r.guests}"></label></div>
      <div id="cherr"></div><button class="btn primary" ${cancelled ? 'disabled' : ''}>Send request to the property</button></form>`,
    feedback: () => `<h3>How is your stay?</h3><form class="stack" id="fbf" style="margin-top:10px">
      <fieldset class="row" style="border:0;padding:0;margin:0"><legend class="label-text" style="margin-bottom:6px">Rating</legend>${[1, 2, 3, 4, 5].map(n => `<label class="chip"><input type="radio" name="rating" value="${n}" ${n === 4 ? 'checked' : ''}>${n} ${icon('star', 'sm')}</label>`).join('')}</fieldset>
      <label class="field"><span>Your feedback, in any language</span><textarea class="textarea" name="text" placeholder="Tell us what you liked or what we can fix"></textarea></label>
      <div id="fbres" aria-live="polite"></div><button class="btn blue" ${cancelled ? 'disabled' : ''}>Send feedback</button></form>
      ${d.feedback.length ? `<hr class="rule"><h4>Sent</h4>${d.feedback.map(f => `<p class="small" style="margin-top:6px">${'★'.repeat(f.rating)} · ${esc(f.text)} <span class="muted">${f.ticket_id ? '· follow-up opened' : ''}</span></p>`).join('')}` : ''}`,
    booking: () => `<h3>Booking ${esc(r.ref)}</h3><div class="lines" style="margin:12px 0">
        <div><span class="muted">Status</span><span>${cancelled ? '<span class="tag red">Cancelled</span>' : '<span class="tag green">Confirmed</span>'}</span></div>
        <div><span class="muted">Room</span><span>${esc(r.room.name)}</span></div><div><span class="muted">Dates</span><span>${fmtDate(r.check_in)} – ${fmtDate(r.check_out)}</span></div>
        <div><span class="muted">Payment</span><span>${esc(r.payment_ref)} (simulated)</span></div></div>
      ${priceLines(r.price, r.guests)}
      <div class="notice small" style="margin-top:14px">${icon('shield', 'sm')}<div>${esc(r.policy)}${r.cancellable ? ` Free cancellation until ${fmtDT(r.cancel_deadline)}.` : ''}</div></div>
      <div id="cxl" style="margin-top:14px">${r.cancellable ? `<button class="btn danger" id="cx1">Cancel booking</button>` : cancelled ? '' : '<p class="small muted">The free cancellation window has passed. Contact the property to change this booking.</p>'}</div>`,
  };

  const bindPanel = () => {
    $('#panel').innerHTML = panels[tab]();
    $('#panel').setAttribute('aria-labelledby', 'tab-' + tab);
    if (tab === 'concierge') {
      const cchat = [];
      const ask = async (qtext) => {
        cchat.push({ role: 'guest', text: qtext }, { role: 'agent', text: '', extra: thinking() }); draw();
        try { const o = await api('/api/stay/concierge', { method: 'POST', auth: 'guest', body: { question: qtext } }); cchat[cchat.length - 1] = { role: 'agent', text: o.answer, extra: (o.mode !== 'live' ? '<p class="small" style="margin-top:6px">AI offline: answered from property facts by keyword.</p>' : '') }; }
        catch (e) { cchat[cchat.length - 1] = { role: 'agent', text: e.message }; }
        draw();
      };
      const draw = () => { $('#cchat').innerHTML = cchat.map(m => `<div class="msg ${m.role}"><span class="notranslate">${esc(m.text)}</span>${m.extra || ''}</div>`).join(''); $('#cchat').scrollTop = 1e6; };
      $$('[data-ask]').forEach(b => b.onclick = () => ask(b.textContent.trim()));  // the visible, translated question, so the answer comes back in the app language
      $('#cf').onsubmit = e => { e.preventDefault(); const v = $('#cq').value.trim(); if (v) { $('#cq').value = ''; ask(v); } };
    }
    if (tab === 'cleaning') $('#clf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target), btn = e.submitter;
      busy(btn, true); $('#clerr').innerHTML = '';
      try { const o = await api('/api/stay/request', { method: 'POST', auth: 'guest', body: { kind: 'cleaning', text: f.get('note'), details: { when: f.get('when'), time: f.get('time') } } }); await refresh(o.ticket?.ref); toast(`${icon('check', 'sm')} Cleaning request ${esc(o.ticket?.ref || '')} sent`, 'yellow'); }
      catch (err) { $('#clerr').innerHTML = errorBox(err); }
      busy(btn, false);
    };
    if (tab === 'chauffeur') $('#chf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target), btn = e.submitter;
      if (!f.get('time')) { $('#cherr').innerHTML = errorBox('Choose a pickup date and time.'); return; }
      busy(btn, true); $('#cherr').innerHTML = '';
      try { const o = await api('/api/stay/request', { method: 'POST', auth: 'guest', body: { kind: 'chauffeur', text: '', details: { pickup: f.get('pickup'), destination: f.get('destination'), time: f.get('time').replace('T', ' '), passengers: f.get('passengers') } } }); await refresh(o.ticket?.ref); toast(`${icon('car', 'sm')} Chauffeur request ${esc(o.ticket?.ref || '')} sent`, 'yellow'); }
      catch (err) { $('#cherr').innerHTML = errorBox(err); }
      busy(btn, false);
    };
    if (tab === 'feedback') $('#fbf').onsubmit = async e => {
      e.preventDefault(); const f = new FormData(e.target), btn = e.submitter;
      if (f.get('text').trim().length < 3) { $('#fbres').innerHTML = errorBox('Write a few words first.'); return; }
      busy(btn, true);
      try {
        const o = await api('/api/stay/feedback', { method: 'POST', auth: 'guest', body: { text: f.get('text'), rating: f.get('rating') } });
        $('#fbres').innerHTML = `<div class="notice ok">${icon('check')}<div>Thank you. ${o.ticket ? (o.linked ? `It was added to your open request ${esc(o.ticket.ref)}, so the team won't duplicate work.` : `We spotted something to fix and opened ${esc(o.ticket.ref)} for the team.`) : 'Your feedback was shared with the team.'}${o.mode !== 'live' ? ' <span class="small">(analysed by rules: AI offline)</span>' : ''}</div></div>`;
        e.target.reset(); await refresh(o.ticket?.ref);
      } catch (err) { $('#fbres').innerHTML = errorBox(err); }
      busy(btn, false);
    };
    if (tab === 'booking' && $('#cx1')) $('#cx1').onclick = () => {
      $('#cxl').innerHTML = `<div class="notice warn" role="alert">${icon('alert')}<div><b>Cancel ${esc(r.ref)}?</b> Your room is released for other guests and this cannot be undone.<div class="row" style="margin-top:10px"><button class="btn danger" id="cx2">Yes, cancel booking</button><button class="btn line" id="cx0">Keep booking</button></div></div></div>`;
      $('#cx2').focus();
      $('#cx0').onclick = bindPanel;
      $('#cx2').onclick = async (ev) => { busy(ev.target, true); try { await api('/api/stay/cancel', { method: 'POST', auth: 'guest' }); toast('Booking cancelled. The room was released.'); page(main); } catch (err) { busy(ev.target, false); $('#cxl').insertAdjacentHTML('beforeend', errorBox(err)); } };
    };
  };

  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; tab = b.dataset.tab; $$('#tabs [role=tab]').forEach(x => x.setAttribute('aria-selected', x === b)); bindPanel(); });
  $('#tabs').addEventListener('keydown', e => { if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return; const t = $$('#tabs [role=tab]'); const i = t.findIndex(x => x.getAttribute('aria-selected') === 'true'); const n = t[(i + (e.key === 'ArrowRight' ? 1 : t.length - 1)) % t.length]; n.click(); n.focus(); });

  async function refresh(fresh) {
    try {
      const n = await api('/api/stay', { auth: 'guest' });
      for (const t of n.tickets) { const k = t.status + t.updates.length; if (seen.has(t.ref) && seen.get(t.ref) !== k && !fresh) toast(`${icon('bell', 'sm')} ${esc(t.ref)} · ${esc((STATUS[L] || STATUS.en)[t.status])}`, t.status === 'resolved' ? '' : 'yellow'); seen.set(t.ref, k); }
      Object.assign(d, n); renderTickets(fresh); renderAnn();
    } catch { /* keep the last view; next poll retries */ }
  }

  const sendIssue = async (manual = false) => {
    const ta = $('#issue'), text = ta.value.trim();
    if (text.length < 2) { ta.focus(); return; }
    const btn = $('#issuef [type=submit]'); busy(btn, true);
    chat.push({ role: 'guest', text }); ta.value = ''; renderChat();
    try {
      if (manual) {
        const o = await api('/api/stay/ticket', { method: 'POST', auth: 'guest', body: { text, kind: 'issue' } });
        chat.push({ role: 'agent', text: `Sent to staff as written (${o.ticket.ref}). It was not translated.` }); chat.length = 0; await refresh(o.ticket.ref);
      } else {
        chat.push({ role: 'agent', text: '', extra: thinking('Reading your request…') }); renderChat();
        const o = await api('/api/stay/request', { method: 'POST', auth: 'guest', body: { text, history: chat.slice(0, -2) } });
        chat.pop();
        if (o.outcome === 'needs_info') chat.push({ role: 'agent', text: (o.question || o.message), extra: aiNotice(o.mode, o.ai_error) });
        else {
          chat.push({ role: 'agent', text: o.message + (o.ticket ? ` · ${o.ticket.ref}` : ''), extra: aiNotice(o.mode, o.ai_error) });
          if (o.ticket) { await refresh(o.ticket.ref); setTimeout(() => { chat.length = 0; renderChat(); }, 12000); }
        }
      }
    } catch (e) { chat.pop(); chat.push({ role: 'agent', text: e.message + ' You can also send it to staff as written.' }); }
    renderChat(); busy(btn, false);
  };
  $('#issuef').onsubmit = e => { e.preventDefault(); sendIssue(false); };
  $('#issue').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendIssue(false); } });
  $('#manual').onclick = () => sendIssue(true);
  if ($('#mic')) {
    let rec = null;
    $('#mic').onclick = () => {
      if (rec) { rec.stop(); return; }
      const base = $('#issue').value;
      rec = listen(appLang() !== 'en' ? appLang() : r.lang || 'en', { interim: true, onText: (fin, tmp) => { $('#issue').value = (base + ' ' + fin + tmp).trim(); }, onEnd: (err) => { rec = null; $('#mic').classList.remove('on'); $('#mic').setAttribute('aria-pressed', 'false'); if (err && err !== 'no-speech') toast('Microphone unavailable: ' + esc(err) + '. You can type instead.'); } });
      if (rec) { $('#mic').classList.add('on'); $('#mic').setAttribute('aria-pressed', 'true'); } else toast('Microphone unavailable. You can type instead.');
    };
  }

  renderAnn(); renderTickets(); renderChat(); bindPanel();
  const timer = setInterval(() => { if (!document.hidden) refresh(); }, 4000);
  onCleanup(() => clearInterval(timer));
}
void money;
