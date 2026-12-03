// The scorch: SCORCHLINE's one rule. Every drifting tyre lays a burning rubber mark. A mark glows
// red-hot for a few seconds, then cools to a dark streak that stays slick for about two laps, and
// any car that crosses it (the one that laid it included) loses grip there.
//
// Two stores: a ring of mark segments the renderer draws, and a coarse grid of slickness the
// physics reads under each car.
import { DRIFT } from './config.js';

const MAX_MARKS = 14000;
const CELL = 14;

export function createScorch(track) {
  const b = track.bounds;
  const cols = Math.ceil(b.w / CELL);
  const rows = Math.ceil(b.h / CELL);
  return {
    count: 0,
    head: 0,
    x1: new Float32Array(MAX_MARKS),
    y1: new Float32Array(MAX_MARKS),
    x2: new Float32Array(MAX_MARKS),
    y2: new Float32Array(MAX_MARKS),
    born: new Float32Array(MAX_MARKS),
    power: new Float32Array(MAX_MARKS),
    owner: new Uint8Array(MAX_MARKS),
    grid: { ox: b.x, oy: b.y, cols, rows, power: new Float32Array(cols * rows), born: new Float32Array(cols * rows).fill(-1e9), owner: new Uint8Array(cols * rows) },
    laidTotal: 0,
  };
}

function cellIndex(grid, x, y) {
  const c = Math.floor((x - grid.ox) / CELL);
  const r = Math.floor((y - grid.oy) / CELL);
  if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) return -1;
  return r * grid.cols + c;
}

/** Slickness 0..1 a mark of `power`, born at `born`, still has at time `now`. */
export function fade(power, born, now) {
  const age = now - born;
  return age < 0 ? 0 : power * Math.max(0, 1 - age / DRIFT.life);
}

/** Lay one segment of rubber from (x1,y1) to (x2,y2) by car `owner` with strength `power` (0..1). */
export function layMark(scorch, x1, y1, x2, y2, power, owner, now) {
  const k = scorch.head;
  scorch.x1[k] = x1;
  scorch.y1[k] = y1;
  scorch.x2[k] = x2;
  scorch.y2[k] = y2;
  scorch.born[k] = now;
  scorch.power[k] = power;
  scorch.owner[k] = owner;
  scorch.head = (k + 1) % MAX_MARKS;
  scorch.count = Math.min(scorch.count + 1, MAX_MARKS);
  scorch.laidTotal += 1;
  const g = scorch.grid;
  const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / (CELL * 0.6)));
  for (let s = 0; s <= steps; s += 1) {
    const idx = cellIndex(g, x1 + ((x2 - x1) * s) / steps, y1 + ((y2 - y1) * s) / steps);
    if (idx < 0) continue;
    const left = fade(g.power[idx], g.born[idx], now);
    g.power[idx] = Math.min(1, Math.max(left, power) + 0.08);
    g.born[idx] = now;
    g.owner[idx] = owner;
  }
}

/** Slot of the car whose rubber lies at (x, y), or -1 where the road is clean. */
export function ownerAt(scorch, x, y, now) {
  const g = scorch.grid;
  const idx = cellIndex(g, x, y);
  if (idx < 0 || fade(g.power[idx], g.born[idx], now) < 0.05) return -1;
  return g.owner[idx];
}

/** How slick the road is at (x, y) right now (0 clean .. 1 glassy). */
export function slickAt(scorch, x, y, now) {
  const g = scorch.grid;
  const idx = cellIndex(g, x, y);
  if (idx < 0) return 0;
  return fade(g.power[idx], g.born[idx], now);
}

/** Is the mark at (x, y) still glowing hot? Used for the HOT RUBBER warning. */
export function hotAt(scorch, x, y, now) {
  const g = scorch.grid;
  const idx = cellIndex(g, x, y);
  return idx >= 0 && now - g.born[idx] < DRIFT.hot && g.power[idx] > 0.2;
}

/** Fraction of the track's area under live scorch: shown on the results screen. */
export function scorchCoverage(scorch, track, now) {
  let live = 0;
  for (let i = 0; i < track.n; i += 3) {
    if (slickAt(scorch, track.xs[i], track.ys[i], now) > 0.15) live += 1;
  }
  return live / Math.ceil(track.n / 3);
}
