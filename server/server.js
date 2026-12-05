import './env.js';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { db, init, J, now, token, checkPw, today, addDays, randomRef } from './db.js';
import { search, propertyDetail, book, cancel, reservationView, AppError, activitiesFor, propertyRow } from './catalog.js';
import { createTicket, ticketView, updateTicket, saveFeedback } from './stay.js';
import * as agent from './agent.js';
import { CITY, PLACES, fareEstimate, flightSearch, FLIGHT_CITIES } from './guide.js';
import { GUIDE_HERO, CREDITS } from './images.js';
import { allPois, CATEGORIES } from './explore.js';
import { UI_LANGS, catalog, translateUi } from './i18n.js';
import * as offline from './offline.js';

const APP_NAME = process.env.APP_NAME || 'Lucid';
const PORT = Number(process.env.PORT || 3000);
init();

/* ---------- helpers ---------- */
const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
async function readBody(req) {
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 9e6) throw new AppError(413, 'too_large', 'Request too large.'); chunks.push(c); }
  if (!size) return {};
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new AppError(400, 'bad_json', 'Malformed request.'); }
}
const bearer = req => (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
function guestAuth(req) {
  const s = db.prepare("SELECT * FROM sessions WHERE token = ? AND kind = 'guest'").get(bearer(req));
  if (!s) throw new AppError(401, 'unauthorized', 'Open My Stay with your booking reference and email.');
  const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(s.reservation_id);
  if (!r) throw new AppError(401, 'unauthorized', 'Reservation not found.');
  return reservationView(r);
}
function staffAuth(req, roles = ['staff', 'manager']) {
  const s = db.prepare("SELECT * FROM sessions WHERE token = ? AND kind = 'staff'").get(bearer(req));
  const u = s && db.prepare('SELECT id, email, name, role, property_id, team, lang FROM users WHERE id = ?').get(s.user_id);
  if (!u) throw new AppError(401, 'unauthorized', 'Sign in to the staff workspace.');
  if (!roles.includes(u.role)) throw new AppError(403, 'forbidden', 'Managers only.');
  return u;
}
const newSession = (kind, { user_id = null, reservation_id = null }) => {
  const t = token(); db.prepare('INSERT INTO sessions (token,kind,user_id,reservation_id,created_at) VALUES (?,?,?,?,?)').run(t, kind, user_id, reservation_id, now()); return t;
};
const propertyFor = id => propertyRow(db.prepare('SELECT * FROM properties WHERE id = ?').get(id));
const STATUS_EN = { new: 'Received', acknowledged: 'Acknowledged', in_progress: 'In progress', resolved: 'Resolved' };

function stayPayload(rv) {
  const p = propertyFor(rv.property.id);
  const tickets = db.prepare('SELECT * FROM tickets WHERE reservation_id = ? ORDER BY id DESC').all(rv.id).map(t => ticketView(t));
  const ann = db.prepare('SELECT id, title_en, body_en, title_fr, body_fr, updated_at FROM announcements WHERE property_id = ? AND active = 1 ORDER BY updated_at DESC').all(p.id);
  const fbk = db.prepare('SELECT id, rating, text, created_at, ticket_id, status FROM feedback WHERE reservation_id = ? ORDER BY id DESC').all(rv.id);
  return { reservation: rv, property: { id: p.id, name: p.name, type: p.type, phone: p.phone, email: p.email, address: p.address, services: p.services, info: p.info, images: p.images, amenities: p.amenities },
    activities: activitiesFor(p.id), announcements: ann, tickets, feedback: fbk, ai: agent.aiStatus().live };
}

/* ---------- routes ---------- */
const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp('^' + pattern.replace(/:(\w+)/g, '(?<$1>[^/]+)') + '$'), fn });

route('GET', '/api/config', () => ({ app_name: APP_NAME, city: CITY, today: today(), ai: agent.aiStatus(), guide_hero: GUIDE_HERO,
  demo_stay: { check_in: addDays(today(), 7), check_out: addDays(today(), 9), guests: 2 } }));

route('GET', '/api/search', ({ q }) => search({ ...q, amenities: q.amenities ? q.amenities.split(',').filter(Boolean) : [] }));
route('POST', '/api/agent/discover', async ({ body }) => {
  const prompt = String(body.prompt || '').trim();
  if (prompt.length < 3) throw new AppError(400, 'bad_prompt', 'Describe what you are looking for.');
  const defaults = { check_in: body.check_in, check_out: body.check_out, guests: Number(body.guests) || 2 };
  return agent.discover(prompt, defaults);
});
route('GET', '/api/explore', () => ({ city: CITY, categories: CATEGORIES, places: allPois(),
  data_status: 'Restaurants, shops and activity operators are fictional demo businesses with invented menus and prices. Sights are real public places.' }));
route('POST', '/api/agent/explore', async ({ body }) => {
  const prompt = String(body.prompt || '').trim();
  if (prompt.length < 3) throw new AppError(400, 'bad_prompt', 'Describe what you are looking for.');
  return agent.explore(prompt, CITY.name);
});
route('GET', '/api/i18n/:lang', ({ params }) => {
  if (!UI_LANGS.includes(params.lang)) throw new AppError(404, 'no_lang', 'Language not available.');
  return { lang: params.lang, strings: params.lang === 'en' ? {} : catalog(params.lang) };
});
route('POST', '/api/i18n/:lang', async ({ params, body }) => {
  if (!UI_LANGS.includes(params.lang)) throw new AppError(404, 'no_lang', 'Language not available.');
  return { lang: params.lang, strings: await translateUi(params.lang, body.strings) };
});
route('GET', '/api/credits', () => ({ credits: CREDITS }));
route('GET', '/api/properties/:id', ({ params, q }) => propertyDetail(params.id, { ...q, guests: Number(q.guests) }));

route('POST', '/api/bookings', ({ body }) => {
  if (body.payment?.method !== 'demo') throw new AppError(400, 'payment', 'Only the demo payment method is available in this prototype.');
  const { reservation, replay } = book(body);
  const t = newSession('guest', { reservation_id: reservation.id });
  return { reservation: reservationView(reservation), guest_token: t, replay };
});
route('POST', '/api/guest/login', ({ body }) => {
  const r = db.prepare('SELECT * FROM reservations WHERE ref = ? AND lower(email) = lower(?)').get(String(body.ref || '').trim().toUpperCase(), String(body.email || '').trim());
  if (!r) throw new AppError(404, 'not_found', 'No booking matches that reference and email.');
  return { guest_token: newSession('guest', { reservation_id: r.id }), reservation: reservationView(r) };
});

route('GET', '/api/stay', ({ req }) => stayPayload(guestAuth(req)));
route('GET', '/api/reservations/:ref', ({ req, params }) => {
  const rv = guestAuth(req);
  if (rv.ref !== params.ref) throw new AppError(403, 'forbidden', 'You can only view your own reservation.');
  return rv;
});
route('POST', '/api/stay/cancel', ({ req }) => ({ reservation: reservationView(cancel(guestAuth(req).id)) }));
route('POST', '/api/stay/request', async ({ req, body }) => {
  const rv = guestAuth(req);
  if (rv.status !== 'confirmed') throw new AppError(403, 'forbidden', 'This reservation is cancelled.');
  const text = String(body.text || '').trim().slice(0, 1500);
  const kind = ['cleaning', 'chauffeur'].includes(body.kind) ? body.kind : null;
  let details = null;
  if (kind === 'cleaning') {
    if (!['now', 'scheduled'].includes(body.details?.when)) throw new AppError(400, 'bad_request', 'Choose now or a time.');
    if (body.details.when === 'scheduled' && !/^\d{2}:\d{2}$/.test(body.details.time || '')) throw new AppError(400, 'bad_request', 'Choose a cleaning time.');
    details = { when: body.details.when, time: body.details.time || null };
  }
  if (kind === 'chauffeur') {
    const d = body.details || {};
    if (!rv.property.services.includes('chauffeur')) throw new AppError(400, 'unsupported', 'This property does not offer a chauffeur service.');
    if (!d.pickup || !d.destination || !d.time) throw new AppError(400, 'bad_request', 'Pickup, destination and time are required.');
    details = { pickup: String(d.pickup).slice(0, 120), destination: String(d.destination).slice(0, 120), time: String(d.time).slice(0, 40), passengers: Number(d.passengers) || rv.guests };
  }
  if (!kind && text.length < 2) throw new AppError(400, 'bad_request', 'Describe your request.');
  const history = Array.isArray(body.history) ? body.history.slice(-4).map(h => ({ role: h.role === 'agent' ? 'agent' : 'guest', text: String(h.text || '').slice(0, 500) })) : [];
  return agent.stayRequest(rv, propertyFor(rv.property.id), text || `${kind} request`, { kind, details, history });
});
// Manual path: works with no AI at all.
route('POST', '/api/stay/ticket', ({ req, body }) => {
  const rv = guestAuth(req);
  const text = String(body.text || '').trim();
  if (text.length < 3) throw new AppError(400, 'bad_request', 'Describe your request.');
  const kind = ['issue', 'cleaning', 'service'].includes(body.kind) ? body.kind : 'service';
  const t = createTicket(rv, { kind, category: body.category || 'other', priority: 'normal', team: kind === 'cleaning' ? 'housekeeping' : kind === 'issue' ? 'maintenance' : 'front_desk',
    title_guest: text.slice(0, 60), title_staff: 'Demande client (non traduite)', guest_text: text, guest_lang: rv.lang,
    summary_staff: `Demande envoyée sans assistant IA. Texte original (${rv.lang}) : « ${text.slice(0, 400)} »`, summary_guest: text.slice(0, 300),
    suggested_action: 'Lire le texte original et contacter le client.', source: 'manual', ai_mode: 'none' });
  return { ticket: ticketView(t) };
});
route('POST', '/api/stay/concierge', async ({ req, body }) => {
  const rv = guestAuth(req);
  const q = String(body.question || '').trim();
  if (q.length < 2) throw new AppError(400, 'bad_request', 'Ask a question.');
  return agent.concierge(rv, propertyFor(rv.property.id), q);
});
route('POST', '/api/stay/feedback', async ({ req, body }) => {
  const rv = guestAuth(req);
  const text = String(body.text || '').trim();
  if (text.length < 3) throw new AppError(400, 'bad_request', 'Write a few words of feedback.');
  const analysis = await agent.analyzeFeedback(text);
  return { ...saveFeedback(rv, text, body.rating, analysis), mode: analysis.mode };
});

/* staff */
route('POST', '/api/logout', ({ req }) => { db.prepare('DELETE FROM sessions WHERE token = ?').run(bearer(req)); return { ok: true }; });
route('POST', '/api/staff/login', ({ body }) => {
  const u = db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(String(body.email || '').trim());
  if (!u || !checkPw(String(body.password || ''), u.pw_hash)) throw new AppError(401, 'bad_login', 'Email or password is incorrect.');
  return { staff_token: newSession('staff', { user_id: u.id }), user: { name: u.name, role: u.role, property_id: u.property_id, team: u.team } };
});
route('GET', '/api/staff/me', ({ req }) => { const u = staffAuth(req); return { user: u, property: { id: u.property_id, name: propertyFor(u.property_id).name } }; });
route('GET', '/api/staff/overview', ({ req }) => {
  const u = staffAuth(req);
  const c = db.prepare("SELECT SUM(status='new') new, SUM(status!='resolved') open, SUM(seen_by_staff=0) unseen, MAX(id) last_id FROM tickets WHERE property_id = ?").get(u.property_id);
  return { counts: c, ai: agent.aiStatus() };
});
route('GET', '/api/staff/reservations', ({ req }) => {
  const u = staffAuth(req);
  return db.prepare('SELECT * FROM reservations WHERE property_id = ? ORDER BY check_in DESC').all(u.property_id).map(r => {
    const v = reservationView(r); return { ref: v.ref, guest_name: v.guest_name, lang: v.lang, guests: v.guests, check_in: v.check_in, check_out: v.check_out, nights: v.nights, room: v.room?.name, status: v.status, total: v.price?.total, created_at: v.created_at, cancelled_at: v.cancelled_at };
  });
});
route('GET', '/api/staff/tickets', ({ req }) => {
  const u = staffAuth(req);
  return db.prepare('SELECT * FROM tickets WHERE property_id = ? ORDER BY id DESC').all(u.property_id).map(t => ticketView(t, { staff: true }));
});
route('POST', '/api/staff/tickets/:id/seen', ({ req, params }) => {
  const u = staffAuth(req); db.prepare('UPDATE tickets SET seen_by_staff = 1 WHERE id = ? AND property_id = ?').run(Number(params.id), u.property_id); return { ok: true };
});
route('PATCH', '/api/staff/tickets/:id', async ({ req, params, body }) => {
  const u = staffAuth(req);
  const t = db.prepare('SELECT * FROM tickets WHERE id = ? AND property_id = ?').get(Number(params.id), u.property_id);
  if (!t) throw new AppError(404, 'not_found', 'Task not found for your property.');
  const note = String(body.note || '').trim().slice(0, 500);
  let note_guest = null, translation = null;
  if (note) {
    translation = await agent.translate(note, t.guest_lang || 'en', 'fr');
    note_guest = translation.text;
  }
  const out = updateTicket(t.id, u.property_id, { ...body, note_staff: note, note_guest, author: u.name });
  return { ticket: ticketView(out, { staff: true }), translation_mode: translation?.mode || null };
});
route('GET', '/api/staff/feedback', ({ req }) => {
  const u = staffAuth(req);
  return db.prepare('SELECT f.*, r.ref, r.guest_name, t.ref ticket_ref, t.status ticket_status FROM feedback f JOIN reservations r ON r.id = f.reservation_id LEFT JOIN tickets t ON t.id = f.ticket_id WHERE f.property_id = ? ORDER BY f.id DESC').all(u.property_id);
});
route('GET', '/api/staff/analytics', ({ req }) => {
  const u = staffAuth(req, ['manager']);
  const T = today(), d = new Date(T + 'T12:00:00');
  const wStart = addDays(T, -((d.getDay() + 6) % 7)), wEnd = addDays(wStart, 7);
  const mStart = T.slice(0, 8) + '01', mEnd = addDays(addDays(mStart, 32).slice(0, 8) + '01', 0);
  const conf = "status = 'confirmed' AND property_id = ?";
  const overlapGuests = (a, b) => db.prepare(`SELECT COALESCE(SUM(guests),0) g, COUNT(*) n FROM reservations WHERE ${conf} AND check_in < ? AND check_out > ?`).get(u.property_id, b, a);
  const staying = db.prepare(`SELECT COALESCE(SUM(guests),0) g, COUNT(*) n FROM reservations WHERE ${conf} AND check_in <= ? AND check_out > ?`).get(u.property_id, T, T);
  const rows = db.prepare(`SELECT price, created_at FROM reservations WHERE ${conf} AND substr(created_at,1,10) >= ? AND substr(created_at,1,10) <= ?`).all(u.property_id, mStart, T);
  const revenue = rows.reduce((s, r) => s + (J(r.price)?.total || 0), 0);
  const cancelled = db.prepare("SELECT COUNT(*) n FROM reservations WHERE status = 'cancelled' AND property_id = ? AND substr(cancelled_at,1,10) >= ?").get(u.property_id, mStart).n;
  const shifts = db.prepare('SELECT staff_name, team, start, end FROM shifts WHERE property_id = ? AND date = ? ORDER BY start, staff_name').all(u.property_id, T);
  const tk = db.prepare("SELECT COUNT(*) total, SUM(status='resolved') resolved, SUM(source='agent') by_agent FROM tickets WHERE property_id = ? AND substr(created_at,1,10) >= ?").get(u.property_id, mStart);
  const daily = []; for (let i = 13; i >= 0; i--) { const day = addDays(T, -i); daily.push({ date: day, guests: db.prepare(`SELECT COALESCE(SUM(guests),0) g FROM reservations WHERE ${conf} AND check_in <= ? AND check_out > ?`).get(u.property_id, day, day).g }); }
  return { today: T, week: { start: wStart, end: addDays(wEnd, -1), ...overlapGuests(wStart, wEnd) }, month: { start: mStart, end: addDays(mEnd, -1), ...overlapGuests(mStart, mEnd) },
    staying, revenue_mtd: { amount: revenue, currency: 'MAD', bookings: rows.length, cancelled_this_month: cancelled }, shifts, tickets: tk, daily };
});
route('GET', '/api/staff/announcements', ({ req }) => { const u = staffAuth(req); return db.prepare('SELECT * FROM announcements WHERE property_id = ? ORDER BY updated_at DESC').all(u.property_id); });
route('POST', '/api/staff/announcements', async ({ req, body }) => {
  const u = staffAuth(req, ['manager']);
  const title = String(body.title_fr || '').trim().slice(0, 120), text = String(body.body_fr || '').trim().slice(0, 800);
  if (title.length < 3 || text.length < 3) throw new AppError(400, 'bad_request', 'Le titre et le message sont obligatoires.');
  const [te, be] = await Promise.all([agent.translate(title, 'en', 'fr'), agent.translate(text, 'en', 'fr')]);
  const tEn = String(body.title_en || '').trim() || te.text, bEn = String(body.body_en || '').trim() || be.text;
  if (body.id) db.prepare('UPDATE announcements SET title_fr=?, body_fr=?, title_en=?, body_en=?, active=?, author=?, updated_at=? WHERE id=? AND property_id=?')
    .run(title, text, tEn, bEn, body.active === false ? 0 : 1, u.name, now(), Number(body.id), u.property_id);
  else db.prepare('INSERT INTO announcements (property_id,title_fr,body_fr,title_en,body_en,active,author,updated_at) VALUES (?,?,?,?,?,1,?,?)').run(u.property_id, title, text, tEn, bEn, u.name, now());
  return { ok: true, translation_mode: te.mode };
});
route('GET', '/api/staff/agent-log', ({ req }) => { staffAuth(req); return db.prepare('SELECT workflow, mode, tool, input, output, created_at FROM agent_log ORDER BY id DESC LIMIT 30').all(); });

/* guide */
route('GET', '/api/guide/places', () => ({ places: PLACES, flight_cities: FLIGHT_CITIES }));
route('POST', '/api/guide/fare', ({ body }) => fareEstimate(body));
route('GET', '/api/guide/flights', ({ q }) => flightSearch(q));
route('POST', '/api/guide/flights/book', ({ body }) => {
  const { offers } = flightSearch({ from: body.from, to: body.to, date: body.date, ret: body.ret || undefined });
  const offer = offers.find(o => o.id === body.offer_id);
  if (!offer) throw new AppError(409, 'offer_gone', 'This sample fare is no longer listed. Search again.');
  const name = String(body.passenger || '').trim();
  if (name.length < 2) throw new AppError(400, 'bad_request', 'Enter the passenger name as on the passport.');
  const ref = randomRef('DEMO-FL', 5);
  db.prepare('INSERT INTO flight_bookings (ref,offer,passenger,created_at) VALUES (?,?,?,?)').run(ref, JSON.stringify(offer), name.slice(0, 80), now());
  return { ref, offer, notice: 'Simulated reservation for the demo. No ticket was issued and no airline was contacted.' };
});
route('POST', '/api/guide/translate', async ({ body }) => {
  const text = String(body.text || '').trim();
  if (!text) throw new AppError(400, 'bad_request', 'Type something to translate.');
  return agent.translate(text, body.to, body.from || 'auto');
});
route('GET', '/api/speech/voices', () => ({ offline: offline.offlineVoices(), translator_offline: offline.translatorReady() }));
route('POST', '/api/speech', async ({ body }) => {
  const text = String(body.text || '').trim();
  if (!text) throw new AppError(400, 'bad_request', 'Nothing to read aloud.');
  if (!offline.offlineVoices().some(v => v.id === body.voice)) throw new AppError(404, 'no_voice', 'That offline voice is not installed. Run models/download.sh.');
  return { binary: await offline.synthesize(text, body.voice, body.speed), type: 'audio/wav' };
});
route('POST', '/api/guide/describe', async ({ body }) => {
  const r = await agent.describeImage(body.image, body.lang);
  if (r.error) throw new AppError(400, 'bad_image', r.error);
  return r;
});

/* demo */
route('GET', '/api/demo/accounts', () => ({
  notice: 'Demo accounts for the jury showcase. Not real people.',
  password: process.env.DEMO_STAFF_PASSWORD ? '(set in DEMO_STAFF_PASSWORD)' : 'demo1234',
  staff: db.prepare('SELECT email, name, role, property_id FROM users').all(),
  guests: db.prepare("SELECT ref, email, guest_name, property_id FROM reservations WHERE ref IN ('LUC-DEMO01','LUC-DEMO02')").all(),
}));
route('POST', '/api/demo/reset', ({ req, body }) => {
  const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
  if (!local && body.key !== process.env.DEMO_RESET_KEY) throw new AppError(403, 'forbidden', 'Reset is only allowed from this computer or with DEMO_RESET_KEY.');
  init({ reset: true }); return { ok: true };
});

/* ---------- server ---------- */
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };
const PUBLIC = join(process.cwd(), 'public');

export const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    const r = routes.find(x => x.method === req.method && x.re.test(url.pathname));
    if (!r) return send(res, 404, { error: 'not_found', message: 'Unknown endpoint.' });
    try {
      const body = ['POST', 'PATCH'].includes(req.method) ? await readBody(req) : {};
      const out = await r.fn({ req, body, q: Object.fromEntries(url.searchParams), params: url.pathname.match(r.re).groups || {} });
      if (out?.binary) { res.writeHead(200, { 'content-type': out.type, 'content-length': out.binary.length, 'cache-control': 'private, max-age=3600' }); return res.end(out.binary); }
      return send(res, 200, out);
    } catch (e) {
      if (!(e instanceof AppError)) console.error(e);
      return send(res, e.status || 500, { error: e.code || 'server_error', message: e instanceof AppError ? e.message : 'Something went wrong on our side. Try again.', ...(e.extra || {}) });
    }
  }
  let p = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  if (!p || !extname(p)) p = 'index.html';
  const file = join(PUBLIC, p);
  if (!file.startsWith(PUBLIC)) { res.writeHead(403); return res.end(); }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not found'); }
});

if (process.argv[1]?.endsWith('server.js')) server.listen(PORT, () =>
  console.log(`${APP_NAME} running at http://localhost:${PORT}  (AI agent: ${agent.aiStatus().live ? 'live' : 'fallback — set OPENAI_API_KEY'}; offline translator: ${offline.translatorReady() ? 'ready' : 'not installed'}; offline voices: ${offline.offlineVoices().length})`) || offline.warmUp());
void STATUS_EN;
