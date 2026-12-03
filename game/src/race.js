// One race: the grid behind the chequered line, the start lights, laps and positions, car-to-car
// contact, and the finish. Pure simulation: input comes in as the player's controls, and the
// renderer reads the world this returns.
import { COUNTDOWN, DRIFT, FIELD_SIZE } from './config.js';
import { createCar, stepCar, bump, tunedStats } from './cars.js';
import { buildRacingLine, createDriver, driveRival } from './ai.js';
import { createScorch } from './scorch.js';
import { createFx, emit, popup, stepFx, SMOKE, SPARK, DUST, FLAME, EMBER } from './fx.js';
import { pointAt, wrapIndex } from './track.js';
import { createRandom, mixSeed } from './random.js';

export const PHASE_GRID = 0;
export const PHASE_RACE = 1;
export const PHASE_DONE = 2;

/** Events the main loop and sound react to. */
export const EV_LIGHT = 1;
export const EV_GO = 2;
export const EV_LAP = 4;
export const EV_FINISH = 8;
export const EV_BUMP = 16;
export const EV_BOOST = 32;
export const EV_DRIFT = 64;

/**
 * @param track  a built circuit
 * @param entrants  [{ name, tag, team, color, trim, classId, parts, isPlayer, skill }]
 * @param seed  makes the rivals' personalities
 */
export function createRace(track, entrants, seed) {
  const rng = createRandom(mixSeed(seed, 77));
  const line = buildRacingLine(track);
  const cars = entrants.slice(0, FIELD_SIZE).map((e, slot) => {
    const car = createCar(slot, { ...e, stats: tunedStats(e.classId, e.parts) });
    car.driver = createDriver(rng, slot);
    // Grid: two columns, staggered, behind the line; slot 0 on pole.
    const back = 4 + slot * 5;
    const spot = pointAt(track, wrapIndex(track, -back), slot % 2 === 0 ? 26 : -26);
    car.x = spot.x;
    car.y = spot.y;
    car.h = spot.a;
    car.idx = wrapIndex(track, -back);
    car.lastIdx = car.idx;
    car.progress = -back;
    return car;
  });
  return {
    track,
    line,
    cars,
    player: cars.find((c) => c.isPlayer) ?? null,
    scorch: createScorch(track),
    fx: createFx(),
    rng,
    now: 0,
    clock: 0,
    phase: PHASE_GRID,
    countdown: COUNTDOWN,
    laps: track.laps,
    order: cars.slice(),
    finishOrder: [],
    doneTimer: 0,
    lightsShown: 0,
  };
}

function updateProgress(world, car) {
  const n = world.track.n;
  let delta = car.idx - car.lastIdx;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  delta = Math.max(-40, Math.min(40, delta));
  car.lastIdx = car.idx;
  const before = Math.floor(car.progress / n);
  car.progress += delta;
  const after = Math.floor(car.progress / n);
  let events = 0;
  if (after > before && after >= 1 && !car.finished) {
    const lapTime = world.clock - car.lapStart;
    car.lapStart = world.clock;
    car.lapTimes.push(lapTime);
    if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
    if (after >= world.laps) {
      car.finished = true;
      car.finishTime = world.clock;
      world.finishOrder.push(car);
      events |= EV_FINISH;
    } else if (car.isPlayer) events |= EV_LAP;
  }
  car.lap = Math.min(world.laps, Math.max(1, after + 1));
  return events;
}

function sortOrder(world) {
  world.order.sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.progress - a.progress;
  });
  world.order.forEach((car, i) => {
    car.place = i + 1;
  });
}

/** Slipstream: tucked in within 170 px behind another car, roughly in line, you get a tow. */
function updateSlipstream(world, dt) {
  for (const car of world.cars) {
    car.draft = Math.max(0, (car.draft ?? 0) - dt);
    if (car.speed < 200) continue;
    const fx = Math.cos(car.h);
    const fy = Math.sin(car.h);
    for (const other of world.cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const along = dx * fx + dy * fy;
      const side = Math.abs(-dx * fy + dy * fx);
      if (along > 30 && along < 170 && side < 26) {
        car.draft = 0.3;
        break;
      }
    }
  }
}

function carEffects(world, car, flags, dt) {
  const fx = world.fx;
  const rng = world.rng;
  const back = car.stats.length * 0.45;
  const bx = car.x - Math.cos(car.h) * back;
  const by = car.y - Math.sin(car.h) * back;
  if (car.drifting && rng() < 0.45) {
    const hot = car.speed / car.stats.top;
    emit(fx, SMOKE, bx + (rng() - 0.5) * 14, by + (rng() - 0.5) * 14, car.vx * 0.15 + (rng() - 0.5) * 40, car.vy * 0.15 + (rng() - 0.5) * 40, 0.6 + rng() * 0.5, 4 + rng() * 4, world.track.weather.rain ? '#cfd6de' : '#e9e4dc');
    if (rng() < 0.35 + hot * 0.4) emit(fx, EMBER, bx, by, (rng() - 0.5) * 120, (rng() - 0.5) * 120, 0.5 + rng() * 0.4, 2 + rng() * 2, '#ffb347');
  }
  if (flags & 8) {
    for (let k = 0; k < 10; k += 1) emit(fx, SPARK, car.x, car.y, (rng() - 0.5) * 380, (rng() - 0.5) * 380, 0.3 + rng() * 0.3, 2, '#ffe9a0');
    if (car.isPlayer) fx.shake = Math.min(1, fx.shake + 0.5);
  }
  if (flags & 4 && rng() < 0.6) emit(fx, DUST, bx, by, car.vx * 0.3 + (rng() - 0.5) * 60, car.vy * 0.3 + (rng() - 0.5) * 60, 0.8, 9 + rng() * 8, world.track.biome.ground2);
  if (car.boost > 0) {
    for (let k = 0; k < 2; k += 1) emit(fx, FLAME, bx, by, -Math.cos(car.h) * 260 + (rng() - 0.5) * 60, -Math.sin(car.h) * 260 + (rng() - 0.5) * 60, 0.18 + rng() * 0.12, 6 + rng() * 5, k ? '#ffd23f' : '#ff5a1f');
  }
  if (flags & 2) popup(fx, car.isPlayer ? 'BOOST!' : '', car.x, car.y - 30, '#ffd23f', car.isPlayer);
  if (car.isPlayer && car.slick > 0.45 && !car.drifting && rng() < dt * 1.5) popup(fx, 'SLICK!', car.x, car.y - 34, '#7fe3ff');
}

/** Advance the race by dt with the player's controls. Returns EV_* flags. */
export function stepRace(world, playerCtrl, dt) {
  let events = 0;
  world.now += dt;
  stepFx(world.fx, dt, world.rng);
  if (world.phase === PHASE_GRID) {
    const before = Math.ceil(world.countdown);
    world.countdown -= dt;
    const after = Math.ceil(world.countdown);
    if (after < before && after >= 1 && after <= 3) events |= EV_LIGHT;
    // Revving on the grid: hold throttle through the last light for a launch boost; too early stalls the launch.
    if (world.player && playerCtrl) {
      const p = world.player;
      if (playerCtrl.throttle) p.rev = (p.rev ?? 0) + dt;
      else p.rev = 0;
    }
    if (world.countdown <= 0) {
      world.phase = PHASE_RACE;
      events |= EV_GO;
      world.fx.flash = 1;
      for (const car of world.cars) {
        car.lapStart = 0;
        const launch = car.isPlayer ? (car.rev > 0 && car.rev < 1.2 ? 0.9 : car.rev >= 1.2 ? 0 : 0.2) : 0.25 + car.driver.nerve * 0.3;
        car.boost = launch;
        if (car.isPlayer && launch > 0.5) popup(world.fx, 'PERFECT START', car.x, car.y - 40, '#7dff8a', true);
      }
    }
    return events;
  }
  world.clock += dt;
  updateSlipstream(world, dt);
  for (const car of world.cars) {
    let ctrl;
    if (car.isPlayer && !car.finished && playerCtrl) ctrl = playerCtrl;
    else ctrl = driveRival(car, world, dt);
    const wasDrifting = car.drifting;
    const flags = stepCar(car, ctrl, world, dt);
    if (car.isPlayer && flags & 2) events |= EV_BOOST;
    if (car.isPlayer && flags & 8) events |= EV_BUMP;
    if (car.isPlayer) {
      // Facing back down the track at speed for a moment: WRONG WAY.
      const cos = Math.cos(car.h - world.track.ang[car.idx]);
      car.wrongWay = cos < -0.3 && car.speed > 40 ? (car.wrongWay ?? 0) + dt : 0;
    }
    if (car.isPlayer && car.drifting && !wasDrifting) events |= EV_DRIFT;
    carEffects(world, car, flags, dt);
    events |= updateProgress(world, car) & (car.isPlayer ? EV_LAP | EV_FINISH : 0);
  }
  for (let i = 0; i < world.cars.length; i += 1) {
    for (let j = i + 1; j < world.cars.length; j += 1) {
      const a = world.cars[i];
      const b = world.cars[j];
      const hit = bump(a, b);
      if (hit > 40) {
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        for (let k = 0; k < Math.min(14, hit / 12); k += 1) emit(world.fx, SPARK, mx, my, (world.rng() - 0.5) * 420, (world.rng() - 0.5) * 420, 0.25 + world.rng() * 0.3, 2, '#fff2a8');
        if (a.isPlayer || b.isPlayer) {
          events |= EV_BUMP;
          world.fx.shake = Math.min(1, world.fx.shake + hit / 300);
        }
      }
    }
  }
  sortOrder(world);
  if (world.player && world.player.finished && world.phase === PHASE_RACE) world.phase = PHASE_DONE;
  if (world.phase === PHASE_DONE) world.doneTimer += dt;
  return events;
}

/**
 * Final classification once the player is home: cars still running are placed by where they are,
 * with a finish time projected from their pace.
 */
export function classify(world) {
  const n = world.track.n;
  const total = world.laps * n;
  const rows = world.cars.map((car) => {
    let time = car.finishTime;
    if (!car.finished) {
      const pace = Math.max(1, car.progress) / Math.max(1, world.clock);
      time = world.clock + (total - car.progress) / Math.max(pace, 1);
    }
    return { car, time, best: car.bestLap || time / world.laps };
  });
  rows.sort((a, b) => a.time - b.time);
  return rows;
}

/** Rough share of the boost the player earned in this race (for the results screen). */
export function driftSummary(car) {
  return { marks: car.stats_marks, drift: Math.round(car.driftScore), boostSeconds: DRIFT.burst };
}
