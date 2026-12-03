// Rival drivers. Each one follows a racing line (inside at the apex, its own lane on the straights),
// brakes for the corner speed the track planned (scaled by its skill and the weather), dodges the
// car ahead, and, if it is a drifter, flicks the handbrake into tight corners: rivals scorch the
// track too. A gentle pack pull keeps the field close all race: leaders ease off a touch, the
// backmarkers find a little more.
import { wrapIndex, pointAt } from './track.js';

/** The racing line: a lateral offset per sample, inside of each corner around its apex. */
export function buildRacingLine(track) {
  const line = new Float32Array(track.n);
  const half = 22;
  for (let i = 0; i < track.n; i += 1) {
    let sum = 0;
    for (let k = -half; k <= half; k += 1) sum += track.curv[wrapIndex(track, i + k)] * (1 - Math.abs(k) / (half + 1));
    line[i] = Math.max(-0.34, Math.min(0.34, sum * 9)) * track.width;
  }
  return line;
}

export function createDriver(rng, index) {
  return {
    lane: rng.range(-0.22, 0.22),
    drifter: rng.chance(0.4),
    nerve: rng.range(0.92, 1.06),
    flick: 0,
    wobble: rng() * 10,
    index,
  };
}

/** Controls for one rival this step. */
export function driveRival(car, world, dt) {
  const { track, line, cars, player, now } = world;
  const d = car.driver;
  const speed = Math.max(car.speed, 1);
  const look = Math.round(9 + speed * 0.055);
  const ahead = wrapIndex(track, car.idx + look);

  // Steer at a point down the racing line, nudged by its lane and away from anyone close ahead.
  let lateral = line[ahead] * 0.8 + d.lane * track.width * (1 - Math.min(1, Math.abs(track.curv[ahead]) * 120));
  for (const other of cars) {
    if (other === car) continue;
    const gap = other.progress - car.progress;
    if (gap > 0 && gap < 9 && Math.abs(other.lateral - car.lateral) < 26) {
      lateral += other.lateral > car.lateral ? -34 : 34;
      break;
    }
  }
  lateral = Math.max(-track.width * 0.4, Math.min(track.width * 0.4, lateral));
  const target = pointAt(track, ahead, lateral);
  let diff = Math.atan2(target.y - car.y, target.x - car.x) - car.h;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.6));

  // Speed: the slowest planned corner speed in the braking zone ahead.
  let limit = Infinity;
  const scan = Math.round(6 + speed * 0.03);
  for (let k = 2; k <= scan; k += 2) limit = Math.min(limit, track.vmax[wrapIndex(track, car.idx + k)]);
  let pace = car.skill * d.nerve * (0.94 + 0.06 * track.weather.grip);
  if (player && !player.finished) {
    const gap = (car.progress - player.progress) * track.spacing;
    // Pack pull: proportional to the gap, capped, so the field breathes but never strings out.
    const pull = 1 - Math.max(-0.06, Math.min(0.06, gap / 7000));
    pace *= pull;
    car.pull = pull;
  }
  if (car.slick > 0.3) pace *= 0.95;
  const want = Math.min(limit * pace, car.stats.top * 1.3);

  // Drifters flick the handbrake into tight corners when they arrive hot.
  if (d.flick > 0) d.flick -= dt;
  const tight = Math.abs(track.curv[wrapIndex(track, car.idx + 8)]);
  if (d.drifter && d.flick <= 0 && tight > 0.005 && speed > want * 0.98 && speed > 230) d.flick = 0.3;

  const wobble = Math.sin(now * 0.7 + d.wobble) * 0.05;
  return {
    throttle: speed < want * 0.985,
    brake: speed > want * 1.08 && d.flick <= 0,
    steer: Math.max(-1, Math.min(1, steer + wobble)),
    handbrake: d.flick > 0.05,
  };
}
