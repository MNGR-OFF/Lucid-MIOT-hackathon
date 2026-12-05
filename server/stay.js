// Tickets (issues, cleaning, chauffeur, service), status updates and feedback records.
import { db, J, now } from './db.js';
import { AppError } from './catalog.js';

const KINDS = ['issue', 'cleaning', 'chauffeur', 'service'];
const PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const TEAMS = ['maintenance', 'housekeeping', 'front_desk', 'chauffeur', 'restaurant', 'management'];
export const STATUSES = ['new', 'acknowledged', 'in_progress', 'resolved'];
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

export function nextTicketRef() {
  const n = db.prepare("SELECT COUNT(*) c FROM tickets").get().c + 101;
  let ref = `TCK-${String(n).padStart(4, '0')}`, i = n;
  while (db.prepare('SELECT 1 FROM tickets WHERE ref = ?').get(ref)) ref = `TCK-${String(++i).padStart(4, '0')}`;
  return ref;
}

// Server-side validation for every ticket, whether the agent, the fallback or a manual form created it.
export function createTicket(reservation, t) {
  if (!reservation || reservation.status !== 'confirmed') throw new AppError(403, 'forbidden', 'Requests need an active reservation.');
  const kind = KINDS.includes(t.kind) ? t.kind : 'service';
  const prop = db.prepare('SELECT services FROM properties WHERE id = ?').get(reservation.property?.id || reservation.property_id);
  if (kind === 'chauffeur' && !J(prop?.services, []).includes('chauffeur')) throw new AppError(400, 'unsupported', 'This property does not offer a chauffeur service.');
  const ts = now();
  const ref = nextTicketRef();
  db.prepare(`INSERT INTO tickets (ref,reservation_id,property_id,kind,category,priority,team,title_guest,title_staff,guest_text,guest_lang,summary_staff,summary_guest,suggested_action,details,scheduled_for,status,source,ai_mode,feedback_id,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'new',?,?,?,?,?)`).run(
    ref, reservation.id, reservation.property?.id || reservation.property_id, kind, clip(t.category || 'other', 40),
    PRIORITIES.includes(t.priority) ? t.priority : 'normal', TEAMS.includes(t.team) ? t.team : 'front_desk',
    clip(t.title_guest, 80) || 'Request', clip(t.title_staff, 80) || 'Demande client', clip(t.guest_text, 1500), clip(t.guest_lang || reservation.lang, 5),
    clip(t.summary_staff, 600), clip(t.summary_guest, 400), clip(t.suggested_action, 400), JSON.stringify(t.details || {}),
    t.scheduled_for ? clip(t.scheduled_for, 40) : null, t.source === 'agent' ? 'agent' : t.source === 'feedback' ? 'feedback' : 'manual',
    clip(t.ai_mode || 'none', 10), t.feedback_id ?? null, ts, ts);
  return db.prepare('SELECT * FROM tickets WHERE ref = ?').get(ref);
}

export function ticketView(t, { staff = false } = {}) {
  if (!t) return null;
  const updates = db.prepare('SELECT status, note_staff, note_guest, author, created_at FROM ticket_updates WHERE ticket_id = ? ORDER BY id').all(t.id);
  const base = {
    ref: t.ref, kind: t.kind, category: t.category, priority: t.priority, team: t.team, status: t.status, source: t.source, ai_mode: t.ai_mode,
    scheduled_for: t.scheduled_for, details: J(t.details, {}), created_at: t.created_at, updated_at: t.updated_at, guest_lang: t.guest_lang,
  };
  if (staff) {
    const r = db.prepare('SELECT ref, guest_name, guests, check_in, check_out, room_type_id FROM reservations WHERE id = ?').get(t.reservation_id);
    const room = r && db.prepare('SELECT name FROM room_types WHERE id = ?').get(r.room_type_id);
    return { ...base, id: t.id, title: t.title_staff, summary: t.summary_staff, suggested_action: t.suggested_action, guest_text: t.guest_text,
      assigned_to: t.assigned_to, feedback_id: t.feedback_id, seen: !!t.seen_by_staff,
      reservation: r && { ref: r.ref, guest_name: r.guest_name, guests: r.guests, check_in: r.check_in, check_out: r.check_out, room: room?.name },
      updates: updates.map(u => ({ status: u.status, note: u.note_staff, author: u.author, at: u.created_at })) };
  }
  return { ...base, title: t.title_guest, summary: t.summary_guest, guest_text: t.guest_text,
    updates: updates.map(u => ({ status: u.status, note: u.note_guest, note_original: u.note_guest ? null : u.note_staff, author: u.author, at: u.created_at })) };
}

export function updateTicket(id, propertyId, { status, note_staff, note_guest, author, assigned_to, priority, team, suggested_action, summary }) {
  const t = db.prepare('SELECT * FROM tickets WHERE id = ? AND property_id = ?').get(id, propertyId);
  if (!t) throw new AppError(404, 'not_found', 'Task not found for your property.');
  if (status && !STATUSES.includes(status)) throw new AppError(400, 'bad_status', 'Unknown status.');
  const ts = now();
  db.prepare(`UPDATE tickets SET status = COALESCE(?, status), assigned_to = COALESCE(?, assigned_to), priority = COALESCE(?, priority), team = COALESCE(?, team),
    suggested_action = COALESCE(?, suggested_action), summary_staff = COALESCE(?, summary_staff), updated_at = ?, seen_by_staff = 1 WHERE id = ?`).run(
    status || null, assigned_to ? clip(assigned_to, 60) : null, PRIORITIES.includes(priority) ? priority : null, TEAMS.includes(team) ? team : null,
    suggested_action ? clip(suggested_action, 400) : null, summary ? clip(summary, 600) : null, ts, id);
  if (status || note_staff) db.prepare('INSERT INTO ticket_updates (ticket_id,status,note_staff,note_guest,author,created_at) VALUES (?,?,?,?,?,?)')
    .run(id, status || t.status, clip(note_staff, 500) || null, clip(note_guest, 600) || null, clip(author, 60), ts);
  if (status === 'resolved' && t.feedback_id) db.prepare("UPDATE feedback SET status = 'resolved' WHERE id = ?").run(t.feedback_id);
  return db.prepare('SELECT * FROM tickets WHERE id = ?').get(id);
}

// Feedback: if it carries an actionable issue, link it to an open ticket of the same category instead of duplicating.
export function saveFeedback(reservation, text, rating, analysis) {
  const ts = now();
  const info = db.prepare(`INSERT INTO feedback (reservation_id,property_id,rating,text,lang,summary_staff,sentiment,actionable,proposed_resolution,team,ai_mode,status,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(reservation.id, reservation.property.id, Math.max(1, Math.min(5, Number(rating) || 3)), clip(text, 2000),
    clip(analysis.lang, 5), clip(analysis.summary_staff, 600), analysis.sentiment, analysis.actionable ? 1 : 0, clip(analysis.proposed_resolution, 500) || null,
    analysis.team || null, analysis.mode, analysis.actionable ? 'open' : 'noted', ts);
  const fid = Number(info.lastInsertRowid);
  let ticket = null, linked = false;
  if (analysis.actionable) {
    ticket = db.prepare("SELECT * FROM tickets WHERE reservation_id = ? AND category = ? AND status != 'resolved' ORDER BY id DESC").get(reservation.id, analysis.category || 'other');
    if (ticket) { linked = true; db.prepare('UPDATE tickets SET feedback_id = COALESCE(feedback_id, ?) WHERE id = ?').run(fid, ticket.id); }
    else ticket = createTicket(reservation, {
      kind: 'issue', category: analysis.category || 'other', priority: 'normal', team: analysis.team || 'front_desk',
      title_guest: 'From your feedback', title_staff: 'Suite à un avis client', guest_text: text, guest_lang: analysis.lang,
      summary_staff: analysis.summary_staff, summary_guest: 'Your feedback was passed to the team for follow-up.',
      suggested_action: analysis.proposed_resolution, source: 'feedback', ai_mode: analysis.mode, feedback_id: fid,
    });
    db.prepare('UPDATE feedback SET ticket_id = ? WHERE id = ?').run(ticket.id, fid);
  }
  return { id: fid, ticket: ticket && ticketView(ticket), linked };
}
