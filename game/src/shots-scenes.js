// Bellward Atlas — deterministic screenshot scenes behind ?shot=1..4. Each stages real game
// state (a toll mid-turn, a tram run, the atlas map, a rainy night dialogue) and lets the
// normal renderer paint it, so screenshots are honest renders of the game's own code.

import { TILE, DISTRICTS } from './data-districts.js';
import { startTask } from './tasks-quests.js';
import { districtOrigin } from './world-city.js';

function scatterCrowd(state, cx, cy, count) {
  state.pedestrians.forEach((person, i) => {
    if (i < count) {
      const angle = i * 2.39996; // golden angle spread
      const radius = 90 + (i % 9) * 52;
      person.x = cx + Math.cos(angle) * radius;
      person.y = cy + Math.sin(angle) * radius * 0.72;
      person.target = null;
      person.wait = 99;
      person.walkPhase = i * 1.7;
    }
  });
}

function stageTraffic(state, spots) {
  spots.forEach(([tx, ty, angle], i) => {
    const car = state.traffic[i];
    if (!car) return;
    car.x = tx * TILE; car.y = ty * TILE; car.angle = angle; car.speed = 0; car.route = null; car.replan = 99;
  });
}

/**
 * Cover: the densest moment — Lanternfall Market caught mid-turn by the Great Bell, golden
 * route ribbon re-drawing to its mini-bell, keeper on foot beside the motorbike, market crowd,
 * traffic on the grand lane, Great Bell tower at the frame's edge.
 */
export function stageCoverShot(state) {
  state.screen = 'play';
  state.timeOfDay = 10.4;
  state.weather = 'clear';
  state.orientations = [0, 1, 0, 0, 0, 2, 0, 1, 0];
  state.progress.bellsRung = [4];
  state.progress.coins = 235;
  state.progress.bellKeys = 2;
  startTask(state, 1, { silent: true }); // ring the Lanternfall mini-bell
  state.toll = { district: 0, progress: 0.36 };
  state.bellTimer = 0;
  state.player.x = 27.2 * TILE;
  state.player.y = 26.4 * TILE;
  state.player.facing = -2.25;
  state.player.vehicle = null;
  const bike = state.vehicles.find((v) => v.kind.id === 'motorbike');
  bike.x = state.player.x + 52; bike.y = state.player.y + 30; bike.angle = -0.7;
  const trike = state.vehicles.find((v) => v.kind.id === 'trike');
  trike.x = state.player.x - 150; trike.y = state.player.y + 92; trike.angle = 0.4;
  scatterCrowd(state, 21 * TILE, 21 * TILE, 34);
  stageTraffic(state, [[25.5, 18, Math.PI / 2], [26.5, 33, -Math.PI / 2], [18, 25.5, 0],
    [34, 26.5, Math.PI], [25.5, 40, Math.PI / 2], [44, 25.5, 0]]);
  state.camera.x = 23.5 * TILE;
  state.camera.y = 22.5 * TILE;
  state.camera.zoom = 0.94;
  state.routeDirty = true;
  state.prompt = 'E — ring the Lanternfall mini-bell · F — ride the Bell Motorbike';
}

/** Driving: at the controls of the Grand Lane Tram, racing checkpoints past the market. */
export function stageTramShot(state) {
  state.screen = 'play';
  state.timeOfDay = 15.2;
  state.weather = 'clear';
  state.orientations = [1, 0, 0, 0, 0, 0, 2, 0, 1];
  state.progress.bellsRung = [4, 0, 1];
  state.progress.coins = 410;
  startTask(state, 20, { silent: true }); // Nine Gates Sprint
  state.quest.progressCount = 1;
  const tram = state.vehicles.find((v) => v.kind.id === 'tram');
  tram.x = 26 * TILE; tram.y = 31 * TILE; tram.angle = -Math.PI / 2; tram.speed = 285;
  tram.driver = 'player';
  state.player.vehicle = tram;
  state.player.x = tram.x; state.player.y = tram.y; state.player.facing = tram.angle;
  state.bellTimer = 37;
  scatterCrowd(state, 20 * TILE, 30 * TILE, 30);
  stageTraffic(state, [[25.5, 22, Math.PI / 2], [18, 25.5, 0], [38, 26.5, Math.PI],
    [51.5, 30, -Math.PI / 2], [25.5, 42, Math.PI / 2]]);
  state.camera.x = 27 * TILE;
  state.camera.y = 28.5 * TILE;
  state.camera.zoom = 1.0;
  state.routeDirty = true;
  state.quest.toast = 'Checkpoint 1/4 — 24s · a toll in 37s will redraw this route';
  state.quest.toastTimer = 99;
}

/** The full atlas: nine named districts, twenty-seven landmarks, route and legend. */
export function stageAtlasShot(state) {
  state.screen = 'map';
  state.timeOfDay = 11;
  state.weather = 'clear';
  state.orientations = [1, 2, 0, 3, 0, 1, 0, 2, 1];
  state.progress.bellsRung = [4, 0, 1, 2];
  state.progress.coins = 520;
  startTask(state, 5, { silent: true }); // ring the Inkwell mini-bell
  state.player.x = 40 * TILE;
  state.player.y = 44 * TILE;
  state.bellTimer = 58;
  state.routeDirty = true;
}

/** Night rain in Moonmoth Terraces: lamp glow, dialogue, mini-bell shrine, route home. */
export function stageNightShot(state) {
  state.screen = 'play';
  state.timeOfDay = 21.6;
  state.weather = 'rain';
  state.orientations = [0, 0, 1, 0, 0, 0, 1, 0, 2];
  state.progress.bellsRung = [4, 0, 1, 2, 3, 5, 6, 7];
  state.progress.coins = 760;
  state.progress.bellKeys = 3;
  startTask(state, 8, { silent: true }); // ring the Moonmoth mini-bell, the last one
  const origin = districtOrigin(8);
  state.player.x = origin.tx * TILE + 11.5 * TILE;
  state.player.y = origin.ty * TILE + 13.5 * TILE;
  state.player.facing = -0.6;
  state.player.vehicle = null;
  const glider = state.vehicles.find((v) => v.kind.id === 'glider');
  glider.x = state.player.x - 265; glider.y = state.player.y + 120; glider.angle = 0.8;
  scatterCrowd(state, state.player.x, state.player.y - 60, 26);
  stageTraffic(state, [[51.5, 64, -Math.PI / 2], [64, 51.5, 0], [52.5, 72, Math.PI / 2]]);
  state.camera.x = state.player.x + 40;
  state.camera.y = state.player.y - 70;
  state.camera.zoom = 1.02;
  state.bellTimer = 71;
  state.routeDirty = true;
  state.quest.dialogue = {
    speaker: 'Moth-keeper Sana',
    lines: ['Sana: "Eight bells rung, keeper. Ours is the last — ring it, and Moonmoth\'s lamps will finally hold still in the rain."'],
    index: 0,
  };
  state.quest.toast = '';
  state.quest.toastTimer = 0;
}

export const SHOT_STAGERS = {
  1: stageCoverShot,
  2: stageTramShot,
  3: stageAtlasShot,
  4: stageNightShot,
};

export { DISTRICTS };
