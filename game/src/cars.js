// A car and its handling model. Top-down arcade physics: the car keeps a world velocity, splits it
// into forward and sideways parts each step, and the tyres bleed the sideways part away at a rate
// set by grip. Steer harder than the grip allows (or pull the handbrake, or hit slick scorch) and
// the sideways part survives: that is a drift. Drifting charges a boost that fires when the drift
// ends, and lays the burning rubber that makes the next lap slippery.
import { CAR_CLASSES, DRIFT, OFFROAD, PARTS, WALL_GAP } from './config.js';
import { locate } from './track.js';
import { layMark, slickAt } from './scorch.js';

/** Class stats with the garage parts applied (`parts` maps part id to level 0..3). */
export function tunedStats(classId, parts = {}) {
  const base = CAR_CLASSES.find((c) => c.id === classId) ?? CAR_CLASSES[0];
  const stats = { ...base, boost: 1, cool: 0 };
  for (const part of PARTS) {
    const level = parts[part.id] ?? 0;
    if (part.stat === 'boost') stats.boost = 1 + part.per * level;
    else if (part.stat === 'cool') stats.cool = part.per * level;
    else stats[part.stat] *= 1 + part.per * level;
  }
  return stats;
}

export function createCar(slot, options) {
  return {
    slot,
    name: options.name,
    tag: options.tag,
    team: options.team ?? '',
    color: options.color,
    trim: options.trim ?? '#ffffff',
    number: options.number ?? slot + 1,
    isPlayer: Boolean(options.isPlayer),
    skill: options.skill ?? 1,
    stats: options.stats,
    x: 0,
    y: 0,
    h: 0,
    vx: 0,
    vy: 0,
    yaw: 0,
    steer: 0,
    idx: 0,
    lastIdx: 0,
    lateral: 0,
    progress: 0,
    lap: 1,
    finished: false,
    finishTime: 0,
    lapStart: 0,
    lapTimes: [],
    bestLap: 0,
    place: slot + 1,
    boost: 0,
    charge: 0,
    drifting: false,
    driftTime: 0,
    driftScore: 0,
    calm: 0,
    slick: 0,
    offroad: false,
    scrape: 0,
    wheels: null,
    speed: 0,
    vf: 0,
    vr: 0,
    stats_marks: 0,
    spins: 0,
  };
}

function rearWheels(car) {
  const fx = Math.cos(car.h);
  const fy = Math.sin(car.h);
  const back = car.stats.length * 0.34;
  const side = car.stats.width * 0.42;
  return [
    car.x - fx * back - fy * side,
    car.y - fy * back + fx * side,
    car.x - fx * back + fy * side,
    car.y - fy * back - fx * side,
  ];
}

/**
 * Advance one car by dt. `ctrl` is { throttle, brake, steer (-1..1), handbrake }.
 * Returns event flags for the effects layer: 1 drift start, 2 boost fired, 4 offroad, 8 barrier hit.
 */
export function stepCar(car, ctrl, world, dt) {
  const { track, scorch, now } = world;
  const s = car.stats;
  const weather = track.weather;
  let events = 0;
  const fx = Math.cos(car.h);
  const fy = Math.sin(car.h);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vr = car.vx * rx + car.vy * ry;

  const where = locate(track, car.x, car.y, car.idx);
  car.idx = where.i;
  car.lateral = where.lateral;
  // The barrier at the far edge of the gravel trap: push back in, kill the outward speed, scrape.
  const wall = track.width / 2 + WALL_GAP;
  if (Math.abs(where.lateral) > wall) {
    const a = track.ang[where.i];
    const side = Math.sign(where.lateral);
    const nx = -Math.sin(a) * side;
    const ny = Math.cos(a) * side;
    const excess = Math.abs(where.lateral) - wall;
    car.x -= nx * excess;
    car.y -= ny * excess;
    const out = car.vx * nx + car.vy * ny;
    if (out > 0) {
      car.vx -= nx * out * 1.4;
      car.vy -= ny * out * 1.4;
      car.vx *= 0.9;
      car.vy *= 0.9;
      if (out > 60) events |= 8;
    }
    car.scrape = 0.3;
    car.lateral = wall * side;
  }
  car.offroad = Math.abs(where.lateral) > track.width * 0.5 + 4;
  car.slick = slickAt(scorch, car.x, car.y, now);

  let grip = s.grip * weather.grip * (1 - DRIFT.slick * car.slick);
  if (car.offroad) grip *= OFFROAD.grip;
  if (ctrl.handbrake) grip *= 0.24;
  const boosting = car.boost > 0;
  // `pull` is the rivals' pack pull (1 for the player); `draft` is the slipstream behind another car.
  let top = s.top * (boosting ? DRIFT.boostTop : 1) * (car.pull ?? 1) * (car.draft > 0 ? 1.07 : 1);
  if (car.offroad) top *= OFFROAD.top;

  if (ctrl.throttle) {
    const push = s.accel * (boosting ? DRIFT.boostAccel : 1);
    const ratio = vf / top;
    vf += push * Math.max(0, 1 - ratio * ratio) * dt;
  } else if (boosting) {
    vf += s.accel * 0.6 * dt;
  }
  if (ctrl.brake) {
    if (vf > 30) vf -= s.brake * dt;
    else vf = Math.max(-140, vf - 260 * dt);
  }
  if (ctrl.handbrake) vf -= vf * 0.55 * dt;
  vf -= vf * 0.18 * dt;
  if (vf > top) vf -= (vf - top) * 2.2 * dt;
  if (car.offroad) vf -= vf * OFFROAD.drag * dt;

  // Steering: full lock bites at walking pace, softens towards top speed, and opens up in a drift.
  const speedAbs = Math.abs(vf);
  const bite = Math.min(1, speedAbs / 120) * (1 - 0.38 * Math.min(1, speedAbs / s.top));
  const yawTarget = ctrl.steer * s.turn * bite * (ctrl.handbrake || car.drifting ? 1.3 : 1) * Math.sign(vf || 1);
  car.yaw += (yawTarget - car.yaw) * Math.min(1, dt * 14);
  car.h += car.yaw * dt;
  car.steer = ctrl.steer;

  vr *= Math.exp(-grip * dt);
  const nfx = Math.cos(car.h);
  const nfy = Math.sin(car.h);
  // Re-split: turning the body leaves the old velocity partly sideways, which is where slides come from.
  const vx = fx * vf + rx * vr;
  const vy = fy * vf + ry * vr;
  car.vf = vx * nfx + vy * nfy;
  car.vr = vx * -nfy + vy * nfx;
  car.vx = vx;
  car.vy = vy;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
  if (car.boost > 0) car.boost = Math.max(0, car.boost - dt);

  // Drift: a slide fast enough charges boost and lays scorch.
  const slide = Math.abs(car.vr);
  const wasDrifting = car.drifting;
  car.drifting = slide > DRIFT.slip && car.speed > 150 && !car.offroad;
  const wheels = rearWheels(car);
  if (car.drifting) {
    if (!wasDrifting) events |= 1;
    car.calm = 0;
    car.driftTime += dt;
    const strength = Math.min(1, slide / 240);
    car.charge = Math.min(1, car.charge + DRIFT.charge * strength * dt * (0.6 + 0.4 * (car.speed / s.top)));
    car.driftScore += slide * dt * 0.1;
    if (car.wheels) {
      const power = Math.min(1, strength * (0.5 + 0.5 * (car.speed / s.top)) * s.heat * (1 - s.cool) + 0.08);
      layMark(scorch, car.wheels[0], car.wheels[1], wheels[0], wheels[1], power, car.slot, now);
      layMark(scorch, car.wheels[2], car.wheels[3], wheels[2], wheels[3], power, car.slot, now);
      car.stats_marks += 2;
    }
  } else {
    car.calm += dt;
    if (car.charge > 0 && car.calm > 0.12) {
      if (car.charge > 0.1) {
        car.boost = Math.max(car.boost, car.charge * DRIFT.burst * s.boost);
        events |= 2;
      }
      car.charge = 0;
      car.driftTime = 0;
    }
  }
  car.wheels = wheels;
  if (car.offroad && car.speed > 80) events |= 4;
  if (car.scrape > 0) car.scrape = Math.max(0, car.scrape - dt);
  return events;
}

/** Push two overlapping cars apart, trading momentum by mass. Returns the impact speed (0 if none). */
export function bump(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const reach = (a.stats.length + b.stats.length) * 0.36;
  if (dist >= reach || dist === 0) return 0;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = reach - dist;
  const total = a.stats.mass + b.stats.mass;
  a.x -= nx * overlap * (b.stats.mass / total);
  a.y -= ny * overlap * (b.stats.mass / total);
  b.x += nx * overlap * (a.stats.mass / total);
  b.y += ny * overlap * (a.stats.mass / total);
  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel >= 0) return 0;
  const impulse = (-1.4 * rel) / total;
  a.vx -= impulse * b.stats.mass * nx;
  a.vy -= impulse * b.stats.mass * ny;
  b.vx += impulse * a.stats.mass * nx;
  b.vy += impulse * a.stats.mass * ny;
  a.scrape = b.scrape = 0.35;
  return -rel;
}
