// Catalog, availability, pricing and reservations. The server is the only source of prices and inventory.
import { db, tx, J, now, randomRef, addDays, nightsBetween, today } from './db.js';

export class AppError extends Error { constructor(status, code, message, extra) { super(message); Object.assign(this, { status, code, extra }); } }

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export function validateStay({ check_in, check_out, guests }) {
  if (!DATE.test(check_in || '') || !DATE.test(check_out || '')) throw new AppError(400, 'bad_dates', 'Choose a check-in and check-out date.');
  const n = nightsBetween(check_in, check_out);
  if (n < 1) throw new AppError(400, 'bad_dates', 'Check-out must be after check-in.');
  if (n > 30) throw new AppError(400, 'bad_dates', 'Stays are limited to 30 nights in this demo.');
  if (check_in < today()) throw new AppError(400, 'bad_dates', 'Check-in cannot be in the past.');
  const g = Number(guests);
  if (!Number.isInteger(g) || g < 1 || g > 8) throw new AppError(400, 'bad_guests', 'Guests must be between 1 and 8.');
  return { check_in, check_out, guests: g, nights: n };
}

export const propertyRow = p => p && ({ ...p, amenities: J(p.amenities, []), services: J(p.services, []), info: J(p.info, {}), images: J(p.images, []) });

export function activitiesFor(propertyId, date = today()) {
  const dow = String(new Date(date + 'T12:00:00').getDay());
  return db.prepare('SELECT * FROM activities WHERE property_id = ? ORDER BY time').all(propertyId)
    .filter(a => a.days === 'daily' || a.days.split(',').includes(dow));
}

// Price for one room type over a stay, from per-night inventory rows. Returns null if any night is missing.
export function quoteRoom(room, prop, stay) {
  const rows = db.prepare('SELECT date, price, total - booked AS left FROM inventory WHERE room_type_id = ? AND date >= ? AND date < ? ORDER BY date')
    .all(room.id, stay.check_in, stay.check_out);
  if (rows.length !== stay.nights) return null;
  const subtotal = rows.reduce((s, r) => s + r.price, 0);
  const vat = Math.round(subtotal * prop.vat_rate);
  const city_tax = prop.city_tax * stay.guests * stay.nights;
  return {
    currency: 'MAD', nights: rows.map(r => ({ date: r.date, price: r.price })), subtotal, vat, vat_rate: prop.vat_rate,
    city_tax, city_tax_rate: prop.city_tax, fees: 0, total: subtotal + vat + city_tax,
    nightly_avg: Math.round(subtotal / stay.nights), left: Math.min(...rows.map(r => r.left)),
  };
}

export function cancelTerms(prop, check_in) {
  const deadline = new Date(new Date(check_in + 'T14:00:00').getTime() - prop.cancel_hours * 3600e3);
  const hours = prop.cancel_hours;
  const label = hours >= 48 ? `${hours / 24} days` : `${hours} hours`;
  return { deadline: deadline.toISOString(), hours, text: `Free cancellation until ${label} before check-in (14:00 local). After that the booking cannot be cancelled online.` };
}

// Structured search used by the UI and by the agent tool.
export function search(q) {
  const stay = validateStay(q);
  const props = db.prepare('SELECT * FROM properties').all().map(propertyRow);
  const want = (q.amenities || []).map(String);
  const out = [];
  for (const p of props) {
    if (q.type && q.type !== 'any' && p.type !== q.type) continue;
    if (q.stars_min && (p.stars || 0) < Number(q.stars_min)) continue;
    if (q.area && !p.area.toLowerCase().includes(String(q.area).toLowerCase())) continue;
    if (want.some(a => !p.amenities.includes(a))) continue;
    const rooms = [];
    for (const r of db.prepare('SELECT * FROM room_types WHERE property_id = ? ORDER BY base_price').all(p.id)) {
      if (r.capacity < stay.guests) continue;
      if (q.room && !r.name.toLowerCase().includes(String(q.room).toLowerCase())) continue;
      const quote = quoteRoom(r, p, stay);
      if (!quote || quote.left < 1) continue;
      if (q.max_price && quote.nightly_avg > Number(q.max_price)) continue;
      rooms.push({ id: r.id, name: r.name, capacity: r.capacity, beds: r.beds, size_m2: r.size_m2, image: r.image, features: J(r.features, []), quote });
    }
    if (!rooms.length) continue;
    out.push({
      id: p.id, name: p.name, type: p.type, stars: p.stars, area: p.area, images: p.images, amenities: p.amenities,
      description: p.description, from: rooms[0].quote.nightly_avg, currency: 'MAD', rooms,
      activities: activitiesFor(p.id, stay.check_in).map(a => ({ time: a.time, title: a.title })),
      relevance: want.length * 10 + (p.stars || 3.5) * 2 + rooms.length - rooms[0].quote.nightly_avg / 500,
    });
  }
  if (q.sort === 'price_asc') out.sort((a, b) => a.from - b.from);
  else if (q.sort === 'price_desc') out.sort((a, b) => b.from - a.from);
  else out.sort((a, b) => b.relevance - a.relevance);
  return { stay, results: out };
}

export function propertyDetail(id, stayQ) {
  const p = propertyRow(db.prepare('SELECT * FROM properties WHERE id = ?').get(id));
  if (!p) throw new AppError(404, 'not_found', 'This property does not exist.');
  let stay = null; try { stay = validateStay(stayQ); } catch { /* dates optional on the property page */ }
  const rooms = db.prepare('SELECT * FROM room_types WHERE property_id = ? ORDER BY base_price').all(id).map(r => ({
    id: r.id, name: r.name, capacity: r.capacity, beds: r.beds, size_m2: r.size_m2, description: r.description, image: r.image,
    features: J(r.features, []), base_price: r.base_price,
    quote: stay ? quoteRoom(r, p, stay) : null, fits: stay ? r.capacity >= stay.guests : true,
  }));
  const ann = db.prepare('SELECT title_en, body_en FROM announcements WHERE property_id = ? AND active = 1').all(id);
  return { property: { ...p, info: p.info, terms: stay ? cancelTerms(p, stay.check_in) : { hours: p.cancel_hours } }, rooms, stay, activities: activitiesFor(id, stay?.check_in), announcements: ann };
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Confirm a booking. Idempotent per idem_key; atomically reserves every night or nothing.
export function book(body) {
  const stay = validateStay(body);
  const guest = body.guest || {};
  const name = String(guest.name || '').trim(), email = String(guest.email || '').trim().toLowerCase();
  if (name.length < 2) throw new AppError(400, 'bad_guest', 'Enter the lead guest\'s full name.');
  if (!EMAIL.test(email)) throw new AppError(400, 'bad_guest', 'Enter a valid email address.');
  const idem = String(body.idem_key || '');
  if (idem.length < 8 || idem.length > 80) throw new AppError(400, 'bad_request', 'Missing checkout key. Reload the checkout page.');
  const lang = ['en', 'fr', 'es', 'de', 'it', 'ar', 'ja', 'pt', 'nl', 'zh'].includes(guest.lang) ? guest.lang : 'en';

  return tx(() => {
    const prior = db.prepare('SELECT * FROM reservations WHERE idem_key = ?').get(idem);
    if (prior) return { reservation: prior, replay: true };
    const room = db.prepare('SELECT * FROM room_types WHERE id = ?').get(body.room_type_id);
    if (!room) throw new AppError(404, 'not_found', 'This room type does not exist.');
    if (room.capacity < stay.guests) throw new AppError(400, 'capacity', `${room.name} sleeps up to ${room.capacity}.`);
    const prop = db.prepare('SELECT * FROM properties WHERE id = ?').get(room.property_id);
    const quote = quoteRoom(room, prop, stay);
    if (!quote) throw new AppError(409, 'sold_out', 'These dates are outside the bookable calendar.');
    if (body.expected_total != null && Number(body.expected_total) !== quote.total)
      throw new AppError(409, 'price_changed', `The price changed to ${quote.total} MAD. Review the new total before confirming.`, { quote });
    const upd = db.prepare('UPDATE inventory SET booked = booked + 1 WHERE room_type_id = ? AND date = ? AND booked < total');
    for (const n of quote.nights) {
      if (upd.run(room.id, n.date).changes !== 1) throw new AppError(409, 'sold_out', `${room.name} just sold out for ${n.date}.`, { room_type_id: room.id });
    }
    const terms = cancelTerms(prop, stay.check_in);
    const id = 'r-' + randomRef('X', 10).slice(2);
    let ref; do { ref = randomRef('LUC'); } while (db.prepare('SELECT 1 FROM reservations WHERE ref = ?').get(ref));
    const { left, nightly_avg, ...price } = quote;
    db.prepare(`INSERT INTO reservations (id,ref,property_id,room_type_id,guest_name,email,phone,country,lang,guests,check_in,check_out,nights,price,policy,cancel_deadline,status,idem_key,payment_ref,created_at,notes)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'confirmed',?,?,?,?)`).run(id, ref, prop.id, room.id, name, email, String(guest.phone || '').slice(0, 30),
      String(guest.country || '').slice(0, 60), lang, stay.guests, stay.check_in, stay.check_out, stay.nights, JSON.stringify(price), terms.text, terms.deadline,
      idem, 'DEMO-PAY-' + randomRef('X', 8).slice(2), now(), String(guest.notes || '').slice(0, 500));
    return { reservation: db.prepare('SELECT * FROM reservations WHERE id = ?').get(id), replay: false };
  });
}

export function cancel(reservationId) {
  return tx(() => {
    const r = db.prepare('SELECT * FROM reservations WHERE id = ?').get(reservationId);
    if (!r) throw new AppError(404, 'not_found', 'Reservation not found.');
    if (r.status === 'cancelled') return r;
    if (new Date() > new Date(r.cancel_deadline)) throw new AppError(409, 'not_cancellable', 'The free cancellation window has passed. Contact the property.');
    const dec = db.prepare('UPDATE inventory SET booked = booked - 1 WHERE room_type_id = ? AND date = ? AND booked > 0');
    for (let d = r.check_in; d < r.check_out; d = addDays(d, 1)) dec.run(r.room_type_id, d);
    db.prepare("UPDATE reservations SET status = 'cancelled', cancelled_at = ? WHERE id = ?").run(now(), r.id);
    return db.prepare('SELECT * FROM reservations WHERE id = ?').get(r.id);
  });
}

export function reservationView(r) {
  if (!r) return null;
  const p = propertyRow(db.prepare('SELECT * FROM properties WHERE id = ?').get(r.property_id));
  const room = db.prepare('SELECT * FROM room_types WHERE id = ?').get(r.room_type_id);
  return {
    id: r.id, ref: r.ref, status: r.status, guest_name: r.guest_name, email: r.email, lang: r.lang, guests: r.guests,
    check_in: r.check_in, check_out: r.check_out, nights: r.nights, price: J(r.price), policy: r.policy, cancel_deadline: r.cancel_deadline,
    cancellable: r.status === 'confirmed' && new Date() <= new Date(r.cancel_deadline), payment_ref: r.payment_ref,
    created_at: r.created_at, cancelled_at: r.cancelled_at,
    room: room && { id: room.id, name: room.name, beds: room.beds, image: room.image },
    property: p && { id: p.id, name: p.name, type: p.type, area: p.area, address: p.address, phone: p.phone, email: p.email, images: p.images, services: p.services, lat: p.lat, lng: p.lng, stars: p.stars },
  };
}
