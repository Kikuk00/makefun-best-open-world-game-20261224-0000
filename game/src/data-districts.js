// Bellward Atlas — the city's named places: nine clockwork districts, twenty-seven landmarks,
// six vehicle kinds, and the people who give the atlas its voice. Pure data, no logic, so the
// world builder, renderer and quest system all read the same names and palettes.

export const TILE = 32;            // one city tile, in world pixels
export const DISTRICT_TILES = 24;  // a district is 24x24 tiles and rotates as one piece
export const DISTRICT_PITCH = 26;  // district origins sit 26 tiles apart (2-tile grand lanes)
export const CITY_TILES = 78;      // 1 wall + 24 + 2 + 24 + 2 + 24 + 1 wall
export const CITY_PIXELS = CITY_TILES * TILE;
export const BELL_PERIOD = 90;     // seconds between Great Bell tolls

// Each district: grid seat, palette, roof style, ground tint, props flavour, its extra
// "clock gate" (the shortcut arch that moves to a new side every time the district turns),
// and an optional canal or park quadrant that rotates with it.
export const DISTRICTS = [
  { id: 'lanternfall', name: 'Lanternfall Market', col: 0, row: 0, flavour: 'market',
    ground: '#c9b18a', pavement: '#dcc7a0', road: '#8a7a63', roof: ['#b5523c', '#c96a45', '#a34a3a', '#d08a4e'],
    wall: ['#f0dfbc', '#e8d3ac', '#f4e7c8'], accent: '#e8a33d', sign: ['TEA', 'SILK', 'SPICE', 'LAMPS', 'NOODLES', 'KITES', 'HONEY', 'MAPS'],
    clockGate: { side: 'N', at: 20 }, canal: null, park: -1,
    motto: 'Every stall a small sunrise.' },
  { id: 'canalworks', name: 'Canalworks', col: 1, row: 0, flavour: 'canal',
    ground: '#a8b8a4', pavement: '#c4cdb8', road: '#6f7d74', roof: ['#3e6b7a', '#4d7f8c', '#35606e', '#5d8a94'],
    wall: ['#e6e2d2', '#d9dcc8', '#efe9da'], accent: '#3fa7c4', sign: ['BOATS', 'ROPE', 'FISH', 'LOCKS', 'SALT', 'DYE', 'REEDS', 'FERRY'],
    clockGate: { side: 'E', at: 2 }, canal: { axis: 'h', at: 4 }, park: -1,
    motto: 'The water remembers every route.' },
  { id: 'kitehill', name: 'Kitehill Gardens', col: 2, row: 0, flavour: 'garden',
    ground: '#9dbb7e', pavement: '#cfd3a8', road: '#7d8a68', roof: ['#7a9a4e', '#8fae5c', '#6b8a44', '#a3b86a'],
    wall: ['#f2ecd4', '#e9e4c4', '#f6f0dc'], accent: '#e86a8a', sign: ['SEEDS', 'TEA', 'KITES', 'HIVES', 'HERBS', 'BIRDS', 'FRUIT', 'SHADE'],
    clockGate: { side: 'S', at: 20 }, canal: null, park: 0,
    motto: 'Plant a route, harvest a shortcut.' },
  { id: 'gearwright', name: 'Gearwright Row', col: 0, row: 1, flavour: 'workshop',
    ground: '#b8a894', pavement: '#cbbca4', road: '#77685c', roof: ['#6e5a4e', '#7f6a58', '#5f4e42', '#8c7662'],
    wall: ['#e3d5be', '#d6c6aa', '#ead9c2'], accent: '#d97b2f', sign: ['GEARS', 'BELLS', 'CLOCKS', 'SMITH', 'SPRINGS', 'AXLES', 'FORGE', 'TOOLS'],
    clockGate: { side: 'W', at: 20 }, canal: null, park: -1,
    motto: 'If it ticks, we can mend it.' },
  { id: 'bellward', name: 'Bellward Heart', col: 1, row: 1, flavour: 'heart',
    ground: '#cdbb96', pavement: '#e2d2ae', road: '#8d7c62', roof: ['#a63d40', '#b84e4a', '#96404a', '#c05a4e'],
    wall: ['#f6ead0', '#efdfba', '#faf0da'], accent: '#e8b93d', sign: ['ATLAS', 'POST', 'BELLS', 'ARCHIVE', 'TICKETS', 'GUIDES', 'COINS', 'KEYS'],
    clockGate: { side: 'N', at: 2 }, canal: null, park: -1,
    motto: 'Nine districts, one heartbeat.' },
  { id: 'inkwell', name: 'Inkwell Quarter', col: 2, row: 1, flavour: 'library',
    ground: '#a89bb4', pavement: '#c2b8cc', road: '#6d637c', roof: ['#5a4a7a', '#6a5a8c', '#4e4068', '#7a6a9c'],
    wall: ['#ece4f2', '#ddd2ea', '#f2ecf8'], accent: '#9a6ae8', sign: ['BOOKS', 'INK', 'MAPS', 'POEMS', 'SCRIBES', 'PAPER', 'STARS', 'LETTERS'],
    clockGate: { side: 'E', at: 20 }, canal: null, park: 3,
    motto: 'Every street is a sentence.' },
  { id: 'saltmarsh', name: 'Saltmarsh Docks', col: 0, row: 2, flavour: 'docks',
    ground: '#b4b49c', pavement: '#cbc9ae', road: '#767a68', roof: ['#4e7a6e', '#5d8a7a', '#42685e', '#6b988a'],
    wall: ['#e8e6d4', '#dbdbc2', '#f0eedc'], accent: '#2fa88c', sign: ['CRATES', 'NETS', 'SALT', 'OIL', 'TIMBER', 'SAILS', 'PEARLS', 'TIDES'],
    clockGate: { side: 'S', at: 2 }, canal: { axis: 'v', at: 18 }, park: -1,
    motto: 'Cargo in, stories out.' },
  { id: 'kilnspire', name: 'Kilnspire Yards', col: 1, row: 2, flavour: 'kiln',
    ground: '#c4a58c', pavement: '#d8bda2', road: '#8a6f5c', roof: ['#b85c38', '#c96e42', '#a85032', '#d4824e'],
    wall: ['#f2e0c8', '#e8d2b2', '#f6e8d2'], accent: '#e86a2f', sign: ['POTS', 'GLAZE', 'BRICKS', 'TILES', 'OVENS', 'CLAY', 'GLASS', 'ASH'],
    clockGate: { side: 'W', at: 2 }, canal: null, park: -1,
    motto: 'Fired once, ringing forever.' },
  { id: 'moonmoth', name: 'Moonmoth Terraces', col: 2, row: 2, flavour: 'terraces',
    ground: '#8e9ab4', pavement: '#aeb8cc', road: '#5f6a84', roof: ['#3d4a7a', '#4a5a8c', '#344268', '#5a6a9c'],
    wall: ['#e2e6f2', '#d2d8ea', '#eaeef8'], accent: '#f2d06b', sign: ['MOTHS', 'SILK', 'MOON', 'TEA', 'LANTERNS', 'DREAMS', 'SONGS', 'STARS'],
    clockGate: { side: 'N', at: 20 }, canal: null, park: 2,
    motto: 'We keep the lamps lit for you.' },
];

// Twenty-seven landmarks, three per district, in district-local tiles. They rotate with their
// district, so the atlas redraws itself after every toll; the route ribbon always re-finds them.
export const LANDMARKS = [
  { district: 0, name: 'Lantern Arch', icon: '🏮', lx: 12, ly: 4, blurb: 'A thousand paper lanterns, relit at dusk.' },
  { district: 0, name: 'Spice Stair', icon: '🌶', lx: 5, ly: 12, blurb: 'Steps dusted saffron, paprika, gold.' },
  { district: 0, name: 'Noodle Bell Stall', icon: '🍜', lx: 18, ly: 18, blurb: 'Broth timed to the Great Bell.' },
  { district: 1, name: 'Lockkeeper House', icon: '⚓', lx: 12, ly: 4, blurb: 'She opens the canal for honest boats.' },
  { district: 1, name: 'Reed Bridge', icon: '🌉', lx: 5, ly: 12, blurb: 'Woven reeds, replaced every spring.' },
  { district: 1, name: 'Dye Vats Court', icon: '🎨', lx: 18, ly: 18, blurb: 'Indigo, madder, and bell-bronze green.' },
  { district: 2, name: 'Kite Tower', icon: '🪁', lx: 12, ly: 4, blurb: 'Launch kites over all nine districts.' },
  { district: 2, name: 'Hive Wall', icon: '🐝', lx: 5, ly: 12, blurb: 'Bees that hum in bell-time.' },
  { district: 2, name: 'Orchard Gate', icon: '🍐', lx: 18, ly: 18, blurb: 'Pears for travellers, one per route.' },
  { district: 3, name: 'Gearwright Hall', icon: '⚙', lx: 12, ly: 4, blurb: 'Where district gears are cut and blessed.' },
  { district: 3, name: 'Spring Forge', icon: '🔥', lx: 5, ly: 12, blurb: 'Mainsprings the size of cartwheels.' },
  { district: 3, name: 'Clockface Yard', icon: '🕰', lx: 18, ly: 18, blurb: 'Retired clockfaces lean like dominoes.' },
  { district: 4, name: 'The Great Bell', icon: '🔔', lx: 12, ly: 12, blurb: 'Its toll turns one district a quarter-turn.' },
  { district: 4, name: 'Atlas Archive', icon: '🗺', lx: 5, ly: 12, blurb: 'Every route ever walked, redrawn nightly.' },
  { district: 4, name: 'Key Exchange', icon: '🗝', lx: 18, ly: 18, blurb: 'Bell-keys cut, traded, and occasionally lost.' },
  { district: 5, name: 'Inkwell Library', icon: '📚', lx: 12, ly: 4, blurb: 'Nine floors, one for each district.' },
  { district: 5, name: 'Poet Steps', icon: '✒', lx: 5, ly: 12, blurb: 'Read a verse, gain a shortcut.' },
  { district: 5, name: 'Star Chart Court', icon: '✨', lx: 18, ly: 18, blurb: 'Charts redrawn when districts turn.' },
  { district: 6, name: 'Salt Crane', icon: '🏗', lx: 12, ly: 4, blurb: 'Lifts whole boats over the district wall.' },
  { district: 6, name: 'Pearl Market', icon: '🦪', lx: 5, ly: 12, blurb: 'Pearls sorted by the sound they make.' },
  { district: 6, name: 'Tide Chapel', icon: '🌊', lx: 18, ly: 18, blurb: 'Bells rung for boats, not hours.' },
  { district: 7, name: 'Kilnspire Chimney', icon: '🏺', lx: 12, ly: 4, blurb: 'Smoke signals spell the weather.' },
  { district: 7, name: 'Glaze Gallery', icon: '🍶', lx: 5, ly: 12, blurb: 'Pots glazed with district dust.' },
  { district: 7, name: 'Brick Arch', icon: '🧱', lx: 18, ly: 18, blurb: 'One brick from every firing since the founding.' },
  { district: 8, name: 'Moonmoth Dome', icon: '🦋', lx: 12, ly: 4, blurb: 'Moths circle the lamp like slow moons.' },
  { district: 8, name: 'Terrace of Songs', icon: '🎵', lx: 5, ly: 12, blurb: 'Buskers trade verses for bell-keys.' },
  { district: 8, name: 'Night Lantern Post', icon: '🌙', lx: 18, ly: 18, blurb: 'The last lamp lit, the first one checked.' },
];

// Six drivable vehicle kinds. terrain: land (roads fast, grass slow), rail (grand lanes and
// ring roads only), water (canals only), air (over everything, lands on open ground).
export const VEHICLE_KINDS = [
  { id: 'trike', name: 'Pedal Trike', icon: '🛺', terrain: 'land', topSpeed: 210, accel: 260, grip: 7.5,
    length: 34, width: 22, colour: '#e8a33d', blurb: 'Slow, cheerful, impossible to tip.' },
  { id: 'motorbike', name: 'Bell Motorbike', icon: '🏍', terrain: 'land', topSpeed: 380, accel: 460, grip: 5.2,
    length: 36, width: 16, colour: '#c23b4e', blurb: 'Fastest wheels in the atlas.' },
  { id: 'cart', name: 'Market Cart', icon: '🛒', terrain: 'land', topSpeed: 240, accel: 300, grip: 6.4,
    length: 42, width: 26, colour: '#7a9a4e', blurb: 'Carries crates, passengers, excuses.' },
  { id: 'tram', name: 'Grand Lane Tram', icon: '🚋', terrain: 'rail', topSpeed: 330, accel: 220, grip: 9.0,
    length: 64, width: 28, colour: '#3e7ab8', blurb: 'Rails only, but nothing stops it.' },
  { id: 'boat', name: 'Canal Boat', icon: '⛵', terrain: 'water', topSpeed: 230, accel: 200, grip: 3.4,
    length: 52, width: 24, colour: '#2fa88c', blurb: 'Drifts the canals between districts.' },
  { id: 'glider', name: 'Bell Glider', icon: '🪂', terrain: 'air', topSpeed: 420, accel: 340, grip: 3.8,
    length: 44, width: 52, colour: '#f2d06b', blurb: 'Over walls and roofs; land on open ground.' },
];

// Where each parked vehicle waits at the start (district index, local tile), one of each kind
// near the heart plus spares scattered so a vehicle is never far away.
export const PARKED_VEHICLES = [
  { kind: 1, district: 4, lx: 14, ly: 15 }, { kind: 0, district: 0, lx: 14, ly: 11 },
  { kind: 2, district: 0, lx: 11, ly: 14 }, { kind: 3, district: 4, lx: 12, ly: 2 },
  { kind: 4, district: 1, lx: 8, ly: 4 }, { kind: 4, district: 6, lx: 18, ly: 8 },
  { kind: 5, district: 2, lx: 12, ly: 9 }, { kind: 1, district: 3, lx: 14, ly: 12 },
  { kind: 0, district: 8, lx: 12, ly: 14 }, { kind: 2, district: 7, lx: 11, ly: 14 },
  { kind: 3, district: 5, lx: 2, ly: 12 }, { kind: 5, district: 8, lx: 12, ly: 9 },
  { kind: 1, district: 6, lx: 12, ly: 14 }, { kind: 0, district: 5, lx: 14, ly: 11 },
];

export const CITIZEN_NAMES = [
  'Mira', 'Tomas', 'Pell', 'Sora', 'Ines', 'Bram', 'Yuki', 'Odo', 'Lena', 'Cas',
  'Rhea', 'Nils', 'Aya', 'Fenn', 'Ivo', 'Sana', 'Ruth', 'Kip', 'Alba', 'Moss',
  'Tilda', 'Emric', 'Noor', 'Pavel', 'Suki', 'Hana', 'Orin', 'Veda', 'Lars', 'Mina',
];

export const CITIZEN_LINES = [
  'The bell turned our street again. My house faces the canal now!',
  'Follow the golden ribbon — the atlas never lies, it just redraws.',
  'I left my cart in Gearwright Row. Or was it Lanternfall? Both, since Tuesday.',
  'Ring our mini-bell and the district settles. For a while.',
  'Trams only run the grand lanes. Everything else is legs and luck.',
  'A bell-key lets you toll early. Spend it when the route looks cruel.',
  'The glider over Kitehill? Mind the roofs when you land.',
  'Nine bells rung and the city holds still. Imagine that.',
  'Rain makes the kiln bricks sing. Listen.',
  'My grandmother navigated by smell: spice, salt, ink, smoke.',
];

export const WEATHERS = ['clear', 'clear', 'rain', 'fog', 'clear', 'rain'];
