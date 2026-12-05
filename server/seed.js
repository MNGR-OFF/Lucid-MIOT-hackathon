// Demo data for Marrakech. Every property, price, guest and shift here is synthetic and labeled "demo" in the UI.
import { addDays, today, hashPw, now } from './db.js';
import { IMAGES } from './images.js';

const PROPERTIES = [
  {
    id: 'amandier', name: 'Hôtel Amandier Hivernage', type: 'hotel', stars: 4, area: 'Hivernage',
    address: '12 Avenue des Amandiers, Hivernage, Marrakech', phone: '+212 5 24 00 00 01', email: 'frontdesk@amandier.demo',
    lat: 31.6219, lng: -8.0142, vat_rate: 0.10, city_tax: 30, cancel_hours: 48,
    description: 'A garden hotel ten minutes by taxi from the Medina, with a heated pool under orange trees, a Moroccan-French restaurant and a breakfast buffet served on the terrace.',
    amenities: ['breakfast', 'buffet', 'restaurant', 'cafe', 'pool', 'spa', 'wifi', 'air_conditioning', 'elevator', 'parking', 'gym'],
    services: ['cleaning', 'chauffeur', 'concierge', 'maintenance', 'room_service'],
    info: {
      breakfast: 'Buffet breakfast 07:00–10:30 on the terrace (included with most rates). Vegetarian and gluten-free options.',
      restaurant: 'Restaurant Le Patio: lunch 12:30–15:00, dinner 19:00–23:00. Moroccan and French menu, tagines and grills.',
      cafe: 'Café Amande in the lobby, 08:00–22:00: mint tea, pastries, coffee.',
      pool: 'Heated outdoor pool 08:00–20:00. Towels at the pool desk.',
      spa: 'Hammam and spa 10:00–21:00, booking at reception.',
      wifi: 'Free Wi-Fi everywhere. Network "Amandier-Guest", password on your key card.',
      checkin: 'Check-in from 14:00, check-out until 12:00. Late check-out on request.',
      chauffeur: 'Private driver on request: airport transfer 250 MAD, Medina 120 MAD (demo rates).',
      parking: 'Free guarded parking.',
      reception: 'Reception open 24/7, dial 9 from your room.',
    },
    rooms: [
      { id: 'amandier-classic', name: 'Classic Double', capacity: 2, base: 780, beds: '1 queen bed', size: 24, total: 8, features: ['air_conditioning', 'wifi', 'balcony'], description: 'Garden-facing room with a queen bed and a small balcony.' },
      { id: 'amandier-deluxe', name: 'Deluxe Pool View', capacity: 2, base: 1150, beds: '1 king bed', size: 32, total: 5, features: ['air_conditioning', 'wifi', 'pool_view', 'bathtub'], description: 'King room over the pool with a bathtub and seating area.' },
      { id: 'amandier-family', name: 'Family Suite', capacity: 4, base: 1650, beds: '1 king + 2 singles', size: 48, total: 2, features: ['air_conditioning', 'wifi', 'sofa', 'two_rooms'], description: 'Two connected rooms for families of up to four.' },
    ],
    activities: [
      { time: '08:00', title: 'Poolside yoga', title_fr: 'Yoga au bord de la piscine', description: 'Gentle 45-minute session, mats provided.', days: 'daily', place: 'Pool lawn' },
      { time: '17:00', title: 'Mint tea ceremony', title_fr: 'Cérémonie du thé à la menthe', description: 'Learn how Moroccan tea is poured, with almond pastries.', days: 'daily', place: 'Lobby café' },
      { time: '20:30', title: 'Gnaoua music evening', title_fr: 'Soirée musique gnaoua', description: 'Live gnaoua musicians on the terrace.', days: '5,6', place: 'Terrace' },
    ],
  },
  {
    id: 'ocre', name: 'Hôtel Ocre Guéliz', type: 'hotel', stars: 3, area: 'Guéliz',
    address: '48 Rue de la Liberté, Guéliz, Marrakech', phone: '+212 5 24 00 00 02', email: 'hello@ocre.demo',
    lat: 31.6372, lng: -8.0110, vat_rate: 0.10, city_tax: 20, cancel_hours: 24,
    description: 'A simple, central hotel in the new town, steps from cafés and the tram-free boulevards of Guéliz. Good value, quiet rooms.',
    amenities: ['breakfast', 'cafe', 'wifi', 'air_conditioning', 'elevator'],
    services: ['cleaning', 'maintenance', 'concierge'],
    info: {
      breakfast: 'Continental breakfast 07:30–10:00 in the café (extra 60 MAD or included with some rates).',
      cafe: 'Café open 07:30–21:00.',
      wifi: 'Free Wi-Fi, network "Ocre-Guest".',
      checkin: 'Check-in from 15:00, check-out until 11:00.',
      reception: 'Reception open 07:00–23:00. Night bell at the door.',
    },
    rooms: [
      { id: 'ocre-single', name: 'Single Room', capacity: 1, base: 420, beds: '1 single bed', size: 14, total: 3, features: ['air_conditioning', 'wifi'], description: 'Compact room for one.' },
      { id: 'ocre-twin', name: 'Standard Twin', capacity: 2, base: 560, beds: '2 single beds', size: 18, total: 6, features: ['air_conditioning', 'wifi'], description: 'Two single beds, street or courtyard side.' },
      { id: 'ocre-superior', name: 'Superior Double', capacity: 2, base: 680, beds: '1 double bed', size: 22, total: 4, features: ['air_conditioning', 'wifi', 'balcony'], description: 'Double room with a balcony over Rue de la Liberté.' },
    ],
    activities: [
      { time: '09:30', title: 'Guided Medina walk', title_fr: 'Visite guidée de la Médina', description: 'Two-hour walk with a licensed guide, meeting in the lobby.', days: '1,3,5', place: 'Lobby' },
    ],
  },
  {
    id: 'citronniers', name: 'Riad Les Trois Citronniers', type: 'riad', stars: null, area: 'Medina',
    address: 'Derb Sidi Bouloukat 7, Medina, Marrakech', phone: '+212 5 24 00 00 03', email: 'riad@citronniers.demo',
    lat: 31.6268, lng: -7.9902, vat_rate: 0.10, city_tax: 25, cancel_hours: 168,
    description: 'A restored eighteenth-century riad around a courtyard with three lemon trees, a plunge pool and a rooftop terrace looking over the Medina. Six rooms, home cooking.',
    amenities: ['breakfast', 'cafe', 'rooftop', 'hammam', 'wifi', 'air_conditioning', 'plunge_pool'],
    services: ['cleaning', 'chauffeur', 'concierge', 'maintenance'],
    info: {
      breakfast: 'Moroccan breakfast 08:00–11:00 in the courtyard or on the roof: msemen, baghrir, eggs, fresh orange juice. Included.',
      cafe: 'Rooftop tea and drinks 10:00–22:00.',
      dinner: 'Home-cooked dinner on request before 14:00 (220 MAD per person).',
      hammam: 'Traditional hammam, 45 minutes, 300 MAD, booking at the desk.',
      wifi: 'Wi-Fi "Citronniers", password written in your room.',
      checkin: 'Check-in from 14:00, check-out until 11:00. A staff member meets you at the Bab Doukkala taxi stand.',
      chauffeur: 'Airport pickup 200 MAD (demo rate). Cars cannot enter the derb; staff walk you from the taxi stand.',
      reception: 'House manager available 08:00–22:00, night watchman after.',
    },
    rooms: [
      { id: 'citronniers-patio', name: 'Patio Room', capacity: 2, base: 950, beds: '1 queen bed', size: 20, total: 3, features: ['air_conditioning', 'wifi', 'courtyard_view'], description: 'Opens onto the lemon-tree courtyard. Zellige bathroom.' },
      { id: 'citronniers-suite', name: 'Rooftop Suite', capacity: 3, base: 1400, beds: '1 king + daybed', size: 36, total: 1, features: ['air_conditioning', 'wifi', 'private_terrace'], description: 'The only room on the roof, with its own terrace.' },
    ],
    activities: [
      { time: '10:00', title: 'Moroccan cooking class', title_fr: 'Cours de cuisine marocaine', description: 'Market visit and tagine class with the riad cook. Book the day before.', days: '2,4,6', place: 'Kitchen' },
      { time: '18:00', title: 'Sunset tea on the roof', title_fr: 'Thé au coucher du soleil', description: 'Complimentary mint tea as the call to prayer rings over the Medina.', days: 'daily', place: 'Rooftop' },
    ],
  },
  {
    id: 'mimosa', name: 'Riad Dar Mimosa', type: 'riad', stars: null, area: 'Kasbah',
    address: 'Derb Chtouka 22, Kasbah, Marrakech', phone: '+212 5 24 00 00 04', email: 'contact@darmimosa.demo',
    lat: 31.6170, lng: -7.9890, vat_rate: 0.10, city_tax: 25, cancel_hours: 72,
    description: 'A small family riad near the Saadian Tombs, with four rooms around a tiled patio and breakfast on a sunny terrace.',
    amenities: ['breakfast', 'rooftop', 'wifi', 'air_conditioning'],
    services: ['cleaning', 'maintenance'],
    info: {
      breakfast: 'Breakfast 08:30–10:30 on the terrace, included.',
      wifi: 'Wi-Fi "DarMimosa".',
      checkin: 'Check-in from 13:00, check-out until 11:00.',
      reception: 'Family hosts on site 08:00–21:00.',
    },
    rooms: [
      { id: 'mimosa-courtyard', name: 'Courtyard Double', capacity: 2, base: 620, beds: '1 double bed', size: 16, total: 2, features: ['air_conditioning', 'wifi'], description: 'Cool ground-floor room on the patio.' },
      { id: 'mimosa-terrace', name: 'Terrace Room', capacity: 2, base: 780, beds: '1 queen bed', size: 19, total: 2, features: ['air_conditioning', 'wifi', 'terrace_access'], description: 'Upstairs room beside the sun terrace.' },
    ],
    activities: [
      { time: '16:00', title: 'Henna with Fatima', title_fr: 'Henné avec Fatima', description: 'Traditional henna designs on the terrace, 100 MAD.', days: '3,6', place: 'Terrace' },
    ],
  },
  {
    id: 'palmeraie', name: 'Palmeraie Oasis Resort', type: 'hotel', stars: 5, area: 'Palmeraie',
    address: 'Circuit de la Palmeraie km 4, Marrakech', phone: '+212 5 24 00 00 05', email: 'stay@palmeraie-oasis.demo',
    lat: 31.6660, lng: -7.9750, vat_rate: 0.10, city_tax: 40, cancel_hours: 72,
    description: 'A resort among the palm groves fifteen minutes from the Medina: a long pool, private villas, a spa with two hammams and a free shuttle to Jemaa el-Fna.',
    amenities: ['breakfast', 'buffet', 'restaurant', 'cafe', 'pool', 'spa', 'hammam', 'gym', 'wifi', 'air_conditioning', 'parking'],
    services: ['cleaning', 'chauffeur', 'concierge', 'maintenance', 'room_service'],
    info: {
      breakfast: 'Buffet breakfast 07:00–11:00 by the pool, included.',
      restaurant: 'Restaurant Nakhla: Moroccan and Mediterranean, 12:30–23:00.',
      pool: 'Main pool 08:00–20:00, heated in winter. Villas have private pools.',
      spa: 'Spa and two hammams 09:00–21:00.',
      chauffeur: 'Free shuttle to the Medina every 2 hours from 10:00. Airport transfer 300 MAD (demo rate).',
      wifi: 'Free Wi-Fi, network "Oasis-Guest".',
      checkin: 'Check-in from 15:00, check-out until 12:00.',
      reception: 'Reception open 24/7.',
    },
    rooms: [
      { id: 'palmeraie-garden', name: 'Garden King', capacity: 2, base: 1900, beds: '1 king bed', size: 40, total: 10, features: ['air_conditioning', 'wifi', 'terrace_access'], description: 'Ground-floor room opening onto the palm garden.' },
      { id: 'palmeraie-villa', name: 'Pool Villa', capacity: 4, base: 4200, beds: '2 king beds', size: 110, total: 3, features: ['air_conditioning', 'wifi', 'private_pool', 'two_rooms'], description: 'Two-bedroom villa with its own pool and garden.' },
    ],
    activities: [
      { time: '07:30', title: 'Palm grove bike ride', title_fr: 'Balade à vélo dans la palmeraie', description: 'One-hour guided ride, bikes provided.', days: 'daily', place: 'Main gate' },
      { time: '16:00', title: 'Camel ride at sunset', title_fr: 'Balade à dos de dromadaire', description: 'Forty minutes through the palms, 250 MAD.', days: '2,4,6', place: 'Main gate' },
    ],
  },
  {
    id: 'agdal', name: 'Hôtel Kasbah Agdal', type: 'hotel', stars: 4, area: 'Agdal',
    address: '5 Avenue Mohammed VI, Agdal, Marrakech', phone: '+212 5 24 00 00 06', email: 'desk@kasbah-agdal.demo',
    lat: 31.6000, lng: -7.9900, vat_rate: 0.10, city_tax: 30, cancel_hours: 48,
    description: 'A modern hotel near the Agdal gardens with Atlas views from the rooftop pool and a quick taxi ride to the Kasbah.',
    amenities: ['breakfast', 'restaurant', 'pool', 'rooftop', 'gym', 'wifi', 'air_conditioning', 'elevator', 'parking'],
    services: ['cleaning', 'chauffeur', 'concierge', 'maintenance'],
    info: {
      breakfast: 'Breakfast 07:00–10:30, included with most rates.',
      restaurant: 'Rooftop grill 19:00–23:00.',
      pool: 'Rooftop pool 09:00–19:00.',
      wifi: 'Free Wi-Fi, network "Agdal-Guest".',
      checkin: 'Check-in from 14:00, check-out until 12:00.',
      reception: 'Reception open 24/7.',
    },
    rooms: [
      { id: 'agdal-superior', name: 'Superior Double', capacity: 2, base: 950, beds: '1 queen bed', size: 26, total: 8, features: ['air_conditioning', 'wifi'], description: 'Quiet room facing the gardens.' },
      { id: 'agdal-suite', name: 'Atlas Suite', capacity: 3, base: 1450, beds: '1 king + sofa bed', size: 42, total: 3, features: ['air_conditioning', 'wifi', 'balcony', 'bathtub'], description: 'Corner suite with a balcony toward the Atlas.' },
    ],
    activities: [
      { time: '18:30', title: 'Rooftop sunset aperitif', title_fr: 'Apéritif au coucher du soleil', description: 'Mocktails and olives facing the Atlas.', days: 'daily', place: 'Rooftop' },
    ],
  },
  {
    id: 'express', name: 'Hôtel Majorelle Express', type: 'hotel', stars: 2, area: 'Guéliz',
    address: '3 Rue Ibn Aïcha, near the train station, Marrakech', phone: '+212 5 24 00 00 07', email: 'info@majorelle-express.demo',
    lat: 31.6310, lng: -8.0160, vat_rate: 0.10, city_tax: 15, cancel_hours: 24,
    description: 'A clean budget hotel five minutes on foot from the train station and the Supratours bus stop. Simple rooms, honest prices.',
    amenities: ['wifi', 'air_conditioning', 'cafe'],
    services: ['cleaning', 'maintenance'],
    info: {
      cafe: 'Coffee and croissant at the ground-floor café, 07:00–12:00 (35 MAD).',
      wifi: 'Free Wi-Fi.',
      checkin: 'Check-in from 12:00, check-out until 11:00. Luggage storage free.',
      reception: 'Reception open 24/7.',
    },
    rooms: [
      { id: 'express-double', name: 'Double Room', capacity: 2, base: 360, beds: '1 double bed', size: 14, total: 10, features: ['air_conditioning', 'wifi'], description: 'Compact double with a shower.' },
      { id: 'express-twin', name: 'Twin Room', capacity: 2, base: 390, beds: '2 single beds', size: 15, total: 8, features: ['air_conditioning', 'wifi'], description: 'Two single beds, shower.' },
      { id: 'express-triple', name: 'Triple Room', capacity: 3, base: 480, beds: '3 single beds', size: 19, total: 4, features: ['air_conditioning', 'wifi'], description: 'For friends travelling together.' },
    ],
    activities: [],
  },
  {
    id: 'yasmine', name: 'Riad Yasmine Bleue', type: 'riad', stars: null, area: 'Medina',
    address: 'Derb Mouassine 14, Medina, Marrakech', phone: '+212 5 24 00 00 08', email: 'bonjour@yasminebleue.demo',
    lat: 31.6300, lng: -7.9910, vat_rate: 0.10, city_tax: 25, cancel_hours: 72,
    description: 'Five rooms around a palm-shaded courtyard pool in Mouassine, two minutes from the souks. Rooftop breakfast and a quiet library corner.',
    amenities: ['breakfast', 'rooftop', 'plunge_pool', 'wifi', 'air_conditioning'],
    services: ['cleaning', 'concierge', 'maintenance'],
    info: {
      breakfast: 'Moroccan breakfast 08:00–10:30 on the roof, included.',
      wifi: 'Wi-Fi "YasmineBleue".',
      checkin: 'Check-in from 14:00. Staff meet you at the Mouassine fountain.',
      reception: 'Hosts on site 08:00–22:00.',
    },
    rooms: [
      { id: 'yasmine-jasmine', name: 'Jasmine Room', capacity: 2, base: 720, beds: '1 queen bed', size: 18, total: 3, features: ['air_conditioning', 'wifi', 'courtyard_view'], description: 'Overlooks the courtyard pool.' },
      { id: 'yasmine-suite', name: 'Orange Blossom Suite', capacity: 3, base: 1100, beds: '1 king + daybed', size: 30, total: 2, features: ['air_conditioning', 'wifi', 'private_terrace'], description: 'Top-floor suite beside the roof terrace.' },
    ],
    activities: [
      { time: '11:00', title: 'Souk shopping walk', title_fr: 'Balade dans les souks', description: 'A host shows you fair-price shops, 90 minutes.', days: '1,3,5', place: 'Courtyard' },
    ],
  },
  {
    id: 'zellige', name: "Riad Zellige d'Or", type: 'riad', stars: null, area: 'Medina',
    address: 'Derb Riad Zitoun Lakdim 31, Medina, Marrakech', phone: '+212 5 24 00 00 09', email: 'contact@zelligedor.demo',
    lat: 31.6230, lng: -7.9860, vat_rate: 0.10, city_tax: 25, cancel_hours: 168,
    description: 'A luxury riad with a heated patio pool, hand-cut zellige, a hammam and private dinners by candlelight. Near the Bahia Palace.',
    amenities: ['breakfast', 'restaurant', 'pool', 'hammam', 'spa', 'rooftop', 'wifi', 'air_conditioning'],
    services: ['cleaning', 'chauffeur', 'concierge', 'maintenance', 'room_service'],
    info: {
      breakfast: 'Breakfast served when you wake up, in your room or on the patio. Included.',
      restaurant: 'Private dinner by the pool, set menu 380 MAD.',
      pool: 'Heated patio pool, open all day.',
      hammam: 'Hammam and massage 10:00–20:00.',
      chauffeur: 'Airport pickup 250 MAD (demo rate).',
      wifi: 'Wi-Fi "ZelligeDor".',
      checkin: 'Check-in from 14:00, check-out until 12:00.',
      reception: 'House manager 24/7.',
    },
    rooms: [
      { id: 'zellige-pool', name: 'Pool Double', capacity: 2, base: 1250, beds: '1 king bed', size: 24, total: 3, features: ['air_conditioning', 'wifi', 'pool_view'], description: 'Doors open straight onto the patio pool.' },
      { id: 'zellige-royal', name: 'Royal Suite', capacity: 2, base: 2100, beds: '1 king bed', size: 45, total: 1, features: ['air_conditioning', 'wifi', 'bathtub', 'private_terrace'], description: 'Carved cedar ceiling, fireplace and private terrace.' },
    ],
    activities: [
      { time: '19:30', title: 'Candlelit dinner', title_fr: 'Dîner aux chandelles', description: 'Seven-course tasting menu by the pool. Book by noon.', days: 'daily', place: 'Patio' },
    ],
  },
  {
    id: 'bahja', name: 'Dar Bahja', type: 'riad', stars: null, area: 'Mellah',
    address: 'Derb Tijara 9, Mellah, Marrakech', phone: '+212 5 24 00 00 10', email: 'hello@darbahja.demo',
    lat: 31.6200, lng: -7.9830, vat_rate: 0.10, city_tax: 20, cancel_hours: 24,
    description: 'A budget guesthouse run by a family in the old Mellah, with a garden patio, a fountain and big family rooms.',
    amenities: ['breakfast', 'wifi', 'rooftop'],
    services: ['cleaning', 'maintenance'],
    info: {
      breakfast: 'Breakfast 08:00–10:00, 40 MAD.',
      wifi: 'Wi-Fi "DarBahja".',
      checkin: 'Check-in from 13:00, check-out until 11:00.',
      reception: 'Family hosts 08:00–21:00.',
    },
    rooms: [
      { id: 'bahja-small', name: 'Small Double', capacity: 2, base: 380, beds: '1 double bed', size: 12, total: 3, features: ['wifi'], description: 'Simple room with a fan, shared terrace.' },
      { id: 'bahja-family', name: 'Family Room', capacity: 4, base: 650, beds: '1 double + 2 singles', size: 26, total: 2, features: ['air_conditioning', 'wifi'], description: 'Big room on the patio for families.' },
    ],
    activities: [],
  },
];

const DAYS = 75;
// Friday and Saturday nights cost 15% more (demo pricing rule).
const nightPrice = (base, date) => { const d = new Date(date + 'T12:00:00').getDay(); return Math.round(base * (d === 5 || d === 6 ? 1.15 : 1)); };

export function seed(db) {
  const t0 = addDays(today(), -35);
  const insP = db.prepare(`INSERT INTO properties (id,name,type,stars,area,city,address,phone,email,lat,lng,description,amenities,services,info,images,vat_rate,city_tax,cancel_hours)
    VALUES (?,?,?,?,?,'Marrakech',?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const insR = db.prepare('INSERT INTO room_types (id,property_id,name,capacity,base_price,beds,size_m2,description,features,image) VALUES (?,?,?,?,?,?,?,?,?,?)');
  const insI = db.prepare('INSERT INTO inventory (room_type_id,date,total,booked,price) VALUES (?,?,?,0,?)');
  const insA = db.prepare('INSERT INTO activities (property_id,time,title,title_fr,description,days,place) VALUES (?,?,?,?,?,?,?)');
  for (const p of PROPERTIES) {
    insP.run(p.id, p.name, p.type, p.stars, p.area, p.address, p.phone, p.email, p.lat, p.lng, p.description,
      JSON.stringify(p.amenities), JSON.stringify(p.services), JSON.stringify(p.info), JSON.stringify(IMAGES[p.id] || []),
      p.vat_rate, p.city_tax, p.cancel_hours);
    for (const r of p.rooms) {
      insR.run(r.id, p.id, r.name, r.capacity, r.base, r.beds, r.size, r.description, JSON.stringify(r.features), IMAGES[r.id] || (IMAGES[p.id] || [])[1] || null);
      for (let i = 0; i < DAYS + 35; i++) { const d = addDays(t0, i); insI.run(r.id, d, r.total, nightPrice(r.base, d)); }
    }
    for (const a of p.activities) insA.run(p.id, a.time, a.title, a.title_fr, a.description, a.days, a.place);
  }

  const insU = db.prepare('INSERT INTO users (id,email,name,role,property_id,team,lang,pw_hash) VALUES (?,?,?,?,?,?,?,?)');
  const pw = hashPw(process.env.DEMO_STAFF_PASSWORD || 'demo1234');
  insU.run('u-youssef', 'youssef@amandier.demo', 'Youssef El Amrani', 'staff', 'amandier', 'maintenance', 'fr', pw);
  insU.run('u-salma', 'salma@amandier.demo', 'Salma Benali', 'manager', 'amandier', 'management', 'fr', pw);
  insU.run('u-karim', 'karim@citronniers.demo', 'Karim Ouazzani', 'manager', 'citronniers', 'management', 'fr', pw);

  // Seeded reservations across the month so analytics have history. Booking is done through the same inventory path.
  const insRes = db.prepare(`INSERT INTO reservations (id,ref,property_id,room_type_id,guest_name,email,phone,country,lang,guests,check_in,check_out,nights,price,policy,cancel_deadline,status,idem_key,payment_ref,created_at,cancelled_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const bump = db.prepare('UPDATE inventory SET booked = booked + 1 WHERE room_type_id = ? AND date = ? AND booked < total');
  const T = today();
  const book = (ref, roomId, name, email, lang, country, guests, inOff, nights, createdOff, cancelled = false) => {
    const room = PROPERTIES.flatMap(p => p.rooms.map(r => ({ ...r, p }))).find(r => r.id === roomId);
    const ci = addDays(T, inOff), co = addDays(ci, nights);
    const lines = []; for (let i = 0; i < nights; i++) { const d = addDays(ci, i); lines.push({ date: d, price: nightPrice(room.base, d) }); }
    const sub = lines.reduce((s, l) => s + l.price, 0), vat = Math.round(sub * room.p.vat_rate), tax = room.p.city_tax * guests * nights;
    const price = { currency: 'MAD', nights: lines, subtotal: sub, vat, vat_rate: room.p.vat_rate, city_tax: tax, city_tax_rate: room.p.city_tax, fees: 0, total: sub + vat + tax };
    const deadline = new Date(new Date(ci + 'T14:00:00').getTime() - room.p.cancel_hours * 3600e3).toISOString();
    const policy = `Free cancellation until ${room.p.cancel_hours} hours before check-in (14:00 local). After that the booking cannot be cancelled online.`;
    // Seeded bookings are dated inside the current month so month-to-date revenue is never empty on demo day.
    const monthStart = new Date(T.slice(0, 8) + '01T09:00:00').getTime();
    const created = new Date(Math.min(Date.now() - 60e3, Math.max(Date.now() + createdOff * 864e5, monthStart + (-createdOff % 10) * 3600e3))).toISOString();
    if (!cancelled) for (const l of lines) bump.run(roomId, l.date);
    insRes.run('r-' + ref, ref, room.p.id, roomId, name, email, '', country, lang, guests, ci, co, nights, JSON.stringify(price), policy, deadline,
      cancelled ? 'cancelled' : 'confirmed', 'seed-' + ref, 'DEMO-PAY-' + ref.slice(4), created, cancelled ? created : null);
  };
  book('LUC-DEMO01', 'amandier-deluxe', 'Sarah Miller', 'sarah@example.com', 'en', 'United Kingdom', 2, -1, 4, -12);
  book('LUC-DEMO02', 'citronniers-patio', 'Kenji Sato', 'kenji@example.com', 'en', 'Japan', 2, -2, 5, -20);
  book('LUC-A7K2QP', 'amandier-classic', 'Lucía Fernández', 'lucia@example.com', 'es', 'Spain', 2, -3, 5, -18);
  book('LUC-B3M9TX', 'amandier-family', 'Familie Weber', 'weber@example.com', 'de', 'Germany', 4, 0, 3, -9);
  book('LUC-C8N4RZ', 'amandier-classic', 'Omar Haddad', 'omar@example.com', 'ar', 'Jordan', 1, -6, 3, -25);
  book('LUC-D2P7WV', 'amandier-deluxe', 'Emma Johansson', 'emma@example.com', 'en', 'Sweden', 2, 2, 4, -6);
  book('LUC-E5Q3HY', 'amandier-classic', 'Marco Rossi', 'marco@example.com', 'it', 'Italy', 2, 5, 3, -4);
  book('LUC-F9R6JL', 'amandier-classic', 'Chloé Martin', 'chloe@example.com', 'fr', 'France', 2, -10, 4, -30);
  book('LUC-G4S8KM', 'amandier-deluxe', 'Daniel Cohen', 'daniel@example.com', 'en', 'Canada', 2, 9, 3, -2, true);
  book('LUC-H6T2NB', 'amandier-classic', 'Aiko Tanaka', 'aiko@example.com', 'ja', 'Japan', 2, -1, 2, -3);
  book('LUC-J3V5PC', 'ocre-twin', 'Tom Becker', 'tom@example.com', 'de', 'Germany', 2, 1, 2, -5);
  book('LUC-K7W9QD', 'citronniers-suite', 'Nadia Rahman', 'nadia@example.com', 'en', 'Australia', 2, 3, 4, -7);
  book('LUC-L2X4RF', 'mimosa-terrace', 'Pierre Laurent', 'pierre@example.com', 'fr', 'Belgium', 2, -4, 3, -14, true);

  const insT = db.prepare(`INSERT INTO tickets (ref,reservation_id,property_id,kind,category,priority,team,title_guest,title_staff,guest_text,guest_lang,summary_staff,summary_guest,suggested_action,details,scheduled_for,status,source,ai_mode,created_at,updated_at,seen_by_staff)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)`);
  const ago = h => new Date(Date.now() - h * 3600e3).toISOString();
  insT.run('TCK-0101', 'r-LUC-A7K2QP', 'amandier', 'cleaning', 'housekeeping', 'normal', 'housekeeping', 'Room cleaning', 'Nettoyage de la chambre',
    'Limpieza de la habitación por la mañana, por favor', 'es', 'La cliente demande le nettoyage de sa chambre ce matin.', 'Room cleaning requested for this morning.',
    'Planifier le passage de l\'équipe d\'étage avant 11h.', '{}', null, 'resolved', 'manual', 'none', ago(26), ago(24));
  insT.run('TCK-0102', 'r-LUC-B3M9TX', 'amandier', 'service', 'guest_service', 'normal', 'front_desk', 'Extra towels and a baby cot', 'Serviettes supplémentaires et lit bébé',
    'Wir brauchen zusätzliche Handtücher und ein Babybett.', 'de', 'La famille demande des serviettes supplémentaires et un lit bébé.', 'Extra towels and a baby cot are on the way.',
    'Envoyer le lit bébé et 4 serviettes à la Family Suite.', '{}', null, 'in_progress', 'agent', 'seed', ago(3), ago(2));
  db.prepare('INSERT INTO ticket_updates (ticket_id,status,note_staff,note_guest,author,created_at) VALUES ((SELECT id FROM tickets WHERE ref=?),?,?,?,?,?)')
    .run('TCK-0101', 'resolved', 'Chambre faite à 10h15.', 'Your room was cleaned at 10:15.', 'Housekeeping', ago(24));

  db.prepare(`INSERT INTO feedback (reservation_id,property_id,rating,text,lang,summary_staff,sentiment,actionable,proposed_resolution,team,ticket_id,ai_mode,status,created_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('r-LUC-A7K2QP', 'amandier', 4,
    'El desayuno es excelente, pero la ducha tarda mucho en dar agua caliente.', 'es',
    'Petit-déjeuner excellent ; l\'eau chaude de la douche met longtemps à arriver.', 'mixed', 1,
    'Faire vérifier le chauffe-eau de la chambre par la maintenance et informer la cliente.', 'maintenance', null, 'seed', 'open', ago(20));

  db.prepare('INSERT INTO announcements (property_id,title_fr,body_fr,title_en,body_en,active,author,updated_at) VALUES (?,?,?,?,?,1,?,?)').run('amandier',
    'Ascenseur B temporairement hors service', 'L\'ascenseur B (aile jardin) est en maintenance jusqu\'à 18h. Merci d\'utiliser l\'ascenseur A près de la réception.',
    'Elevator B temporarily out of service', 'Elevator B (garden wing) is under maintenance until 18:00. Please use Elevator A next to reception.', 'Salma Benali', ago(5));

  const insS = db.prepare('INSERT INTO shifts (property_id,staff_name,team,date,start,end) VALUES (?,?,?,?,?,?)');
  const crew = [['Youssef El Amrani', 'maintenance'], ['Salma Benali', 'management'], ['Hanane Idrissi', 'housekeeping'], ['Rachid Alaoui', 'front_desk'],
    ['Meryem Tazi', 'housekeeping'], ['Hamza Berrada', 'chauffeur'], ['Imane Fassi', 'front_desk'], ['Ayoub Kettani', 'restaurant']];
  for (let i = -31; i <= 31; i++) {
    const d = addDays(T, i);
    crew.forEach(([n, team], k) => { if ((k + i + 40) % 7 !== 0) insS.run('amandier', n, team, d, k % 2 ? '14:00' : '07:00', k % 2 ? '22:00' : '15:00'); });
    insS.run('citronniers', 'Karim Ouazzani', 'management', d, '08:00', '18:00');
    insS.run('citronniers', 'Zineb Amrani', 'housekeeping', d, '08:00', '16:00');
  }
  void now;
}
