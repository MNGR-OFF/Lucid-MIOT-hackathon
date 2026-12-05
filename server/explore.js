// Explore map data for the pilot city. Landmarks, gardens and museums are real public places.
// Restaurants, shops and activity operators are FICTIONAL demo businesses (names, menus and prices invented), labeled "demo" in the UI.
import { db } from './db.js';

const M = (section, items) => ({ section, items: items.map(([name, price, tags = []]) => ({ name, price, tags })) });

export const POIS = [
  // ---- Restaurants (fictional) ----
  { id: 'r-tanjia', cat: 'restaurant', name: 'Dar Tanjia', area: 'Medina', lat: 31.6248, lng: -7.9878, cuisine: 'Moroccan', price: 2, hours: [12, 23],
    tags: ['tanjia', 'tagine', 'rooftop', 'traditional', 'alcohol_free'], blurb: 'Slow-cooked tanjia from the hammam embers, served on a roof over the square.',
    menu: [M('Starters', [['Harira soup', 35, ['vegetarian']], ['Moroccan salads (7 plates)', 60, ['vegetarian', 'vegan']], ['Briouates with cheese', 45, ['vegetarian']]]),
      M('Mains', [['Tanjia marrakchia (beef)', 120], ['Chicken tagine, lemon and olives', 95], ['Vegetable couscous', 80, ['vegetarian', 'vegan']], ['Lamb mechoui (for 2)', 260]]),
      M('Sweets & drinks', [['Orange with cinnamon', 25, ['vegan']], ['Mint tea (pot)', 25, ['vegan']]])] },
  { id: 'r-safran', cat: 'restaurant', name: 'Le Jardin Safran', area: 'Medina', lat: 31.6315, lng: -7.9870, cuisine: 'Moroccan-Mediterranean', price: 3, hours: [11, 23],
    tags: ['garden', 'vegetarian', 'romantic', 'wine'], blurb: 'A green courtyard restaurant with turtles, fountains and a long vegetarian list.',
    menu: [M('Starters', [['Zaalouk and bread', 50, ['vegetarian', 'vegan']], ['Goat cheese and fig salad', 75, ['vegetarian']]]),
      M('Mains', [['Pastilla with pigeon', 160], ['Seafood pastilla', 175, ['fish']], ['Seven-vegetable tagine', 110, ['vegetarian', 'vegan']], ['Kefta tagine with egg', 120]]),
      M('Desserts', [['Saffron crème brûlée', 60, ['vegetarian']], ['Chebakia and tea', 45, ['vegetarian']]])] },
  { id: 'r-fna-grill', cat: 'restaurant', name: 'Stall 21 Grill', area: 'Medina', lat: 31.6257, lng: -7.9893, cuisine: 'Street food', price: 1, hours: [18, 24],
    tags: ['street_food', 'cheap', 'grill', 'night', 'alcohol_free'], blurb: 'Evening food stall on the square: skewers, sausages and fried fish on shared benches.',
    menu: [M('Grill', [['Kefta skewers (6)', 40], ['Merguez plate', 45], ['Chicken brochettes', 45], ['Fried fish mix', 60, ['fish']]]),
      M('Sides', [['Tomato and onion salad', 10, ['vegan']], ['Chips', 15, ['vegan']], ['Snail soup (babbouche)', 10]])] },
  { id: 'r-atay', cat: 'restaurant', name: 'Café Atay Terrace', area: 'Medina', lat: 31.6290, lng: -7.9860, cuisine: 'Café', price: 1, hours: [9, 22],
    tags: ['cafe', 'rooftop', 'tea', 'breakfast', 'wifi', 'alcohol_free'], blurb: 'Three floors up above the spice square, for mint tea, juices and light lunches.',
    menu: [M('Breakfast', [['Msemen with honey and amlou', 35, ['vegetarian']], ['Berber omelette', 45, ['vegetarian']]]),
      M('Light lunch', [['Camel burger', 90], ['Falafel wrap', 55, ['vegetarian', 'vegan']], ['Lentil soup', 35, ['vegan']]]),
      M('Drinks', [['Mint tea', 20, ['vegan']], ['Avocado-date smoothie', 35, ['vegan']], ['Nous-nous coffee', 18, ['vegetarian']]])] },
  { id: 'r-gueliz-bistro', cat: 'restaurant', name: 'Bistro 16 Novembre', area: 'Guéliz', lat: 31.6342, lng: -8.0098, cuisine: 'French', price: 3, hours: [12, 23],
    tags: ['french', 'wine', 'terrace', 'steak'], blurb: 'A brasserie on a Guéliz corner, popular for steak-frites and a sunny terrace.',
    menu: [M('Entrées', [['Onion soup', 60, ['vegetarian']], ['Beef carpaccio', 95]]),
      M('Plats', [['Steak-frites', 175], ['Sea bass, beurre blanc', 190, ['fish']], ['Mushroom risotto', 130, ['vegetarian']]]),
      M('Desserts', [['Tarte tatin', 60, ['vegetarian']], ['Chocolate fondant', 65, ['vegetarian']]])] },
  { id: 'r-sushi', cat: 'restaurant', name: 'Atlas Sushi Bar', area: 'Guéliz', lat: 31.6365, lng: -8.0135, cuisine: 'Japanese', price: 3, hours: [12, 23],
    tags: ['sushi', 'fish', 'asian'], blurb: 'Small counter sushi bar with Moroccan-Atlantic fish.',
    menu: [M('Sushi', [['Salmon nigiri (2)', 45, ['fish']], ['Tuna maki (6)', 60, ['fish']], ['Avocado maki (6)', 40, ['vegetarian', 'vegan']]]),
      M('Hot', [['Chicken ramen', 95], ['Vegetable tempura', 70, ['vegetarian']]])] },
  { id: 'r-green', cat: 'restaurant', name: 'Green Medina Kitchen', area: 'Medina', lat: 31.6305, lng: -7.9935, cuisine: 'Vegan', price: 2, hours: [10, 21],
    tags: ['vegan', 'vegetarian', 'healthy', 'gluten_free', 'alcohol_free'], blurb: 'Plant-based Moroccan cooking with gluten-free options.',
    menu: [M('Bowls', [['Couscous bowl with seven vegetables', 75, ['vegan']], ['Chickpea and lentil tagine', 80, ['vegan', 'gluten_free']], ['Buddha bowl with zaalouk', 85, ['vegan', 'gluten_free']]]),
      M('Drinks', [['Fresh orange juice', 20, ['vegan']], ['Ginger lemonade', 25, ['vegan']]])] },
  { id: 'r-pizza', cat: 'restaurant', name: 'Forno Hivernage', area: 'Hivernage', lat: 31.6205, lng: -8.0115, cuisine: 'Italian', price: 2, hours: [12, 24],
    tags: ['pizza', 'family', 'italian', 'kids'], blurb: 'Wood-fired pizza and pasta, with a kids corner.',
    menu: [M('Pizza', [['Margherita', 80, ['vegetarian']], ['Merguez and harissa', 105], ['Four cheese', 110, ['vegetarian']]]),
      M('Pasta', [['Penne arrabbiata', 85, ['vegan']], ['Seafood linguine', 140, ['fish']]]), M('Kids', [['Kids pasta + juice', 60, ['vegetarian']]])] },
  { id: 'r-fish', cat: 'restaurant', name: 'Le Poisson Bleu', area: 'Guéliz', lat: 31.6385, lng: -8.0060, cuisine: 'Seafood', price: 2, hours: [12, 22],
    tags: ['fish', 'seafood', 'cheap', 'local'], blurb: 'Pick your fish from the counter, they fry or grill it with salad and bread.',
    menu: [M('By weight', [['Mixed fried fish (500 g)', 90, ['fish']], ['Grilled sardines (plate)', 50, ['fish']], ['Shrimp pil-pil', 85, ['fish']]])] },
  { id: 'r-kasbah', cat: 'restaurant', name: 'Kasbah Tea Garden', area: 'Kasbah', lat: 31.6188, lng: -7.9885, cuisine: 'Moroccan', price: 1, hours: [9, 20],
    tags: ['tea', 'garden', 'breakfast', 'family', 'alcohol_free'], blurb: 'A shaded garden café near the Saadian Tombs.',
    menu: [M('All day', [['Moroccan breakfast', 50, ['vegetarian']], ['Chicken pastilla slice', 55], ['Bissara (fava soup)', 25, ['vegan']], ['Mint tea', 15, ['vegan']]])] },
  { id: 'r-palm', cat: 'restaurant', name: 'Palm Grove Fine Dining', area: 'Palmeraie', lat: 31.6610, lng: -7.9680, cuisine: 'Fine dining', price: 4, hours: [19, 24],
    tags: ['fine_dining', 'romantic', 'wine', 'tasting_menu'], blurb: 'A seven-course Moroccan tasting menu under the palms.',
    menu: [M('Tasting', [['Seven-course tasting menu', 750], ['Vegetarian tasting menu', 650, ['vegetarian']], ['Wine pairing', 450]])] },
  { id: 'r-mellah', cat: 'restaurant', name: 'Mellah Spice Kitchen', area: 'Mellah', lat: 31.6205, lng: -7.9815, cuisine: 'Moroccan', price: 1, hours: [11, 22],
    tags: ['cheap', 'local', 'couscous', 'alcohol_free'], blurb: 'Family-run canteen; couscous every Friday.',
    menu: [M('Plates', [['Friday couscous', 60], ['Lentils and bread', 25, ['vegan']], ['Beef and prune tagine', 75], ['Sardine kefta', 55, ['fish']]])] },

  // ---- Shops (fictional) ----
  { id: 's-spice', cat: 'shop', name: 'Épices Rahba', area: 'Medina', lat: 31.6292, lng: -7.9864, kind: 'Spices', hours: [9, 20], tags: ['spices', 'saffron', 'argan', 'fixed_price'],
    blurb: 'Spices, saffron and argan oil with printed prices.' },
  { id: 's-leather', cat: 'shop', name: 'Atelier Cuir Bab', area: 'Medina', lat: 31.6330, lng: -7.9880, kind: 'Leather', hours: [10, 20], tags: ['leather', 'bags', 'babouches', 'artisan'],
    blurb: 'Bags and babouches made in the workshop behind the shop.' },
  { id: 's-ceramic', cat: 'shop', name: 'Safi Blue Ceramics', area: 'Medina', lat: 31.6280, lng: -7.9905, kind: 'Ceramics', hours: [10, 19], tags: ['ceramics', 'pottery', 'tagine', 'shipping'],
    blurb: 'Hand-painted plates and tagines; they ship abroad.' },
  { id: 's-rugs', cat: 'shop', name: 'Coopérative Tapis Atlas', area: 'Medina', lat: 31.6320, lng: -7.9895, kind: 'Rugs', hours: [9, 19], tags: ['rugs', 'carpets', 'cooperative', 'women', 'fixed_price'],
    blurb: 'A women\'s weaving cooperative with fixed prices and shipping.' },
  { id: 's-lamps', cat: 'shop', name: 'Lumières du Souk', area: 'Medina', lat: 31.6300, lng: -7.9880, kind: 'Lamps', hours: [10, 21], tags: ['lamps', 'metalwork', 'lanterns'],
    blurb: 'Brass and copper lanterns, packed flat for travel.' },
  { id: 's-mall', cat: 'shop', name: 'Guéliz Concept Store', area: 'Guéliz', lat: 31.6355, lng: -8.0110, kind: 'Design', hours: [10, 21], tags: ['design', 'fashion', 'gifts', 'fixed_price', 'card'],
    blurb: 'Contemporary Moroccan designers, card payment, fixed prices.' },
  { id: 's-pharma', cat: 'shop', name: 'Pharmacie Centrale (demo)', area: 'Guéliz', lat: 31.6340, lng: -8.0080, kind: 'Pharmacy', hours: [9, 22], tags: ['pharmacy', 'health', 'sunscreen'],
    blurb: 'Pharmacy with English-speaking staff.' },
  { id: 's-market', cat: 'shop', name: 'Marché Hivernage', area: 'Hivernage', lat: 31.6225, lng: -8.0090, kind: 'Grocery', hours: [8, 22], tags: ['grocery', 'water', 'snacks', 'sim_card', 'card'],
    blurb: 'Supermarket with water, snacks and SIM cards.' },

  // ---- Activities (fictional operators) ----
  { id: 'a-cooking', cat: 'activity', name: 'Souk Cooking School', area: 'Medina', lat: 31.6275, lng: -7.9920, kind: 'Cooking class', price_from: 450, hours: [9, 17], tags: ['cooking', 'class', 'family', 'food'],
    blurb: 'Market visit and tagine class, 4 hours, lunch included.' },
  { id: 'a-hammam', cat: 'activity', name: 'Hammam Al Waha', area: 'Medina', lat: 31.6265, lng: -7.9940, kind: 'Hammam', price_from: 250, hours: [10, 21], tags: ['hammam', 'spa', 'relax', 'massage'],
    blurb: 'Traditional hammam with black soap scrub; separate times for women and men.' },
  { id: 'a-balloon', cat: 'activity', name: 'Atlas Sky Balloons', area: 'Palmeraie', lat: 31.6720, lng: -7.9600, kind: 'Hot-air balloon', price_from: 1900, hours: [5, 10], tags: ['balloon', 'sunrise', 'adventure'],
    blurb: 'Sunrise flight with pickup from your hotel.' },
  { id: 'a-quad', cat: 'activity', name: 'Palmeraie Quad & Camel', area: 'Palmeraie', lat: 31.6690, lng: -7.9700, kind: 'Quad and camel', price_from: 400, hours: [9, 18], tags: ['quad', 'camel', 'adventure', 'family'],
    blurb: 'Two-hour quad ride or one-hour camel trek through the palms.' },
  { id: 'a-bike', cat: 'activity', name: 'Medina Bike Tours', area: 'Guéliz', lat: 31.6350, lng: -8.0050, kind: 'Bike tour', price_from: 300, hours: [8, 18], tags: ['bike', 'tour', 'guided'],
    blurb: 'Three-hour guided bike loop through the gardens and Medina gates.' },
  { id: 'a-pottery', cat: 'activity', name: 'Clay & Zellige Workshop', area: 'Medina', lat: 31.6318, lng: -7.9925, kind: 'Workshop', price_from: 350, hours: [10, 18], tags: ['workshop', 'craft', 'pottery', 'kids', 'family'],
    blurb: 'Make your own zellige tile in a two-hour workshop.' },
  { id: 'a-atlas', cat: 'activity', name: 'Ourika Valley Day Trip', area: 'Guéliz', lat: 31.6370, lng: -8.0030, kind: 'Day trip', price_from: 350, hours: [8, 19], tags: ['day_trip', 'mountains', 'waterfalls', 'nature'],
    blurb: 'Minibus day trip to Atlas waterfalls and a Berber village.' },
  { id: 'a-gnaoua', cat: 'activity', name: 'Gnaoua Nights', area: 'Medina', lat: 31.6235, lng: -7.9870, kind: 'Live music', price_from: 150, hours: [20, 24], tags: ['music', 'night', 'culture'],
    blurb: 'Live gnaoua music in a riad courtyard, Thursday to Saturday.' },

  // ---- Sights (real public places) ----
  { id: 'v-jemaa', cat: 'sight', name: 'Jemaa el-Fna', area: 'Medina', lat: 31.62589, lng: -7.98908, kind: 'Square', hours: [0, 24], tags: ['square', 'night', 'street_food', 'free'], blurb: 'The main square: storytellers by day, food stalls at night.', real: true },
  { id: 'v-koutoubia', cat: 'sight', name: 'Koutoubia Mosque', area: 'Medina', lat: 31.62374, lng: -7.99365, kind: 'Landmark', hours: [0, 24], tags: ['mosque', 'landmark', 'gardens', 'free'], blurb: 'The 12th-century minaret; gardens open to all, prayer hall for Muslims only.', real: true },
  { id: 'v-majorelle', cat: 'sight', name: 'Jardin Majorelle', area: 'Guéliz', lat: 31.64167, lng: -8.00330, kind: 'Garden', hours: [8, 18], tags: ['garden', 'museum', 'photography'], blurb: 'Cobalt-blue garden with a Berber museum. Book tickets online.', real: true },
  { id: 'v-bahia', cat: 'sight', name: 'Bahia Palace', area: 'Medina', lat: 31.62157, lng: -7.98330, kind: 'Palace', hours: [9, 17], tags: ['palace', 'history', 'architecture'], blurb: '19th-century palace with painted ceilings and courtyards.', real: true },
  { id: 'v-saadian', cat: 'sight', name: 'Saadian Tombs', area: 'Kasbah', lat: 31.61730, lng: -7.98880, kind: 'Monument', hours: [9, 17], tags: ['history', 'architecture', 'monument'], blurb: '16th-century royal tombs, small and often busy.', real: true },
  { id: 'v-menara', cat: 'sight', name: 'Menara Gardens', area: 'Hivernage', lat: 31.61340, lng: -8.02400, kind: 'Garden', hours: [8, 18], tags: ['garden', 'free', 'picnic', 'family'], blurb: 'Olive groves around a large basin with Atlas views.', real: true },
  { id: 'v-benyoussef', cat: 'sight', name: 'Ben Youssef Madrasa', area: 'Medina', lat: 31.63220, lng: -7.98620, kind: 'Monument', hours: [9, 18], tags: ['history', 'architecture', 'photography'], blurb: 'Former Quranic school with carved cedar and stucco.', real: true },
  { id: 'v-secret', cat: 'sight', name: 'Le Jardin Secret', area: 'Medina', lat: 31.63100, lng: -7.98960, kind: 'Garden', hours: [9, 18], tags: ['garden', 'tower', 'calm'], blurb: 'Restored riad garden with a tower view over the Medina.', real: true },
];

export const CATEGORIES = { restaurant: 'Restaurants', shop: 'Shops', activity: 'Activities', sight: 'Sights', stay: 'Hotels & riads' };

const hotels = () => db.prepare('SELECT id,name,type,stars,area,lat,lng,description,amenities FROM properties').all().map(p => ({
  id: 'h-' + p.id, property_id: p.id, cat: 'stay', name: p.name, area: p.area, lat: p.lat, lng: p.lng, kind: p.type === 'riad' ? 'Riad' : `${p.stars}★ hotel`,
  tags: [p.type, ...JSON.parse(p.amenities)], blurb: p.description, hours: [0, 24],
}));

export const allPois = () => [...POIS, ...hotels()];
const isOpen = (p, hour) => p.hours[0] <= hour && hour < p.hours[1];
const cheapest = p => p.menu ? Math.min(...p.menu.flatMap(s => s.items.map(i => i.price))) : p.price_from ?? null;

// Structured search used by the agent tool and by the rule-based fallback.
export function searchPlaces(q) {
  const out = searchStrict(q);
  // Keywords that match nothing ("dinner", "nice") should not empty the result: retry on the structured filters alone.
  return out.length || !q.keywords?.length ? out : searchStrict({ ...q, keywords: [] }).map(p => ({ ...p, keyword_match: false }));
}
function searchStrict({ categories = [], keywords = [], area = null, max_price = null, open_now = false, hour = new Date().getHours(), diet = null }) {
  const kw = keywords.map(k => k.toLowerCase().trim()).filter(Boolean);
  const scored = allPois().filter(p => !categories.length || categories.includes(p.cat))
    .filter(p => !area || p.area.toLowerCase() === area.toLowerCase())
    .filter(p => !open_now || isOpen(p, hour))
    .filter(p => !diet || p.tags.includes(diet) || p.menu?.some(s => s.items.some(i => i.tags.includes(diet))))
    .filter(p => max_price == null || (cheapest(p) ?? 0) <= max_price)
    .map(p => {
      const hay = [p.name, p.cuisine, p.kind, p.area, p.blurb, ...p.tags, ...(p.menu || []).flatMap(s => s.items.map(i => i.name))].join(' ').toLowerCase();
      return { p, score: kw.reduce((s, k) => s + (hay.includes(k) ? 2 : k.length > 4 && hay.includes(k.slice(0, -1)) ? 1 : 0), 0) };
    })
    .filter(x => !kw.length || x.score > 0)
    .sort((a, b) => b.score - a.score);
  const dishes = p => (p.menu || []).flatMap(s => s.items).filter(i => (!diet || i.tags.includes(diet)) && (max_price == null || i.price <= max_price)).slice(0, 4).map(i => `${i.name} ${i.price} MAD`);
  return scored.slice(0, 12).map(({ p }) => ({ id: p.id, cat: p.cat, name: p.name, area: p.area, kind: p.cuisine || p.kind, tags: p.tags, hours: `${p.hours[0]}:00-${p.hours[1]}:00`, open_now: isOpen(p, hour), from_price: cheapest(p), dishes: p.menu ? dishes(p) : undefined, blurb: p.blurb }));
}

// Plain-language parser for the no-key fallback (English and French keywords).
const CAT_WORDS = { restaurant: /restaurant|eat|food|dinner|lunch|breakfast|manger|dîner|déjeuner|resto|café|cafe|tea|thé/i, shop: /shop|buy|souvenir|market|boutique|acheter|magasin|pharmac|spice|rug|leather/i,
  activity: /activit|do |tour|class|hammam|balloon|camel|quad|music|workshop|excursion|cours|trip/i, sight: /see|visit|sight|museum|garden|palace|monument|voir|visiter|jardin|musée/i, stay: /hotel|riad|stay|sleep|dormir|hôtel/i };
const STOP = new Set('a an the in to for me i want find show with and or near some please where can of is are de la le les un une des pour avec et ou je veux trouver moi dans'.split(' '));
export function parsePlacesQuery(text) {
  const t = String(text);
  const categories = Object.entries(CAT_WORDS).filter(([, re]) => re.test(t)).map(([c]) => c);
  const m = t.match(/(?:under|below|less than|max|moins de|sous)\s*(\d{2,5})/i);
  const diet = /vegan|végétalien/i.test(t) ? 'vegan' : /vegetarian|végétarien/i.test(t) ? 'vegetarian' : /gluten/i.test(t) ? 'gluten_free' : null;
  const area = ['Medina', 'Guéliz', 'Hivernage', 'Kasbah', 'Palmeraie', 'Mellah', 'Agdal'].find(a => new RegExp(a.replace('é', '[ée]'), 'i').test(t)) || null;
  const generic = /restaurant|food|eat|shop|place|activit|thing|open|now|cheap|vegan|vegetarian|under|tonight|today/i;
  const keywords = t.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !STOP.has(w) && !generic.test(w) && !/^\d+$/.test(w) && !(area && w === area.toLowerCase()));
  return { categories, keywords, area, max_price: m ? Number(m[1]) : null, open_now: /open now|ouvert|tonight|right now|maintenant/i.test(t), diet };
}

export const poiById = id => allPois().find(p => p.id === id);
