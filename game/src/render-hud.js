// Bellward Atlas — heads-up display and screens: quest tracker, bell countdown, minimap,
// health/stamina, dialogue panel, toll banner, the full atlas map (nine districts, twenty-seven
// landmarks, your route), title, help and pause. Everything is drawn on the game canvas so
// screenshots show the real interface.

import { DISTRICTS, LANDMARKS, TILE, CITY_PIXELS, BELL_PERIOD } from './data-districts.js';
import { HELP_LINES } from './data-tasks.js';
import { UPGRADES } from './save-progress.js';
import { districtOrigin, landmarkWorld, shrineWorld, rotatePoint } from './world-city.js';
import { activeTask, currentObjective } from './tasks-quests.js';
import { routeLengthMetres } from './pathfinding-route.js';
import { roundRect } from './render-world.js';

const INK = '#2c2118';
const PAPER = 'rgba(250,242,222,0.94)';
const GOLD = '#c9931d';

function panel(ctx, x, y, w, h, fill = PAPER) {
  ctx.save();
  ctx.fillStyle = 'rgba(30,20,10,0.3)';
  roundRect(ctx, x + 3, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(140,105,50,0.65)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 12); ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = test;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

export function drawHud(ctx, state) {
  const { view } = state;
  drawQuestTracker(ctx, state);
  drawMinimap(ctx, state, view.w - 226, 14, 212);
  drawStatusBars(ctx, state);
  drawBellBanner(ctx, state);
  if (state.quest.toastTimer > 0 && state.quest.toast) drawToast(ctx, state);
  if (state.quest.dialogue) drawDialogue(ctx, state);
  drawInteractPrompt(ctx, state);
}

function drawQuestTracker(ctx, state) {
  const task = activeTask(state);
  const objective = currentObjective(state);
  panel(ctx, 14, 14, 352, task ? 132 : 92);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('🔔 BELLWARD ATLAS', 28, 42);
  ctx.font = 'italic 13px Georgia, serif';
  ctx.fillStyle = '#7a5f38';
  const districtName = state.currentDistrict >= 0
    ? DISTRICTS[state.currentDistrict].name : 'The Grand Lanes';
  ctx.fillText(`${districtName} · ${state.clockLabel} · ${state.weather}`, 28, 62);
  if (task) {
    ctx.fillStyle = INK;
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(`${task.story ? '★ ' : ''}${task.title}`, 28, 86);
    ctx.font = '13.5px Georgia, serif';
    ctx.fillStyle = '#57432c';
    const dist = objective
      ? `${objective.icon} ${objective.label} · route ${routeLengthMetres(state.route)} m`
      : task.brief;
    wrapText(ctx, dist, 28, 106, 326, 17);
    ctx.font = 'bold 12.5px Georgia, serif';
    ctx.fillStyle = GOLD;
    const bells = state.progress.bellsRung.length;
    ctx.fillText(`Mini-bells rung ${bells}/9 · tasks done ${state.progress.tasksDone.length}/36`, 28, 136);
  } else {
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = '#57432c';
    wrapText(ctx, 'The city holds still. Wander, finish side tasks at landmarks, or press P to start a new atlas.', 28, 88, 326, 18);
  }
  ctx.restore();
}

/** Minimap: nine district blocks in their colours, route, landmarks, keeper arrow. */
export function drawMinimap(ctx, state, x, y, size) {
  panel(ctx, x - 6, y - 6, size + 12, size + 52);
  const scale = size / CITY_PIXELS;
  ctx.save();
  ctx.beginPath();
  roundRect(ctx, x, y, size, size, 8);
  ctx.clip();
  ctx.fillStyle = '#6b6257';
  ctx.fillRect(x, y, size, size);
  for (let i = 0; i < 9; i++) {
    const origin = districtOrigin(i);
    ctx.fillStyle = DISTRICTS[i].ground;
    ctx.fillRect(x + origin.tx * TILE * scale, y + origin.ty * TILE * scale, 24 * TILE * scale, 24 * TILE * scale);
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = DISTRICTS[i].accent;
    ctx.fillRect(x + origin.tx * TILE * scale, y + origin.ty * TILE * scale, 24 * TILE * scale, 24 * TILE * scale);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = DISTRICTS[i].accent;
    ctx.lineWidth = state.toll && state.toll.district === i ? 3.5 : 1.6;
    ctx.strokeRect(x + origin.tx * TILE * scale, y + origin.ty * TILE * scale, 24 * TILE * scale, 24 * TILE * scale);
    // Clock-gate tick shows which side the shortcut arch currently faces.
    const gate = clockGateWorld(state, i);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(x + gate.x * scale - 2.5, y + gate.y * scale - 2.5, 5, 5);
    const shrine = shrineWorld(state.city, i, state.orientations);
    ctx.fillStyle = state.progress.bellsRung.includes(i) ? '#7ee8a2' : '#fff3c0';
    ctx.beginPath(); ctx.arc(x + shrine.x * scale, y + shrine.y * scale, 3, 0, 7); ctx.fill();
  }
  for (const lm of LANDMARKS) {
    const p = landmarkWorld(lm, state.orientations);
    ctx.fillStyle = 'rgba(44,33,24,0.75)';
    ctx.beginPath(); ctx.arc(x + p.x * scale, y + p.y * scale, 1.8, 0, 7); ctx.fill();
  }
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = '#ffc93d';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x + state.route[0].x * scale, y + state.route[0].y * scale);
    for (const p of state.route) ctx.lineTo(x + p.x * scale, y + p.y * scale);
    ctx.stroke();
  }
  // Keeper arrow.
  const px = x + state.player.x * scale, py = y + state.player.y * scale;
  ctx.translate(px, py);
  ctx.rotate(state.player.facing);
  ctx.fillStyle = '#b83a5e';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, 0); ctx.lineTo(-5.5, -5); ctx.lineTo(-5.5, 5);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  // Bell countdown + purse under the minimap.
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = 'bold 14.5px Georgia, serif';
  const secs = Math.max(0, Math.ceil(state.bellTimer));
  ctx.fillText(state.toll ? '🔔 THE BELL TOLLS…' : `🔔 Next toll in ${secs}s`, x + 2, y + size + 24);
  ctx.font = 'bold 13.5px Georgia, serif';
  ctx.fillStyle = '#57432c';
  ctx.fillText(`🪙 ${state.progress.coins}   🗝 ${state.progress.bellKeys} (Q)   M = atlas`, x + 2, y + size + 43);
  ctx.restore();
}

function clockGateWorld(state, index) {
  const def = DISTRICTS[index];
  const origin = districtOrigin(index);
  const cg = def.clockGate;
  const local = cg.side === 'N' ? { x: (cg.at + 1) * TILE, y: TILE / 2 }
    : cg.side === 'S' ? { x: (cg.at + 1) * TILE, y: 23.5 * TILE }
    : cg.side === 'W' ? { x: TILE / 2, y: (cg.at + 1) * TILE }
    : { x: 23.5 * TILE, y: (cg.at + 1) * TILE };
  const p = rotatePoint(local.x, local.y, state.orientations[index]);
  return { x: origin.tx * TILE + p.x, y: origin.ty * TILE + p.y };
}

function drawStatusBars(ctx, state) {
  const { view, player } = state;
  const x = 14, y = view.h - 96;
  panel(ctx, x, y, 300, 82);
  ctx.save();
  const bar = (label, value, colour, yy) => {
    ctx.fillStyle = INK;
    ctx.font = 'bold 12.5px Georgia, serif';
    ctx.fillText(label, x + 14, yy + 4);
    ctx.fillStyle = 'rgba(90,70,40,0.25)';
    roundRect(ctx, x + 86, yy - 8, 196, 13, 6); ctx.fill();
    ctx.fillStyle = colour;
    roundRect(ctx, x + 86, yy - 8, Math.max(4, 196 * value / 100), 13, 6); ctx.fill();
  };
  bar('❤ Health', player.health, '#c23b4e', y + 24);
  bar('⚡ Stamina', player.stamina, '#2fa88c', y + 46);
  ctx.fillStyle = '#57432c';
  ctx.font = '12.5px Georgia, serif';
  const vehicleLine = player.vehicle
    ? `${player.vehicle.kind.icon} ${player.vehicle.kind.name} · ${Math.abs(Math.round(player.vehicle.speed * 0.36))} km/h · F to step out`
    : 'WASD walk · Shift sprint · E interact · F drive · H help';
  ctx.fillText(vehicleLine, x + 14, y + 70);
  ctx.restore();
  // Shop hints bottom-right.
  const shopX = view.w - 330, shopY = view.h - 96;
  panel(ctx, shopX, shopY, 316, 82);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.fillText('Atlas Exchange — press 1 / 2 / 3 to buy', shopX + 14, shopY + 22);
  ctx.font = '12.5px Georgia, serif';
  ctx.fillStyle = '#57432c';
  UPGRADES.forEach((upgrade, i) => {
    const owned = upgrade.id === 'bellkey' ? state.progress.bellKeys : state.progress[upgrade.id];
    ctx.fillText(`${i + 1}. ${upgrade.icon} ${upgrade.name} — ${upgrade.cost}🪙 (have ${owned})`,
      shopX + 14, shopY + 42 + i * 17);
  });
  ctx.restore();
}

function drawBellBanner(ctx, state) {
  if (!state.toll) return;
  const { view } = state;
  const name = DISTRICTS[state.toll.district].name;
  ctx.save();
  ctx.globalAlpha = Math.min(1, state.toll.progress * 4, (1 - state.toll.progress) * 4 + 0.25);
  panel(ctx, view.w / 2 - 308, 14, 616, 60, 'rgba(44,33,24,0.92)');
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 20.5px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`🔔 THE GREAT BELL TOLLS — ${name.toUpperCase()} TURNS`, view.w / 2, 41);
  ctx.font = 'italic 14px Georgia, serif';
  ctx.fillStyle = '#f6ead0';
  ctx.fillText('Streets reconnect. Gates move. Your golden route redraws itself.', view.w / 2, 63);
  ctx.restore();
}

function drawToast(ctx, state) {
  const { view } = state;
  ctx.save();
  ctx.font = 'bold 16px Georgia, serif';
  const w = ctx.measureText(state.quest.toast).width + 44;
  panel(ctx, view.w / 2 - w / 2, view.h - 158, w, 42, 'rgba(44,33,24,0.92)');
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(state.quest.toast, view.w / 2, view.h - 131);
  ctx.restore();
}

function drawDialogue(ctx, state) {
  const { view } = state;
  const dialogue = state.quest.dialogue;
  const w = Math.min(860, view.w - 80);
  const x = view.w / 2 - w / 2, y = view.h - 252;
  panel(ctx, x, y, w, 92);
  ctx.save();
  ctx.fillStyle = GOLD;
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(dialogue.speaker.toUpperCase(), x + 22, y + 28);
  ctx.fillStyle = INK;
  ctx.font = '16.5px Georgia, serif';
  wrapText(ctx, dialogue.lines[dialogue.index], x + 22, y + 54, w - 44, 21);
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillStyle = '#7a5f38';
  ctx.textAlign = 'right';
  ctx.fillText(`E / click ▸  (${dialogue.index + 1}/${dialogue.lines.length})`, x + w - 18, y + 80);
  ctx.restore();
}

function drawInteractPrompt(ctx, state) {
  if (state.quest.dialogue || !state.prompt) return;
  const { view } = state;
  ctx.save();
  ctx.font = 'bold 15px Georgia, serif';
  const w = ctx.measureText(state.prompt).width + 40;
  const lift = state.quest.toastTimer > 0 && state.quest.toast ? 54 : 0;
  panel(ctx, view.w / 2 - w / 2, view.h - 150 - lift, w, 40, 'rgba(44,33,24,0.9)');
  ctx.fillStyle = '#f6ead0';
  ctx.textAlign = 'center';
  ctx.fillText(state.prompt, view.w / 2, view.h - 124 - lift);
  ctx.restore();
}

/** Full atlas map: every district named, every landmark labelled, route and legend. */
export function drawAtlasMap(ctx, state) {
  const { view } = state;
  ctx.fillStyle = 'rgba(24,18,12,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  const size = Math.min(view.h - 130, view.w - 430);
  const x = 36, y = 64;
  panel(ctx, x - 14, y - 44, size + 28, size + 84);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = 'bold 19.5px Georgia, serif';
  ctx.fillText('🗺 THE BELLWARD ATLAS — 9 districts, 27 landmarks', x, y - 14);
  const scale = size / CITY_PIXELS;
  ctx.fillStyle = '#6b6257';
  ctx.fillRect(x, y, size, size);
  for (let i = 0; i < 9; i++) {
    const origin = districtOrigin(i);
    const dx = x + origin.tx * TILE * scale, dy = y + origin.ty * TILE * scale;
    const ds = 24 * TILE * scale;
    ctx.fillStyle = DISTRICTS[i].ground;
    ctx.fillRect(dx, dy, ds, ds);
    ctx.strokeStyle = DISTRICTS[i].accent;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(dx, dy, ds, ds);
    ctx.fillStyle = 'rgba(44,33,24,0.88)';
    ctx.font = 'bold 14.5px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(DISTRICTS[i].name, dx + ds / 2, dy + 20);
    ctx.font = 'italic 11px Georgia, serif';
    ctx.fillStyle = 'rgba(87,67,44,0.9)';
    ctx.fillText(DISTRICTS[i].motto, dx + ds / 2, dy + ds - 10);
    const shrine = shrineWorld(state.city, i, state.orientations);
    ctx.font = '15px sans-serif';
    ctx.fillText(state.progress.bellsRung.includes(i) ? '✅🔔' : '🔔',
      x + shrine.x * scale, y + shrine.y * scale + 5);
  }
  // Canal strokes so water routes read on the atlas.
  ctx.strokeStyle = 'rgba(46,127,168,0.85)';
  ctx.lineWidth = 5;
  for (const i of [1, 6]) {
    const def = DISTRICTS[i];
    const origin = districtOrigin(i);
    ctx.beginPath();
    for (let t = 1; t < 23; t++) {
      const local = def.canal.axis === 'h'
        ? { x: (t + 0.5) * TILE, y: (def.canal.at + 1) * TILE }
        : { x: (def.canal.at + 1) * TILE, y: (t + 0.5) * TILE };
      const p = rotatePoint(local.x, local.y, state.orientations[i]);
      const sx = x + (origin.tx * TILE + p.x) * scale;
      const sy = y + (origin.ty * TILE + p.y) * scale;
      if (t === 1) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
  }
  if (state.route && state.route.length > 1) {
    ctx.strokeStyle = '#ffc93d';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x + state.route[0].x * scale, y + state.route[0].y * scale);
    for (const p of state.route) ctx.lineTo(x + p.x * scale, y + p.y * scale);
    ctx.stroke();
  }
  ctx.textAlign = 'left';
  for (const lm of LANDMARKS) {
    const p = landmarkWorld(lm, state.orientations);
    const sx = x + p.x * scale, sy = y + p.y * scale;
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(sx, sy, 8.5, 0, 7); ctx.fill();
    ctx.strokeStyle = DISTRICTS[lm.district].accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sy, 8.5, 0, 7); ctx.stroke();
    ctx.font = '10.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lm.icon, sx, sy + 3.5);
    ctx.font = 'bold 10px Georgia, serif';
    ctx.fillStyle = INK;
    ctx.fillText(lm.name, sx, sy - 12);
  }
  const px = x + state.player.x * scale, py = y + state.player.y * scale;
  ctx.fillStyle = '#b83a5e';
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(px, py, 7, 0, 7); ctx.fill(); ctx.stroke();
  ctx.font = 'bold 11px Georgia, serif';
  ctx.fillStyle = '#b83a5e';
  ctx.fillText('YOU', px, py - 12);
  ctx.restore();

  // Legend / task column.
  const lx = x + size + 44;
  panel(ctx, lx, y - 44, view.w - lx - 28, size + 84);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = 'bold 19px Georgia, serif';
  ctx.fillText('How the city turns', lx + 20, y - 12);
  ctx.font = '14.5px Georgia, serif';
  ctx.fillStyle = '#57432c';
  let yy = y + 16;
  const lines = [
    `🔔 The Great Bell tolls every ${BELL_PERIOD} seconds. One district rotates 90°: its canal, park, market, shrine and clock gate move to new sides.`,
    '🧭 The golden ribbon is your live route (A* over every street). It redraws itself the moment a district turns.',
    '🗝 Spend a bell-key (Q) to toll early when a route looks cruel.',
    '🚋 Trams run the grand lanes, ⛵ boats the canals, 🪂 the glider crosses roofs.',
    '★ Ring all 9 mini-bells to still the city. 36 tasks in all.',
    '',
    'Click anywhere on this atlas to set a custom route pin.',
    'Press M to return to the streets.',
  ];
  for (const line of lines) yy = wrapText(ctx, line, lx + 20, yy, view.w - lx - 68, 20) + 12;
  const task = activeTask(state);
  if (task) {
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillStyle = INK;
    yy += 10;
    yy = wrapText(ctx, `Current task: ${task.title}`, lx + 20, yy, view.w - lx - 68, 21) + 24;
    ctx.font = '14px Georgia, serif';
    ctx.fillStyle = '#57432c';
    yy = wrapText(ctx, task.brief, lx + 20, yy, view.w - lx - 68, 19) + 30;
  }
  // District bell checklist fills the legend column and tracks the story at a glance.
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('Mini-bells', lx + 20, yy);
  yy += 24;
  ctx.font = '13.5px Georgia, serif';
  DISTRICTS.forEach((district, i) => {
    const rung = state.progress.bellsRung.includes(i);
    ctx.fillStyle = rung ? '#2e7d46' : '#57432c';
    ctx.fillText(`${rung ? '✅' : '🔔'} ${district.name}`, lx + 20, yy);
    yy += 19;
  });
  yy += 12;
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillStyle = INK;
  ctx.fillText('Ways to travel', lx + 20, yy);
  yy += 24;
  ctx.font = '13.5px Georgia, serif';
  ctx.fillStyle = '#57432c';
  for (const line of ['🛺 Pedal Trike · 🏍 Bell Motorbike · 🛒 Market Cart',
    '🚋 Grand Lane Tram (rails) · ⛵ Canal Boat (water)',
    '🪂 Bell Glider (over roofs) · 🚶 on foot, anywhere']) {
    ctx.fillText(line, lx + 20, yy);
    yy += 19;
  }
  ctx.restore();
  state.atlasRect = { x, y, size, scale };
}

export function drawTitleScreen(ctx, state) {
  const { view } = state;
  ctx.fillStyle = 'rgba(24,18,12,0.45)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = Math.min(820, view.w - 60);
  const x = view.w / 2 - w / 2, y = view.h / 2 - 265;
  panel(ctx, x, y, w, 530);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = 'bold 58px Georgia, serif';
  ctx.fillText('🔔 BELLWARD ATLAS', view.w / 2, y + 84);
  ctx.font = 'italic 21px Georgia, serif';
  ctx.fillStyle = '#7a5f38';
  ctx.fillText('Every bell toll rotates a district — and redraws your route.', view.w / 2, y + 122);
  ctx.font = '16.5px Georgia, serif';
  ctx.fillStyle = '#57432c';
  ctx.textAlign = 'left';
  wrapText(ctx,
    'Nine clockwork districts. Twenty-seven landmarks. Thirty-six tasks. Six ways to travel, ' +
    'from pedal trike to bell glider. Ring every mini-bell and still the turning city.',
    x + 90, y + 162, w - 180, 24);
  ctx.textAlign = 'left';
  ctx.font = '15px Georgia, serif';
  HELP_LINES.slice(0, 6).forEach(([key, what], i) => {
    const colX = x + 80 + (i % 2) * (w / 2 - 40);
    const rowY = y + 248 + Math.floor(i / 2) * 34;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15px Georgia, serif';
    ctx.fillText(key, colX, rowY);
    ctx.fillStyle = '#57432c';
    ctx.font = '15px Georgia, serif';
    ctx.fillText(what, colX + 118, rowY);
  });
  ctx.textAlign = 'center';
  const pulse = 0.75 + Math.sin(state.time * 3.4) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#b83a5e';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(state.progress.tasksDone.length > 0
    ? 'Press Enter or click to continue your atlas'
    : 'Press Enter or click to begin', view.w / 2, y + 442);
  ctx.globalAlpha = 1;
  ctx.font = '13.5px Georgia, serif';
  ctx.fillStyle = '#7a5f38';
  ctx.fillText('Progress saves automatically · sound starts on your first click · N toggles music', view.w / 2, y + 478);
  ctx.restore();
}

export function drawPauseScreen(ctx, state) {
  const { view } = state;
  ctx.fillStyle = 'rgba(24,18,12,0.62)';
  ctx.fillRect(0, 0, view.w, view.h);
  const w = 640, x = view.w / 2 - w / 2, y = view.h / 2 - 250;
  panel(ctx, x, y, w, 500);
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.screen === 'help' ? '📖 Atlas-Keeper’s Handbook' : '⏸ Paused — the bell waits', view.w / 2, y + 56);
  ctx.textAlign = 'left';
  HELP_LINES.forEach(([key, what], i) => {
    const rowY = y + 104 + i * 30;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 15.5px Georgia, serif';
    ctx.fillText(key, x + 70, rowY);
    ctx.fillStyle = '#57432c';
    ctx.font = '15.5px Georgia, serif';
    ctx.fillText(what, x + 230, rowY);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#57432c';
  ctx.font = '14.5px Georgia, serif';
  ctx.fillText(`Coins ${state.progress.coins} · bells ${state.progress.bellsRung.length}/9 · tasks ${state.progress.tasksDone.length}/36 · tolls survived ${state.progress.tolls}`,
    view.w / 2, y + 428);
  ctx.fillStyle = '#b83a5e';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('P / Esc to resume · R to start a fresh atlas (erases save)', view.w / 2, y + 462);
  ctx.restore();
}
