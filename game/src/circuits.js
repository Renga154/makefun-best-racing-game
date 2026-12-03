// The circuits of the Cinder Isles league: eight hand-shaped Grand Prix layouts with names and
// silhouettes you remember (a kidney, a figure eight, a fishhook, a crown...), plus the Wildcard
// generator that grows a fresh, raceable circuit from any number 1-999.
import { buildTrack } from './track.js';
import { WALL_GAP } from './config.js';
import { createRandom, mixSeed } from './random.js';
import { placeName } from './names.js';

const UNIT = 165;

export const BIOMES = [
  { id: 'salt', name: 'SALT FLATS', ground: '#d9d2c2', ground2: '#cbc2ae', road: '#4a4d55', edge: '#f2efe8', decor: ['rock', 'cone'], tint: '#fff6e0' },
  { id: 'basalt', name: 'BASALT FIELDS', ground: '#2b2628', ground2: '#352d2c', road: '#45464d', edge: '#d9d4cc', decor: ['lava', 'rock'], tint: '#ff7a3a' },
  { id: 'pine', name: 'PINE COAST', ground: '#3e6b3a', ground2: '#467842', road: '#4b4e56', edge: '#f0efe9', decor: ['tree', 'tree', 'rock'], tint: '#d8ffd0' },
  { id: 'dune', name: 'RED DUNES', ground: '#d98f4e', ground2: '#cf8445', road: '#53504f', edge: '#fff1dc', decor: ['cactus', 'rock'], tint: '#ffd8a8' },
  { id: 'harbor', name: 'HARBOUR DOCKS', ground: '#6b7680', ground2: '#727d87', road: '#3f434b', edge: '#f4f4f4', decor: ['crate', 'crate', 'cone'], tint: '#d0e8ff' },
  { id: 'glacier', name: 'GLACIER RIM', ground: '#cfe3ee', ground2: '#c1d9e6', road: '#4a5260', edge: '#ffffff', decor: ['ice', 'rock'], tint: '#e0f4ff' },
];

export const WEATHERS = [
  { id: 'clear', name: 'CLEAR', grip: 1, light: 0, rain: 0, ash: 0 },
  { id: 'dusk', name: 'DUSK', grip: 1, light: 0.35, rain: 0, ash: 0, sky: '#ff8a4a' },
  { id: 'rain', name: 'RAIN', grip: 0.86, light: 0.25, rain: 1, ash: 0, sky: '#4a6a90' },
  { id: 'night', name: 'NIGHT', grip: 0.97, light: 0.62, rain: 0, ash: 0, sky: '#0a1430' },
  { id: 'ash', name: 'ASHFALL', grip: 0.92, light: 0.3, rain: 0, ash: 1, sky: '#7a5a4a' },
];

function figureEight(rx, ry, count) {
  const pts = [];
  for (let k = 0; k < count; k += 1) {
    const t = (k / count) * Math.PI * 2;
    pts.push([rx * Math.sin(t), ry * Math.sin(2 * t)]);
  }
  return pts;
}

/** The eight Grand Prix circuits, in championship order. Points are in UNITs; start is between points 0 and 1. */
export const GRAND_PRIX = [
  { name: 'KIDNEY BEAN', biome: 'salt', weather: 'clear', laps: 3, points: [[-8, -3.5], [0, -4.6], [8, -3.5], [10.5, 0], [8, 3.6], [3.5, 3.2], [0, 1.4], [-3.5, 3.2], [-8, 3.6], [-10.5, 0]] },
  // Rotated two points on so the start/finish sits at the top of a lobe, the grid on the diagonal, clear of the crossing.
  { name: 'CROSSFIRE EIGHT', biome: 'harbor', weather: 'dusk', laps: 3, crossing: true, points: figureEight(10.5, 5.4, 16).slice(2).concat(figureEight(10.5, 5.4, 16).slice(0, 2)) },
  { name: 'THE FISHHOOK', biome: 'pine', weather: 'rain', laps: 3, points: [[-11, -4.5], [5, -4.5], [10, -2.5], [10.5, 2.5], [7.5, 5], [4.2, 3.6], [4.8, 0.8], [2, -0.6], [-3, 0.8], [-8, 3.2], [-11.5, 1]] },
  { name: 'SERPENT RUN', biome: 'dune', weather: 'clear', laps: 3, points: [[-10, -4.5], [10, -4.5], [12, -0.5], [9, 3], [6, 0.8], [3, 4], [0, 1], [-3, 4], [-6, 1], [-9, 3.6], [-12, 0]] },
  { name: 'ANVIL', biome: 'basalt', weather: 'night', laps: 3, points: [[-9.5, -5], [9.5, -5], [7.5, -1.4], [11, 4], [-11, 4], [-7.5, -1.4]] },
  { name: 'LIGHTNING', biome: 'glacier', weather: 'ash', laps: 3, points: [[-10, -5.5], [-2, -5.5], [2.2, -1.5], [8, -5.5], [11.5, -2.4], [4.5, 5.5], [-0.8, 1.2], [-6, 5.4], [-11.5, 2]] },
  { name: 'CROWN HEIGHTS', biome: 'pine', weather: 'dusk', laps: 3, points: [[-10, 4.5], [-10.5, -4], [-6.5, -0.8], [-3.2, -6], [0, -1.8], [3.2, -6], [6.5, -0.8], [10.5, -4], [10, 4.5]] },
  { name: 'KEYHOLE', biome: 'salt', weather: 'rain', laps: 3, points: [[-2, -9.5], [2, -9.5], [2.2, -1.6], [7.4, 1.6], [5.6, 7.2], [0, 8.8], [-5.6, 7.2], [-7.4, 1.6], [-2.2, -1.6]] },
];

/** Shortest distance between two non-neighbouring parts of a centreline, and whether it crosses itself. */
function clearance(track) {
  const step = 6;
  const gap = Math.ceil((track.width * 3) / track.spacing);
  let min = Infinity;
  for (let i = 0; i < track.n; i += step) {
    for (let j = i + gap; j < track.n; j += step) {
      if (track.n - (j - i) < gap) continue;
      const d = Math.hypot(track.xs[i] - track.xs[j], track.ys[i] - track.ys[j]);
      if (d < min) min = d;
    }
  }
  return min;
}

/** A Wildcard circuit grown from `number` (1-999): jittered radial control points, kept only if raceable. */
export function wildcardPoints(number) {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const rng = createRandom(mixSeed(number, attempt + 101));
    const count = rng.int(7, 12);
    const rx = rng.range(8, 12.5);
    const ry = rng.range(4.5, 7);
    const pts = [];
    for (let k = 0; k < count; k += 1) {
      const t = (k / count) * Math.PI * 2 + rng.range(-0.18, 0.18);
      let r = rng.range(0.55, 1.08);
      if (rng.chance(0.22)) r *= 0.45; // a pinch: makes a hairpin pair
      pts.push([Math.cos(t) * rx * r, Math.sin(t) * ry * r]);
    }
    const info = { name: '', biome: 'salt', weather: 'clear', laps: 3 };
    const track = buildTrack(pts.map((p) => [p[0] * UNIT, p[1] * UNIT]), info);
    if (track.length < 6000 || track.length > 12500) continue;
    if (clearance(track) < track.width * 2.3) continue;
    return { pts, rng };
  }
  return { pts: GRAND_PRIX[0].points, rng: createRandom(number) };
}

/**
 * The circuit for a slot: 'gp:<0-7>' or 'wild:<1-999>', with optional biome / weather overrides.
 */
export function makeCircuit(id, override = {}) {
  const [kind, raw] = id.split(':');
  const num = Number(raw) || 0;
  let def;
  if (kind === 'wild') {
    const { pts, rng } = wildcardPoints(num);
    def = {
      name: placeName(rng),
      biome: rng.pick(BIOMES).id,
      weather: rng.pick(WEATHERS).id,
      laps: 3,
      points: pts,
      wildcard: num,
    };
  } else {
    def = GRAND_PRIX[num % GRAND_PRIX.length];
  }
  const biome = BIOMES.find((b) => b.id === (override.biome ?? def.biome)) ?? BIOMES[0];
  const weather = WEATHERS.find((w) => w.id === (override.weather ?? def.weather)) ?? WEATHERS[0];
  const track = buildTrack(def.points.map((p) => [p[0] * UNIT, p[1] * UNIT]), {
    id,
    name: def.name,
    laps: def.laps,
    crossing: Boolean(def.crossing),
    wildcard: def.wildcard ?? 0,
    biome,
    weather,
  });
  track.decor = scatterDecor(track, createRandom(mixSeed(num + 7, kind.length)));
  return track;
}

/** Trees, rocks, crates and lava vents beside the road, never on it. */
function scatterDecor(track, rng) {
  const items = [];
  const b = track.bounds;
  const tries = Math.floor((b.w * b.h) / 26000);
  for (let k = 0; k < tries; k += 1) {
    const x = b.x + rng() * b.w;
    const y = b.y + rng() * b.h;
    let near = Infinity;
    for (let i = 0; i < track.n; i += 4) {
      const d = (x - track.xs[i]) ** 2 + (y - track.ys[i]) ** 2;
      if (d < near) near = d;
    }
    near = Math.sqrt(near);
    if (near < track.width / 2 + WALL_GAP + 14) continue;
    const kind = rng.pick(track.biome.decor);
    items.push({ x, y, kind, r: rng.range(10, 26), rot: rng() * Math.PI * 2, shade: rng() });
  }
  // Tyre walls on the outside of the sharpest corners: the scrape you can see.
  for (const c of track.corners) {
    if (c.tight < 0.0055) continue;
    const a = track.ang[c.apex];
    const side = -c.dir;
    const off = track.width * 0.5 + WALL_GAP + 10;
    for (let k = -3; k <= 3; k += 1) {
      const i = (c.apex + k * 4 + track.n) % track.n;
      const ai = track.ang[i];
      items.push({ x: track.xs[i] - Math.sin(ai) * off * side, y: track.ys[i] + Math.cos(ai) * off * side, kind: 'tyres', r: 11, rot: a, shade: 0 });
    }
  }
  return items;
}

/** Every circuit a championship can visit: 8 Grand Prix plus 999 Wildcards. */
export const CIRCUIT_COUNT = GRAND_PRIX.length + 999;
