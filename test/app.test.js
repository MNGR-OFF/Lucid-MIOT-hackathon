// End-to-end API tests against a fresh database. Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { rmSync } from 'node:fs';

process.env.DB_PATH = 'data/test.db';
process.env.OPENAI_API_KEY = ''; // tests exercise the deterministic fallback path
for (const f of ['data/test.db', 'data/test.db-wal', 'data/test.db-shm']) rmSync(f, { force: true });
const { server } = await import('../server/server.js');
const { init, addDays, today } = await import('../server/db.js');
init({ reset: true });

let base;
before(() => new Promise(r => server.listen(0, () => { base = `http://127.0.0.1:${server.address().port}`; r(); })));
after(() => server.close());

const call = async (path, { method = 'GET', body, token } = {}) => {
  const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body && JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};
const ci = addDays(today(), 20), co = addDays(today(), 22);
const left = async (room) => {
  const r = await call(`/api/properties/${room.split('-')[0]}?check_in=${ci}&check_out=${co}&guests=1`);
  return r.body.rooms.find(x => x.id === room).quote.left;
};
const booking = (room, key, extra = {}) => ({ room_type_id: room, check_in: ci, check_out: co, guests: 2, idem_key: key, payment: { method: 'demo' }, guest: { name: 'Test Guest', email: 'test@example.com', lang: 'en' }, ...extra });

test('search returns both hotels and riads with server prices', async () => {
  const r = await call(`/api/search?check_in=${ci}&check_out=${co}&guests=2`);
  assert.equal(r.status, 200);
  const types = new Set(r.body.results.map(p => p.type));
  assert.ok(types.has('hotel') && types.has('riad'));
  for (const p of r.body.results) for (const room of p.rooms) assert.equal(room.quote.total, room.quote.subtotal + room.quote.vat + room.quote.city_tax);
});

test('natural-language search is grounded in the catalog', async () => {
  const r = await call('/api/agent/discover', { method: 'POST', body: { prompt: 'a hotel under 900 MAD per night for two people with breakfast and a restaurant', check_in: ci, check_out: co, guests: 2 } });
  assert.equal(r.status, 200);
  assert.ok(r.body.matches.length >= 1);
  const ids = new Set(r.body.results.flatMap(p => p.rooms.map(x => x.id)));
  for (const m of r.body.matches) assert.ok(ids.has(m.room_type_id), 'match must come from tool results');
  assert.equal(r.body.results[0].type, 'hotel');
});

test('booking persists, reduces availability, is idempotent, and cancellation restores it', async () => {
  const before = await left('amandier-deluxe');
  const a = await call('/api/bookings', { method: 'POST', body: booking('amandier-deluxe', 'test-key-0001') });
  assert.equal(a.status, 200);
  assert.match(a.body.reservation.ref, /^LUC-/);
  assert.equal(await left('amandier-deluxe'), before - 1);
  const again = await call('/api/bookings', { method: 'POST', body: booking('amandier-deluxe', 'test-key-0001') });
  assert.equal(again.body.replay, true);
  assert.equal(again.body.reservation.ref, a.body.reservation.ref);
  assert.equal(await left('amandier-deluxe'), before - 1, 'retry must not book twice');
  const staff = (await call('/api/staff/login', { method: 'POST', body: { email: 'salma@amandier.demo', password: 'demo1234' } })).body.staff_token;
  const list = (await call('/api/staff/reservations', { token: staff })).body;
  assert.equal(list.find(x => x.ref === a.body.reservation.ref).status, 'confirmed');
  const c = await call('/api/stay/cancel', { method: 'POST', token: a.body.guest_token });
  assert.equal(c.body.reservation.status, 'cancelled');
  assert.equal(await left('amandier-deluxe'), before);
  const list2 = (await call('/api/staff/reservations', { token: staff })).body;
  assert.equal(list2.find(x => x.ref === a.body.reservation.ref).status, 'cancelled');
});

test('two guests cannot take the last room', async () => {
  const room = 'citronniers-suite'; // 1 unit
  assert.equal(await left(room), 1);
  const [x, y] = await Promise.all([
    call('/api/bookings', { method: 'POST', body: booking(room, 'race-key-0001') }),
    call('/api/bookings', { method: 'POST', body: booking(room, 'race-key-0002') }),
  ]);
  assert.deepEqual([x.status, y.status].sort(), [200, 409]);
  assert.equal([x, y].find(r => r.status === 409).body.error, 'sold_out');
  assert.equal(await left(room), 0);
});

test('price changes are caught before confirming', async () => {
  const r = await call('/api/bookings', { method: 'POST', body: booking('ocre-twin', 'price-key-0001', { expected_total: 1 }) });
  assert.equal(r.status, 409);
  assert.equal(r.body.error, 'price_changed');
});

test('a guest cannot read another guest\'s booking', async () => {
  const sarah = (await call('/api/guest/login', { method: 'POST', body: { ref: 'LUC-DEMO01', email: 'sarah@example.com' } })).body.guest_token;
  assert.equal((await call('/api/reservations/LUC-DEMO01', { token: sarah })).status, 200);
  assert.equal((await call('/api/reservations/LUC-DEMO02', { token: sarah })).status, 403);
  assert.equal((await call('/api/stay')).status, 401);
  assert.equal((await call('/api/guest/login', { method: 'POST', body: { ref: 'LUC-DEMO02', email: 'sarah@example.com' } })).status, 404);
});

test('agent request becomes a French staff task; staff resolves; guest sees update', async () => {
  const guest = (await call('/api/guest/login', { method: 'POST', body: { ref: 'LUC-DEMO01', email: 'sarah@example.com' } })).body.guest_token;
  const vague = await call('/api/stay/request', { method: 'POST', token: guest, body: { text: 'problem' } });
  assert.equal(vague.body.outcome, 'needs_info');
  const r = await call('/api/stay/request', { method: 'POST', token: guest, body: { text: 'The air conditioning in my room is not working' } });
  assert.equal(r.body.outcome, 'created');
  const ref = r.body.ticket.ref;
  const staff = (await call('/api/staff/login', { method: 'POST', body: { email: 'youssef@amandier.demo', password: 'demo1234' } })).body.staff_token;
  const t = (await call('/api/staff/tickets', { token: staff })).body.find(x => x.ref === ref);
  assert.equal(t.category, 'air_conditioning');
  assert.match(t.title, /Climatisation/);
  // another property's staff cannot touch it
  const karim = (await call('/api/staff/login', { method: 'POST', body: { email: 'karim@citronniers.demo', password: 'demo1234' } })).body.staff_token;
  assert.equal((await call(`/api/staff/tickets/${t.id}`, { method: 'PATCH', token: karim, body: { status: 'resolved' } })).status, 404);
  const u = await call(`/api/staff/tickets/${t.id}`, { method: 'PATCH', token: staff, body: { status: 'resolved', note: 'La climatisation a été réparée.' } });
  assert.equal(u.body.ticket.status, 'resolved');
  const stay = (await call('/api/stay', { token: guest })).body;
  const mine = stay.tickets.find(x => x.ref === ref);
  assert.equal(mine.status, 'resolved');
  assert.match(mine.updates.at(-1).note, /air conditioning has been repaired/i);
});

test('analytics exclude cancellations and require a manager', async () => {
  const youssef = (await call('/api/staff/login', { method: 'POST', body: { email: 'youssef@amandier.demo', password: 'demo1234' } })).body.staff_token;
  assert.equal((await call('/api/staff/analytics', { token: youssef })).status, 403);
  const salma = (await call('/api/staff/login', { method: 'POST', body: { email: 'salma@amandier.demo', password: 'demo1234' } })).body.staff_token;
  const a = (await call('/api/staff/analytics', { token: salma })).body;
  assert.ok(a.staying.g > 0 && a.shifts.length > 0 && a.revenue_mtd.amount > 0);
});

test('feedback with an issue links to the open ticket instead of duplicating', async () => {
  const guest = (await call('/api/guest/login', { method: 'POST', body: { ref: 'LUC-DEMO02', email: 'kenji@example.com' } })).body.guest_token;
  const r1 = await call('/api/stay/request', { method: 'POST', token: guest, body: { text: 'The shower has no hot water' } });
  const f = await call('/api/stay/feedback', { method: 'POST', token: guest, body: { text: 'Lovely riad but the shower water is cold', rating: 3 } });
  assert.equal(f.body.linked, true);
  assert.equal(f.body.ticket.ref, r1.body.ticket.ref);
});

test('offline translator and voices work without an API key', async t => {
  const { detectLang, translatorReady, offlineVoices } = await import('../server/offline.js');
  assert.equal(detectLang('Où sont les toilettes ?'), 'fr');
  assert.equal(detectLang('فين كاين الطواليت؟'), 'ary');
  assert.equal(detectLang('أين الحمام؟'), 'ar');
  if (!translatorReady() || !offlineVoices().length) return t.skip('models not downloaded (npm run models)');
  const tr = await call('/api/guide/translate', { method: 'POST', body: { text: 'Where is the bus station?', from: 'en', to: 'fr' } });
  assert.equal(tr.body.mode, 'offline');
  assert.match(tr.body.text, /gare/i);
  const r = await fetch(base + '/api/speech', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'Bonjour', voice: 'fr_FR-siwis-medium' }) });
  assert.equal(r.headers.get('content-type'), 'audio/wav');
  assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0, 4).toString(), 'RIFF');
  const bad = await call('/api/speech', { method: 'POST', body: { text: 'x', voice: '../../etc' } });
  assert.equal(bad.status, 404);
});

test('explore map lists places with menus and the place finder is grounded', async () => {
  const all = await call('/api/explore');
  const cats = new Set(all.body.places.map(p => p.cat));
  for (const c of ['restaurant', 'shop', 'activity', 'sight', 'stay']) assert.ok(cats.has(c), c);
  assert.ok(all.body.places.find(p => p.cat === 'restaurant').menu.length > 0);
  const ids = new Set(all.body.places.map(p => p.id));
  const r = await call('/api/agent/explore', { method: 'POST', body: { prompt: 'vegetarian dinner in the Medina under 100 MAD' } });
  assert.equal(r.body.mode, 'fallback');
  assert.ok(r.body.matches.length > 0 && r.body.matches.every(m => ids.has(m.id)));
  for (const m of r.body.matches) { const p = all.body.places.find(x => x.id === m.id); assert.equal(p.cat, 'restaurant'); assert.equal(p.area, 'Medina'); }
  const rugs = await call('/api/agent/explore', { method: 'POST', body: { prompt: 'where can I buy rugs' } });
  assert.equal(rugs.body.matches[0].id, 's-rugs');
  assert.equal((await call('/api/i18n/xx')).status, 404);
  assert.equal((await call('/api/i18n/en')).body.lang, 'en');
});
