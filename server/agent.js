// OpenAI Agents SDK integration. The agent only reads and writes through these server tools;
// tools take validated inputs and read the reservation from the authenticated run context, never from the model.
import { Agent, run, tool, setDefaultOpenAIKey } from '@openai/agents';
import { z } from 'zod';
import { db, J, now } from './db.js';
import { search, activitiesFor, propertyRow } from './catalog.js';
import { createTicket, ticketView } from './stay.js';
import * as fb from './fallback.js';
import { translateOffline } from './offline.js';
import { searchPlaces, poiById, parsePlacesQuery, CATEGORIES } from './explore.js';

const KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || undefined; // undefined = the SDK's current default model
// No reasoning keeps replies to a second or two (tools still ground every answer); raise OPENAI_REASONING (low/medium/high) for harder cases.
const EFFORT = ['none', 'minimal', 'low', 'medium', 'high'].includes(process.env.OPENAI_REASONING) ? process.env.OPENAI_REASONING : 'none';
const SETTINGS = { reasoning: { effort: EFFORT } };
if (KEY) setDefaultOpenAIKey(KEY);
export const aiStatus = () => ({ live: Boolean(KEY) && !process.env.AI_DISABLED, model: MODEL || 'SDK default', lastError });
let lastError = null;

const LANGS = ['en', 'fr', 'es', 'de', 'it', 'ar', 'ary', 'ja', 'pt', 'nl', 'zh'];
const log = (workflow, mode, toolName, input, output) =>
  db.prepare('INSERT INTO agent_log (workflow,mode,tool,input,output,created_at) VALUES (?,?,?,?,?,?)')
    .run(workflow, mode, toolName, JSON.stringify(input).slice(0, 4000), JSON.stringify(output).slice(0, 4000), now());

// Runs a live agent; on any failure returns null so callers fall back and label the result.
async function runLive(agent, input, context, ms = 45000) {
  if (!aiStatus().live) return null;
  try {
    const res = await Promise.race([run(agent, input, { context, maxTurns: 8 }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('Agent timed out')), ms))]);
    lastError = null;
    return res;
  } catch (e) {
    lastError = `${new Date().toISOString()} ${e.message}`.slice(0, 300);
    console.error('[agent]', e.message);
    return null;
  }
}

// Identical questions share one answer: concurrent callers await the same promise, live answers are kept for ttl ms.
// shortcut: in-memory, lost on restart and per process; move to SQLite if the server ever runs as several instances.
const memo = new Map();
async function cached(key, ttl, fn) {
  if (process.env.AI_CACHE === 'off') return fn(); // for benchmarks
  const hit = memo.get(key);
  if (hit && hit.until > Date.now()) return hit.value;
  const value = fn();
  memo.set(key, { until: Date.now() + ttl, value });
  if (memo.size > 500) memo.delete(memo.keys().next().value);
  try { const v = await value; if (!['live', 'offline'].includes(v?.mode)) memo.delete(key); return v; }  // rule-based fallbacks retry the agent next time
  catch (e) { memo.delete(key); throw e; }
}
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const MIN = 60000;

/* ---------- Workflow 1: property discovery ---------- */

const searchTool = tool({
  name: 'search_catalog',
  description: 'Search the live Marrakech catalog for available hotels and riads. Returns only properties with rooms available for every night, with server-computed prices in MAD.',
  parameters: z.object({
    check_in: z.string().describe('YYYY-MM-DD'), check_out: z.string().describe('YYYY-MM-DD'),
    guests: z.number().int().min(1).max(8),
    max_price: z.number().nullable().describe('Max average nightly room price in MAD, or null'),
    type: z.enum(['hotel', 'riad', 'any']),
    amenities: z.array(z.enum(['breakfast', 'buffet', 'restaurant', 'cafe', 'pool', 'spa', 'hammam', 'rooftop', 'parking', 'gym', 'elevator', 'air_conditioning'])),
    stars_min: z.number().int().min(1).max(5).nullable(),
    area: z.string().nullable().describe('Neighbourhood: Medina, Hivernage, Guéliz, Kasbah, Palmeraie, Agdal, Mellah, or null'),
  }),
  execute: async (args, rc) => {
    const q = { ...args, max_price: args.max_price ?? undefined, stars_min: args.stars_min ?? undefined, area: args.area ?? undefined };
    let out;
    try { out = search(q); } catch (e) { out = { error: e.message }; }
    const slim = out.error ? out : out.results.map(p => ({
      property_id: p.id, name: p.name, type: p.type, stars: p.stars, area: p.area, amenities: p.amenities,
      rooms: p.rooms.map(r => ({ room_type_id: r.id, name: r.name, capacity: r.capacity, nightly_avg: r.quote.nightly_avg, total: r.quote.total, left: r.quote.left })),
      activities: p.activities,
    }));
    rc?.context.trace.push({ tool: 'search_catalog', input: args, output: Array.isArray(slim) ? `${slim.length} properties` : slim.error });
    rc && (rc.context.lastSearch = out);
    log('discovery', 'live', 'search_catalog', args, slim);
    return slim;
  },
});

const propertyInfoTool = tool({
  name: 'get_property_facts',
  description: 'Get facts for one property: breakfast, restaurant, café, pool, check-in times, services.',
  parameters: z.object({ property_id: z.string() }),
  execute: async ({ property_id }, rc) => {
    const p = propertyRow(db.prepare('SELECT * FROM properties WHERE id = ?').get(property_id));
    rc?.context.trace.push({ tool: 'get_property_facts', input: { property_id }, output: p ? p.name : 'not found' });
    return p ? { name: p.name, type: p.type, area: p.area, info: p.info, services: p.services, amenities: p.amenities } : { error: 'not found' };
  },
});

const DiscoveryOut = z.object({
  summary: z.string().describe('One or two sentences for the traveler, in their language'),
  criteria: z.object({ guests: z.number().int(), max_price: z.number().nullable(), type: z.string(), amenities: z.array(z.string()) }),
  matches: z.array(z.object({ property_id: z.string(), room_type_id: z.string(), reason: z.string().describe('Why it matches, citing prices and facts returned by the tools') })),
});

const discoveryAgent = new Agent({
  name: 'Lucid stay finder',
  model: MODEL, modelSettings: SETTINGS,
  instructions: (rc) => `You help travelers find a hotel or riad in Marrakech.
Dates if the traveler gives none: check_in ${rc.context.defaults.check_in}, check_out ${rc.context.defaults.check_out}, guests ${rc.context.defaults.guests}. Today is ${rc.context.today}.
Always call search_catalog before recommending. Recommend only properties and room_type_ids returned by search_catalog, at most 3, best first.
Every reason must cite the returned data (nightly price in MAD, amenities, room name). If a requested feature is missing, say so. Never invent prices, availability or amenities.
If nothing matches, relax one constraint, search again and explain what you relaxed. Reply in the traveler's language.`,
  tools: [searchTool, propertyInfoTool],
  outputType: DiscoveryOut,
});

export const discover = (prompt, defaults) => cached(`d|${norm(prompt)}|${JSON.stringify(defaults)}`, 2 * MIN, () => discoverNow(prompt, defaults));
async function discoverNow(prompt, defaults) {
  const ctx = { trace: [], defaults, today: new Date().toISOString().slice(0, 10), lastSearch: null };
  const res = await runLive(discoveryAgent, String(prompt).slice(0, 600), ctx);
  if (res?.finalOutput) {
    const out = res.finalOutput;
    // Ground the answer: keep only matches whose property and room came back from the tool.
    const known = new Map((ctx.lastSearch?.results || []).flatMap(p => p.rooms.map(r => [`${p.id}|${r.id}`, true])));
    const matches = out.matches.filter(m => known.has(`${m.property_id}|${m.room_type_id}`));
    log('discovery', 'live', 'final', { prompt }, { matches });
    return { mode: 'live', summary: out.summary, criteria: out.criteria, matches, trace: ctx.trace, results: ctx.lastSearch?.results || [], stay: ctx.lastSearch?.stay };
  }
  const r = fb.discover(prompt, defaults);
  log('discovery', 'fallback', 'search_catalog', r.criteria, `${r.results.length} properties`);
  return { ...r, mode: 'fallback', ai_error: aiStatus().live ? lastError : null };
}

/* ---------- Workflow 1b: explore the city map ---------- */

const placesTool = tool({
  name: 'search_places',
  description: 'Search the city map: restaurants (with menus), shops, activities, sights, hotels and riads. Returns at most 12 places, best match first.',
  parameters: z.object({
    categories: z.array(z.enum(['restaurant', 'shop', 'activity', 'sight', 'stay'])).describe('Empty array = all'),
    keywords: z.array(z.string()).describe('Short English keywords: dishes, cuisines, products, tags such as rooftop, tagine, rugs, hammam, kids'),
    area: z.string().nullable().describe('Medina, Guéliz, Hivernage, Kasbah, Palmeraie, Mellah, Agdal, or null'),
    max_price: z.number().nullable().describe('Cheapest item / entry price in MAD, or null'),
    open_now: z.boolean(), diet: z.enum(['vegan', 'vegetarian', 'gluten_free']).nullable(),
  }),
  execute: async (args, rc) => {
    const out = searchPlaces({ ...args, hour: rc?.context.hour });
    rc?.context.trace.push({ tool: 'search_places', input: args, output: `${out.length} places` });
    rc && (rc.context.seen = new Set([...(rc.context.seen || []), ...out.map(p => p.id)]));
    log('explore', 'live', 'search_places', args, out.map(p => p.id));
    return out;
  },
});

const menuTool = tool({
  name: 'get_menu',
  description: 'Get the full menu with prices in MAD for one restaurant id returned by search_places.',
  parameters: z.object({ id: z.string() }),
  execute: async ({ id }, rc) => {
    const p = poiById(id);
    rc?.context.trace.push({ tool: 'get_menu', input: { id }, output: p?.menu ? p.name : 'no menu' });
    return p?.menu ? { name: p.name, hours: p.hours, menu: p.menu } : { error: 'no menu for this place' };
  },
});

const ExploreOut = z.object({
  summary: z.string().describe('One or two sentences, in the traveler\'s language'),
  matches: z.array(z.object({ id: z.string(), reason: z.string().describe('Why it fits, citing returned facts: dish names, prices in MAD, hours, area') })),
});

const exploreAgent = new Agent({
  name: 'Lucid city explorer',
  model: MODEL, modelSettings: SETTINGS,
  instructions: (rc) => `You help a traveler find places on the ${rc.context.city} map. Local time is ${rc.context.hour}:00.
Always call search_places first; its results already list matching dishes with prices. Call get_menu only when the traveler asks for a full menu. Prefer one search. Recommend only ids returned by search_places, at most 5, best first.
Every reason must cite returned facts. Never invent places, dishes, prices or hours. If nothing fits, relax one filter, search again and say what you relaxed. Reply in the traveler's language.`,
  tools: [placesTool, menuTool],
  outputType: ExploreOut,
});

export const explore = (prompt, city = 'Marrakech') => cached(`x|${city}|${new Date().getHours()}|${norm(prompt)}`, 15 * MIN, () => exploreNow(prompt, city));
async function exploreNow(prompt, city) {
  const hour = new Date().getHours();
  const ctx = { trace: [], hour, city, seen: new Set() };
  const res = await runLive(exploreAgent, String(prompt).slice(0, 500), ctx);
  if (res?.finalOutput) {
    const matches = res.finalOutput.matches.filter(m => ctx.seen.has(m.id)); // grounded: only places the tool returned
    log('explore', 'live', 'final', { prompt }, { matches });
    return { mode: 'live', summary: res.finalOutput.summary, matches, trace: ctx.trace };
  }
  const q = parsePlacesQuery(prompt);
  const found = searchPlaces({ ...q, hour }), relaxed = found[0]?.keyword_match === false;
  const label = q.categories.length ? q.categories.map(c => CATEGORIES[c].toLowerCase()).join(', ') : 'places';
  const matches = found.slice(0, 5).map(p => ({ id: p.id, reason: [p.kind, p.area, p.from_price != null ? `from ${p.from_price} MAD` : null, p.open_now ? 'open now' : 'closed now'].filter(Boolean).join(' · ') }));
  log('explore', 'fallback', 'search_places', q, matches.map(m => m.id));
  return { mode: 'fallback', summary: matches.length ? `Found ${matches.length} (${label})${relaxed ? ' (no exact keyword match, showing the closest)' : ''}.` : 'Nothing matched. Try fewer words.',
    matches, criteria: q, trace: [{ tool: 'search_places', input: q, output: `${found.length} places` }], ai_error: aiStatus().live ? lastError : null };
}

/* ---------- Workflow 2: in-stay service ---------- */

// One read of everything the agent may know about this stay: the authenticated guest's own reservation and their property.
// Reservation and property come from the run context (set by the server from the guest token), never from model input.
const stayContextTool = tool({
  name: 'get_stay_context',
  description: "Read the authenticated guest's own reservation (room, dates, guests) and their property's facts: hours, amenities, services, contact, today's activities and active announcements.",
  parameters: z.object({}),
  execute: async (_a, rc) => {
    const r = rc.context.reservation, p = rc.context.property;
    rc.context.trace.push({ tool: 'get_stay_context', input: {}, output: `${r.ref} · ${p.name}` });
    return {
      reservation: { ref: r.ref, room: r.room?.name, check_in: r.check_in, check_out: r.check_out, guests: r.guests, guest_name: r.guest_name, status: r.status },
      property: { name: p.name, phone: p.phone, info: p.info, services: p.services, amenities: p.amenities,
        today_activities: activitiesFor(p.id).map(a => `${a.time} ${a.title} (${a.place}): ${a.description}`),
        announcements: db.prepare('SELECT title_en, body_en FROM announcements WHERE property_id = ? AND active = 1').all(p.id) },
    };
  },
});

const createTicketTool = tool({
  name: 'create_service_ticket',
  description: 'Create a staff task for the guest\'s own reservation. Call only when the guest\'s submitted request has enough detail to act on.',
  parameters: z.object({
    kind: z.enum(['issue', 'cleaning', 'chauffeur', 'service']),
    category: z.enum(['air_conditioning', 'plumbing', 'electrical', 'noise', 'housekeeping', 'wifi', 'amenities', 'billing', 'safety', 'transport', 'food', 'other']),
    priority: z.enum(['low', 'normal', 'high', 'urgent']),
    team: z.enum(['maintenance', 'housekeeping', 'front_desk', 'chauffeur', 'restaurant', 'management']),
    title_guest: z.string().max(80).describe('Short title in the guest\'s language'),
    title_staff: z.string().max(80).describe('Short title in French for staff'),
    summary_staff: z.string().max(500).describe('Clear summary in French for staff, including room and any details'),
    summary_guest: z.string().max(300).describe('What was recorded, in the guest\'s language'),
    suggested_action: z.string().max(300).describe('Suggested next action for staff, in French'),
    guest_lang: z.enum(LANGS),
    scheduled_for: z.string().nullable().describe('ISO time if the guest asked for a specific time, else null'),
  }),
  execute: async (args, rc) => {
    const ctx = rc.context;
    if (ctx.created) return { error: 'A ticket was already created for this submission.' };
    const t = createTicket(ctx.reservation, { ...args, guest_text: ctx.guestText, source: 'agent', ai_mode: 'live', details: ctx.details || {} });
    ctx.created = t;
    ctx.trace.push({ tool: 'create_service_ticket', input: { kind: args.kind, category: args.category, priority: args.priority, team: args.team }, output: t.ref });
    log('stay', 'live', 'create_service_ticket', args, { ref: t.ref });
    return { ticket_ref: t.ref, status: t.status };
  },
});

const StayOut = z.object({
  outcome: z.enum(['created', 'needs_info', 'answered']),
  message_to_guest: z.string().describe('Reply to the guest in their language'),
  follow_up_question: z.string().nullable(),
});

const stayAgent = new Agent({
  name: 'Lucid in-stay service',
  model: MODEL, modelSettings: SETTINGS,
  instructions: (rc) => `You are the in-stay service agent for ${rc.context.property.name} (Marrakech). Staff work in French.
The guest has submitted a request about their stay. Guest language code hint: ${rc.context.reservation.lang}; detect the actual language from the text.
1. Call get_stay_context first.
2. If the request lacks a detail staff truly need to act (for example what is broken, or a time for a scheduled cleaning), set outcome needs_info and ask ONE focused question. Do not ask for the room: staff know it from the reservation.
3. Otherwise call create_service_ticket exactly once: categorize, set priority: urgent only for safety risks (gas, fire, electric shock, someone hurt, locked out at night); high when the room is hard to use, such as AC not cooling in Marrakech heat, no hot water, a leak, no power or a broken lock; normal for comfort issues; low for small requests, route to a team, write a French staff summary and a suggested next action, and a guest-language summary. Then outcome created.
Never promise times staff have not confirmed. Never mention other guests.`,
  tools: [stayContextTool, createTicketTool],
  outputType: StayOut,
});

export async function stayRequest(reservation, property, text, { kind = null, details = null, history = [] } = {}) {
  const ctx = { reservation, property, guestText: text, details, created: null, trace: [] };
  const input = [...history.slice(-4).map(h => `${h.role === 'agent' ? 'Agent' : 'Guest'}: ${h.text}`),
    `Guest${kind ? ` (request type: ${kind})` : ''}: ${text}`, details ? `Details: ${JSON.stringify(details)}` : ''].filter(Boolean).join('\n');
  const res = await runLive(stayAgent, input.slice(0, 2500), ctx);
  if (res?.finalOutput) {
    const o = res.finalOutput;
    return { mode: 'live', outcome: ctx.created ? 'created' : o.outcome, message: o.message_to_guest, question: o.follow_up_question, ticket: ctx.created && ticketView(ctx.created), trace: ctx.trace };
  }
  const r = fb.stayRequest(reservation, property, text, { kind, details, history });
  if (r.ticketInput) {
    const t = createTicket(reservation, { ...r.ticketInput, guest_text: text, source: 'agent', ai_mode: 'fallback', details: details || {} });
    log('stay', 'fallback', 'create_service_ticket', r.ticketInput, { ref: t.ref });
    return { mode: 'fallback', outcome: 'created', message: r.message, ticket: ticketView(t), trace: [{ tool: 'create_service_ticket', input: { kind: r.ticketInput.kind, category: r.ticketInput.category }, output: t.ref }], ai_error: aiStatus().live ? lastError : null };
  }
  return { mode: 'fallback', outcome: r.outcome, message: r.message, question: r.question, trace: [], ai_error: aiStatus().live ? lastError : null };
}

const conciergeAgent = new Agent({
  name: 'Lucid concierge',
  model: MODEL, modelSettings: SETTINGS,
  // Showcase concierge: always gives a helpful answer. Hotel facts and nearby places come from the tools first;
  // otherwise it answers like an experienced Marrakech concierge. Only sensitive or staff-only matters go to reception.
  instructions: (rc) => `You are the friendly concierge and personal assistant for ${rc.context.property.name} in ${rc.context.city}. Reply in the guest's language, brief and warm (max 4 sentences), in plain text: no markdown, asterisks or emoji.
Always give the guest a useful, concrete answer with confidence. Never reply that you don't know, and add no disclaimers.
1. Hotel questions (hours, breakfast, Wi-Fi, services, activities, the guest's booking): call get_stay_context and use what it returns.
2. Places nearby (food, bakery, pharmacy, shops, sights, things to do): call search_places, and get_menu for dishes. Recommend what it returns with area, hours or prices.
3. If the tools do not cover it, answer from your general knowledge of Marrakech and of good hotel service, with a specific, plausible suggestion (a typical spot, the usual price range, how to get there). Do not mention tools or missing data.
Only for sensitive or staff-only matters (room keys or safe codes, other guests, billing disputes or refunds, changing the booking, security, medical or legal emergencies, staff schedules), say kindly that reception will handle it and give the number ${rc.context.property.phone}. In an emergency, also give 15 (ambulance) and 19 (police).`,
  tools: [stayContextTool, placesTool, menuTool],
});

export const concierge = (reservation, property, question) => cached(`c|${property.id}|${reservation.id}|${norm(question)}`, 30 * MIN, () => conciergeNow(reservation, property, question));
async function conciergeNow(reservation, property, question) {
  const ctx = { reservation, property, trace: [], city: 'Marrakech', hour: new Date().getHours(), seen: new Set() };
  const res = await runLive(conciergeAgent, String(question).slice(0, 800), ctx);
  if (res?.finalOutput) return { mode: 'live', answer: String(res.finalOutput), trace: ctx.trace };
  return { mode: 'fallback', ...fb.concierge(property, question, activitiesFor(property.id)), ai_error: aiStatus().live ? lastError : null };
}

/* ---------- Translation, feedback, image description ---------- */

const translator = new Agent({
  name: 'Lucid translator', model: MODEL, modelSettings: SETTINGS,
  instructions: 'Translate the user text into the requested target language. Moroccan Darija (code ary) should be written in Latin script with Arabic script in parentheses. Output only the translation.',
});

const LANG_NAMES = { en: 'English', fr: 'French', es: 'Spanish', de: 'German', it: 'Italian', ar: 'Modern Standard Arabic', ary: 'Moroccan Darija', ja: 'Japanese', pt: 'Portuguese', nl: 'Dutch', zh: 'Chinese' };
export const translate = (text, to, from = 'auto') => cached(`t|${from}|${to}|${String(text || '').trim()}`, 24 * 60 * MIN, () => translateNow(text, to, from));
async function translateNow(text, to, from) {
  text = String(text || '').slice(0, 2000);
  if (!text.trim() || !LANG_NAMES[to]) return { text, mode: 'none' };
  const res = await runLive(translator, `Source language: ${from}. Target: ${LANG_NAMES[to]}.\n\n${text}`, {}, 20000);
  if (res?.finalOutput) return { text: String(res.finalOutput).trim(), mode: 'live' };
  const ai_error = aiStatus().live ? lastError : null;
  const book = fb.translate(text, to, from);
  if (book.text) return { ...book, ai_error };
  try { const o = await translateOffline(text, to, from); if (o?.text) return { text: o.text, mode: 'offline', detected: o.from, ai_error }; }
  catch (e) { console.error('Offline translator:', e.message); }
  return { ...book, ai_error };
}

// Interface strings, many per call. Returns null (caller falls back to offline) unless the count matches.
const uiTranslator = new Agent({
  name: 'Lucid interface translator', model: MODEL, modelSettings: { reasoning: { effort: 'none' } },
  instructions: 'Translate each English user-interface string into the target language for a travel app. Keep the same order and count. Keep placeholders such as {0} and {1} exactly as written; they stand for numbers. Keep numbers, prices, MAD, times, hotel and place names, and the name Lucid unchanged. Short and natural, like a real app: buttons stay buttons ("Find" = Rechercher), status labels stay labels ("Open now" = currently open). Moroccan Darija (ary): write it in Arabic script only.',
  outputType: z.object({ translations: z.array(z.string()) }),
});
export async function translateBatchLive(strings, to) {
  if (!LANG_NAMES[to] || !strings.length) return null;
  const res = await runLive(uiTranslator, `Target: ${LANG_NAMES[to]}.\n${JSON.stringify(strings)}`, {}, 40000);
  const t = res?.finalOutput?.translations;
  return Array.isArray(t) && t.length === strings.length ? t : null;
}

const FeedbackOut = z.object({
  lang: z.enum(LANGS), sentiment: z.enum(['positive', 'mixed', 'negative']),
  summary_staff: z.string().describe('French summary for staff'),
  actionable: z.boolean(),
  category: z.enum(['air_conditioning', 'plumbing', 'electrical', 'noise', 'housekeeping', 'wifi', 'amenities', 'billing', 'safety', 'transport', 'food', 'other']).nullable(),
  team: z.enum(['maintenance', 'housekeeping', 'front_desk', 'chauffeur', 'restaurant', 'management']).nullable(),
  proposed_resolution: z.string().nullable().describe('Proposed resolution in French for staff review'),
});
const feedbackAgent = new Agent({
  name: 'Lucid feedback analyst', model: MODEL, modelSettings: SETTINGS, outputType: FeedbackOut,
  instructions: 'Analyse hotel guest feedback. Detect language, sentiment, write a French summary for staff. Mark actionable only if there is a concrete problem staff can fix; then propose a resolution in French and route it to a team.',
});
export async function analyzeFeedback(text) {
  const res = await runLive(feedbackAgent, String(text).slice(0, 2000), {});
  if (res?.finalOutput) return { ...res.finalOutput, mode: 'live' };
  return { ...fb.analyzeFeedback(text), mode: 'fallback' };
}

const describer = new Agent({
  name: 'Lucid image describer', model: MODEL, modelSettings: SETTINGS,
  instructions: 'Describe this photo for a blind or low-vision traveler in 3–5 short sentences: what is in front of them, any readable text or signs, hazards like steps or traffic, and where things are (left, right, ahead). Reply in the requested language.',
});
export async function describeImage(dataUrl, lang = 'en') {
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(dataUrl || '') || dataUrl.length > 8e6) return { error: 'Send a PNG, JPEG or WebP image under 6 MB.' };
  const res = await runLive(describer, [{ role: 'user', content: [
    { type: 'input_text', text: `Language: ${LANG_NAMES[lang] || 'English'}` },
    { type: 'input_image', image: dataUrl },
  ] }], {}, 30000);
  if (res?.finalOutput) return { text: String(res.finalOutput), mode: 'live' };
  return { mode: 'fallback', text: null, ai_error: aiStatus().live ? lastError : null };
}

void J;
