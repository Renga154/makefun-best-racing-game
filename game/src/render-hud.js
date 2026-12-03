// The race HUD, kept to the corners so the road stays clear: position and the timing tower top
// left, lap counter top centre, the circuit map top right, speedometer and drift-boost gauge bottom
// right, and the start lights, FINAL LAP and FINISH calls in the middle when they matter.
import { DRIFT, KMH } from './config.js';
import { lightsLit } from './render-world.js';
import { ownerAt } from './scorch.js';

export const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const PANEL = 'rgba(10,12,18,0.74)';
/** One of these shows on the grid before each start. */
const TIPS = [
  'Hold ↑ through the last red light for a PERFECT START.',
  'SPACE kicks the car sideways: drift, then straighten up to fire the BOOST.',
  'Your drift marks stay slick for two laps. Next lap, take a cleaner line.',
  'Brake before the 3-2-1 boards; a slow entry beats sliding on hot rubber.',
  'Tuck in behind a rival on the straight to catch the SLIPSTREAM tow.',
];
const HOT = '#ff6a1f';
const GOLD = '#ffd23f';

export function panel(ctx, x, y, w, h, r = 10, fill = PANEL) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fill();
}

export function text(ctx, str, x, y, size, color = '#fff', align = 'left', weight = '800', italic = true) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function formatTime(t) {
  if (!Number.isFinite(t) || t <= 0) return '--:--.--';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}

/** The circuit's outline fitted in a box, with every car as a dot. Also used by the menus. */
export function drawMiniMap(ctx, track, cars, x, y, w, h, options = {}) {
  const b = track.bounds;
  const s = Math.min(w / b.w, h / b.h) * 0.98;
  const ox = x + (w - b.w * s) / 2 - b.x * s;
  const oy = y + (h - b.h * s) / 2 - b.y * s;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < track.n; i += 3) {
    const px = ox + track.xs[i] * s;
    const py = oy + track.ys[i] * s;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.strokeStyle = options.outline ?? 'rgba(255,255,255,0.25)';
  ctx.lineWidth = options.thick ?? 9;
  ctx.stroke();
  ctx.strokeStyle = options.color ?? '#f4f1ea';
  ctx.lineWidth = (options.thick ?? 9) * 0.45;
  ctx.stroke();
  // Start / finish tick.
  const a = track.ang[0];
  const sx = ox + track.xs[0] * s;
  const sy = oy + track.ys[0] * s;
  ctx.strokeStyle = HOT;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx - Math.sin(a) * 9, sy + Math.cos(a) * 9);
  ctx.lineTo(sx + Math.sin(a) * 9, sy - Math.cos(a) * 9);
  ctx.stroke();
  for (const car of cars ?? []) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * s, oy + car.y * s, car.isPlayer ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawTower(ctx, world, x, y) {
  const rows = world.order;
  panel(ctx, x, y, 196, 30 + rows.length * 26);
  text(ctx, 'RUNNING ORDER', x + 12, y + 21, 13, '#9aa3b5', 'left', '700', false);
  rows.forEach((car, i) => {
    const ry = y + 30 + i * 26;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,106,31,0.35)';
      ctx.fillRect(x + 4, ry, 188, 24);
    }
    text(ctx, String(i + 1), x + 24, ry + 18, 16, '#fff', 'right', '800', false);
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 32, ry + 5, 6, 15);
    text(ctx, car.isPlayer ? 'YOU' : car.tag, x + 46, ry + 18, 16, car.isPlayer ? GOLD : '#e8ecf4', 'left', '800', false);
    let gap = '';
    if (i > 0) {
      const lead = rows[0];
      const d = (lead.progress - car.progress) * world.track.spacing;
      gap = car.finished ? 'FIN' : `+${(d / Math.max(150, lead.speed || 300)).toFixed(1)}`;
    } else gap = 'LEAD';
    text(ctx, gap, x + 184, ry + 18, 14, '#9aa3b5', 'right', '700', false);
  });
}

function drawSpeedo(ctx, car, x, y) {
  panel(ctx, x - 160, y - 176, 320, 186, 14);
  const kmh = Math.round(car.speed * KMH);
  const f = Math.min(1, car.speed / (car.stats.top * 1.22));
  // Dial arc.
  ctx.lineCap = 'round';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.arc(x, y - 22, 104, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = car.boost > 0 ? GOLD : f > 0.82 ? HOT : '#f4f1ea';
  ctx.beginPath();
  ctx.arc(x, y - 22, 104, Math.PI * 1.08, Math.PI * (1.08 + 0.84 * f));
  ctx.stroke();
  text(ctx, String(kmh), x + 10, y - 44, 64, '#ffffff', 'center', '900');
  text(ctx, 'KM/H', x + 10, y - 20, 16, '#9aa3b5', 'center', '800', false);
  // Drift charge → boost bar.
  const bw = 270;
  const bx = x - bw / 2;
  const by = y - 6;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(bx, by - 2, bw, 10);
  const charge = car.boost > 0 ? Math.min(1, car.boost / 2.2) : car.charge;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, HOT);
  grad.addColorStop(1, GOLD);
  ctx.fillStyle = grad;
  ctx.fillRect(bx, by - 2, bw * charge, 10);
  ctx.lineCap = 'butt';
}

function drawLights(ctx, world, cx, y) {
  const lit = lightsLit(world);
  panel(ctx, cx - 190, y, 380, 96, 16, 'rgba(10,12,18,0.85)');
  for (let k = 0; k < 5; k += 1) {
    const on = lit === 6 || k < lit;
    ctx.fillStyle = lit === 6 ? '#3dff6a' : on ? '#ff2a2a' : '#3a1414';
    ctx.beginPath();
    ctx.arc(cx - 140 + k * 70, y + 48, 26, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.arc(cx - 146 + k * 70, y + 40, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** World point to screen point through the camera. */
function toScreen(cam, x, y, width, height) {
  return { x: (x - cam.x) * cam.zoom + width / 2, y: (y - cam.y) * cam.zoom + height / 2 };
}

/** The title screen's slim HUD over the attract race: the featured car's lap and speed, and the map. */
export function drawAttractHud(ctx, world, car, width) {
  panel(ctx, width - 300, 18, 280, 70);
  text(ctx, 'LAP', width - 284, 66, 20, '#9aa3b5', 'left', '900');
  text(ctx, `${car.lap}`, width - 196, 72, 50, '#ffffff', 'right', '900');
  text(ctx, `/${world.laps}`, width - 192, 72, 26, '#9aa3b5', 'left', '900');
  text(ctx, `${Math.round(car.speed * KMH)}`, width - 64, 66, 38, GOLD, 'right', '900');
  text(ctx, 'KM/H', width - 30, 66, 13, '#9aa3b5', 'right', '800', false);
  panel(ctx, width - 300, 96, 280, 150);
  drawMiniMap(ctx, world.track, world.cars, width - 290, 104, 260, 112, { thick: 8 });
  text(ctx, world.track.name, width - 290, 236, 13, '#e8ecf4', 'left', '800', false);
  text(ctx, `P${car.place} ${car.tag}`, width - 30, 236, 13, GOLD, 'right', '800', false);
}

export function drawHud(ctx, world, cam, width, height, options = {}) {
  const p = world.player;
  if (!p) return;
  // Popups float in world space.
  for (const q of world.fx.popups) {
    if (!q.text) continue;
    const s = toScreen(cam, q.x, q.y, width, height);
    ctx.globalAlpha = Math.min(1, q.life / q.max * 2);
    text(ctx, q.text, s.x + 2, s.y + 2, q.big ? 34 : 24, 'rgba(0,0,0,0.6)', 'center', '900');
    text(ctx, q.text, s.x, s.y, q.big ? 34 : 24, q.color, 'center', '900');
    ctx.globalAlpha = 1;
  }
  // Position.
  panel(ctx, 20, 18, 196, 92);
  text(ctx, 'POS', 34, 44, 15, '#9aa3b5', 'left', '800', false);
  text(ctx, String(p.place), 34, 98, 62, '#ffffff', 'left', '900');
  const w = ctx.measureText(String(p.place)).width;
  text(ctx, ordinal(p.place), 40 + w, 64, 22, GOLD, 'left', '900');
  text(ctx, `/ ${world.cars.length}`, 44 + w, 98, 26, '#9aa3b5', 'left', '800');
  if (!options.compact) drawTower(ctx, world, 20, 120);
  // Lap counter.
  const cx = width / 2;
  panel(ctx, cx - 130, 18, 260, 82);
  text(ctx, 'LAP', cx - 108, 70, 22, '#9aa3b5', 'left', '900');
  text(ctx, `${p.lap}`, cx - 8, 76, 56, '#ffffff', 'right', '900');
  text(ctx, `/${world.laps}`, cx - 4, 76, 30, '#9aa3b5', 'left', '900');
  const lapTime = world.phase === 0 ? 0 : world.clock - p.lapStart;
  text(ctx, formatTime(lapTime), cx + 118, 50, 18, '#ffffff', 'right', '800', false);
  text(ctx, `BEST ${formatTime(p.bestLap)}`, cx + 118, 76, 13, GOLD, 'right', '800', false);
  // Map.
  panel(ctx, width - 290, 18, 270, 176);
  drawMiniMap(ctx, world.track, world.cars, width - 280, 26, 250, 140, { thick: 8 });
  text(ctx, world.track.name, width - 280, 184, 13, '#e8ecf4', 'left', '800', false);
  text(ctx, world.track.weather.name, width - 30, 184, 13, GOLD, 'right', '800', false);
  // Speed.
  drawSpeedo(ctx, p, width - 190, height - 24);
  text(ctx, p.boost > 0 ? 'BOOST' : p.drifting ? 'DRIFT → BOOST' : 'DRIFT TO CHARGE', width - 190, height - 176, 15, p.boost > 0 ? GOLD : p.drifting ? HOT : '#9aa3b5', 'center', '900', false);
  // Scorch underfoot.
  if (p.slick > 0.3 && world.phase !== 0) {
    const owner = ownerAt(world.scorch, p.x, p.y, world.now);
    const whose = owner === p.slot ? 'YOUR OWN RUBBER!' : owner >= 0 ? `${world.cars[owner].tag}'S RUBBER!` : 'SLICK RUBBER!';
    panel(ctx, 20, height - 86, 340, 66, 10, 'rgba(10,40,60,0.85)');
    text(ctx, whose, 36, height - 52, 28, '#7fe3ff', 'left', '900');
    text(ctx, `GRIP −${Math.round(p.slick * DRIFT.slick * 100)}%`, 36, height - 30, 16, '#bfefff', 'left', '800', false);
    ctx.fillStyle = 'rgba(127,227,255,0.25)';
    ctx.fillRect(150, height - 42, 190, 10);
    ctx.fillStyle = '#7fe3ff';
    ctx.fillRect(150, height - 42, 190 * p.slick, 10);
  }
  if (world.phase === 0) {
    const tip = TIPS[(world.track.n + world.cars.length) % TIPS.length];
    panel(ctx, cx - 330, height - 120, 660, 82, 14, 'rgba(10,12,18,0.85)');
    text(ctx, `ON THE GRID  ·  ${world.track.name}  ·  ${world.track.weather.name}  ·  ${world.laps} LAPS`, cx, height - 90, 16, GOLD, 'center', '900', false);
    text(ctx, tip, cx, height - 58, 20, '#ffffff', 'center', '800', false);
  }
  if (p.wrongWay > 0.8 && Math.floor(world.now * 3) % 2 === 0) {
    panel(ctx, cx - 200, height / 2 - 150, 400, 80, 14, 'rgba(200,20,20,0.9)');
    text(ctx, 'WRONG WAY', cx, height / 2 - 92, 56, '#ffffff', 'center', '900');
  }
  // Start lights and calls.
  if (world.phase === 0 || world.clock < 1.2) drawLights(ctx, world, cx, 120);
  if (world.phase === 0 && world.countdown < 3.4 && p.rev > 0) text(ctx, p.rev < 1.2 ? 'REVVING…' : 'TOO EARLY!', cx, 250, 26, p.rev < 1.2 ? GOLD : HOT, 'center', '900');
  if (world.phase !== 0 && world.clock < 1.2) text(ctx, 'GO!', cx, 300, 110, '#3dff6a', 'center', '900');
  if (world.phase === 1 && p.lap === world.laps && world.clock - p.lapStart < 2.5) {
    panel(ctx, cx - 210, 130, 420, 76, 12, 'rgba(255,106,31,0.9)');
    text(ctx, 'FINAL LAP', cx, 188, 56, '#ffffff', 'center', '900');
  }
  if (world.phase === 2) {
    const t = world.doneTimer;
    ctx.globalAlpha = Math.min(1, t * 3);
    panel(ctx, cx - 300, height / 2 - 90, 600, 150, 16, 'rgba(10,12,18,0.85)');
    text(ctx, 'FINISH', cx, height / 2 - 4, 92, '#ffffff', 'center', '900');
    text(ctx, `${p.place}${ordinal(p.place).toUpperCase()}  ·  ${formatTime(p.finishTime)}`, cx, height / 2 + 42, 28, GOLD, 'center', '900');
    ctx.globalAlpha = 1;
  }
  if (world.fx.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${world.fx.flash * 0.25})`;
    ctx.fillRect(0, 0, width, height);
  }
}
