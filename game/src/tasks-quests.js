// Bellward Atlas — the quest system: a nine-bell story chain plus deliveries, checkpoint
// races, gear collecting, escorting and repairs. One task is active at a time; the golden
// ribbon always points at its current objective, and objectives in a district that just turned
// move with it, so the route visibly redraws after every toll.

import { LANDMARKS, DISTRICTS, TILE } from './data-districts.js';
import { TASKS, STORY_INTRO, STORY_ENDING } from './data-tasks.js';
import { landmarkWorld, shrineWorld, nearestTileWorld, isWalkableTile, districtOrigin } from './world-city.js';
import { moveWithCollision } from './entities-actors.js';
import { saveProgress } from './save-progress.js';

export function createQuestState(progress) {
  return {
    activeIndex: nextStoryIndex(progress),
    phase: 'go', progressCount: 0, timer: 0, escortPerson: null,
    dialogue: null, toast: '', toastTimer: 0, finished: false,
  };
}

export function nextStoryIndex(progress) {
  for (let i = 0; i < 9; i++) if (!progress.bellsRung.includes(TASKS[i].district)) return i;
  return -1;
}

export function activeTask(state) {
  return state.quest.activeIndex >= 0 ? TASKS[state.quest.activeIndex] : null;
}

/** World position + label of the current objective, for the route ribbon and HUD. */
export function currentObjective(state) {
  const task = activeTask(state);
  if (!task) return null;
  const q = state.quest;
  switch (task.kind) {
    case 'ring': {
      const p = shrineWorld(state.city, task.district, state.orientations);
      return { ...p, label: `${DISTRICTS[task.district].name} mini-bell`, icon: '🔔' };
    }
    case 'deliver': {
      const lm = LANDMARKS[q.phase === 'pickup' ? task.from : task.to];
      return { ...landmarkWorld(lm, state.orientations), label: lm.name, icon: lm.icon };
    }
    case 'race': {
      const lm = LANDMARKS[task.stops[Math.min(q.progressCount, task.stops.length - 1)]];
      return { ...landmarkWorld(lm, state.orientations), label: `Checkpoint ${q.progressCount + 1}/${task.stops.length}: ${lm.name}`, icon: '🏁' };
    }
    case 'collect': {
      const gear = state.gears.find((g) => !g.taken);
      if (gear) return { x: gear.x, y: gear.y, label: `Loose gear (${q.progressCount}/${task.count})`, icon: '⚙' };
      return null;
    }
    case 'escort': {
      const lm = LANDMARKS[q.phase === 'meet' ? task.from : task.to];
      return { ...landmarkWorld(lm, state.orientations), label: lm.name, icon: lm.icon };
    }
    case 'repair': {
      const marker = state.markers.find((m) => !m.done);
      if (marker) return { x: marker.x, y: marker.y, label: `Broken ${task.what} (${q.progressCount}/3)`, icon: '🔧' };
      return null;
    }
    default: return null;
  }
}

/** Begin a task: spawn its gears/markers/escort and show the giver's dialogue. */
export function startTask(state, index, { silent = false } = {}) {
  const task = TASKS[index];
  const q = state.quest;
  q.activeIndex = index;
  q.progressCount = 0;
  q.timer = 0;
  q.phase = task.kind === 'deliver' ? 'pickup' : task.kind === 'escort' ? 'meet' : 'go';
  state.gears = [];
  state.markers = [];
  if (q.escortPerson) { q.escortPerson.escort = false; q.escortPerson = null; }
  if (task.kind === 'collect') {
    const origin = districtOrigin(task.district);
    for (let i = 0; i < task.count; i++) {
      const want = {
        x: origin.tx * TILE + (3 + state.rand() * 18) * TILE,
        y: origin.ty * TILE + (3 + state.rand() * 18) * TILE,
      };
      const spot = nearestTileWorld(state.city, state.orientations, want.x, want.y, isWalkableTile);
      state.gears.push({ x: spot.x, y: spot.y, taken: false, spin: state.rand() * 6 });
    }
  }
  if (task.kind === 'repair') {
    const origin = districtOrigin(task.district);
    for (let i = 0; i < 3; i++) {
      const want = {
        x: origin.tx * TILE + (3 + state.rand() * 18) * TILE,
        y: origin.ty * TILE + (3 + state.rand() * 18) * TILE,
      };
      const spot = nearestTileWorld(state.city, state.orientations, want.x, want.y, isWalkableTile);
      state.markers.push({ x: spot.x, y: spot.y, done: false, hold: 0 });
    }
  }
  if (!silent) {
    const lines = task.story
      ? [`${task.giver}: "${task.line}"`, `${task.title}. ${task.brief}`]
      : [`${task.giver}: "${task.title} — ${task.brief}"`, `Reward: ${task.reward} coins.`];
    q.dialogue = { speaker: task.giver, lines, index: 0 };
  }
  state.routeDirty = true;
}

export function showIntro(state) {
  state.quest.dialogue = { speaker: 'Bellkeeper Odo', lines: STORY_INTRO, index: 0 };
}

function toast(state, message) {
  state.quest.toast = message;
  state.quest.toastTimer = 4.5;
}

export function completeTask(state) {
  const task = activeTask(state);
  const progress = state.progress;
  if (!task) return;
  progress.coins += task.reward;
  if (!progress.tasksDone.includes(state.quest.activeIndex)) progress.tasksDone.push(state.quest.activeIndex);
  if (task.kind === 'ring' && !progress.bellsRung.includes(task.district)) {
    progress.bellsRung.push(task.district);
  }
  if (task.reward >= 90) progress.bellKeys += 1;
  state.audio.taskDone();
  state.burst(state.player.x, state.player.y, '#f2d06b', 42);
  toast(state, `✓ ${task.title} — +${task.reward} coins${task.reward >= 90 ? ' and a bell-key' : ''}`);
  state.gears = [];
  state.markers = [];
  if (state.quest.escortPerson) { state.quest.escortPerson.escort = false; state.quest.escortPerson = null; }
  const storyNext = nextStoryIndex(progress);
  if (storyNext === -1 && !state.quest.finished) {
    state.quest.finished = true;
    state.quest.activeIndex = -1;
    state.quest.dialogue = { speaker: 'The Great Bell', lines: STORY_ENDING, index: 0 };
    state.audio.greatBell();
  } else {
    startTask(state, storyNext, { silent: !task.story });
    if (task.story && storyNext >= 0) {
      // startTask already queued the next giver's dialogue.
    }
  }
  saveProgress(progress);
  state.routeDirty = true;
}

/** E-key interaction near the objective / landmarks / citizens. Returns true if handled. */
export function interactQuest(state) {
  const q = state.quest;
  if (q.dialogue) {
    q.dialogue.index++;
    if (q.dialogue.index >= q.dialogue.lines.length) q.dialogue = null;
    state.audio.uiTick();
    return true;
  }
  const task = activeTask(state);
  const objective = currentObjective(state);
  const nearObjective = objective &&
    Math.hypot(objective.x - state.player.x, objective.y - state.player.y) < 58;
  if (task && nearObjective) {
    if (task.kind === 'ring') {
      state.audio.miniBell(0.8 + task.district * 0.06);
      state.burst(objective.x, objective.y, DISTRICTS[task.district].accent, 70);
      completeTask(state);
      return true;
    }
    if (task.kind === 'deliver' && q.phase === 'pickup') {
      q.phase = 'dropoff';
      state.audio.pickup();
      toast(state, `Picked up the ${task.cargo}. Now to ${LANDMARKS[task.to].name}.`);
      state.routeDirty = true;
      return true;
    }
    if (task.kind === 'deliver' && q.phase === 'dropoff') { completeTask(state); return true; }
    if (task.kind === 'escort' && q.phase === 'meet') {
      const person = state.pedestrians.find((p) => !p.escort);
      if (person) {
        person.x = objective.x + 26; person.y = objective.y + 10;
        person.name = task.who.split(' ').pop();
        person.escort = true;
        q.escortPerson = person;
      }
      q.phase = 'lead';
      toast(state, `${task.who} is following you. Lead them to ${LANDMARKS[task.to].name}.`);
      state.routeDirty = true;
      return true;
    }
  }
  // Side tasks: standing at a landmark whose giver has work offers that task.
  const nearLandmark = LANDMARKS.findIndex((lm) => {
    const p = landmarkWorld(lm, state.orientations);
    return Math.hypot(p.x - state.player.x, p.y - state.player.y) < 58;
  });
  if (nearLandmark >= 0) {
    const offer = TASKS.findIndex((t, i) => !t.story && !state.progress.tasksDone.includes(i) &&
      i !== q.activeIndex && (t.from === nearLandmark || t.to === nearLandmark ||
        (t.stops && t.stops[0] === nearLandmark) ||
        (t.district !== undefined && LANDMARKS[nearLandmark].district === t.district)));
    if (offer >= 0) { startTask(state, offer); return true; }
    const lm = LANDMARKS[nearLandmark];
    q.dialogue = { speaker: lm.name, lines: [`${lm.icon} ${lm.name} — ${lm.blurb}`], index: 0 };
    return true;
  }
  // Talking to the nearest citizen.
  let nearest = null, best = 64;
  for (const person of state.pedestrians) {
    const d = Math.hypot(person.x - state.player.x, person.y - state.player.y);
    if (d < best) { best = d; nearest = person; }
  }
  if (nearest) {
    const line = state.citizenLines[Math.floor(state.rand() * state.citizenLines.length)];
    q.dialogue = { speaker: nearest.name, lines: [`${nearest.name}: "${line}"`], index: 0 };
    return true;
  }
  return false;
}

/** Per-frame quest progress: checkpoints, gears, escort following, repair holds, timers. */
export function updateQuest(state, dt, interactHeld) {
  const q = state.quest;
  const task = activeTask(state);
  if (q.toastTimer > 0) q.toastTimer -= dt;
  if (!task) return;
  q.timer += dt;
  const objective = currentObjective(state);
  if (task.kind === 'race' && objective) {
    if (Math.hypot(objective.x - state.player.x, objective.y - state.player.y) < 62) {
      q.progressCount++;
      state.audio.checkpoint();
      state.burst(objective.x, objective.y, '#7ee8a2', 30);
      if (q.progressCount >= task.stops.length) completeTask(state);
      else {
        toast(state, `Checkpoint ${q.progressCount}/${task.stops.length} — ${Math.round(q.timer)}s`);
        state.routeDirty = true;
      }
    }
  }
  if (task.kind === 'collect') {
    for (const gear of state.gears) {
      if (!gear.taken && Math.hypot(gear.x - state.player.x, gear.y - state.player.y) < 34) {
        gear.taken = true;
        q.progressCount++;
        state.audio.pickup();
        state.burst(gear.x, gear.y, '#e8b93d', 16);
        if (q.progressCount >= task.count) completeTask(state);
        else state.routeDirty = true;
      }
    }
  }
  if (task.kind === 'repair') {
    for (const marker of state.markers) {
      if (marker.done) continue;
      const near = Math.hypot(marker.x - state.player.x, marker.y - state.player.y) < 52;
      if (near && interactHeld && !state.player.vehicle) {
        marker.hold += dt;
        if (marker.hold >= 1.4) {
          marker.done = true;
          q.progressCount++;
          state.audio.coin();
          state.burst(marker.x, marker.y, '#7ee8a2', 24);
          if (q.progressCount >= 3) completeTask(state);
          else state.routeDirty = true;
        }
      } else marker.hold = Math.max(0, marker.hold - dt * 2);
    }
  }
  if (task.kind === 'escort' && q.phase === 'lead' && q.escortPerson) {
    const person = q.escortPerson;
    const dx = state.player.x - person.x, dy = state.player.y - person.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 54) {
      const speed = Math.min(300, 90 + dist * 0.9);
      moveWithCollision(state.city, state.orientations, person,
        dx / dist * speed * dt, dy / dist * speed * dt, 'foot');
      person.facing = Math.atan2(dy, dx);
      person.walkPhase += dt * 10;
    }
    if (objective && Math.hypot(objective.x - person.x, objective.y - person.y) < 70 &&
        Math.hypot(objective.x - state.player.x, objective.y - state.player.y) < 90) {
      completeTask(state);
    }
  }
}
