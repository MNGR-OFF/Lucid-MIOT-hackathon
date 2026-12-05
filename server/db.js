// SQLite persistence (node:sqlite, built into Node 24). One file, synchronous, transactional.
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import crypto from 'node:crypto';
import { seed } from './seed.js';

const DB_PATH = process.env.DB_PATH || 'data/lucid.db';
mkdirSync(dirname(DB_PATH), { recursive: true });
export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000;');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS properties (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL CHECK(type IN ('hotel','riad')),
  stars INTEGER, area TEXT, city TEXT, address TEXT, phone TEXT, email TEXT, lat REAL, lng REAL,
  description TEXT, amenities TEXT, services TEXT, info TEXT, images TEXT,
  vat_rate REAL, city_tax REAL, cancel_hours INTEGER, staff_lang TEXT DEFAULT 'fr', currency TEXT DEFAULT 'MAD');
CREATE TABLE IF NOT EXISTS room_types (
  id TEXT PRIMARY KEY, property_id TEXT REFERENCES properties(id), name TEXT, capacity INTEGER,
  base_price REAL, beds TEXT, size_m2 INTEGER, description TEXT, features TEXT, image TEXT);
CREATE TABLE IF NOT EXISTS inventory (
  room_type_id TEXT REFERENCES room_types(id), date TEXT, total INTEGER, booked INTEGER DEFAULT 0, price REAL,
  PRIMARY KEY(room_type_id, date), CHECK(booked >= 0 AND booked <= total));
CREATE TABLE IF NOT EXISTS activities (
  id INTEGER PRIMARY KEY, property_id TEXT, time TEXT, title TEXT, title_fr TEXT, description TEXT, days TEXT, place TEXT);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, email TEXT UNIQUE, name TEXT, role TEXT CHECK(role IN ('staff','manager')),
  property_id TEXT, team TEXT, lang TEXT DEFAULT 'fr', pw_hash TEXT);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, kind TEXT CHECK(kind IN ('guest','staff')), user_id TEXT, reservation_id TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS reservations (
  id TEXT PRIMARY KEY, ref TEXT UNIQUE, property_id TEXT, room_type_id TEXT, guest_name TEXT, email TEXT, phone TEXT,
  country TEXT, lang TEXT DEFAULT 'en', guests INTEGER, check_in TEXT, check_out TEXT, nights INTEGER,
  price TEXT, policy TEXT, cancel_deadline TEXT, status TEXT CHECK(status IN ('confirmed','cancelled')),
  idem_key TEXT UNIQUE, payment_ref TEXT, created_at TEXT, cancelled_at TEXT, notes TEXT);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY, ref TEXT UNIQUE, reservation_id TEXT REFERENCES reservations(id), property_id TEXT,
  kind TEXT CHECK(kind IN ('issue','cleaning','chauffeur','service')), category TEXT, priority TEXT,
  team TEXT, title_guest TEXT, title_staff TEXT, guest_text TEXT, guest_lang TEXT,
  summary_staff TEXT, summary_guest TEXT, suggested_action TEXT, details TEXT, scheduled_for TEXT,
  status TEXT CHECK(status IN ('new','acknowledged','in_progress','resolved')), source TEXT,
  ai_mode TEXT, feedback_id INTEGER, assigned_to TEXT, created_at TEXT, updated_at TEXT, seen_by_staff INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS ticket_updates (
  id INTEGER PRIMARY KEY, ticket_id INTEGER REFERENCES tickets(id), status TEXT, note_staff TEXT, note_guest TEXT,
  author TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY, reservation_id TEXT, property_id TEXT, rating INTEGER, text TEXT, lang TEXT,
  summary_staff TEXT, sentiment TEXT, actionable INTEGER, proposed_resolution TEXT, team TEXT,
  ticket_id INTEGER, ai_mode TEXT, status TEXT DEFAULT 'open', created_at TEXT);
CREATE TABLE IF NOT EXISTS announcements (
  id INTEGER PRIMARY KEY, property_id TEXT, title_fr TEXT, body_fr TEXT, title_en TEXT, body_en TEXT,
  active INTEGER DEFAULT 1, author TEXT, updated_at TEXT);
CREATE TABLE IF NOT EXISTS shifts (
  id INTEGER PRIMARY KEY, property_id TEXT, staff_name TEXT, team TEXT, date TEXT, start TEXT, end TEXT);
CREATE TABLE IF NOT EXISTS flight_bookings (
  id INTEGER PRIMARY KEY, ref TEXT, offer TEXT, passenger TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS agent_log (
  id INTEGER PRIMARY KEY, workflow TEXT, mode TEXT, tool TEXT, input TEXT, output TEXT, created_at TEXT);
`;

export function init({ reset = false } = {}) {
  if (reset) {
    for (const t of ['agent_log', 'flight_bookings', 'shifts', 'announcements', 'feedback', 'ticket_updates', 'tickets',
      'sessions', 'reservations', 'users', 'activities', 'inventory', 'room_types', 'properties']) db.exec(`DROP TABLE IF EXISTS ${t}`);
  }
  db.exec(SCHEMA);
  const n = db.prepare('SELECT COUNT(*) c FROM properties').get().c;
  if (!n) tx(() => seed(db));
}

export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}

export const J = (s, d = null) => { try { return s == null ? d : JSON.parse(s); } catch { return d; } };
export const now = () => new Date().toISOString();
export const randomRef = (prefix, n = 6) => {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return prefix + '-' + Array.from(crypto.randomBytes(n), b => A[b % A.length]).join('');
};
export const token = () => crypto.randomBytes(24).toString('base64url');

export function hashPw(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  return salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
}
export function checkPw(pw, stored) {
  const [salt, h] = String(stored || '').split(':');
  if (!salt || !h) return false;
  const a = crypto.scryptSync(pw, salt, 32), b = Buffer.from(h, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Local calendar dates as YYYY-MM-DD (server clock; TZ env var controls the zone).
export const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => ymd(new Date());
export const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
export const nightsBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
