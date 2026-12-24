// Bellward Atlas — A* routing over the 78x78 city tile grid. The golden route ribbon is
// re-planned after every Great Bell toll (a district turned, so gates and canals moved), when
// the task changes, and whenever the player clicks a pin on the atlas. Costs favour roads and
// grand lanes, tolerate pavement and plazas, and avoid grass, so routes read like real directions.

import { CITY_TILES, TILE } from './data-districts.js';
import { tileAt, isWalkableTile, T_ROAD, T_LANE, T_BRIDGE, T_PLAZA, T_PAVE, T_GRASS, T_WATER } from './world-city.js';

function tileCost(t, mode) {
  if (mode === 'water') return t === T_WATER ? 1 : Infinity;
  if (mode === 'rail') return (t === T_LANE || t === T_ROAD || t === T_BRIDGE) ? 1 : Infinity;
  switch (t) {
    case T_LANE: return 0.9;
    case T_ROAD: return 1;
    case T_BRIDGE: return 1.1;
    case T_PLAZA: return 1.25;
    case T_PAVE: return 1.45;
    case T_GRASS: return 2.4;
    default: return Infinity;
  }
}

/**
 * Plan a route between world pixel points. Returns an array of world-pixel waypoints
 * (smoothed, so the ribbon curves instead of stair-stepping), or null when unreachable.
 * mode: 'foot' | 'rail' | 'water'.
 */
export function planRoute(city, orientations, fromX, fromY, toX, toY, mode = 'foot') {
  const W = CITY_TILES;
  const start = { x: clampTile(fromX), y: clampTile(fromY) };
  const goal = { x: clampTile(toX), y: clampTile(toY) };
  const open = new MinHeap();
  const cameFrom = new Int32Array(W * W).fill(-1);
  const gScore = new Float64Array(W * W).fill(Infinity);
  const closed = new Uint8Array(W * W);
  const startId = start.y * W + start.x;
  const goalId = goal.y * W + goal.x;
  gScore[startId] = 0;
  open.push(startId, heuristic(start, goal));
  const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  let guard = 0;
  while (open.size > 0 && guard++ < 20000) {
    const current = open.pop();
    if (current === goalId) return smoothPath(rebuild(cameFrom, current, W), fromX, fromY, toX, toY);
    if (closed[current]) continue;
    closed[current] = 1;
    const cx = current % W, cy = Math.floor(current / W);
    for (const [dx, dy, step] of DIRS) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
      const cost = tileCost(tileAt(city, orientations, nx, ny), mode);
      if (!Number.isFinite(cost)) continue;
      // No cutting corners through walls diagonally.
      if (dx !== 0 && dy !== 0) {
        const sideA = tileCost(tileAt(city, orientations, cx + dx, cy), mode);
        const sideB = tileCost(tileAt(city, orientations, cx, cy + dy), mode);
        if (!Number.isFinite(sideA) && !Number.isFinite(sideB)) continue;
      }
      const nid = ny * W + nx;
      const tentative = gScore[current] + step * cost;
      if (tentative < gScore[nid]) {
        cameFrom[nid] = current;
        gScore[nid] = tentative;
        open.push(nid, tentative + heuristic({ x: nx, y: ny }, goal));
      }
    }
  }
  // Goal tile itself may be a monument, shrine or the Great Bell tower: route to the best
  // reachable tile near it (the tower is six tiles wide, so search a generous ring).
  let best = -1, bestScore = Infinity;
  for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) {
    const nx = goal.x + dx, ny = goal.y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
    const id = ny * W + nx;
    const score = gScore[id] + Math.hypot(dx, dy) * 1.5;
    if (score < bestScore) { bestScore = score; best = id; }
  }
  if (best >= 0 && Number.isFinite(bestScore)) {
    return smoothPath(rebuild(cameFrom, best, W), fromX, fromY, toX, toY);
  }
  return null;
}

function clampTile(pixel) {
  return Math.max(0, Math.min(CITY_TILES - 1, Math.floor(pixel / TILE)));
}
function heuristic(a, b) {
  const dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y);
  return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
}
function rebuild(cameFrom, endId, W) {
  const tiles = [];
  let id = endId;
  while (id !== -1) {
    tiles.push({ x: (id % W + 0.5) * TILE, y: (Math.floor(id / W) + 0.5) * TILE });
    id = cameFrom[id];
  }
  return tiles.reverse();
}

/** Drop collinear waypoints and pin the ends to the real start/target for a clean ribbon. */
function smoothPath(points, fromX, fromY, toX, toY) {
  if (points.length === 0) return [{ x: fromX, y: fromY }, { x: toX, y: toY }];
  const kept = [{ x: fromX, y: fromY }];
  for (let i = 1; i < points.length - 1; i++) {
    const a = kept[kept.length - 1], b = points[i], c = points[i + 1];
    const cross = (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
    if (Math.abs(cross) > 1) kept.push(b);
  }
  kept.push({ x: toX, y: toY });
  return kept;
}

/** Total length of a route in metres (one tile is roughly eight metres of street). */
export function routeLengthMetres(route) {
  if (!route) return 0;
  let px = 0;
  for (let i = 1; i < route.length; i++) px += Math.hypot(route[i].x - route[i - 1].x, route[i].y - route[i - 1].y);
  return Math.round(px / TILE * 8);
}

/** Small binary heap keyed by priority, enough for a 78x78 grid. */
class MinHeap {
  constructor() { this.ids = []; this.priorities = []; }
  get size() { return this.ids.length; }
  push(id, priority) {
    this.ids.push(id); this.priorities.push(priority);
    let i = this.ids.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.priorities[parent] <= this.priorities[i]) break;
      this.swap(i, parent); i = parent;
    }
  }
  pop() {
    const top = this.ids[0];
    const lastId = this.ids.pop(), lastP = this.priorities.pop();
    if (this.ids.length > 0) {
      this.ids[0] = lastId; this.priorities[0] = lastP;
      let i = 0;
      for (;;) {
        const left = i * 2 + 1, right = left + 1;
        let smallest = i;
        if (left < this.ids.length && this.priorities[left] < this.priorities[smallest]) smallest = left;
        if (right < this.ids.length && this.priorities[right] < this.priorities[smallest]) smallest = right;
        if (smallest === i) break;
        this.swap(i, smallest); i = smallest;
      }
    }
    return top;
  }
  swap(a, b) {
    [this.ids[a], this.ids[b]] = [this.ids[b], this.ids[a]];
    [this.priorities[a], this.priorities[b]] = [this.priorities[b], this.priorities[a]];
  }
}

export { isWalkableTile };
