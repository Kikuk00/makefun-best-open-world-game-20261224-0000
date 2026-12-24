// Bellward Atlas — boot, state and the main loop. A walled clockwork city of nine districts
// around the Great Bell: every ninety seconds the bell tolls, one district rotates a
// quarter-turn, its gates and streets reconnect differently, and your golden route ribbon
// re-routes live. Ring all nine mini-bells to still the city.
//
// ?seed=N fixes the city's citizens and traffic. ?shot=1..4 stages a screenshot scene.

import { TILE, CITY_PIXELS, BELL_PERIOD, DISTRICTS, LANDMARKS, VEHICLE_KINDS, CITIZEN_LINES, WEATHERS } from './data-districts.js';
import { TASKS } from './data-tasks.js';
import { buildCity, districtAtPoint, districtOrigin, rotatePoint, nearestTileWorld, isWalkableTile } from './world-city.js';
import { planRoute } from './pathfinding-route.js';
import { createPlayer, createPedestrians, createTraffic, createVehicles, updatePedestrians,
  updateTraffic, updateVehicle, moveWithCollision, rotateEntitiesInDistrict, circleFree, mulberry32 } from './entities-actors.js';
import { createQuestState, startTask, showIntro, interactQuest, updateQuest, currentObjective, activeTask } from './tasks-quests.js';
import { BellAudio } from './audio-synth.js';
import { Input } from './input-controls.js';
import { loadProgress, saveProgress, clearProgress, buyUpgrade, freshProgress } from './save-progress.js';
import { prerenderDistrict, prerenderCityBase, drawWorld } from './render-world.js';
import { drawHud, drawAtlasMap, drawTitleScreen, drawPauseScreen } from './render-hud.js';
import { SHOT_STAGERS } from './shots-scenes.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261224;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

function createState() {
  const rand = mulberry32(seed);
  const city = buildCity();
  const orientations = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  const progress = loadProgress();
  const heart = districtOrigin(4);
  const player = createPlayer(heart.tx * TILE + 12 * TILE, heart.ty * TILE + 16.5 * TILE);
  const state = {
    rand, city, orientations, progress, player,
    pedestrians: [], traffic: [], vehicles: [], gears: [], markers: [], particles: [],
    quest: createQuestState(progress),
    audio: new BellAudio(),
    screen: 'title',
    view: { w: 1280, h: 800 },
    camera: { x: player.x, y: player.y, zoom: 1 },
    route: null, routeDirty: true, routeTimer: 0, pin: null,
    bellTimer: BELL_PERIOD, toll: null, time: 0, timeOfDay: 10.2, weather: 'clear',
    weatherTimer: 75, darkness: 0, clockLabel: '10:12', currentDistrict: 4,
    prompt: '', citizenLines: CITIZEN_LINES, lampPositions: [], atlasRect: null,
    baseCanvas: null, districtCanvases: [],
    burst(x, y, colour, count) {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 40 + Math.random() * 190;
        state.particles.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 50,
          life: 0.7 + Math.random() * 0.7, maxLife: 1.4, size: 2 + Math.random() * 3.4, colour,
        });
      }
    },
  };
  state.pedestrians = createPedestrians(city, orientations, rand);
  state.traffic = createTraffic(city, orientations, rand);
  state.vehicles = createVehicles(city, orientations);
  state.baseCanvas = prerenderCityBase();
  state.districtCanvases = city.map((district) => prerenderDistrict(district));
  rebuildLampPositions(state);
  if (state.quest.activeIndex >= 0) startTask(state, state.quest.activeIndex, { silent: true });
  return state;
}

const state = createState();
const input = new Input(canvas);

function rebuildLampPositions(s) {
  s.lampPositions = [];
  s.city.forEach((district, i) => {
    const origin = districtOrigin(i);
    for (const prop of district.props) {
      if (prop.kind !== 'lamp') continue;
      const p = rotatePoint((prop.lx + 0.5) * TILE, (prop.ly + 0.5) * TILE, s.orientations[i]);
      s.lampPositions.push({ x: origin.tx * TILE + p.x, y: origin.ty * TILE + p.y });
    }
  });
}

function announce(message) { status.textContent = message; }

/** Re-plan the golden ribbon to the task objective (or the player's atlas pin). */
function replanRoute() {
  const objective = state.pin ?? currentObjective(state);
  if (!objective) { state.route = null; return; }
  const mode = state.player.vehicle
    ? (state.player.vehicle.kind.terrain === 'water' ? 'water'
      : state.player.vehicle.kind.terrain === 'rail' ? 'rail' : 'foot')
    : 'foot';
  state.route = planRoute(state.city, state.orientations,
    state.player.x, state.player.y, objective.x, objective.y, mode);
  state.routeDirty = false;
  state.routeTimer = 1.4;
}

/** The Great Bell tolls: one district begins its quarter-turn. */
function beginToll(manual = false) {
  if (state.toll) return;
  // The heart turns rarely; the outer districts take most tolls.
  let district = Math.floor(state.rand() * 9);
  if (district === 4 && state.rand() < 0.75) district = (district + 1 + Math.floor(state.rand() * 8)) % 9;
  state.toll = { district, progress: 0 };
  state.audio.greatBell();
  announce(`The Great Bell tolls. ${DISTRICTS[district].name} is turning.`);
  if (manual) state.quest.toast = `🗝 Bell-key spent — ${DISTRICTS[district].name} turns now`;
  state.quest.toastTimer = 4;
}

/** Finish the turn: apply the new orientation, carry everyone inside, redraw the route. */
function finishToll() {
  const district = state.toll.district;
  state.orientations[district] = (state.orientations[district] + 1) % 4;
  rotateEntitiesInDistrict(state, district);
  state.toll = null;
  state.bellTimer = BELL_PERIOD;
  state.progress.tolls++;
  rebuildLampPositions(state);
  if (state.rand() < 0.4) state.weather = WEATHERS[Math.floor(state.rand() * WEATHERS.length)];
  state.quest.toast = `🔔 ${DISTRICTS[district].name} has turned — route redrawn`;
  state.quest.toastTimer = 4.5;
  state.routeDirty = true;
  saveProgress(state.progress);
  announce(`${DISTRICTS[district].name} has turned. Your route has been redrawn.`);
}

function nearestVehicle() {
  let best = null, bestDist = 78;
  for (const vehicle of state.vehicles) {
    const d = Math.hypot(vehicle.x - state.player.x, vehicle.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = vehicle; }
  }
  return best;
}

function toggleVehicle() {
  const player = state.player;
  if (player.vehicle) {
    const vehicle = player.vehicle;
    if (vehicle.kind.terrain === 'air' && Math.abs(vehicle.speed) > 60) {
      state.quest.toast = 'Slow the glider before stepping out!';
      state.quest.toastTimer = 3;
      return;
    }
    const spot = nearestTileWorld(state.city, state.orientations,
      vehicle.x + Math.cos(vehicle.angle + Math.PI / 2) * 44,
      vehicle.y + Math.sin(vehicle.angle + Math.PI / 2) * 44, isWalkableTile);
    player.x = spot.x; player.y = spot.y;
    vehicle.driver = null;
    vehicle.speed = 0;
    player.vehicle = null;
    state.audio.setEngine(null);
    state.routeDirty = true;
    return;
  }
  const vehicle = nearestVehicle();
  if (!vehicle) return;
  vehicle.driver = 'player';
  player.vehicle = vehicle;
  player.x = vehicle.x; player.y = vehicle.y;
  state.audio.ensureStarted();
  state.quest.toast = `${vehicle.kind.icon} ${vehicle.kind.name} — ${vehicle.kind.blurb}`;
  state.quest.toastTimer = 4;
  state.routeDirty = true;
}

function updatePlayerOnFoot(dt) {
  const player = state.player;
  const move = input.moveVector();
  const wantSprint = input.sprinting && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
  player.sprinting = wantSprint;
  player.moving = move.x !== 0 || move.y !== 0;
  if (wantSprint) player.stamina = Math.max(0, player.stamina - 26 * dt);
  else player.stamina = Math.min(100, player.stamina + 17 * dt);
  player.health = Math.min(100, player.health + 1.6 * dt);
  const speed = 192 * (1 + state.progress.shoes * 0.12) * (wantSprint ? 1.58 : 1);
  if (player.moving) {
    player.facing = Math.atan2(move.y, move.x);
    moveWithCollision(state.city, state.orientations, player, move.x * speed * dt, move.y * speed * dt, 'foot');
    player.walkPhase += dt * (wantSprint ? 13 : 9.5);
    player.stepTimer -= dt;
    if (player.stepTimer <= 0) {
      player.stepTimer = wantSprint ? 0.27 : 0.38;
      state.audio.footstep(wantSprint);
    }
    state.progress.distanceMetres += speed * dt / TILE * 8;
  }
}

function updatePrompt() {
  const objective = currentObjective(state);
  if (state.player.vehicle) {
    state.prompt = `F — step out of the ${state.player.vehicle.kind.name}`;
  } else if (objective && Math.hypot(objective.x - state.player.x, objective.y - state.player.y) < 58) {
    const task = activeTask(state);
    state.prompt = task?.kind === 'ring' ? `E — ring the ${DISTRICTS[task.district].name} mini-bell`
      : task?.kind === 'repair' ? 'Hold E — repair' : `E — ${objective.label}`;
  } else {
    const vehicle = nearestVehicle();
    state.prompt = vehicle ? `F — drive the ${vehicle.kind.icon} ${vehicle.kind.name}` : '';
  }
}

function handleActions() {
  for (const action of input.takeActions()) {
    state.audio.ensureStarted();
    if (state.screen === 'title') {
      if (action === 'confirm') startPlaying();
      continue;
    }
    if (action === 'pause') {
      state.screen = (state.screen === 'pause' || state.screen === 'help') ? 'play' : 'pause';
    } else if (action === 'help') {
      state.screen = state.screen === 'help' ? 'play' : 'help';
    } else if (action === 'map' && (state.screen === 'play' || state.screen === 'map')) {
      state.screen = state.screen === 'map' ? 'play' : 'map';
      state.audio.uiTick();
    } else if (state.screen !== 'play') {
      continue;
    } else if (action === 'interact') {
      interactQuest(state);
    } else if (action === 'vehicle') {
      toggleVehicle();
    } else if (action === 'toll') {
      if (state.progress.bellKeys > 0 && !state.toll) {
        state.progress.bellKeys--;
        beginToll(true);
        saveProgress(state.progress);
      } else if (!state.toll) {
        state.quest.toast = 'No bell-keys — earn one from a big task or buy at the Exchange (3)';
        state.quest.toastTimer = 4;
      }
    } else if (action === 'music') {
      state.audio.musicOn = !state.audio.musicOn;
      state.quest.toast = state.audio.musicOn ? '🎵 Music on' : '🔇 Music off';
      state.quest.toastTimer = 2.5;
    } else if (action.startsWith('buy')) {
      state.quest.toast = buyUpgrade(state.progress, Number(action.slice(3)) - 1);
      state.quest.toastTimer = 4;
      state.audio.coin();
    } else if (action === 'confirm' && state.quest.dialogue) {
      interactQuest(state);
    }
  }
  if (input.takeClick()) {
    state.audio.ensureStarted();
    if (state.screen === 'title') startPlaying();
    else if (state.screen === 'map' && state.atlasRect) {
      const { x, y, size, scale } = state.atlasRect;
      const mx = input.mouse.x, my = input.mouse.y;
      if (mx >= x && mx <= x + size && my >= y && my <= y + size) {
        state.pin = { x: (mx - x) / scale, y: (my - y) / scale, label: 'Atlas pin', icon: '📍' };
        state.routeDirty = true;
        state.audio.uiTick();
      }
    } else if (state.screen === 'play' && state.quest.dialogue) {
      interactQuest(state);
    }
  }
  const zoomDelta = input.takeZoom();
  if (zoomDelta !== 0) {
    state.camera.zoom = Math.max(0.55, Math.min(1.7, state.camera.zoom * (zoomDelta > 0 ? 1.12 : 0.89)));
  }
}

function startPlaying() {
  state.screen = 'play';
  state.audio.ensureStarted();
  state.audio.miniBell(1);
  if (state.progress.tasksDone.length === 0 && state.progress.bellsRung.length === 0) showIntro(state);
  announce('Bellward Atlas. Follow the golden ribbon to the first mini-bell.');
}

window.addEventListener('keydown', (event) => {
  if ((event.key === 'r' || event.key === 'R') && state.screen === 'pause') {
    clearProgress();
    state.progress = freshProgress();
    state.quest = createQuestState(state.progress);
    state.orientations = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    state.pin = null;
    rebuildLampPositions(state);
    startTask(state, 0, { silent: true });
    state.screen = 'play';
    showIntro(state);
    state.routeDirty = true;
  }
});

function update(dt) {
  state.time += dt;
  // Clock: a full day in about eighteen minutes; darkness follows the hour.
  state.timeOfDay = (state.timeOfDay + dt / 45) % 24;
  const hour = state.timeOfDay;
  state.darkness = hour < 5.5 || hour > 20 ? 0.92
    : hour < 7.5 ? 0.92 - (hour - 5.5) / 2 * 0.92
    : hour > 17.5 ? (hour - 17.5) / 2.5 * 0.92 : 0;
  const hh = Math.floor(hour), mm = Math.floor((hour - hh) * 60);
  state.clockLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    state.weatherTimer = 65 + state.rand() * 50;
    state.weather = WEATHERS[Math.floor(state.rand() * WEATHERS.length)];
  }
  state.currentDistrict = districtAtPoint(state.player.x, state.player.y);

  if (state.screen !== 'play') return;

  // The toll: the city holds its breath while a district turns.
  if (state.toll) {
    state.toll.progress += dt / 2.4;
    if (state.toll.progress >= 1) finishToll();
  } else {
    state.bellTimer -= dt;
    if (state.bellTimer <= 0) beginToll();
  }
  const frozen = state.toll !== null;
  if (!frozen) {
    if (state.player.vehicle) {
      const bumped = updateVehicle(state, state.player.vehicle, input, dt, state.progress.boost);
      if (bumped) state.audio.bump();
      const kind = state.player.vehicle.kind;
      state.audio.setEngine(state.player.vehicle.speed / kind.topSpeed, kind.id);
      state.progress.distanceMetres += Math.abs(state.player.vehicle.speed) * dt / TILE * 8;
    } else {
      updatePlayerOnFoot(dt);
      state.audio.setEngine(null);
    }
    updatePedestrians(state, dt, state.rand);
    updateTraffic(state, dt, state.rand);
    updateQuest(state, dt, input.interactHeld);
  }
  state.audio.updateMusic(dt);

  // Particles always drift, even mid-toll.
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vy += 130 * dt; p.vx *= 0.985;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  state.routeTimer -= dt;
  if (state.routeDirty || state.routeTimer <= 0) replanRoute();
  updatePrompt();

  // Camera glides after the keeper, looking a little ahead of travel.
  const lookX = state.player.x + Math.cos(state.player.facing) * 46;
  const lookY = state.player.y + Math.sin(state.player.facing) * 46;
  const ease = Math.min(1, dt * 4.2);
  state.camera.x += (lookX - state.camera.x) * ease;
  state.camera.y += (lookY - state.camera.y) * ease;
  const halfW = state.view.w / state.camera.zoom / 2;
  const halfH = state.view.h / state.camera.zoom / 2;
  state.camera.x = Math.max(Math.min(halfW, CITY_PIXELS / 2), Math.min(CITY_PIXELS - Math.min(halfW, CITY_PIXELS / 2), state.camera.x));
  state.camera.y = Math.max(Math.min(halfH, CITY_PIXELS / 2), Math.min(CITY_PIXELS - Math.min(halfH, CITY_PIXELS / 2), state.camera.y));
}

function draw() {
  drawWorld(ctx, state);
  if (state.screen === 'title') drawTitleScreen(ctx, state);
  else if (state.screen === 'map') drawAtlasMap(ctx, state);
  else if (state.screen === 'pause' || state.screen === 'help') drawPauseScreen(ctx, state);
  else drawHud(ctx, state);
}

function resize() {
  state.view.w = window.innerWidth;
  state.view.h = window.innerHeight;
  canvas.width = state.view.w;
  canvas.height = state.view.h;
}
window.addEventListener('resize', resize);
resize();

// Exposed for automated tests and curious atlas-keepers in the console.
window.__bellward = {
  state, TASKS, DISTRICTS, LANDMARKS, VEHICLE_KINDS,
  counts: () => ({
    districts: DISTRICTS.length, landmarks: LANDMARKS.length, tasks: TASKS.length,
    vehicleKinds: VEHICLE_KINDS.length, pedestrians: state.pedestrians.length,
    traffic: state.traffic.length, vehicles: state.vehicles.length,
  }),
  tollNow: () => beginToll(true),
  replanRoute,
};

if (shot && SHOT_STAGERS[shot]) {
  SHOT_STAGERS[shot](state);
  rebuildLampPositions(state);
  replanRoute();
  // Settle the clock/darkness for the staged hour, then paint twice for the screenshot.
  update(0.001);
  state.screen = shot === '3' ? 'map' : 'play';
  let painted = 0;
  const paint = () => {
    draw();
    painted++;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  const frame = (now) => {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleActions();
    update(dt);
    draw();
  };
  announce('Bellward Atlas. Press Enter to begin.');
  requestAnimationFrame(frame);
}

export { circleFree };
