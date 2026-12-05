// Labeled demo entry point for the jury showcase.
import { $, $$, esc, icon, api, store, busy, errorBox, toast } from './ui.js';
import { go, rerenderTop, state } from './app.js';

export async function page(main) {
  const acc = await api('/api/demo/accounts');
  const ai = state.config.ai;
  main.innerHTML = `<section class="band"><div class="in"><h1>Demo access</h1><p class="sub">Seeded accounts and shortcuts for the live demo. Everyone here is fictional; every property and price is demo data.</p></div></section>
  <div class="wrap page stack">
    <div class="demo-panel">
      <div class="sheet stack"><h3>1 · Traveler</h3><p class="muted small">Start in Stays and book. Or open an existing stay:</p>
        ${acc.guests.map(g => `<button class="btn quiet" data-guest="${esc(g.ref)}|${esc(g.email)}">My Stay as ${esc(g.guest_name)} · <span class="ref">${esc(g.ref)}</span></button>`).join('')}
        <a class="btn primary" href="#/?ask=${encodeURIComponent('Find a hotel in Marrakech under 900 MAD per night for two people, with breakfast and a restaurant')}">Run the showcase search</a></div>
      <div class="sheet stack"><h3>2 · Hotel staff (second tab)</h3><p class="muted small">Open <a href="#/staff" target="_blank" rel="noopener">the staff workspace in a new tab</a> and keep it next to the guest tab. Password for all: <code>${esc(acc.password)}</code></p>
        ${acc.staff.map(u => `<p class="small"><b>${esc(u.name)}</b> · ${u.role} · ${esc(u.property_id)}<br><code>${esc(u.email)}</code></p>`).join('')}</div>
      <div class="sheet stack"><h3>3 · AI agent</h3>
        <p><span class="ai-chip ${ai.live ? 'live' : 'off'}">${ai.live ? 'OpenAI agent connected' : 'No OpenAI key: rule-based fallback'}</span></p>
        <p class="small muted">${ai.live ? `Model: ${esc(ai.model)}.` : 'Add OPENAI_API_KEY to .env and restart the server to enable the live agent.'}</p>
        <button class="btn quiet" id="verify">Run an end-to-end agent check</button><div id="vout" class="small"></div></div>
      <div class="sheet stack"><h3>Reset</h3><p class="muted small">Restores the clean showcase: reseeds properties, inventory, reservations, tasks and announcements. Signs out demo sessions.</p>
        <button class="btn danger" id="reset">Restore showcase data</button></div>
    </div></div>`;
  $$('[data-guest]').forEach(b => b.onclick = async () => {
    const [ref, email] = b.dataset.guest.split('|'); busy(b, true);
    try { const o = await api('/api/guest/login', { method: 'POST', body: { ref, email } }); store.guest = o.guest_token; store.stayRef = ref; rerenderTop(); go('/my-stay'); }
    catch (e) { busy(b, false); toast(esc(e.message)); }
  });
  $('#verify').onclick = async e => {
    busy(e.target, true);
    try {
      const o = await api('/api/agent/discover', { method: 'POST', body: { prompt: 'riad with breakfast for 2', check_in: state.config.demo_stay.check_in, check_out: state.config.demo_stay.check_out, guests: 2 } });
      $('#vout').innerHTML = o.mode === 'live' ? `<div class="notice ok">${icon('check', 'sm')}<div>Live agent answered and called ${o.trace.map(t => `<code>${esc(t.tool)}</code>`).join(', ')}. ${o.matches.length} grounded match(es).</div></div>`
        : `<div class="notice warn">${icon('alert', 'sm')}<div>Fallback answered. ${o.ai_error ? 'Agent error: ' + esc(o.ai_error) : 'No API key configured.'}</div></div>`;
    } catch (err) { $('#vout').innerHTML = errorBox(err); }
    busy(e.target, false);
  };
  $('#reset').onclick = async e => {
    if (!e.target.dataset.armed) { e.target.dataset.armed = 1; e.target.textContent = 'Click again to confirm reset'; return; }
    busy(e.target, true);
    try { await api('/api/demo/reset', { method: 'POST', body: {} }); store.guest = null; store.stayRef = null; store.staff = null; rerenderTop(); toast('Showcase data restored'); go('/'); }
    catch (err) { busy(e.target, false); $('#vout').innerHTML = errorBox(err); }
  };
}
