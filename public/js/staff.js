// Staff and manager workspace. UI in French: staff read guest requests in their own language.
import { $, $$, esc, icon, api, store, money, fmtDate, fmtDT, busy, errorBox, thread, toast } from './ui.js';
import { go, onCleanup, state } from './app.js';

const KIND = { issue: ['Maintenance', 'wrench'], cleaning: ['Ménage', 'broom'], chauffeur: ['Chauffeur', 'car'], service: ['Service client', 'bell'] };
const ST = { new: 'Nouvelle', acknowledged: 'Prise en compte', in_progress: 'En cours', resolved: 'Résolue' };
const PRIO = { low: 'Basse', normal: 'Normale', high: 'Haute', urgent: 'Urgente' };
const TEAM = { maintenance: 'Maintenance', housekeeping: 'Étages', front_desk: 'Réception', chauffeur: 'Chauffeurs', restaurant: 'Restaurant', management: 'Direction' };
const CAT = { air_conditioning: 'Climatisation', plumbing: 'Plomberie', electrical: 'Électricité', noise: 'Bruit', housekeeping: 'Ménage', wifi: 'Wi-Fi', amenities: 'Équipements', billing: 'Facturation', safety: 'Sécurité', transport: 'Transport', food: 'Restauration', other: 'Autre', guest_service: 'Service client' };
const LANG = { en: 'anglais', fr: 'français', es: 'espagnol', de: 'allemand', it: 'italien', ar: 'arabe', ary: 'darija', ja: 'japonais', pt: 'portugais', nl: 'néerlandais', zh: 'chinois' };
const NEXT = { new: ['acknowledged', 'Prendre en compte'], acknowledged: ['in_progress', 'Démarrer'], in_progress: ['resolved', 'Marquer résolue'] };
const VIEWS = [['tasks', 'Tâches', 'tasks'], ['reservations', 'Réservations', 'calendar'], ['issues', 'Incidents', 'alert'], ['feedback', 'Avis clients', 'feedback'], ['analytics', 'Indicateurs', 'chart', 'manager'], ['announcements', 'Annonces', 'megaphone'], ['agent', 'Journal IA', 'spark']];
const ago = s => { const m = Math.round((Date.now() - new Date(s)) / 60000); return m < 1 ? "à l'instant" : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : fmtDT(s); };

export async function page(main, { params: [view = 'tasks'] }) {
  document.documentElement.lang = 'fr';
  onCleanup(() => { document.documentElement.lang = 'en'; document.title = state.config.app_name; });
  if (!store.staff) return loginView(main);
  let me;
  try { me = await api('/api/staff/me', { auth: 'staff' }); } catch { store.staff = null; return main.isConnected && loginView(main); }
  if (!main.isConnected) return; // the user navigated away while this loaded
  const mgr = me.user.role === 'manager';
  if (!VIEWS.some(v => v[0] === view)) view = 'tasks';
  main.innerHTML = `<div class="staff">
    <nav class="rail" aria-label="Espace équipe">
      <a class="logo" href="#/staff">${esc(state.config.app_name)} <span class="small" style="font-weight:600;color:var(--blue-mist)">équipe</span></a>
      <div class="prop">${esc(me.property.name)}</div>
      ${VIEWS.filter(v => !v[3] || mgr).map(([k, l, ic]) => `<a href="#/staff/${k}" ${k === view ? 'aria-current="page"' : ''}>${icon(ic)}<span>${l}</span>${k === 'tasks' ? '<span class="count" id="badge" hidden></span>' : ''}</a>`).join('')}
      <div class="who"><b>${esc(me.user.name)}</b>${mgr ? 'Responsable' : 'Équipe ' + esc(TEAM[me.user.team] || '')}<br><button class="btn on-blue sm" id="out" style="margin-top:10px">${icon('logout', 'sm')} Déconnexion</button></div>
    </nav>
    <main id="sv" tabindex="-1"></main></div>`;
  $('#out').onclick = async () => { try { await api('/api/logout', { method: 'POST', auth: 'staff' }); } catch { /* signed out locally anyway */ } store.staff = null; go('/staff'); };
  const sv = $('#sv');
  const views = { tasks, reservations, issues, feedback, analytics, announcements, agent };
  const ctx = { me, mgr, sv, reload: () => views[view](ctx) };
  await views[view](ctx);

  let last = null;
  const poll = async () => {
    try {
      const o = await api('/api/staff/overview', { auth: 'staff' });
      const b = $('#badge'); const n = o.counts.unseen || 0;
      if (b) { b.hidden = !n; b.textContent = n; }
      document.title = `${n ? `(${n}) ` : ''}${state.config.app_name} — Espace équipe`;
      const sig = `${o.counts.last_id}|${o.counts.open}|${o.counts.new}`;
      if (last && sig !== last) {
        if (o.counts.last_id !== Number(last.split('|')[0])) toast(`${icon('bell', 'sm')} Nouvelle tâche reçue`, 'yellow');
        const typing = sv.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (!typing && ['tasks', 'issues', 'reservations', 'feedback'].includes(view)) await ctx.reload();
      }
      last = sig;
    } catch (e) { if (e.status === 401) { store.staff = null; go('/staff'); } }
  };
  poll(); const t = setInterval(poll, 4000); onCleanup(() => clearInterval(t));
}

async function loginView(main) {
  let demo = null; try { demo = await api('/api/demo/accounts'); } catch { /* optional */ }
  main.innerHTML = `<div style="min-height:100vh;background:var(--blue-night);display:grid;place-items:center;padding:24px">
    <div class="sheet stack" style="width:min(440px,100%)">
      <a class="logo" href="#/" style="color:var(--blue)">${esc(state.config.app_name)}</a>
      <h1 style="font-size:1.6rem">Espace équipe</h1><p class="muted">Réservé au personnel et aux responsables des établissements.</p>
      <form class="stack" id="sl">
        <label class="field"><span>E-mail</span><input class="input" type="email" name="email" autocomplete="username" required></label>
        <label class="field"><span>Mot de passe</span><input class="input" type="password" name="password" autocomplete="current-password" required></label>
        <div id="serr" aria-live="assertive"></div><button class="btn blue lg">Se connecter</button></form>
      ${demo ? `<hr class="rule"><p class="label-text">Comptes de démonstration <span class="tag demo">Démo</span></p><p class="small muted">Personnes fictives pour la présentation au jury.</p>
        ${demo.staff.map(u => `<button class="btn quiet" data-u="${esc(u.email)}">${esc(u.name)} · ${u.role === 'manager' ? 'Responsable' : 'Équipe'} · ${esc(u.property_id)}</button>`).join('')}` : ''}
      <a class="small" href="#/">← Retour à l'espace voyageur</a></div></div>`;
  const login = async (email, password, btn) => {
    busy(btn, true);
    try { const o = await api('/api/staff/login', { method: 'POST', body: { email, password } }); store.staff = o.staff_token; go('/staff/tasks'); }
    catch (e) { busy(btn, false); $('#serr').innerHTML = errorBox(e); }
  };
  $('#sl').onsubmit = e => { e.preventDefault(); const f = new FormData(e.target); login(f.get('email'), f.get('password'), e.submitter); };
  $$('[data-u]').forEach(b => b.onclick = () => login(b.dataset.u, demo.password === 'demo1234' ? 'demo1234' : prompt('Mot de passe de démo') || '', b));
}

const head = (title, sub, right = '') => `<div class="staff-head"><div><h1 style="font-size:1.75rem">${title}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${right}</div>`;

/* ---------- tasks board ---------- */
async function tasks(ctx) {
  const { sv } = ctx;
  const filter = sessionStorage.getItem('lucid.taskFilter') || 'all';
  let list;
  try { list = await api('/api/staff/tickets', { auth: 'staff' }); } catch (e) { sv.innerHTML = errorBox(e); return; }
  const shown = list.filter(t => filter === 'all' || t.kind === filter);
  sv.innerHTML = head('Tâches', 'Demandes des clients : ménage, maintenance, service client, chauffeur. Mise à jour en direct.',
    `<div class="row" role="group" aria-label="Filtrer par type">${[['all', 'Toutes'], ...Object.entries(KIND).map(([k, [l]]) => [k, l])].map(([k, l]) => `<button class="chip" aria-pressed="${k === filter}" data-f="${k}">${l}</button>`).join('')}</div>`) +
    `<div class="board">${Object.keys(ST).map(s => { const col = shown.filter(t => t.status === s); return `<section class="col" aria-label="${ST[s]}"><h3>${ST[s]}<span class="muted">${col.length}</span></h3>${col.map(taskCard).join('') || `<p class="small muted" style="padding:4px">Aucune tâche.</p>`}</section>`; }).join('')}</div>`;
  $$('[data-f]', sv).forEach(b => b.onclick = () => { sessionStorage.setItem('lucid.taskFilter', b.dataset.f); ctx.reload(); });
  bindTaskActions(sv, ctx);
}
function taskCard(t) {
  const [kl, ki] = KIND[t.kind];
  const nx = NEXT[t.status];
  return `<article class="task ${t.seen ? '' : 'unseen'}" data-id="${t.id}" aria-label="${esc(t.title)}">
    <div class="spread"><span class="tag">${icon(ki, 'sm')} ${kl}</span><span class="ref small muted">${esc(t.ref)}</span></div>
    <h4>${esc(t.title)}</h4>
    <p class="small muted">${t.reservation ? `${esc(t.reservation.guest_name)} · ${esc(t.reservation.room || '')} · <span class="ref">${esc(t.reservation.ref)}</span>` : ''}</p>
    ${t.summary ? `<p>${esc(t.summary)}</p>` : ''}
    ${t.suggested_action ? `<p class="act-line"><b>Action suggérée :</b> ${esc(t.suggested_action)}</p>` : ''}
    ${t.scheduled_for ? `<p class="small">${icon('clock', 'sm')} Prévu : ${esc(t.scheduled_for)}</p>` : ''}
    ${t.kind === 'chauffeur' && t.details?.pickup ? `<p class="small">${icon('pin', 'sm')} ${esc(t.details.pickup)} → ${esc(t.details.destination)} · ${esc(t.details.passengers || '')} pers.</p>` : ''}
    <div class="row small"><span class="${t.priority === 'urgent' ? 'prio-urgent' : t.priority === 'high' ? 'prio-high' : 'muted'}"><b>Priorité ${PRIO[t.priority].toLowerCase()}</b></span><span class="muted">· ${TEAM[t.team] || ''}${t.assigned_to ? ' · ' + esc(t.assigned_to) : ''}</span></div>
    ${t.source === 'agent' ? `<span class="tag yellow">${icon('spark', 'sm')} Créée par l'agent IA${t.ai_mode === 'fallback' ? ' (règles)' : ''}</span>` : t.source === 'feedback' ? '<span class="tag yellow">Issue d\'un avis client</span>' : '<span class="tag demo">Saisie manuelle</span>'}
    ${t.guest_text ? `<details class="small"><summary>Message original du client (${LANG[t.guest_lang] || t.guest_lang})</summary><p style="margin-top:6px" lang="${esc(t.guest_lang)}">« ${esc(t.guest_text)} »</p></details>` : ''}
    ${t.updates.length ? `<div class="small muted">${t.updates.slice(-2).map(u => `${ST[u.status]} · ${esc(u.author)} · ${ago(u.at)}${u.note ? ` — ${esc(u.note)}` : ''}`).join('<br>')}</div>` : ''}
    <p class="small muted">Reçue ${ago(t.created_at)}</p>
    ${nx ? `<form class="stack" data-act="${t.id}"><label class="sr-only" for="n${t.id}">Note pour le client</label><input class="input" id="n${t.id}" name="note" placeholder="Note pour le client" aria-describedby="nh${t.id}"><span class="small muted" id="nh${t.id}">Traduite automatiquement dans sa langue.</span>
      <div class="row"><button class="btn ${nx[0] === 'resolved' ? 'blue' : 'primary'} sm" name="status" value="${nx[0]}">${nx[1]}</button>${t.status !== 'in_progress' ? `<button class="btn line sm" name="status" value="resolved">Résoudre</button>` : ''}</div></form>` : `<p class="small" style="color:var(--green)"><b>${icon('check', 'sm')} Résolue</b></p>`}
  </article>`;
}
function bindTaskActions(root, ctx) {
  $$('[data-act]', root).forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const btn = e.submitter; busy(btn, true);
    try {
      const o = await api(`/api/staff/tickets/${f.dataset.act}`, { method: 'PATCH', auth: 'staff', body: { status: btn.value, note: new FormData(f).get('note') } });
      toast(`${icon('check', 'sm')} ${esc(o.ticket.ref)} : ${ST[o.ticket.status]}${o.translation_mode === 'unavailable' ? ' (note non traduite : IA hors ligne)' : o.translation_mode === 'phrasebook' ? ' (note traduite par le lexique hors ligne)' : o.translation_mode === 'offline' ? ' (note traduite hors ligne)' : ''}`);
      await ctx.reload();
    } catch (err) { busy(btn, false); toast(esc(err.message)); }
  });
  $$('.task.unseen', root).forEach(el => el.addEventListener('pointerenter', () => { api(`/api/staff/tickets/${el.dataset.id}/seen`, { method: 'POST', auth: 'staff' }).catch(() => {}); }, { once: true }));
}

/* ---------- reservations ---------- */
async function reservations(ctx) {
  const { sv } = ctx; const f = sessionStorage.getItem('lucid.resFilter') || 'all';
  let list; try { list = await api('/api/staff/reservations', { auth: 'staff' }); } catch (e) { sv.innerHTML = errorBox(e); return; }
  const shown = list.filter(r => f === 'all' || r.status === f);
  const recent = Date.now() - 15 * 60000;
  sv.innerHTML = head('Réservations', `${list.filter(r => r.status === 'confirmed').length} confirmées · ${list.filter(r => r.status === 'cancelled').length} annulées. Les nouvelles réservations apparaissent en jaune.`,
    `<div class="row">${[['all', 'Toutes'], ['confirmed', 'Confirmées'], ['cancelled', 'Annulées']].map(([k, l]) => `<button class="chip" aria-pressed="${k === f}" data-f="${k}">${l}</button>`).join('')}</div>`) +
    `<div class="table-wrap"><table class="data"><thead><tr><th>Réf.</th><th>Client</th><th>Chambre</th><th>Arrivée</th><th>Départ</th><th>Pers.</th><th>Montant</th><th>Statut</th><th>Réservée</th></tr></thead><tbody>
    ${shown.map(r => `<tr class="${new Date(r.created_at) > recent ? 'highlight' : ''}"><td class="ref">${esc(r.ref)}</td><td>${esc(r.guest_name)} <span class="small muted">(${esc(r.lang)})</span></td><td>${esc(r.room)}</td><td>${fmtDate(r.check_in)}</td><td>${fmtDate(r.check_out)}</td><td>${r.guests}</td><td>${money(r.total)}</td>
      <td>${r.status === 'confirmed' ? '<span class="tag green">Confirmée</span>' : `<span class="tag red">Annulée</span><br><span class="small muted">${fmtDT(r.cancelled_at)}</span>`}</td><td class="small muted">${ago(r.created_at)}</td></tr>`).join('') || '<tr><td colspan="9" class="muted">Aucune réservation.</td></tr>'}
    </tbody></table></div>`;
  $$('[data-f]', sv).forEach(b => b.onclick = () => { sessionStorage.setItem('lucid.resFilter', b.dataset.f); ctx.reload(); });
}

/* ---------- issues ---------- */
async function issues(ctx) {
  const { sv } = ctx; const f = sessionStorage.getItem('lucid.issueFilter') || 'open';
  let list; try { list = (await api('/api/staff/tickets', { auth: 'staff' })).filter(t => t.kind === 'issue' || t.kind === 'service'); } catch (e) { sv.innerHTML = errorBox(e); return; }
  const shown = list.filter(t => f === 'all' || (f === 'open' ? t.status !== 'resolved' : t.status === 'resolved'));
  sv.innerHTML = head('Incidents', 'Catégorie, priorité et action proposées par l\'agent. Vérifiez et corrigez avant d\'agir.',
    `<div class="row">${[['open', 'Ouverts'], ['resolved', 'Résolus'], ['all', 'Tous']].map(([k, l]) => `<button class="chip" aria-pressed="${k === f}" data-f="${k}">${l}</button>`).join('')}</div>`) +
    `<div class="table-wrap"><table class="data"><thead><tr><th>Réf.</th><th>Incident</th><th>Catégorie</th><th>Priorité</th><th>Action suggérée</th><th>Affectation</th><th>Statut</th><th></th></tr></thead><tbody>
    ${shown.map(t => `<tr><td class="ref">${esc(t.ref)}<br><span class="small muted">${esc(t.reservation?.ref || '')}</span></td><td><b>${esc(t.title)}</b><br><span class="small muted">${esc(t.reservation?.guest_name || '')} · ${esc(t.reservation?.room || '')}</span></td>
      <td>${esc(CAT[t.category] || t.category)}</td><td class="${t.priority === 'urgent' ? 'prio-urgent' : t.priority === 'high' ? 'prio-high' : ''}">${PRIO[t.priority]}</td><td class="small" style="max-width:280px">${esc(t.suggested_action || '—')}</td>
      <td>${TEAM[t.team] || ''}${t.assigned_to ? `<br><span class="small muted">${esc(t.assigned_to)}</span>` : ''}</td><td>${t.status === 'resolved' ? '<span class="tag green">Résolu</span>' : `<span class="tag yellow">${ST[t.status]}</span>`}</td>
      <td><button class="btn quiet sm" data-edit="${t.id}" aria-expanded="false">Modifier</button></td></tr>
      <tr hidden data-panel="${t.id}"><td colspan="8">${editForm(t)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Aucun incident.</td></tr>'}
    </tbody></table></div>`;
  $$('[data-f]', sv).forEach(b => b.onclick = () => { sessionStorage.setItem('lucid.issueFilter', b.dataset.f); ctx.reload(); });
  $$('[data-edit]', sv).forEach(b => b.onclick = () => { const p = $(`[data-panel="${b.dataset.edit}"]`, sv); p.hidden = !p.hidden; b.setAttribute('aria-expanded', !p.hidden); if (!p.hidden) $('select', p).focus(); });
  $$('[data-save]', sv).forEach(form => form.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(form), btn = e.submitter; busy(btn, true);
    try { await api(`/api/staff/tickets/${form.dataset.save}`, { method: 'PATCH', auth: 'staff', body: Object.fromEntries(fd) }); toast('Incident mis à jour'); ctx.reload(); }
    catch (err) { busy(btn, false); toast(esc(err.message)); }
  });
}
const editForm = t => `<form class="stack" data-save="${t.id}" style="padding:6px 0">
  <p class="small"><b>Résumé :</b> ${esc(t.summary)}</p>
  <div class="grid2"><label class="field"><span>Priorité</span><select class="select" name="priority">${Object.entries(PRIO).map(([k, l]) => `<option value="${k}" ${k === t.priority ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label class="field"><span>Équipe</span><select class="select" name="team">${Object.entries(TEAM).map(([k, l]) => `<option value="${k}" ${k === t.team ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  <label class="field"><span>Affecté à</span><input class="input" name="assigned_to" value="${esc(t.assigned_to || '')}" placeholder="Nom du collègue"></label>
  <label class="field"><span>Statut</span><select class="select" name="status">${Object.entries(ST).map(([k, l]) => `<option value="${k}" ${k === t.status ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
  <label class="field"><span>Action suggérée (modifiable)</span><textarea class="textarea" name="suggested_action">${esc(t.suggested_action || '')}</textarea></label>
  <label class="field"><span>Note pour le client (traduite automatiquement)</span><input class="input" name="note"></label>
  <div class="row"><button class="btn blue sm">Enregistrer</button>${thread(t.status, 'fr')}</div></form>`;

/* ---------- feedback ---------- */
async function feedback(ctx) {
  const { sv } = ctx;
  let list; try { list = await api('/api/staff/feedback', { auth: 'staff' }); } catch (e) { sv.innerHTML = errorBox(e); return; }
  sv.innerHTML = head('Avis clients', 'Résumés traduits en français. Les avis signalant un problème ouvrent ou complètent une tâche, sans doublon.') +
    (list.length ? list.map(f => `<article class="sheet stack" style="margin-bottom:14px"><div class="spread"><div><b>${esc(f.guest_name)}</b> <span class="ref small muted">${esc(f.ref)}</span></div><span>${'★'.repeat(f.rating)}<span class="muted">${'★'.repeat(5 - f.rating)}</span></span></div>
      <p><b>Résumé :</b> ${esc(f.summary_staff)}</p>
      <details class="small"><summary>Texte original (${LANG[f.lang] || f.lang})</summary><p lang="${esc(f.lang)}" style="margin-top:6px">« ${esc(f.text)} »</p></details>
      <div class="row small"><span class="tag ${f.sentiment === 'positive' ? 'green' : f.sentiment === 'negative' ? 'red' : 'amber'}">${{ positive: 'Positif', mixed: 'Mitigé', negative: 'Négatif' }[f.sentiment] || f.sentiment}</span>
        ${f.actionable ? `<span class="tag yellow">Action requise · ${TEAM[f.team] || ''}</span>` : '<span class="tag">Pas d\'action</span>'}<span class="muted">${ago(f.created_at)} · ${f.ai_mode === 'live' ? 'analysé par l\'agent IA' : f.ai_mode === 'seed' ? 'exemple' : 'analysé par règles'}</span></div>
      ${f.proposed_resolution ? `<p class="act-line" style="background:var(--yellow-soft);padding:10px;border-radius:9px"><b>Résolution proposée (à valider) :</b> ${esc(f.proposed_resolution)}</p>` : ''}
      ${f.ticket_ref ? `<p class="small">Suivi : tâche <span class="ref">${esc(f.ticket_ref)}</span> · ${ST[f.ticket_status]} · <a href="#/staff/tasks">Voir les tâches</a></p>` : f.actionable ? '<p class="small muted">Proposition en attente de validation par un responsable.</p>' : ''}
    </article>`).join('') : `<div class="sheet empty">${icon('feedback')}<p>Aucun avis pour le moment.</p></div>`);
}

/* ---------- analytics ---------- */
async function analytics(ctx) {
  const { sv } = ctx;
  let a; try { a = await api('/api/staff/analytics', { auth: 'staff' }); } catch (e) { sv.innerHTML = errorBox(e); return; }
  const max = Math.max(1, ...a.daily.map(d => d.guests));
  sv.innerHTML = head('Indicateurs', `Au ${fmtDate(a.today, { weekday: 'long', day: 'numeric', month: 'long' })}. Calculés à partir des réservations enregistrées et des plannings. Les réservations annulées sont exclues partout.`) +
    `<div class="kpis">
      <div class="kpi"><p class="l">Personnel prévu aujourd'hui</p><p class="v">${a.shifts.length}</p><p class="d">Personnes avec un créneau au planning du jour.</p></div>
      <div class="kpi"><p class="l">Clients en séjour aujourd'hui</p><p class="v">${a.staying.g}</p><p class="d">${a.staying.n} réservations confirmées (arrivée ≤ aujourd'hui &lt; départ).</p></div>
      <div class="kpi"><p class="l">Clients cette semaine</p><p class="v">${a.week.g}</p><p class="d">Clients des réservations confirmées présentes entre le ${fmtDate(a.week.start)} et le ${fmtDate(a.week.end)}.</p></div>
      <div class="kpi"><p class="l">Clients ce mois</p><p class="v">${a.month.g}</p><p class="d">Même règle, du ${fmtDate(a.month.start)} au ${fmtDate(a.month.end)}.</p></div>
    </div>
    <div class="grid2" style="margin-top:14px;grid-template-columns:1.2fr 1fr">
      <div class="sheet"><h3>Chiffre d'affaires réservations, mois en cours</h3><p class="v" style="font-size:2.2rem;font-weight:800;margin-top:8px">${money(a.revenue_mtd.amount)}</p>
        <p class="small muted">Somme des montants TTC (taxes incluses) des ${a.revenue_mtd.bookings} réservations confirmées créées depuis le ${fmtDate(a.month.start)}. ${a.revenue_mtd.cancelled_this_month} annulation(s) ce mois, non comptées. Paiements simulés (démo).</p>
        <hr class="rule"><h4>Clients présents, 14 derniers jours</h4>
        <div class="bars" role="img" aria-label="Clients présents par jour, 14 derniers jours">${a.daily.map(d => `<div class="${d.date === a.today ? 'today' : ''}" style="height:${(d.guests / max) * 100}%" title="${fmtDate(d.date)} : ${d.guests}"></div>`).join('')}</div>
        <div class="bars-x">${a.daily.map(d => `<span>${new Date(d.date + 'T12:00').getDate()}</span>`).join('')}</div>
        <p class="small muted" style="margin-top:8px">Tâches ce mois : ${a.tickets.total || 0}, dont ${a.tickets.resolved || 0} résolues et ${a.tickets.by_agent || 0} créées par l'agent.</p></div>
      <div class="sheet"><h3>Planning du jour</h3><div class="table-wrap" style="margin-top:10px"><table class="data" style="box-shadow:none"><thead><tr><th>Nom</th><th>Équipe</th><th>Horaires</th></tr></thead><tbody>
        ${a.shifts.map(s => `<tr><td>${esc(s.staff_name)}</td><td>${TEAM[s.team] || s.team}</td><td>${s.start}–${s.end}</td></tr>`).join('')}</tbody></table></div>
        <p class="small muted" style="margin-top:8px">Planning de démonstration.</p></div></div>`;
}

/* ---------- announcements ---------- */
async function announcements(ctx) {
  const { sv, mgr } = ctx;
  let list; try { list = await api('/api/staff/announcements', { auth: 'staff' }); } catch (e) { sv.innerHTML = errorBox(e); return; }
  const form = (a = {}) => `<form class="sheet stack" data-ann="${a.id || ''}"><h3>${a.id ? 'Modifier l\'annonce' : 'Nouvelle annonce'}</h3>
    <label class="field"><span>Titre (français)</span><input class="input" name="title_fr" value="${esc(a.title_fr || '')}" required></label>
    <label class="field"><span>Message (français)</span><textarea class="textarea" name="body_fr" required>${esc(a.body_fr || '')}</textarea></label>
    <p class="small muted">Les clients la voient dans My Stay, traduite en anglais automatiquement${a.id ? '' : ' (vous pouvez corriger la traduction après publication)'}.</p>
    ${a.id ? `<label class="field"><span>Titre (anglais, vu par les clients)</span><input class="input" name="title_en" value="${esc(a.title_en || '')}"></label><label class="field"><span>Message (anglais)</span><textarea class="textarea" name="body_en">${esc(a.body_en || '')}</textarea></label>
      <label class="row"><input type="checkbox" name="active" ${a.active ? 'checked' : ''}> Visible par les clients</label>` : ''}
    <div class="row"><button class="btn blue">${a.id ? 'Mettre à jour' : 'Publier'}</button></div></form>`;
  sv.innerHTML = head('Annonces', 'Informations affichées aux clients de l\'établissement dans My Stay.') +
    `<div class="grid2" style="align-items:start"><div class="stack">${list.map(a => `<div class="sheet stack"><div class="spread"><h3>${esc(a.title_fr)}</h3>${a.active ? '<span class="tag green">Visible</span>' : '<span class="tag">Masquée</span>'}</div><p>${esc(a.body_fr)}</p>
      <p class="small muted">Vu par les clients : « ${esc(a.title_en)} — ${esc(a.body_en)} »</p><p class="small muted">${esc(a.author)} · ${ago(a.updated_at)}</p>${mgr ? `<button class="btn quiet sm" data-edit="${a.id}">Modifier</button>` : ''}</div>`).join('') || '<p class="muted">Aucune annonce.</p>'}</div>
      <div id="annform">${mgr ? form() : '<div class="notice">Seuls les responsables peuvent publier des annonces.</div>'}</div></div>`;
  const bind = () => $$('[data-ann]', sv).forEach(f => f.onsubmit = async e => {
    e.preventDefault(); const fd = new FormData(f), btn = e.submitter; busy(btn, true);
    try { const o = await api('/api/staff/announcements', { method: 'POST', auth: 'staff', body: { id: f.dataset.ann || undefined, title_fr: fd.get('title_fr'), body_fr: fd.get('body_fr'), title_en: fd.get('title_en') || '', body_en: fd.get('body_en') || '', active: f.dataset.ann ? fd.get('active') === 'on' : true } });
      toast(['live', 'offline', 'phrasebook'].includes(o.translation_mode) ? 'Annonce publiée et traduite' : 'Annonce publiée. Traduction auto indisponible : vérifiez le texte anglais.'); ctx.reload(); }
    catch (err) { busy(btn, false); toast(esc(err.message)); }
  });
  bind();
  $$('[data-edit]', sv).forEach(b => b.onclick = () => { $('#annform').innerHTML = form(list.find(a => a.id === Number(b.dataset.edit))); bind(); $('#annform input').focus(); });
}

/* ---------- agent journal ---------- */
async function agent(ctx) {
  const { sv } = ctx;
  let list, ov; try { [list, ov] = await Promise.all([api('/api/staff/agent-log', { auth: 'staff' }), api('/api/staff/overview', { auth: 'staff' })]); } catch (e) { sv.innerHTML = errorBox(e); return; }
  sv.innerHTML = head('Journal IA', 'Appels d\'outils effectués par l\'agent OpenAI (ou par le mode de secours). L\'agent n\'agit que via ces outils serveur.',
    `<span class="ai-chip ${ov.ai.live ? 'live' : 'off'}">${ov.ai.live ? `Agent connecté · ${esc(ov.ai.model)}` : 'Agent hors ligne (pas de clé OpenAI)'}</span>`) +
    (ov.ai.lastError ? `<div class="notice warn" style="margin-bottom:14px">${icon('alert')}<div>Dernière erreur : ${esc(ov.ai.lastError)}</div></div>` : '') +
    `<div class="table-wrap"><table class="data"><thead><tr><th>Quand</th><th>Flux</th><th>Mode</th><th>Outil</th><th>Entrée</th><th>Résultat</th></tr></thead><tbody>
    ${list.map(l => `<tr><td class="small">${ago(l.created_at)}</td><td>${l.workflow === 'discovery' ? 'Recherche' : 'Séjour'}</td><td>${l.mode === 'live' ? '<span class="tag green">OpenAI</span>' : '<span class="tag amber">Règles</span>'}</td><td><code>${esc(l.tool)}</code></td><td class="small" style="max-width:340px;word-break:break-word">${esc(l.input.slice(0, 220))}</td><td class="small" style="max-width:240px;word-break:break-word">${esc(l.output.slice(0, 160))}</td></tr>`).join('') || '<tr><td colspan="6" class="muted">Aucun appel pour le moment.</td></tr>'}
    </tbody></table></div>`;
}
