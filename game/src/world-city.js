// Bellward Atlas — city generation and geometry. Nine 24x24-tile districts sit in a 3x3 grid
// separated by two-tile grand lanes. Each district has a wall with avenue gates on all four
// sides plus one clock gate; when the Great Bell tolls, one district rotates a quarter-turn,
// so its canal, park, market, shrine, landmarks and clock gate all move to new sides and every
// route through it changes. This module owns tiles, buildings, props and collision queries.

import { DISTRICTS, LANDMARKS, TILE, DISTRICT_TILES, DISTRICT_PITCH, CITY_TILES } from './data-districts.js';

export const T_WALL = 0, T_ROAD = 1, T_PAVE = 2, T_PLAZA = 3, T_BUILDING = 4,
  T_WATER = 5, T_GRASS = 6, T_BRIDGE = 7, T_SHRINE = 8, T_TOWER = 9, T_LANE = 10;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const QUADRANTS = [
  { x: 4, y: 4 }, { x: 14, y: 4 }, { x: 4, y: 14 }, { x: 14, y: 14 },
];

/** Build one district's local layout (orientation 0): tiles, buildings, props, shrine. */
export function buildDistrict(index) {
  const def = DISTRICTS[index];
  const rand = mulberry32(0xbe11 + index * 7919);
  const tiles = new Uint8Array(DISTRICT_TILES * DISTRICT_TILES).fill(T_PAVE);
  const set = (x, y, t) => { if (x >= 0 && y >= 0 && x < 24 && y < 24) tiles[y * 24 + x] = t; };
  const get = (x, y) => tiles[y * 24 + x];

  // Ring road and cross avenues: the streets that survive every rotation.
  for (let i = 1; i < 23; i++) {
    set(i, 2, T_ROAD); set(i, 3, T_ROAD); set(i, 20, T_ROAD); set(i, 21, T_ROAD);
    set(2, i, T_ROAD); set(3, i, T_ROAD); set(20, i, T_ROAD); set(21, i, T_ROAD);
    set(11, i, T_ROAD); set(12, i, T_ROAD); set(i, 11, T_ROAD); set(i, 12, T_ROAD);
  }
  // Central plaza around the mini-bell shrine (or the Great Bell tower in the heart).
  for (let y = 8; y <= 15; y++) for (let x = 8; x <= 15; x++) set(x, y, T_PLAZA);
  set(11, 8, T_ROAD); set(12, 8, T_ROAD); set(11, 15, T_ROAD); set(12, 15, T_ROAD);
  set(8, 11, T_ROAD); set(8, 12, T_ROAD); set(15, 11, T_ROAD); set(15, 12, T_ROAD);

  // Canal: water replaces a street band, bridges where avenues and ring road cross it.
  if (def.canal) {
    const { axis, at } = def.canal;
    for (let i = 1; i < 23; i++) {
      for (const off of [0, 1]) {
        const x = axis === 'h' ? i : at + off;
        const y = axis === 'h' ? at + off : i;
        const bridge = i === 2 || i === 3 || i === 11 || i === 12 || i === 20 || i === 21;
        set(x, y, bridge ? T_BRIDGE : T_WATER);
      }
    }
  }

  // Buildings fill the quadrants in lots with alleys; a park quadrant stays green instead.
  const buildings = [];
  QUADRANTS.forEach((q, qi) => {
    let { x, y } = q;
    let w = 6, h = 6;
    if (def.canal?.axis === 'h' && def.canal.at === 4 && y === 4) { y = 6; h = 4; }
    if (def.canal?.axis === 'v' && def.canal.at === 18 && x === 14) { w = 4; }
    if (qi === def.park) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, T_GRASS);
      for (let i = 0; i < w; i++) set(x + i, y + 2, T_PAVE);
      for (let j = 0; j < h; j++) set(x + 2, y + j, T_PAVE);
      return;
    }
    let cx = x;
    while (cx < x + w) {
      const bw = Math.min(w - (cx - x), rand() < 0.45 ? 3 : 2);
      let cy = y;
      while (cy < y + h) {
        const bh = Math.min(h - (cy - y), rand() < 0.5 ? 3 : 2);
        // Keep the central plaza (tiles 8..15) clear of buildings so shrines and
        // parked vehicles at its corners are never walled in.
        const hitsPlaza = cx < 16 && cx + bw > 8 && cy < 16 && cy + bh > 8;
        if (bw >= 2 && bh >= 2 && !hitsPlaza) {
          buildings.push({
            x: cx, y: cy, w: bw, h: bh,
            roof: def.roof[Math.floor(rand() * def.roof.length)],
            wall: def.wall[Math.floor(rand() * def.wall.length)],
            sign: def.sign[Math.floor(rand() * def.sign.length)],
            seed: Math.floor(rand() * 1e9), floors: 1 + Math.floor(rand() * 3),
          });
          for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) set(cx + i, cy + j, T_BUILDING);
        }
        cy += bh + 1;
      }
      cx += bw + 1;
    }
  });

  // Landmark clearings: a small monument plaza wherever a landmark sits inside a block.
  const monuments = [];
  for (const lm of LANDMARKS.filter((l) => l.district === index)) {
    if (get(lm.lx, lm.ly) === T_BUILDING || get(lm.lx, lm.ly) === T_WATER) {
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if (get(lm.lx + i, lm.ly + j) === T_BUILDING) set(lm.lx + i, lm.ly + j, T_PLAZA);
      }
      buildings.splice(0, buildings.length, ...buildings.filter(
        (b) => !(lm.lx >= b.x - 1 && lm.lx < b.x + b.w + 1 && lm.ly >= b.y - 1 && lm.ly < b.y + b.h + 1)));
    }
    monuments.push({ lx: lm.lx, ly: lm.ly, name: lm.name });
  }

  // District wall with avenue gates (11-12 on every side) and the rotating clock gate.
  for (let i = 0; i < 24; i++) { set(i, 0, T_WALL); set(i, 23, T_WALL); set(0, i, T_WALL); set(23, i, T_WALL); }
  for (const g of [11, 12]) { set(g, 0, T_ROAD); set(g, 23, T_ROAD); set(0, g, T_ROAD); set(23, g, T_ROAD); }
  const cg = def.clockGate;
  for (const off of [0, 1]) {
    if (cg.side === 'N') { set(cg.at + off, 0, T_ROAD); set(cg.at + off, 1, T_ROAD); }
    if (cg.side === 'S') { set(cg.at + off, 23, T_ROAD); set(cg.at + off, 22, T_ROAD); }
    if (cg.side === 'W') { set(0, cg.at + off, T_ROAD); set(1, cg.at + off, T_ROAD); }
    if (cg.side === 'E') { set(23, cg.at + off, T_ROAD); set(22, cg.at + off, T_ROAD); }
  }

  // The Great Bell tower fills the heart's plaza centre; every district keeps a mini-bell shrine.
  if (def.flavour === 'heart') {
    for (let y = 9; y <= 14; y++) for (let x = 9; x <= 14; x++) set(x, y, T_TOWER);
  }
  const shrine = { lx: 8, ly: 14 };
  set(shrine.lx, shrine.ly, T_SHRINE);

  // Props: trees, lamps, stalls, crates, benches — the density that makes streets feel lived in.
  const props = [];
  const propRand = mulberry32(0xf00d + index * 104729);
  for (let y = 1; y < 23; y++) for (let x = 1; x < 23; x++) {
    const t = get(x, y);
    const r = propRand();
    if (t === T_GRASS && r < 0.42) props.push({ kind: 'tree', lx: x, ly: y, seed: propRand() });
    else if (t === T_PAVE && r < 0.10) props.push({ kind: propRand() < 0.6 ? 'tree' : 'bench', lx: x, ly: y, seed: propRand() });
    else if (t === T_PLAZA && r < 0.07 && !(x === shrine.lx && y === shrine.ly)) {
      props.push({ kind: def.flavour === 'market' || propRand() < 0.5 ? 'stall' : 'crate', lx: x, ly: y, seed: propRand() });
    }
  }
  for (const [lx, ly] of [[8, 8], [15, 8], [8, 15], [15, 15], [11, 4], [12, 19], [4, 11], [19, 12],
    [2, 2], [21, 2], [2, 21], [21, 21], [11, 2], [12, 21], [2, 12], [21, 11]]) {
    if (get(lx, ly) !== T_WATER && get(lx, ly) !== T_BUILDING) props.push({ kind: 'lamp', lx, ly, seed: propRand() });
  }
  if (def.flavour === 'market') {
    for (const [lx, ly] of [[9, 10], [14, 10], [9, 13], [14, 13], [10, 8], [13, 15], [8, 10], [15, 13]]) {
      props.push({ kind: 'stall', lx, ly, seed: propRand() });
    }
  }
  return { index, def, tiles, buildings, props, monuments, shrine };
}

export function buildCity() {
  return DISTRICTS.map((_, i) => buildDistrict(i));
}

/** District origin tile (top-left) for a district index. */
export function districtOrigin(index) {
  const d = DISTRICTS[index];
  return { tx: 1 + d.col * DISTRICT_PITCH, ty: 1 + d.row * DISTRICT_PITCH };
}

/** Rotate a district-local tile by orientation (clockwise quarter-turns, screen coords). */
export function rotateTile(lx, ly, orientation) {
  switch (orientation & 3) {
    case 1: return { x: 23 - ly, y: lx };
    case 2: return { x: 23 - lx, y: 23 - ly };
    case 3: return { x: ly, y: 23 - lx };
    default: return { x: lx, y: ly };
  }
}

/** Inverse of rotateTile: rotated tile back to district-local. */
export function unrotateTile(rx, ry, orientation) {
  switch (orientation & 3) {
    case 1: return { x: ry, y: 23 - rx };
    case 2: return { x: 23 - rx, y: 23 - ry };
    case 3: return { x: 23 - ry, y: rx };
    default: return { x: rx, y: ry };
  }
}

/** Rotate a district-local pixel point (0..768) by orientation, for props and landmarks. */
export function rotatePoint(px, py, orientation) {
  const S = DISTRICT_TILES * TILE;
  switch (orientation & 3) {
    case 1: return { x: S - py, y: px };
    case 2: return { x: S - px, y: S - py };
    case 3: return { x: py, y: S - px };
    default: return { x: px, y: py };
  }
}

/** Which district (if any) a world tile belongs to, plus its rotated local coordinates. */
export function locateTile(tx, ty) {
  if (tx <= 0 || ty <= 0 || tx >= CITY_TILES - 1 || ty >= CITY_TILES - 1) return { kind: 'wall' };
  const relX = tx - 1, relY = ty - 1;
  const col = Math.floor(relX / DISTRICT_PITCH), row = Math.floor(relY / DISTRICT_PITCH);
  const inX = relX % DISTRICT_PITCH, inY = relY % DISTRICT_PITCH;
  if (inX >= DISTRICT_TILES || inY >= DISTRICT_TILES) return { kind: 'lane', col, row };
  return { kind: 'district', index: row * 3 + col, rx: inX, ry: inY };
}

/** Tile type at a world tile given current district orientations. */
export function tileAt(city, orientations, tx, ty) {
  const loc = locateTile(tx, ty);
  if (loc.kind === 'wall') return T_WALL;
  if (loc.kind === 'lane') return T_LANE;
  const local = unrotateTile(loc.rx, loc.ry, orientations[loc.index]);
  return city[loc.index].tiles[local.y * 24 + local.x];
}

export function isWalkableTile(t) {
  return t === T_ROAD || t === T_PAVE || t === T_PLAZA || t === T_GRASS || t === T_BRIDGE || t === T_LANE;
}
export function isRoadTile(t) {
  return t === T_ROAD || t === T_LANE || t === T_BRIDGE;
}

/** World pixel centre of a landmark under its district's current orientation. */
export function landmarkWorld(landmark, orientations) {
  const origin = districtOrigin(landmark.district);
  const p = rotatePoint((landmark.lx + 0.5) * TILE, (landmark.ly + 0.5) * TILE, orientations[landmark.district]);
  return { x: origin.tx * TILE + p.x, y: origin.ty * TILE + p.y };
}

/** World pixel centre of a district's mini-bell shrine. */
export function shrineWorld(city, index, orientations) {
  const origin = districtOrigin(index);
  const s = city[index].shrine;
  const p = rotatePoint((s.lx + 0.5) * TILE, (s.ly + 0.5) * TILE, orientations[index]);
  return { x: origin.tx * TILE + p.x, y: origin.ty * TILE + p.y };
}

/** District index containing a world pixel point, or -1 on a lane / outside. */
export function districtAtPoint(x, y) {
  const loc = locateTile(Math.floor(x / TILE), Math.floor(y / TILE));
  return loc.kind === 'district' ? loc.index : -1;
}

/** Nearest tile of a wanted kind to a world point (spiral search), as world pixels. */
export function nearestTileWorld(city, orientations, x, y, wanted) {
  const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
  for (let r = 0; r < 40; r++) {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      if (wanted(tileAt(city, orientations, cx + dx, cy + dy))) {
        return { x: (cx + dx + 0.5) * TILE, y: (cy + dy + 0.5) * TILE, tx: cx + dx, ty: cy + dy };
      }
    }
  }
  return { x, y, tx: cx, ty: cy };
}
