// Bellward Atlas — rendering. Each district is pre-rendered once to its own canvas (roofs,
// signs, stalls, canal water, plaza patterns), then drawn rotated by its current orientation,
// so a toll visibly turns a whole neighbourhood. Dynamic layers on top: the golden route
// ribbon, citizens, traffic, vehicles, particles, weather, and day/night light.

import { TILE, CITY_PIXELS, DISTRICTS, LANDMARKS } from './data-districts.js';
import { T_WALL, T_ROAD, T_PAVE, T_PLAZA, T_WATER, T_GRASS, T_BRIDGE, T_SHRINE, T_TOWER,
  districtOrigin, landmarkWorld, mulberry32 } from './world-city.js';

const DISTRICT_PX = 24 * TILE;

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round((n >> 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((n & 255) * factor)));
  return `rgb(${r},${g},${b})`;
}

/** Pre-render one district at orientation 0; rotation happens when it is drawn. */
export function prerenderDistrict(district) {
  const canvas = document.createElement('canvas');
  canvas.width = DISTRICT_PX;
  canvas.height = DISTRICT_PX;
  const ctx = canvas.getContext('2d');
  const def = district.def;
  const rand = mulberry32(0xca11 + district.index * 31);
  ctx.fillStyle = def.ground;
  ctx.fillRect(0, 0, DISTRICT_PX, DISTRICT_PX);

  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const t = district.tiles[y * 24 + x];
    const px = x * TILE, py = y * TILE;
    if (t === T_ROAD) {
      ctx.fillStyle = def.road;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(255,255,255,0.05)';
      for (let i = 0; i < 3; i++) ctx.fillRect(px + rand() * 28, py + rand() * 28, 3, 2);
    } else if (t === T_PAVE) {
      ctx.fillStyle = def.pavement;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(90,70,40,0.18)';
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    } else if (t === T_PLAZA) {
      ctx.fillStyle = (x + y) % 2 ? shade(def.pavement, 1.04) : shade(def.pavement, 0.94);
      ctx.fillRect(px, py, TILE, TILE);
      if ((x + y) % 4 === 0) {
        ctx.fillStyle = def.accent;
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(px + 16, py + 16, 4, 0, 7); ctx.fill();
        ctx.globalAlpha = 1;
      }
    } else if (t === T_GRASS) {
      ctx.fillStyle = shade('#7fae5c', 0.92 + rand() * 0.16);
      ctx.fillRect(px, py, TILE, TILE);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = rand() < 0.2 ? '#f2d06b' : 'rgba(40,90,40,0.35)';
        ctx.fillRect(px + rand() * 29, py + rand() * 29, 2.4, 2.4);
      }
    } else if (t === T_WATER) {
      const grad = ctx.createLinearGradient(px, py, px + TILE, py + TILE);
      grad.addColorStop(0, '#2e7fa8'); grad.addColorStop(1, '#3fa7c4');
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 2; i++) {
        const wy = py + 8 + i * 15 + rand() * 5;
        ctx.beginPath();
        ctx.moveTo(px + 3, wy);
        ctx.quadraticCurveTo(px + 16, wy - 4, px + 29, wy);
        ctx.stroke();
      }
    } else if (t === T_BRIDGE) {
      ctx.fillStyle = '#9a7648';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(70,45,20,0.55)';
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(px, py + i * 8); ctx.lineTo(px + TILE, py + i * 8); ctx.stroke();
      }
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(px, py, TILE, 4); ctx.fillRect(px, py + TILE - 4, TILE, 4);
    } else if (t === T_WALL) {
      ctx.fillStyle = '#8d8578';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#a39a8a';
      ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = '#7d7568';
      ctx.fillRect(px + 4, py + 4, 10, 10); ctx.fillRect(px + 18, py + 18, 10, 10);
    }
  }

  // Road centre dashes along avenues and ring road.
  ctx.fillStyle = 'rgba(246,232,190,0.75)';
  for (let i = 2; i < 22; i++) {
    if (i % 2 === 0) {
      ctx.fillRect(11.5 * TILE - 2, i * TILE + 8, 4, 16);
      ctx.fillRect(i * TILE + 8, 11.5 * TILE - 2, 16, 4);
      ctx.fillRect(2.5 * TILE - 2, i * TILE + 8, 4, 16);
      ctx.fillRect(20.5 * TILE - 2, i * TILE + 8, 4, 16);
      ctx.fillRect(i * TILE + 8, 2.5 * TILE - 2, 16, 4);
      ctx.fillRect(i * TILE + 8, 20.5 * TILE - 2, 16, 4);
    }
  }

  drawBuildings(ctx, district);
  drawProps(ctx, district);
  drawShrineAndTower(ctx, district, def);

  // District name carved along the south wall, rotating with the district.
  ctx.save();
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,30,18,0.85)';
  ctx.fillText(def.name.toUpperCase(), DISTRICT_PX / 2, DISTRICT_PX - 10);
  ctx.restore();
  return canvas;
}

function drawBuildings(ctx, district) {
  for (const b of district.buildings) {
    const px = b.x * TILE, py = b.y * TILE, w = b.w * TILE, h = b.h * TILE;
    const rand = mulberry32(b.seed);
    ctx.fillStyle = 'rgba(30,20,10,0.28)';
    ctx.fillRect(px + 6, py + 8, w, h); // drop shadow
    ctx.fillStyle = b.wall;
    ctx.fillRect(px, py, w, h);
    // Roof: inset slab with ridge lines and a chimney, tinted per building.
    ctx.fillStyle = b.roof;
    ctx.fillRect(px + 5, py + 5, w - 10, h - 10);
    ctx.fillStyle = shade(b.roof, 1.14);
    if (w >= h) ctx.fillRect(px + 5, py + 5, w - 10, (h - 10) / 2);
    else ctx.fillRect(px + 5, py + 5, (w - 10) / 2, h - 10);
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      if (w >= h) { ctx.moveTo(px + 5, py + 5 + (h - 10) * i / 4); ctx.lineTo(px + w - 5, py + 5 + (h - 10) * i / 4); }
      else { ctx.moveTo(px + 5 + (w - 10) * i / 4, py + 5); ctx.lineTo(px + 5 + (w - 10) * i / 4, py + h - 5); }
      ctx.stroke();
    }
    ctx.fillStyle = '#6e5a4e';
    ctx.fillRect(px + w - 20, py + 10, 9, 9); // chimney
    // Windows along the south wall; some glow warm.
    for (let i = 0; i < b.w * 2; i++) {
      const wx = px + 8 + i * ((w - 16) / Math.max(1, b.w * 2 - 1 || 1));
      ctx.fillStyle = rand() < 0.45 ? '#ffd98a' : '#4a5a6e';
      ctx.fillRect(wx - 4, py + h - 13, 8, 9);
    }
    // Shop sign + striped awning on the street face.
    ctx.fillStyle = district.def.accent;
    ctx.fillRect(px + 4, py + h - 4, w - 8, 4);
    ctx.fillStyle = 'rgba(255,252,240,0.95)';
    ctx.font = 'bold 10px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.sign, px + w / 2, py + h + 9);
  }
}

function drawProps(ctx, district) {
  const def = district.def;
  for (const prop of district.props) {
    const cx = (prop.lx + 0.5) * TILE, cy = (prop.ly + 0.5) * TILE;
    const rand = mulberry32(Math.floor(prop.seed * 1e6) + 7);
    if (prop.kind === 'tree') {
      ctx.fillStyle = 'rgba(30,50,20,0.3)';
      ctx.beginPath(); ctx.ellipse(cx + 5, cy + 7, 15, 11, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#6e4a2e';
      ctx.fillRect(cx - 2.5, cy - 2, 5, 9);
      for (const [ox, oy, r, tone] of [[0, -6, 15, 1], [-9, 2, 11, 0.88], [9, 2, 11, 1.1], [0, 5, 12, 0.96]]) {
        ctx.fillStyle = shade(def.flavour === 'terraces' ? '#4a6a8c' : '#4e8a44', tone);
        ctx.beginPath(); ctx.arc(cx + ox, cy + oy, r, 0, 7); ctx.fill();
      }
      ctx.fillStyle = def.accent;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(cx - 10 + rand() * 20, cy - 12 + rand() * 18, 2, 0, 7); ctx.fill(); }
    } else if (prop.kind === 'stall') {
      ctx.fillStyle = 'rgba(30,20,10,0.25)';
      ctx.fillRect(cx - 14, cy - 8, 30, 26);
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(cx - 15, cy - 11, 30, 24);
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = i % 2 ? '#f6ead0' : def.accent;
        ctx.fillRect(cx - 16 + i * 6.4, cy - 14, 6.4, 15);
      }
      ctx.fillStyle = '#e86a8a';
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(cx - 10 + i * 5.5, cy + 7, 2.6, 0, 7); ctx.fill(); }
    } else if (prop.kind === 'lamp') {
      ctx.fillStyle = '#3d3a34';
      ctx.beginPath(); ctx.arc(cx, cy, 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, 7); ctx.fill();
      ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, 7); ctx.stroke();
    } else if (prop.kind === 'bench') {
      ctx.fillStyle = '#8a6a44';
      ctx.fillRect(cx - 12, cy - 4, 24, 8);
      ctx.fillStyle = '#6e5234';
      ctx.fillRect(cx - 12, cy - 1, 24, 2);
    } else if (prop.kind === 'crate') {
      ctx.fillStyle = '#a8845a';
      ctx.fillRect(cx - 9, cy - 9, 18, 18);
      ctx.strokeStyle = '#7a5a34'; ctx.lineWidth = 2;
      ctx.strokeRect(cx - 9, cy - 9, 18, 18);
      ctx.beginPath(); ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9); ctx.stroke();
    }
  }
}

function drawShrineAndTower(ctx, district, def) {
  const s = district.shrine;
  const cx = (s.lx + 0.5) * TILE, cy = (s.ly + 0.5) * TILE;
  ctx.fillStyle = 'rgba(30,20,10,0.25)';
  ctx.beginPath(); ctx.ellipse(cx + 4, cy + 8, 20, 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = def.accent; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(cx, cy, 19, 0, 7); ctx.stroke();
  ctx.fillStyle = '#7d7568';
  ctx.fillRect(cx - 13, cy - 15, 5, 26); ctx.fillRect(cx + 8, cy - 15, 5, 26);
  ctx.fillRect(cx - 16, cy - 19, 32, 6);
  // The mini-bell itself: bronze dome with a bright rim.
  const grad = ctx.createRadialGradient(cx - 3, cy - 6, 2, cx, cy, 13);
  grad.addColorStop(0, '#ffe9a8'); grad.addColorStop(0.6, '#e8b93d'); grad.addColorStop(1, '#9a7422');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy - 1, 11, Math.PI, 0); ctx.fill();
  ctx.fillRect(cx - 12, cy - 2, 24, 5);
  ctx.fillStyle = '#6e5216';
  ctx.beginPath(); ctx.arc(cx, cy + 6, 3.4, 0, 7); ctx.fill();

  if (def.flavour === 'heart') {
    const tx = 9 * TILE, ty = 9 * TILE, size = 6 * TILE;
    ctx.fillStyle = 'rgba(30,20,10,0.32)';
    ctx.fillRect(tx + 12, ty + 16, size, size);
    ctx.fillStyle = '#d8c8a4';
    ctx.fillRect(tx, ty, size, size);
    ctx.fillStyle = '#c4b08a';
    ctx.fillRect(tx + 14, ty + 14, size - 28, size - 28);
    ctx.fillStyle = '#a63d40';
    ctx.fillRect(tx + 30, ty + 30, size - 60, size - 60);
    // Clock face ring and the Great Bell at the centre.
    const ccx = tx + size / 2, ccy = ty + size / 2;
    ctx.fillStyle = '#f6ead0';
    ctx.beginPath(); ctx.arc(ccx, ccy, 52, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a6a2e'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(ccx, ccy, 52, 0, 7); ctx.stroke();
    ctx.fillStyle = '#4a3a22';
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      ctx.beginPath(); ctx.arc(ccx + Math.cos(a) * 43, ccy + Math.sin(a) * 43, 3, 0, 7); ctx.fill();
    }
    const bellGrad = ctx.createRadialGradient(ccx - 8, ccy - 12, 4, ccx, ccy, 34);
    bellGrad.addColorStop(0, '#fff3c0'); bellGrad.addColorStop(0.55, '#e8b93d'); bellGrad.addColorStop(1, '#8a641c');
    ctx.fillStyle = bellGrad;
    ctx.beginPath(); ctx.arc(ccx, ccy - 4, 30, Math.PI, 0); ctx.fill();
    ctx.fillRect(ccx - 33, ccy - 5, 66, 11);
    ctx.fillStyle = '#6e5216';
    ctx.beginPath(); ctx.arc(ccx, ccy + 12, 8, 0, 7); ctx.fill();
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4a3a22';
    ctx.fillText('THE GREAT BELL', ccx, ty + size + 20);
  }
}

/** Pre-render the grand lanes, tram rails, outer wall and corner towers under the districts. */
export function prerenderCityBase() {
  const canvas = document.createElement('canvas');
  canvas.width = CITY_PIXELS;
  canvas.height = CITY_PIXELS;
  const ctx = canvas.getContext('2d');
  const rand = mulberry32(0x1a2e);
  ctx.fillStyle = '#7d7264';
  ctx.fillRect(0, 0, CITY_PIXELS, CITY_PIXELS);
  // Lane asphalt with texture.
  ctx.fillStyle = '#6b6257';
  for (const lane of [25, 51]) {
    ctx.fillRect(lane * TILE, 0, TILE * 2, CITY_PIXELS);
    ctx.fillRect(0, lane * TILE, CITY_PIXELS, TILE * 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 2600; i++) ctx.fillRect(rand() * CITY_PIXELS, rand() * CITY_PIXELS, 3, 2);
  // Tram rails down each lane centre, with sleepers.
  ctx.strokeStyle = '#c9c2b2'; ctx.lineWidth = 3;
  for (const lane of [25, 51]) {
    for (const off of [-9, 9]) {
      ctx.beginPath(); ctx.moveTo((lane + 1) * TILE + off, TILE); ctx.lineTo((lane + 1) * TILE + off, CITY_PIXELS - TILE); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(TILE, (lane + 1) * TILE + off); ctx.lineTo(CITY_PIXELS - TILE, (lane + 1) * TILE + off); ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(70,52,34,0.7)';
  for (const lane of [25, 51]) {
    for (let i = 1; i < 77; i++) {
      ctx.fillRect((lane + 1) * TILE - 13, i * TILE + 13, 26, 5);
      ctx.fillRect(i * TILE + 13, (lane + 1) * TILE - 13, 5, 26);
    }
  }
  // Crosswalks where lanes meet district avenue gates.
  ctx.fillStyle = 'rgba(246,240,220,0.8)';
  for (const lane of [25, 51]) for (const gate of [12, 38, 64]) {
    for (let s = 0; s < 5; s++) {
      ctx.fillRect(lane * TILE + 4 + s * 12, gate * TILE + 4, 7, TILE * 2 - 8);
      ctx.fillRect(gate * TILE + 4, lane * TILE + 4 + s * 12, TILE * 2 - 8, 7);
    }
  }
  // Outer city wall with corner towers.
  ctx.fillStyle = '#8d8578';
  ctx.fillRect(0, 0, CITY_PIXELS, TILE); ctx.fillRect(0, CITY_PIXELS - TILE, CITY_PIXELS, TILE);
  ctx.fillRect(0, 0, TILE, CITY_PIXELS); ctx.fillRect(CITY_PIXELS - TILE, 0, TILE, CITY_PIXELS);
  ctx.fillStyle = '#a39a8a';
  for (let i = 0; i < 78; i += 2) {
    ctx.fillRect(i * TILE + 4, 4, 22, 22);
    ctx.fillRect(i * TILE + 4, CITY_PIXELS - TILE + 4, 22, 22);
    ctx.fillRect(4, i * TILE + 4, 22, 22);
    ctx.fillRect(CITY_PIXELS - TILE + 4, i * TILE + 4, 22, 22);
  }
  for (const [cx, cy] of [[TILE, TILE], [CITY_PIXELS - TILE, TILE], [TILE, CITY_PIXELS - TILE], [CITY_PIXELS - TILE, CITY_PIXELS - TILE]]) {
    ctx.fillStyle = '#7d7568';
    ctx.beginPath(); ctx.arc(cx, cy, 30, 0, 7); ctx.fill();
    ctx.fillStyle = '#a63d40';
    ctx.beginPath(); ctx.arc(cx, cy, 21, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8b93d';
    ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 7); ctx.fill();
  }
  return canvas;
}

/** Draw the whole world for one frame. */
export function drawWorld(ctx, state) {
  const { view, camera } = state;
  ctx.fillStyle = '#2e3a2e';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(view.w / 2, view.h / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  ctx.drawImage(state.baseCanvas, 0, 0);
  for (let i = 0; i < 9; i++) {
    const origin = districtOrigin(i);
    const cx = origin.tx * TILE + DISTRICT_PX / 2;
    const cy = origin.ty * TILE + DISTRICT_PX / 2;
    if (cx + DISTRICT_PX < camera.x - view.w / camera.zoom || cx - DISTRICT_PX > camera.x + view.w / camera.zoom ||
        cy + DISTRICT_PX < camera.y - view.h / camera.zoom || cy - DISTRICT_PX > camera.y + view.h / camera.zoom) continue;
    ctx.save();
    ctx.translate(cx, cy);
    let angle = state.orientations[i] * Math.PI / 2;
    if (state.toll && state.toll.district === i) angle += state.toll.progress * Math.PI / 2;
    ctx.rotate(angle);
    ctx.drawImage(state.districtCanvases[i], -DISTRICT_PX / 2, -DISTRICT_PX / 2);
    ctx.restore();
    if (state.toll && state.toll.district === i) drawTurningHighlight(ctx, cx, cy, state);
  }

  drawRouteRibbon(ctx, state);
  drawObjectiveMarkers(ctx, state);
  for (const vehicle of state.vehicles) if (!vehicle.driver) drawVehicle(ctx, vehicle, state);
  for (const car of state.traffic) drawTrafficCar(ctx, car);
  const people = [...state.pedestrians].sort((a, b) => a.y - b.y);
  for (const person of people) drawPerson(ctx, person, state.time);
  if (state.player.vehicle) drawVehicle(ctx, state.player.vehicle, state);
  else drawPlayer(ctx, state);
  drawParticles(ctx, state);
  drawLandmarkLabels(ctx, state);
  ctx.restore();

  drawWeatherAndLight(ctx, state);
}

function drawTurningHighlight(ctx, cx, cy, state) {
  const half = DISTRICT_PX / 2;
  ctx.save();
  ctx.strokeStyle = '#ffd94d';
  ctx.lineWidth = 7;
  ctx.setLineDash([26, 16]);
  ctx.lineDashOffset = -state.time * 90;
  ctx.strokeRect(cx - half, cy - half, DISTRICT_PX, DISTRICT_PX);
  ctx.setLineDash([]);
  // Big curved rotation arrows at the corners: the twist, readable at a glance.
  ctx.strokeStyle = '#ffd94d';
  ctx.fillStyle = '#ffd94d';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  for (const [ox, oy, start] of [[-half + 70, -half + 70, Math.PI * 0.9], [half - 70, half - 70, -Math.PI * 0.1]]) {
    ctx.beginPath();
    ctx.arc(cx + ox, cy + oy, 52, start, start + Math.PI * 1.25);
    ctx.stroke();
    const end = start + Math.PI * 1.25;
    const ex = cx + ox + Math.cos(end) * 52, ey = cy + oy + Math.sin(end) * 52;
    const tangent = end + Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(ex + Math.cos(tangent) * 26, ey + Math.sin(tangent) * 26);
    ctx.lineTo(ex + Math.cos(end) * 18, ey + Math.sin(end) * 18);
    ctx.lineTo(ex - Math.cos(end) * 18, ey - Math.sin(end) * 18);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

/** The golden route ribbon: glowing, animated, ending in a pulsing beacon. */
export function drawRouteRibbon(ctx, state) {
  const route = state.route;
  if (!route || route.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(180,120,10,0.55)';
  ctx.lineWidth = 15;
  traceRoute(ctx, route); ctx.stroke();
  ctx.strokeStyle = '#ffc93d';
  ctx.lineWidth = 8;
  traceRoute(ctx, route); ctx.stroke();
  ctx.strokeStyle = '#fff3c0';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 22]);
  ctx.lineDashOffset = -state.time * 70;
  traceRoute(ctx, route); ctx.stroke();
  ctx.setLineDash([]);
  const end = route[route.length - 1];
  const pulse = 20 + Math.sin(state.time * 4) * 6;
  ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(end.x, end.y, pulse, 0, 7); ctx.stroke();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath(); ctx.arc(end.x, end.y, 7, 0, 7); ctx.fill();
  ctx.restore();
}

function traceRoute(ctx, route) {
  ctx.beginPath();
  ctx.moveTo(route[0].x, route[0].y);
  for (let i = 1; i < route.length; i++) ctx.lineTo(route[i].x, route[i].y);
}

function drawObjectiveMarkers(ctx, state) {
  for (const gear of state.gears) {
    if (gear.taken) continue;
    ctx.save();
    ctx.translate(gear.x, gear.y + Math.sin(state.time * 3 + gear.spin) * 3);
    ctx.rotate(state.time * 1.6 + gear.spin);
    ctx.fillStyle = '#e8b93d';
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-3, -15, 6, 8);
    }
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#8a641c';
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const marker of state.markers) {
    if (marker.done) continue;
    ctx.save();
    ctx.translate(marker.x, marker.y);
    ctx.fillStyle = '#3d3a34';
    ctx.fillRect(-3, -22, 6, 30);
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath(); ctx.arc(0, -26, 8, 0, 7); ctx.fill();
    ctx.font = '17px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔧', 0, -42 + Math.sin(state.time * 4) * 3);
    if (marker.hold > 0) {
      ctx.strokeStyle = '#7ee8a2'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, -10, 24, -Math.PI / 2, -Math.PI / 2 + marker.hold / 1.4 * Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawVehicle(ctx, vehicle, state) {
  const kind = vehicle.kind;
  ctx.save();
  const lift = kind.terrain === 'air' ? vehicle.altitude * 46 : 0;
  ctx.translate(vehicle.x, vehicle.y);
  if (lift > 0) {
    ctx.fillStyle = 'rgba(20,16,8,0.32)';
    ctx.beginPath(); ctx.ellipse(10, 14, kind.length * 0.55, kind.width * 0.7, vehicle.angle, 0, 7); ctx.fill();
    ctx.translate(0, -lift);
  }
  ctx.rotate(vehicle.angle);
  const L = kind.length, W = kind.width;
  ctx.fillStyle = 'rgba(20,16,8,0.28)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 5, L, W, 7); ctx.fill();
  if (kind.id === 'glider') {
    ctx.fillStyle = kind.colour;
    ctx.beginPath();
    ctx.moveTo(L / 2, 0); ctx.lineTo(-L / 2, -W / 2); ctx.lineTo(-L / 3, 0); ctx.lineTo(-L / 2, W / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c23b4e';
    ctx.beginPath(); ctx.arc(2, 0, 7, 0, 7); ctx.fill();
  } else if (kind.id === 'boat') {
    ctx.fillStyle = '#7a5230';
    ctx.beginPath();
    ctx.moveTo(L / 2, 0); ctx.lineTo(L / 4, -W / 2); ctx.lineTo(-L / 2, -W / 2 + 3);
    ctx.lineTo(-L / 2, W / 2 - 3); ctx.lineTo(L / 4, W / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f6ead0';
    ctx.beginPath();
    ctx.moveTo(8, 0); ctx.lineTo(-12, -W / 2 - 4); ctx.lineTo(-12, 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = kind.colour;
    ctx.fillRect(-L / 2 + 4, -W / 2 + 4, 14, W - 8);
  } else if (kind.id === 'tram') {
    ctx.fillStyle = kind.colour;
    roundRect(ctx, -L / 2, -W / 2, L, W, 8); ctx.fill();
    ctx.fillStyle = '#e8f2fa';
    for (let i = 0; i < 5; i++) ctx.fillRect(-L / 2 + 7 + i * 12, -W / 2 + 4, 8, W - 8);
    ctx.fillStyle = '#f2d06b';
    ctx.fillRect(L / 2 - 6, -W / 2, 6, W);
    ctx.font = 'bold 9px Georgia, serif';
    ctx.fillStyle = '#23405e';
    ctx.textAlign = 'center';
    ctx.fillText('BELLWARD', 0, 3);
  } else {
    // Wheels first, then body, cabin, lights.
    ctx.fillStyle = '#26221e';
    const wheelAt = kind.id === 'motorbike' ? [[L / 2 - 5, 0], [-L / 2 + 5, 0]]
      : kind.id === 'trike' ? [[L / 2 - 5, 0], [-L / 2 + 6, -W / 2], [-L / 2 + 6, W / 2]]
      : [[L / 2 - 8, -W / 2], [L / 2 - 8, W / 2], [-L / 2 + 8, -W / 2], [-L / 2 + 8, W / 2]];
    for (const [wx, wy] of wheelAt) { ctx.beginPath(); ctx.arc(wx, wy, 5.5, 0, 7); ctx.fill(); }
    ctx.fillStyle = kind.colour;
    roundRect(ctx, -L / 2, -W / 2 + 2, L, W - 4, 8); ctx.fill();
    ctx.fillStyle = shade(kind.colour, 1.18);
    roundRect(ctx, -L / 6, -W / 2 + 5, L / 2.6, W - 10, 6); ctx.fill();
    ctx.fillStyle = '#dfeaf2';
    roundRect(ctx, L / 12, -W / 2 + 6, L / 6, W - 12, 4); ctx.fill();
    if (kind.id === 'cart') {
      ctx.fillStyle = '#a8845a';
      ctx.fillRect(-L / 2 + 3, -W / 2 + 4, L / 3, W - 8);
      ctx.fillStyle = '#e86a8a';
      ctx.beginPath(); ctx.arc(-L / 2 + 12, 0, 6, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#fff3c0';
    ctx.beginPath(); ctx.arc(L / 2 - 2, -W / 4, 3, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(L / 2 - 2, W / 4, 3, 0, 7); ctx.fill();
  }
  ctx.restore();
  // Name tag when parked and near the player, so vehicles read as usable.
  if (!vehicle.driver) {
    const near = Math.hypot(vehicle.x - state.player.x, vehicle.y - state.player.y);
    if (near < 260) labelPill(ctx, vehicle.x, vehicle.y - 34, `${kind.icon} ${kind.name}`, 'rgba(30,26,20,0.78)', '#f6ead0', 12);
  }
}

function drawTrafficCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = car.van ? 52 : 42, W = 24;
  ctx.fillStyle = 'rgba(20,16,8,0.28)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 5, L, W, 7); ctx.fill();
  ctx.fillStyle = '#26221e';
  for (const [wx, wy] of [[L / 2 - 8, -W / 2], [L / 2 - 8, W / 2], [-L / 2 + 8, -W / 2], [-L / 2 + 8, W / 2]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 5.5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = car.colour;
  roundRect(ctx, -L / 2, -W / 2 + 2, L, W - 4, 8); ctx.fill();
  ctx.fillStyle = '#dfeaf2';
  roundRect(ctx, -L / 8, -W / 2 + 5, L / 3, W - 10, 5); ctx.fill();
  ctx.fillStyle = '#fff3c0';
  ctx.beginPath(); ctx.arc(L / 2 - 2, -6, 3, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(L / 2 - 2, 6, 3, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawPerson(ctx, person, time) {
  const bob = Math.abs(Math.sin(person.walkPhase)) * 2.2;
  ctx.save();
  ctx.translate(person.x, person.y);
  ctx.fillStyle = 'rgba(20,16,8,0.3)';
  ctx.beginPath(); ctx.ellipse(2, 9, 10, 5, 0, 0, 7); ctx.fill();
  ctx.translate(0, -bob);
  // Cloak/body, head, hat or hair, swinging arms hinted by side dots.
  ctx.fillStyle = person.cloth;
  ctx.beginPath(); ctx.ellipse(0, 3, 10.5, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = shade(person.cloth, 0.8);
  ctx.beginPath(); ctx.ellipse(0, 8, 10.5, 6, 0, 0, 7); ctx.fill();
  const swing = Math.sin(person.walkPhase) * 5;
  ctx.fillStyle = person.skin;
  ctx.beginPath(); ctx.arc(-11, 2 + swing * 0.4, 3.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(11, 2 - swing * 0.4, 3.4, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -6, 7, 0, 7); ctx.fill();
  if (person.hat) {
    ctx.fillStyle = '#e8d9ae';
    ctx.beginPath(); ctx.ellipse(0, -7, 10.5, 5.5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#d9c48e';
    ctx.beginPath(); ctx.arc(0, -8, 6, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = '#4a3626';
    ctx.beginPath(); ctx.arc(0, -8.5, 6.4, Math.PI, 0); ctx.fill();
  }
  if (person.escort) {
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('💬', 0, -24 + Math.sin(time * 4) * 2);
  }
  ctx.restore();
}

function drawPlayer(ctx, state) {
  const player = state.player;
  ctx.save();
  // Golden ring marks the atlas-keeper in a crowd.
  ctx.strokeStyle = 'rgba(255,201,61,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(player.x, player.y + 10, 17, 8, 0, 0, 7); ctx.stroke();
  ctx.restore();
  drawPerson(ctx, {
    x: player.x, y: player.y, cloth: '#b83a5e', skin: '#f2c79b', hat: false,
    walkPhase: player.walkPhase, escort: false,
  }, state.time);
  // Teal scarf trailing behind, the keeper's colours.
  ctx.save();
  ctx.translate(player.x, player.y - 4);
  ctx.rotate(player.facing + Math.PI);
  ctx.fillStyle = '#2fa8a0';
  ctx.beginPath();
  ctx.moveTo(4, -3);
  ctx.quadraticCurveTo(18, -6 + Math.sin(state.time * 7) * 3, 27, 0);
  ctx.quadraticCurveTo(18, 5, 4, 3);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  labelPill(ctx, player.x, player.y - 34, 'YOU · Atlas-Keeper', 'rgba(120,30,55,0.85)', '#ffe9f0', 11.5);
}

function drawLandmarkLabels(ctx, state) {
  const { camera, view } = state;
  const halfW = view.w / camera.zoom / 2 + 120;
  const halfH = view.h / camera.zoom / 2 + 120;
  for (const lm of LANDMARKS) {
    const p = landmarkWorld(lm, state.orientations);
    if (Math.abs(p.x - camera.x) > halfW || Math.abs(p.y - camera.y) > halfH) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = 'rgba(255,248,225,0.92)';
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill();
    ctx.strokeStyle = DISTRICTS[lm.district].accent; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.stroke();
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(lm.icon, 0, 6);
    ctx.restore();
    labelPill(ctx, p.x, p.y - 30, lm.name, 'rgba(30,26,20,0.8)', '#f6ead0', 13);
  }
}

export function labelPill(ctx, x, y, text, bg, fg, fontSize = 13) {
  ctx.save();
  ctx.font = `bold ${fontSize}px Georgia, serif`;
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = bg;
  roundRect(ctx, x - w / 2, y - fontSize - 4, w, fontSize + 9, 8); ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.fillText(text, x, y + 2);
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
    ctx.restore();
  }
}

/** Day/night tint with lamp glow, plus rain streaks or fog banks, in screen space. */
function drawWeatherAndLight(ctx, state) {
  const { view } = state;
  const darkness = state.darkness; // 0 noon .. 1 midnight
  if (darkness > 0.03) {
    ctx.fillStyle = `rgba(16,20,52,${darkness * 0.52})`;
    ctx.fillRect(0, 0, view.w, view.h);
    // Warm pools around lamps and the player at night.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = (sx, sy, r, alpha) => {
      const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, r);
      grad.addColorStop(0, `rgba(255,190,90,${alpha})`);
      grad.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill();
    };
    const toScreen = (x, y) => ({
      x: view.w / 2 + (x - state.camera.x) * state.camera.zoom,
      y: view.h / 2 + (y - state.camera.y) * state.camera.zoom,
    });
    for (const lamp of state.lampPositions) {
      const s = toScreen(lamp.x, lamp.y);
      if (s.x < -90 || s.y < -90 || s.x > view.w + 90 || s.y > view.h + 90) continue;
      glow(s.x, s.y, 74 * state.camera.zoom, darkness * 0.34);
    }
    const ps = toScreen(state.player.x, state.player.y);
    glow(ps.x, ps.y, 130 * state.camera.zoom, darkness * 0.4);
    ctx.restore();
  }
  if (state.weather === 'rain') {
    ctx.save();
    ctx.strokeStyle = 'rgba(180,210,240,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    const t = state.time * 620;
    for (let i = 0; i < 130; i++) {
      const x = (i * 173 + t * 0.35) % (view.w + 60) - 30;
      const y = (i * 271 + t) % (view.h + 60) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(60,80,110,0.14)';
    ctx.fillRect(0, 0, view.w, view.h);
    ctx.restore();
  } else if (state.weather === 'fog') {
    ctx.save();
    for (let i = 0; i < 7; i++) {
      const fx = ((i * 397 + state.time * 22) % (view.w + 520)) - 260;
      const fy = (i * 211) % view.h;
      const grad = ctx.createRadialGradient(fx, fy, 20, fx, fy, 300);
      grad.addColorStop(0, 'rgba(225,232,240,0.34)');
      grad.addColorStop(1, 'rgba(225,232,240,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(fx, fy, 300, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // Soft vignette keeps the eye on the keeper.
  const vignette = ctx.createRadialGradient(view.w / 2, view.h / 2, view.h * 0.42, view.w / 2, view.h / 2, view.h * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(20,14,8,0.3)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.w, view.h);
}
