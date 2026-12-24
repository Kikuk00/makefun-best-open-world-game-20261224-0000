// Bellward Atlas — living things and drivable things: the atlas-keeper on foot, about 120
// pedestrians wandering their home districts, traffic cars following A* routes along the grand
// lanes and ring roads, and the six vehicle kinds with terrain rules (tram on rails, boat on
// canals, glider over roofs). Collision is circle-versus-tile with axis-separated movement.

import { TILE, CITY_PIXELS, VEHICLE_KINDS, PARKED_VEHICLES, CITIZEN_NAMES, DISTRICTS } from './data-districts.js';
import { tileAt, isWalkableTile, isRoadTile, nearestTileWorld, districtOrigin, rotatePoint,
  T_WATER, T_GRASS, T_WALL, T_BUILDING, T_TOWER, T_SHRINE, T_LANE, T_ROAD, T_BRIDGE } from './world-city.js';
import { planRoute } from './pathfinding-route.js';
import { mulberry32 } from './world-city.js';

export const PEDESTRIAN_COUNT = 120;
export const TRAFFIC_COUNT = 36;

const SKIN = ['#f2c79b', '#d9a06b', '#a96b42', '#7a4a2e', '#f7d7b0'];
const CLOTH = ['#c23b4e', '#3e7ab8', '#7a9a4e', '#e8a33d', '#9a6ae8', '#2fa88c', '#e86a8a', '#5a6a8c', '#d97b2f', '#4e7a6e'];
const CAR_COLOURS = ['#c23b4e', '#3e7ab8', '#e8a33d', '#7a9a4e', '#e8e2d4', '#5a6a8c', '#9a6ae8', '#2fa88c'];

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: -Math.PI / 2, radius: 11,
    stamina: 100, health: 100, walkPhase: 0, moving: false, sprinting: false,
    vehicle: null, stepTimer: 0,
  };
}

/** Is a circle at (x,y) free of solid tiles for the given terrain mode? */
export function circleFree(city, orientations, x, y, radius, mode) {
  if (x < radius + TILE || y < radius + TILE || x > CITY_PIXELS - radius - TILE || y > CITY_PIXELS - radius - TILE) return false;
  const minTx = Math.floor((x - radius) / TILE), maxTx = Math.floor((x + radius) / TILE);
  const minTy = Math.floor((y - radius) / TILE), maxTy = Math.floor((y + radius) / TILE);
  for (let ty = minTy; ty <= maxTy; ty++) for (let tx = minTx; tx <= maxTx; tx++) {
    const t = tileAt(city, orientations, tx, ty);
    if (tileBlocks(t, mode)) {
      const nearestX = Math.max(tx * TILE, Math.min(x, (tx + 1) * TILE));
      const nearestY = Math.max(ty * TILE, Math.min(y, (ty + 1) * TILE));
      if (Math.hypot(x - nearestX, y - nearestY) < radius) return false;
    }
  }
  return true;
}

export function tileBlocks(t, mode) {
  if (mode === 'air') return false;
  if (mode === 'water') return t !== T_WATER;
  if (mode === 'rail') return !(t === T_LANE || t === T_ROAD || t === T_BRIDGE);
  return t === T_WALL || t === T_BUILDING || t === T_TOWER || t === T_WATER || t === T_SHRINE;
}

/** Speed multiplier for the tile under a point (grass and pavement slow wheels, not feet). */
export function terrainFactor(city, orientations, x, y, mode) {
  const t = tileAt(city, orientations, Math.floor(x / TILE), Math.floor(y / TILE));
  if (mode === 'foot') return t === T_GRASS ? 0.82 : 1;
  if (mode === 'land') return t === T_GRASS ? 0.42 : (t === T_ROAD || t === T_LANE) ? 1 : 0.72;
  return 1;
}

/** Move an entity with axis-separated collision; returns true if it bumped something. */
export function moveWithCollision(city, orientations, entity, dx, dy, mode) {
  let bumped = false;
  if (dx !== 0) {
    if (circleFree(city, orientations, entity.x + dx, entity.y, entity.radius, mode)) entity.x += dx;
    else bumped = true;
  }
  if (dy !== 0) {
    if (circleFree(city, orientations, entity.x, entity.y + dy, entity.radius, mode)) entity.y += dy;
    else bumped = true;
  }
  return bumped;
}

export function createPedestrians(city, orientations, rand) {
  const people = [];
  for (let i = 0; i < PEDESTRIAN_COUNT; i++) {
    const district = i % 9;
    const origin = districtOrigin(district);
    const home = {
      x: origin.tx * TILE + (3 + rand() * 18) * TILE,
      y: origin.ty * TILE + (3 + rand() * 18) * TILE,
    };
    const spot = nearestTileWorld(city, orientations, home.x, home.y, isWalkableTile);
    people.push({
      x: spot.x, y: spot.y, vx: 0, vy: 0, radius: 9, district,
      name: CITIZEN_NAMES[i % CITIZEN_NAMES.length],
      skin: SKIN[Math.floor(rand() * SKIN.length)],
      cloth: CLOTH[Math.floor(rand() * CLOTH.length)],
      hat: rand() < 0.45, facing: rand() * Math.PI * 2, walkPhase: rand() * 6,
      target: null, wait: rand() * 3, speed: 52 + rand() * 38, escort: false,
    });
  }
  return people;
}

function pickPedestrianTarget(state, person, rand) {
  const origin = districtOrigin(person.district);
  const want = {
    x: origin.tx * TILE + (2 + rand() * 20) * TILE,
    y: origin.ty * TILE + (2 + rand() * 20) * TILE,
  };
  const spot = nearestTileWorld(state.city, state.orientations, want.x, want.y, isWalkableTile);
  person.target = { x: spot.x, y: spot.y };
}

export function updatePedestrians(state, dt, rand) {
  for (const person of state.pedestrians) {
    if (person.escort) continue; // the quest system steers the escorted citizen
    if (person.wait > 0) { person.wait -= dt; person.vx = 0; person.vy = 0; continue; }
    if (!person.target) pickPedestrianTarget(state, person, rand);
    const dx = person.target.x - person.x, dy = person.target.y - person.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 14) { person.target = null; person.wait = 0.5 + rand() * 3.5; continue; }
    const vx = dx / dist * person.speed, vy = dy / dist * person.speed;
    const beforeX = person.x, beforeY = person.y;
    moveWithCollision(state.city, state.orientations, person, vx * dt, vy * dt, 'foot');
    if (Math.abs(person.x - beforeX) + Math.abs(person.y - beforeY) < person.speed * dt * 0.25) {
      person.target = null; person.wait = 0.3 + rand(); // blocked by a wall or stall: choose again
    }
    person.facing = Math.atan2(vy, vx);
    person.walkPhase += dt * 9;
    person.vx = vx; person.vy = vy;
  }
}

export function createTraffic(city, orientations, rand) {
  const cars = [];
  for (let i = 0; i < TRAFFIC_COUNT; i++) {
    const spot = nearestTileWorld(city, orientations,
      (6 + rand() * 66) * TILE, (6 + rand() * 66) * TILE, isRoadTile);
    cars.push({
      x: spot.x, y: spot.y, angle: rand() * Math.PI * 2, speed: 0, radius: 15,
      colour: CAR_COLOURS[i % CAR_COLOURS.length], van: rand() < 0.3,
      route: null, waypoint: 0, cruise: 130 + rand() * 90, replan: rand() * 2,
    });
  }
  return cars;
}

export function updateTraffic(state, dt, rand) {
  for (const car of state.traffic) {
    car.replan -= dt;
    if (!car.route || car.waypoint >= car.route.length) {
      if (car.replan > 0) { car.speed *= 0.9; continue; }
      car.replan = 1 + rand() * 2;
      const dest = nearestTileWorld(state.city, state.orientations,
        (4 + rand() * 70) * TILE, (4 + rand() * 70) * TILE, isRoadTile);
      car.route = planRoute(state.city, state.orientations, car.x, car.y, dest.x, dest.y, 'rail');
      car.waypoint = 1;
      if (!car.route) continue;
    }
    const target = car.route[Math.min(car.waypoint, car.route.length - 1)];
    const dx = target.x - car.x, dy = target.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 26) { car.waypoint++; continue; }
    const desired = Math.atan2(dy, dx);
    let turn = desired - car.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    car.angle += Math.max(-2.4 * dt, Math.min(2.4 * dt, turn));
    // Brake for the atlas-keeper and for sharp turns, like a polite city driver.
    const playerDist = Math.hypot(state.player.x - car.x, state.player.y - car.y);
    const ahead = Math.cos(desired - car.angle);
    let targetSpeed = car.cruise * (Math.abs(turn) > 0.7 ? 0.35 : 1);
    if (!state.player.vehicle && playerDist < 84 && ahead > 0.4) targetSpeed = 0;
    car.speed += Math.max(-260 * dt, Math.min(150 * dt, targetSpeed - car.speed));
    const nx = car.x + Math.cos(car.angle) * car.speed * dt;
    const ny = car.y + Math.sin(car.angle) * car.speed * dt;
    if (circleFree(state.city, state.orientations, nx, ny, 13, 'rail')) { car.x = nx; car.y = ny; }
    else { car.speed *= 0.4; car.route = null; car.replan = 0.4; }
  }
}

export function createVehicles(city, orientations) {
  return PARKED_VEHICLES.map((parked, i) => {
    const kind = VEHICLE_KINDS[parked.kind];
    const origin = districtOrigin(parked.district);
    const wantX = origin.tx * TILE + (parked.lx + 0.5) * TILE;
    const wantY = origin.ty * TILE + (parked.ly + 0.5) * TILE;
    const wanted = kind.terrain === 'water' ? (t) => t === T_WATER
      : kind.terrain === 'rail' ? isRoadTile : isWalkableTile;
    const spot = nearestTileWorld(city, orientations, wantX, wantY, wanted);
    return {
      id: i, kind, x: spot.x, y: spot.y, angle: (i % 4) * Math.PI / 2, speed: 0,
      radius: kind.terrain === 'air' ? 13 : 14, driver: null, altitude: 0,
    };
  });
}

/**
 * Drive the player's vehicle. Steering turns with speed (no spinning on the spot), throttle
 * accelerates along the nose, grip bleeds sideways drift, and terrain rules apply per kind.
 */
export function updateVehicle(state, vehicle, input, dt, boostLevel) {
  const kind = vehicle.kind;
  const move = input.moveVector();
  const throttle = -move.y; // W = forward, S = brake/reverse, in vehicle terms
  const steer = move.x;
  const boost = input.sprinting && boostLevel > 0 ? 1 + boostLevel * 0.18 : 1;
  const top = kind.topSpeed * (1 + boostLevel * 0.15) * boost *
    terrainFactor(state.city, state.orientations, vehicle.x, vehicle.y, kind.terrain);
  if (throttle > 0) vehicle.speed += kind.accel * throttle * dt;
  else if (throttle < 0) vehicle.speed += (vehicle.speed > 8 ? -520 : kind.accel * 0.55 * throttle) * dt;
  else vehicle.speed -= vehicle.speed * 0.55 * dt; // coast down
  vehicle.speed = Math.max(-top * 0.38, Math.min(top, vehicle.speed));
  if (Math.abs(vehicle.speed) > 4) {
    const direction = vehicle.speed >= 0 ? 1 : -1;
    vehicle.angle += steer * direction * Math.min(1, Math.abs(vehicle.speed) / 130) * 2.5 * dt *
      (kind.terrain === 'water' || kind.terrain === 'air' ? 0.62 : 1);
  }
  const dx = Math.cos(vehicle.angle) * vehicle.speed * dt;
  const dy = Math.sin(vehicle.angle) * vehicle.speed * dt;
  const mode = kind.terrain === 'land' ? 'foot' : kind.terrain;
  let bumped = false;
  if (kind.terrain === 'air') {
    vehicle.x = Math.max(TILE * 1.5, Math.min(CITY_PIXELS - TILE * 1.5, vehicle.x + dx));
    vehicle.y = Math.max(TILE * 1.5, Math.min(CITY_PIXELS - TILE * 1.5, vehicle.y + dy));
    vehicle.altitude = Math.min(1, Math.abs(vehicle.speed) / 240);
  } else {
    bumped = moveWithCollision(state.city, state.orientations, vehicle, dx, dy, mode);
    if (bumped) {
      if (Math.abs(vehicle.speed) > 190) state.player.health = Math.max(5, state.player.health - 6);
      vehicle.speed *= -0.22;
    }
  }
  state.player.x = vehicle.x;
  state.player.y = vehicle.y;
  state.player.facing = vehicle.angle;
  return bumped;
}

/** Rotate every entity standing inside a district when that district turns. */
export function rotateEntitiesInDistrict(state, districtIndex) {
  const origin = districtOrigin(districtIndex);
  const size = 24 * TILE;
  const turn = (entity) => {
    const localX = entity.x - origin.tx * TILE;
    const localY = entity.y - origin.ty * TILE;
    if (localX < 0 || localY < 0 || localX >= size || localY >= size) return false;
    const p = rotatePoint(localX, localY, 1);
    entity.x = origin.tx * TILE + p.x;
    entity.y = origin.ty * TILE + p.y;
    if (entity.angle !== undefined) entity.angle += Math.PI / 2;
    if (entity.facing !== undefined) entity.facing += Math.PI / 2;
    return true;
  };
  turn(state.player);
  for (const person of state.pedestrians) if (turn(person)) person.target = null;
  for (const car of state.traffic) if (turn(car)) { car.route = null; car.replan = Math.random(); }
  for (const vehicle of state.vehicles) turn(vehicle);
  for (const gear of state.gears) turn(gear);
  for (const marker of state.markers) turn(marker);
}

export { mulberry32, DISTRICTS };
