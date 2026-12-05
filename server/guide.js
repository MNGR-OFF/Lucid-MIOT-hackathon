// Guide data: sample flights, illustrative taxi fare ranges and Marrakech places. All of it is labeled sample/illustrative in the UI.
import crypto from 'node:crypto';
import { AppError } from './catalog.js';

export const CITY = {
  name: process.env.CITY_NAME || 'Marrakech', country: 'Morocco', currency: process.env.CURRENCY || 'MAD',
  lang: 'fr', center: [31.6295, -7.9811],
};

export const PLACES = [
  { id: 'jemaa', name: 'Jemaa el-Fna', lat: 31.62589, lng: -7.98908, kind: 'square' },
  { id: 'koutoubia', name: 'Koutoubia Mosque', lat: 31.62374, lng: -7.99365, kind: 'landmark' },
  { id: 'majorelle', name: 'Jardin Majorelle', lat: 31.64167, lng: -8.00330, kind: 'garden' },
  { id: 'bahia', name: 'Bahia Palace', lat: 31.62157, lng: -7.98330, kind: 'landmark' },
  { id: 'airport', name: 'Marrakech Menara Airport (RAK)', lat: 31.60694, lng: -8.03630, kind: 'airport' },
  { id: 'station', name: 'Marrakech train station', lat: 31.63040, lng: -8.01600, kind: 'station' },
  { id: 'gueliz', name: 'Guéliz (Place du 16 Novembre)', lat: 31.63370, lng: -8.01040, kind: 'district' },
  { id: 'hivernage', name: 'Hivernage', lat: 31.62200, lng: -8.01400, kind: 'district' },
  { id: 'palmeraie', name: 'Palmeraie', lat: 31.67000, lng: -7.97000, kind: 'district' },
  { id: 'bab-doukkala', name: 'Bab Doukkala', lat: 31.63300, lng: -7.99900, kind: 'gate' },
];

const toRad = d => d * Math.PI / 180;
export function haversineKm(a, b) {
  const dLat = toRad(b.lat - a.lat), dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

// Illustrative fare model (not an official tariff): petit taxi metered start + per-km, road distance ≈ 1.3× straight line.
// Night (20:00–06:00) +50%. Airport trips use a separate illustrative flat range.
const FARE = { start: 7, perKm: 4.5, roadFactor: 1.3, nightMult: 1.5, minFare: 10, airportDay: [70, 150], airportNight: [100, 200] };

export function fareEstimate({ from, to, night = false, quote }) {
  const a = PLACES.find(p => p.id === from), b = PLACES.find(p => p.id === to);
  if (!a || !b || a === b) throw new AppError(400, 'bad_places', 'Choose two different places.');
  const km = haversineKm(a, b) * FARE.roadFactor;
  let low, high, basis;
  if (a.kind === 'airport' || b.kind === 'airport') {
    [low, high] = night ? FARE.airportNight : FARE.airportDay;
    basis = `Airport trips are usually agreed in advance. Illustrative range for ${night ? 'night' : 'day'} trips to or from RAK.`;
  } else {
    const meter = Math.max(FARE.minFare, FARE.start + km * FARE.perKm) * (night ? FARE.nightMult : 1);
    low = Math.round(meter * 0.9); high = Math.round(meter * 1.6 + 5);
    basis = `Petit taxi, about ${km.toFixed(1)} km by road. Meter estimate ${Math.round(meter)} MAD${night ? ' (night rate +50%)' : ''}; range allows for traffic and rounding.`;
  }
  let verdict = null;
  const q = Number(quote);
  if (quote != null && quote !== '' && Number.isFinite(q) && q > 0) {
    if (q < low) verdict = { level: 'low', text: `${q} MAD is below the estimated range. Confirm the price and that it is per ride, not per person.` };
    else if (q <= high) verdict = { level: 'ok', text: `${q} MAD is within the estimated range.` };
    else if (q <= high * 1.5) verdict = { level: 'high', text: `${q} MAD is ${Math.round((q / high - 1) * 100)}% above the estimated range. Ask for the meter or negotiate before you get in.` };
    else verdict = { level: 'very_high', text: `${q} MAD is well above the estimated range (${Math.round(q / high * 10) / 10}× the top of it). Ask for the meter, or try another taxi.` };
  }
  return {
    from: a, to: b, km: Math.round(km * 10) / 10, low, high, currency: 'MAD', basis, verdict, night,
    data_status: 'Illustrative estimate from a demo fare model, not an official tariff. A quote outside the range is not proof of fraud.',
    tips: ['Agree on the price, or ask for the meter ("le compteur"), before departure.', 'Petit taxis carry up to 3 passengers; the fare is per ride, not per person.', 'Keep small notes: drivers often lack change for 200 MAD.', 'Note the taxi number on the door if something goes wrong.'],
  };
}

const AIRLINES = [['AT', 'Royal Air Maroc'], ['FR', 'Ryanair'], ['U2', 'easyJet'], ['AF', 'Air France'], ['IB', 'Iberia'], ['TO', 'Transavia'], ['LH', 'Lufthansa'], ['TK', 'Turkish Airlines'],
  ['EK', 'Emirates'], ['QR', 'Qatar Airways'], ['BA', 'British Airways'], ['VY', 'Vueling'], ['W6', 'Wizz Air'], ['KL', 'KLM'], ['AZ', 'ITA Airways'], ['SV', 'Saudia']];
const CITIES = {
  Paris: { code: 'CDG', hrs: 3.2, base: 1400 }, London: { code: 'LGW', hrs: 3.6, base: 1600 }, Madrid: { code: 'MAD', hrs: 2.0, base: 1100 },
  Casablanca: { code: 'CMN', hrs: 0.9, base: 650 }, Frankfurt: { code: 'FRA', hrs: 3.9, base: 1900 }, Amsterdam: { code: 'AMS', hrs: 3.8, base: 1700 },
  'New York': { code: 'JFK', hrs: 8.5, base: 6200 }, Dubai: { code: 'DXB', hrs: 8.0, base: 5200 }, Istanbul: { code: 'IST', hrs: 4.8, base: 2600 },
  Brussels: { code: 'BRU', hrs: 3.5, base: 1500 }, Lisbon: { code: 'LIS', hrs: 1.9, base: 1200 }, Marrakech: { code: 'RAK', hrs: 0, base: 0 },
  Rome: { code: 'FCO', hrs: 3.3, base: 1500 }, Milan: { code: 'MXP', hrs: 3.2, base: 1400 }, Barcelona: { code: 'BCN', hrs: 2.4, base: 1100 },
  Berlin: { code: 'BER', hrs: 4.2, base: 1800 }, Geneva: { code: 'GVA', hrs: 3.0, base: 1700 }, Manchester: { code: 'MAN', hrs: 3.8, base: 1600 },
  Dublin: { code: 'DUB', hrs: 3.9, base: 1700 }, Lyon: { code: 'LYS', hrs: 2.9, base: 1300 }, Montreal: { code: 'YUL', hrs: 9.5, base: 6800 },
  Doha: { code: 'DOH', hrs: 7.5, base: 5000 }, Riyadh: { code: 'RUH', hrs: 7.0, base: 4600 }, Cairo: { code: 'CAI', hrs: 5.5, base: 3200 },
  Tokyo: { code: 'HND', hrs: 18, base: 11500 }, 'São Paulo': { code: 'GRU', hrs: 14, base: 9800 },
  Agadir: { code: 'AGA', hrs: 0.8, base: 600 }, Fes: { code: 'FEZ', hrs: 1.1, base: 700 }, Tangier: { code: 'TNG', hrs: 1.4, base: 750 },
};
export const FLIGHT_CITIES = Object.keys(CITIES);

// Deterministic sample offers per route and date (same search, same results).
export function flightSearch({ from, to = 'Marrakech', date, ret, max_price, sort = 'price' }) {
  const A = CITIES[from], B = CITIES[to];
  if (!A || !B || from === to) throw new AppError(400, 'bad_route', 'Choose two different cities from the list.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '')) throw new AppError(400, 'bad_dates', 'Choose a departure date.');
  const hrs = Math.max(A.hrs, B.hrs), base = Math.max(A.base, B.base);
  const offers = [];
  for (let i = 0; i < 12; i++) {
    const h = crypto.createHash('sha1').update(`${from}|${to}|${date}|${i}`).digest();
    const [code, airline] = AIRLINES[h[0] % AIRLINES.length];
    const stops = hrs > 5 ? 1 + (h[1] % 2) : h[1] % 3 === 0 ? 1 : 0;
    const dep = 6 + (h[2] % 15), depM = (h[3] % 4) * 15;
    const dur = Math.round((hrs + stops * (1.2 + (h[4] % 3) * 0.6)) * 60);
    const price = Math.round(base * (0.7 + (h[5] / 255) * 0.9) * (stops ? 0.85 : 1) * (ret ? 1.8 : 1) / 10) * 10;
    offers.push({
      id: `${code}${100 + h[6]}-${date}-${i}`, airline, flight: `${code} ${100 + h[6] * 3}`, from: `${from} (${A.code})`, to: `${to} (${B.code})`,
      date, depart: `${String(dep).padStart(2, '0')}:${String(depM).padStart(2, '0')}`, duration_min: dur, stops, return_date: ret || null,
      price: Math.round(price * (h[7] % 6 === 0 ? 2.6 : 1) / 10) * 10, currency: 'MAD', cabin: h[7] % 6 === 0 ? 'Business' : 'Economy',
    });
  }
  let out = max_price ? offers.filter(o => o.price <= Number(max_price)) : offers;
  out.sort(sort === 'duration' ? (a, b) => a.duration_min - b.duration_min : (a, b) => a.price - b.price);
  return { offers: out, data_status: 'Sample flight data generated for the demo. No airline was contacted.' };
}
