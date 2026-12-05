// Rule-based fallback used when the OpenAI agent is unavailable. Every result it produces is labeled "AI unavailable" in the UI.
// shortcut: keyword rules cover the demo vocabulary (en/fr/es/de), not open-ended language; the live agent handles the rest.
import { search } from './catalog.js';

const AMENITY_WORDS = {
  breakfast: /breakfast|petit[- ]d[ée]j|desayuno|frühstück|colazione/i, buffet: /buffet/i,
  restaurant: /restaurant|dinner|d[iî]ner|restaurante/i, cafe: /caf[eé]\b|coffee/i, pool: /pool|piscine|piscina/i,
  spa: /\bspa\b/i, hammam: /hammam/i, rooftop: /rooftop|terrasse|terrace/i, parking: /parking/i, gym: /gym|fitness/i,
};
const NUMS = { one: 1, two: 2, three: 3, four: 4, five: 5, deux: 2, trois: 3, quatre: 4, dos: 2, tres: 3, zwei: 2, drei: 3, couple: 2 };

export function parseQuery(prompt, defaults) {
  const s = String(prompt || '');
  const c = { ...defaults, amenities: [], type: 'any' };
  const price = s.match(/(?:under|below|less than|max(?:imum)?|moins de|sous|menos de|unter|≤|<)\s*(\d[\d\s,.]*)/i) || s.match(/(\d{3,5})\s*(?:mad|dh|dirham)/i);
  if (price) c.max_price = Number(price[1].replace(/[\s,.]/g, ''));
  const g = s.match(/(\d+)\s*(?:people|persons|guests|adults|personnes|personas|personen|pax)/i) || s.match(/for\s+(\w+)\b/i) || s.match(/pour\s+(\w+)/i);
  if (g) { const n = Number(g[1]) || NUMS[g[1].toLowerCase()]; if (n) c.guests = n; }
  if (/\bcouple\b/i.test(s)) c.guests = 2;
  if (/\briad\b/i.test(s) && !/\bhotel|h[oô]tel\b/i.test(s)) c.type = 'riad';
  else if (/\bhotel|h[oô]tel\b/i.test(s) && !/\briad\b/i.test(s)) c.type = 'hotel';
  for (const [a, re] of Object.entries(AMENITY_WORDS)) if (re.test(s)) c.amenities.push(a);
  for (const area of ['Medina', 'Hivernage', 'Guéliz', 'Gueliz', 'Kasbah']) if (new RegExp(area, 'i').test(s)) c.area = area === 'Gueliz' ? 'Guéliz' : area;
  return c;
}

const LABEL = { breakfast: 'breakfast', buffet: 'a breakfast buffet', restaurant: 'a restaurant', cafe: 'a café', pool: 'a pool', spa: 'a spa', hammam: 'a hammam', rooftop: 'a rooftop', parking: 'parking', gym: 'a gym' };

export function discover(prompt, defaults) {
  const c = parseQuery(prompt, defaults);
  let res = search(c), relaxed = null;
  if (!res.results.length && c.max_price) { res = search({ ...c, max_price: undefined }); relaxed = `No stay fits under ${c.max_price} MAD, so the budget limit was removed.`; }
  const matches = res.results.slice(0, 3).map(p => {
    const r = p.rooms[0];
    const facts = [`${r.name} at ${r.quote.nightly_avg} MAD/night for ${c.guests} (total ${r.quote.total} MAD incl. taxes)`];
    if (c.max_price) facts.push(r.quote.nightly_avg <= c.max_price ? `within your ${c.max_price} MAD budget` : `above your ${c.max_price} MAD budget`);
    if (c.amenities.length) facts.push('has ' + c.amenities.map(a => LABEL[a]).join(', '));
    facts.push(`${p.type === 'riad' ? 'riad' : `${p.stars}★ hotel`} in ${p.area}`);
    return { property_id: p.id, room_type_id: r.id, reason: facts.join('; ') + '.' };
  });
  const summary = (relaxed ? relaxed + ' ' : '') + (matches.length ? `Found ${res.results.length} stay${res.results.length > 1 ? 's' : ''} matching your request.` : 'No stays match these filters. Try other dates or fewer amenities.');
  return { criteria: { guests: c.guests, max_price: c.max_price ?? null, type: c.type, amenities: c.amenities, area: c.area }, summary, matches, results: res.results, stay: res.stay, trace: [{ tool: 'search_catalog', input: c, output: `${res.results.length} properties` }] };
}

const RULES = [
  { cat: 'air_conditioning', team: 'maintenance', kind: 'issue', re: /\bac\b|a\/c|air[- ]?con|aircon|clim|aire acondicionado|klima/i, en: 'Air conditioning not working', fr: 'Climatisation en panne', frs: 'Le client signale que la climatisation de la chambre ne fonctionne pas.', act: 'Envoyer un technicien de maintenance vérifier la climatisation ; proposer un ventilateur ou un changement de chambre si la réparation tarde.' },
  { cat: 'plumbing', team: 'maintenance', kind: 'issue', re: /water|shower|toilet|leak|douche|fuite|eau chaude|ducha|agua|dusche/i, en: 'Plumbing problem', fr: 'Problème de plomberie', frs: 'Le client signale un problème d\'eau / de plomberie dans la chambre.', act: 'Envoyer la maintenance vérifier la plomberie et le chauffe-eau.' },
  { cat: 'electrical', team: 'maintenance', kind: 'issue', re: /light|power|socket|electric|lumi[eè]re|prise|[ée]lectri|luz|licht/i, en: 'Electrical problem', fr: 'Problème électrique', frs: 'Le client signale un problème électrique (lumière ou prise).', act: 'Envoyer la maintenance contrôler l\'installation électrique.' },
  { cat: 'wifi', team: 'front_desk', kind: 'issue', re: /wi-?fi|internet|connexion/i, en: 'Wi-Fi problem', fr: 'Problème de Wi-Fi', frs: 'Le client n\'arrive pas à se connecter au Wi-Fi.', act: 'Vérifier le point d\'accès de l\'étage et renvoyer les identifiants au client.' },
  { cat: 'noise', team: 'front_desk', kind: 'issue', re: /nois|loud|bruit|ruido|lärm/i, en: 'Noise complaint', fr: 'Plainte pour bruit', frs: 'Le client se plaint du bruit.', act: 'Identifier la source du bruit et proposer un changement de chambre si besoin.' },
  { cat: 'housekeeping', team: 'housekeeping', kind: 'cleaning', re: /clean|towel|sheet|nettoy|m[ée]nage|serviette|limpi|toalla|reinig|handt/i, en: 'Housekeeping request', fr: 'Demande de ménage', frs: 'Le client demande un passage du service d\'étage.', act: 'Planifier le passage de l\'équipe d\'étage.' },
  { cat: 'transport', team: 'chauffeur', kind: 'chauffeur', re: /taxi|driver|chauffeur|airport|a[ée]roport|transfer/i, en: 'Transport request', fr: 'Demande de chauffeur', frs: 'Le client demande un chauffeur.', act: 'Confirmer l\'heure et le lieu avec le client et assigner un chauffeur.' },
  { cat: 'safety', team: 'management', kind: 'issue', re: /smoke|fire|gas|injur|feu|fum[ée]e|incendie|bless/i, en: 'Safety concern', fr: 'Problème de sécurité', frs: 'URGENT : le client signale un problème de sécurité.', act: 'Intervention immédiate du responsable de service.', priority: 'urgent' },
];
const VAGUE = /^(help|problem|issue|it'?s broken|broken|not working|aide|probl[eè]me)[.!]*$/i;

export function stayRequest(reservation, property, text, { kind, details } = {}) {
  const s = String(text || '').trim();
  if (kind === 'cleaning') {
    const when = details?.when === 'now' ? 'dès que possible' : `à ${details?.time || 'l\'heure demandée'}`;
    return { ticketInput: { kind: 'cleaning', category: 'housekeeping', priority: 'normal', team: 'housekeeping', title_guest: 'Room cleaning', title_staff: 'Nettoyage de la chambre',
      summary_staff: `Le client demande le nettoyage de la chambre ${when}.${s ? ' Note : « ' + s + ' »' : ''}`, summary_guest: details?.when === 'now' ? 'Cleaning requested as soon as possible.' : `Cleaning scheduled for ${details?.time}.`,
      suggested_action: 'Assigner une femme de chambre et confirmer le passage.', guest_lang: reservation.lang, scheduled_for: details?.when === 'now' ? null : details?.time || null }, message: 'Your cleaning request was sent to housekeeping.' };
  }
  if (kind === 'chauffeur') {
    return { ticketInput: { kind: 'chauffeur', category: 'transport', priority: 'normal', team: 'chauffeur', title_guest: `Driver to ${details?.destination}`, title_staff: `Chauffeur vers ${details?.destination}`,
      summary_staff: `Prise en charge : ${details?.pickup}. Destination : ${details?.destination}. Heure souhaitée : ${details?.time}.`, summary_guest: `Driver requested from ${details?.pickup} to ${details?.destination} at ${details?.time}.`,
      suggested_action: 'Confirmer la disponibilité d\'un chauffeur et le tarif avec le client.', guest_lang: reservation.lang, scheduled_for: details?.time || null }, message: 'Your chauffeur request was sent to the property.' };
  }
  if (s.length < 12 || VAGUE.test(s)) return { outcome: 'needs_info', question: 'What exactly is wrong, and where? For example: "The air conditioning in my room blows warm air."', message: 'I need one more detail to send this to the right team.' };
  const rule = RULES.find(r => r.re.test(s)) || { cat: 'other', team: 'front_desk', kind: 'service', en: 'Guest request', fr: 'Demande client', frs: 'Le client a envoyé une demande (voir le texte original).', act: 'Lire le message original et contacter le client.' };
  return {
    outcome: 'created', message: `Recorded: ${rule.en.toLowerCase()}. The ${rule.team.replace('_', ' ')} team has been notified.`,
    ticketInput: { kind: rule.kind, category: rule.cat, priority: rule.priority || (rule.cat === 'air_conditioning' ? 'high' : 'normal'), team: rule.team, title_guest: rule.en, title_staff: rule.fr,
      summary_staff: `${rule.frs} Chambre : ${reservation.room?.name || '—'}. Texte original : « ${s.slice(0, 300)} »`, summary_guest: `${rule.en}. The team has been notified.`,
      suggested_action: rule.act, guest_lang: reservation.lang, scheduled_for: null },
  };
}

export function concierge(property, question, activities) {
  const q = String(question || '').toLowerCase();
  const info = property.info || {};
  const keys = { breakfast: /breakfast|petit|desayuno|frühst/, restaurant: /restaurant|lunch|dinner|d[iî]ner/, cafe: /caf[eé]|coffee|tea/, pool: /pool|piscine|swim/, spa: /spa|massage/, hammam: /hammam/, wifi: /wi-?fi|internet|password/, checkin: /check|arriv|depart|leave/, chauffeur: /driver|taxi|chauffeur|airport|transfer/, parking: /park/, reception: /reception|desk|phone|call/, dinner: /dinner|d[iî]ner/ };
  if (/activit|today|tonight|event|class|yoga|music/.test(q)) {
    return { answer: activities.length ? 'Today: ' + activities.map(a => `${a.time} ${a.title} (${a.place})`).join(' · ') : 'No activities are scheduled today.', sources: ['activities'] };
  }
  const hits = Object.entries(keys).filter(([k, re]) => re.test(q) && info[k]).map(([k]) => k);
  if (hits.length) return { answer: hits.map(k => info[k]).join(' '), sources: hits };
  return { answer: `I don't have that information. Reception can help: ${property.phone}.`, sources: [] };
}

// Small phrasebook for the translation tool and staff notes when the AI is unavailable.
const PHRASES = [
  { en: 'hello', fr: 'bonjour', ar: 'مرحبا', ary: 'Salam (سلام)', es: 'hola', de: 'hallo' },
  { en: 'thank you', fr: 'merci', ar: 'شكرا', ary: 'Shukran (شكرا)', es: 'gracias', de: 'danke' },
  { en: 'how much is this?', fr: 'combien ça coûte ?', ar: 'بكم هذا؟', ary: 'Bshhal hada? (بشحال هادا؟)', es: '¿cuánto cuesta?', de: 'wie viel kostet das?' },
  { en: 'where is the toilet?', fr: 'où sont les toilettes ?', ar: 'أين الحمام؟', ary: 'Fin kayn twalit? (فين كاين الطواليت؟)', es: '¿dónde está el baño?', de: 'wo ist die toilette?' },
  { en: 'please use the meter', fr: 'mettez le compteur, s\'il vous plaît', ar: 'من فضلك شغّل العداد', ary: 'Afak dir l-compteur (عافاك دير الكونتور)', es: 'use el taxímetro, por favor', de: 'bitte schalten sie das taxameter ein' },
  { en: 'the air conditioning is not working', fr: 'la climatisation ne fonctionne pas', ar: 'المكيف لا يعمل', ary: 'Climatisation ma khdamach (الكليماتيزور ما خدامش)', es: 'el aire acondicionado no funciona', de: 'die klimaanlage funktioniert nicht' },
  { en: 'take me to jemaa el-fna', fr: 'emmenez-moi à jemaa el-fna', ar: 'خذني إلى ساحة جامع الفنا', ary: 'Ddini l Jamaa l-Fna (ديني لجامع الفنا)', es: 'lléveme a jemaa el-fna', de: 'bringen sie mich zum jemaa el-fna' },
  { en: 'i need help', fr: 'j\'ai besoin d\'aide', ar: 'أحتاج مساعدة', ary: 'Bghit l-mosa3ada (بغيت المساعدة)', es: 'necesito ayuda', de: 'ich brauche hilfe' },
  { en: 'no thank you', fr: 'non merci', ar: 'لا شكرا', ary: 'La shukran (لا شكرا)', es: 'no gracias', de: 'nein danke' },
  { en: 'it is too expensive', fr: 'c\'est trop cher', ar: 'هذا غالٍ جدا', ary: 'Ghali bzaf (غالي بزاف)', es: 'es demasiado caro', de: 'das ist zu teuer' },
  { en: 'the issue has been resolved', fr: 'le problème a été résolu', es: 'el problema se ha resuelto', de: 'das problem wurde behoben', ar: 'تم حل المشكلة' },
  { en: 'a technician is on the way', fr: 'un technicien est en route', es: 'un técnico está en camino', de: 'ein techniker ist unterwegs', ar: 'الفني في الطريق' },
  { en: 'we are on it', fr: 'nous nous en occupons', es: 'nos estamos ocupando', de: 'wir kümmern uns darum', ar: 'نحن نعمل على ذلك' },
  { en: 'the air conditioning has been repaired', fr: 'la climatisation a été réparée', es: 'el aire acondicionado ha sido reparado', de: 'die klimaanlage wurde repariert', ar: 'تم إصلاح المكيف' },
  { en: 'a technician is coming to your room', fr: 'un technicien arrive dans votre chambre', es: 'un técnico va a su habitación', de: 'ein techniker kommt zu ihrem zimmer', ar: 'فني في طريقه إلى غرفتك' },
  { en: 'your room has been cleaned', fr: 'votre chambre a été nettoyée', es: 'su habitación ha sido limpiada', de: 'ihr zimmer wurde gereinigt', ar: 'تم تنظيف غرفتك' },
  { en: 'your driver is confirmed', fr: 'votre chauffeur est confirmé', es: 'su conductor está confirmado', de: 'ihr fahrer ist bestätigt', ar: 'تم تأكيد السائق' },
];
const norm = s => s.toLowerCase().replace(/[.!¿?¡,]/g, '').replace(/\s+/g, ' ').trim();
export function translate(text, to, from = 'auto') {
  const t = norm(text);
  for (const p of PHRASES) for (const [lang, v] of Object.entries(p)) {
    if ((from === 'auto' || from === lang) && norm(v.replace(/\s*\(.*\)$/, '')) === t && p[to]) return { text: p[to].charAt(0).toUpperCase() + p[to].slice(1), mode: 'phrasebook' };
  }
  return { text: null, mode: 'unavailable' };
}

export function analyzeFeedback(text) {
  const s = String(text || '');
  const lang = /[àâçéèêëîïôûù]|\b(le|la|les|très|mais)\b/i.test(s) ? 'fr' : /\b(el|la|pero|muy|es)\b/i.test(s) ? 'es' : /\b(und|nicht|sehr|das)\b/i.test(s) ? 'de' : 'en';
  const neg = /not|no |bad|dirty|broken|cold|slow|noisy|pas|sale|froid|lent|mal|sucio|lento|kaputt|schmutzig|langsam/i.test(s);
  const pos = /great|excellent|lovely|amazing|good|super|parfait|génial|bueno|excelente|toll|gut/i.test(s);
  const rule = RULES.find(r => r.re.test(s));
  const actionable = Boolean(rule && neg);
  return {
    lang, sentiment: neg && pos ? 'mixed' : neg ? 'negative' : 'positive',
    summary_staff: `Avis client (${lang}) — traduction automatique indisponible. Texte original : « ${s.slice(0, 300)} »`,
    actionable, category: actionable ? rule.cat : null, team: actionable ? rule.team : null,
    proposed_resolution: actionable ? rule.act : null,
  };
}
