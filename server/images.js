// Provenance: illustrative photos, not photos of real listings.
// - Unsplash (images.unsplash.com, Unsplash License): chosen by search for Marrakech riads, hotel pools and Moroccan interiors.
// - Wikimedia Commons (CC0 / CC BY / CC BY-SA): generic, unnamed riads, pools and hotel rooms; credited in CREDITS and on /#/demo.
const U = (id, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=70`;
const W = path => `https://thumb.wikimedia.org/wikipedia/commons/thumb/${path}/1280px-${path.split('/').pop()}`;

const C = {
  riad030: W('3/3b/Riad_Maroc_030.JPG'), riad031: W('7/72/Riad_Maroc_031.JPG'), riad032: W('a/ab/Riad_Maroc_032.JPG'),
  riad033: W('7/76/Riad_Maroc_033.JPG'), riad034: W('7/7c/Riad_Maroc_034.JPG'),
  resortPool: W('9/9a/Negombo_Beach_resort_pool_%28Unsplash%29.jpg'),
  courtyard: W('e/e0/Courtyard_with_Chandelier_and_Fountain_%285038922480%29.jpg'),
  garden: W('9/96/Morocco_2588_%282062495760%29.jpg'),
  bed2: W('f/ff/Bed_in_hotel_room_2.jpg'), bed3: W('2/2b/Bed_in_hotel_room_3.jpg'), bed5: W('4/4f/Bed_in_hotel_room_5.jpg'),
  modernBed: W('6/65/Modern_double_bed_in_a_decorated_hotel_room.jpg'),
};

export const IMAGES = {
  amandier: [U('1549294413-26f195200c16'), U('1623718649591-311775a30c43'), U('1527534079274-21dc9147f3d0')],
  ocre: [U('1624804821465-5c7c80f99bd1'), U('1527760127628-23c37a0c9af9'), U('1505577058444-a3dab90d4253')],
  citronniers: [U('1761828122922-5a839ada5b76'), U('1759250451654-72ab594ba2c9'), U('1505576391880-b3f9d713dc4f')],
  mimosa: [U('1750859464437-b66433efd869'), U('1527760370098-806667fa3750'), U('1628642393776-70a715f2cc40')],
  palmeraie: [C.resortPool, C.bed5, C.bed2],
  agdal: [U('1590912550138-e79ac2c5b8e4'), C.bed2, C.bed3],
  express: [C.modernBed, C.bed3],
  yasmine: [C.riad031, C.riad032, C.riad030],
  zellige: [C.riad033, C.riad034, C.courtyard],
  bahja: [C.garden, C.courtyard],
  'amandier-classic': U('1527760127628-23c37a0c9af9', 800),
  'amandier-deluxe': U('1590912550138-e79ac2c5b8e4', 800),
  'amandier-family': U('1544234674-d099c6efdb0d', 800),
  'citronniers-patio': U('1759250451654-72ab594ba2c9', 800),
  'citronniers-suite': U('1505576391880-b3f9d713dc4f', 800),
  'palmeraie-garden': C.bed5, 'palmeraie-villa': C.resortPool,
  'agdal-superior': C.bed2, 'agdal-suite': U('1544234674-d099c6efdb0d', 800),
  'express-double': C.modernBed, 'express-twin': C.bed3, 'express-triple': C.bed3,
  'yasmine-jasmine': C.riad032, 'yasmine-suite': C.riad030,
  'zellige-pool': C.riad034, 'zellige-royal': C.riad033,
  'bahja-small': C.courtyard, 'bahja-family': C.garden,
};

export const GUIDE_HERO = U('1597212618440-806262de4f6b', 1600);

// Attribution required by CC BY / CC BY-SA. Shown on the demo page.
export const CREDITS = [
  ...['030', '031', '032', '033', '034'].map(n => ({ title: `Riad Maroc ${n}`, author: 'Arnaud 25', license: 'CC BY-SA 3.0', url: `https://commons.wikimedia.org/wiki/File:Riad_Maroc_${n}.JPG` })),
  { title: 'Negombo Beach resort pool', author: 'Recal Media', license: 'CC0', url: 'https://commons.wikimedia.org/wiki/File:Negombo_Beach_resort_pool_(Unsplash).jpg' },
  { title: 'Courtyard with Chandelier and Fountain', author: 'Mike Prince', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Courtyard_with_Chandelier_and_Fountain_(5038922480).jpg' },
  { title: 'Morocco 2588', author: 'Stefan Munder', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Morocco_2588_(2062495760).jpg' },
  ...[2, 3, 5].map(n => ({ title: `Bed in hotel room ${n}`, author: 'Kurt Kaiser', license: 'CC0', url: `https://commons.wikimedia.org/wiki/File:Bed_in_hotel_room_${n}.jpg` })),
  { title: 'Modern double bed in a decorated hotel room', author: 'Shixart1985', license: 'CC BY 2.0', url: 'https://commons.wikimedia.org/wiki/File:Modern_double_bed_in_a_decorated_hotel_room.jpg' },
  { title: 'Other photos', author: 'Unsplash contributors', license: 'Unsplash License', url: 'https://unsplash.com/license' },
];
