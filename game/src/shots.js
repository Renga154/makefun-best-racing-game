// Screenshot scenes behind ?shot=<name>&seed=N. Each builds a real race with the game's own rules
// and plays it forward with the rivals' autopilot driving every car (the player's included). A
// first run scores every moment of the race for what the scene wants to show; a second, identical
// run stops at the best one. Same seed, same frame.
//   title    the menu over a live attract race: the pack fighting through a bend
//   race     lap 2, the player in a pack braking into a corner
//   scorch   the player sliding over hot rubber on a later lap: the mechanic up close
//   results  the results screen after a Grand Prix
//   garage   the garage before the next race
//   atlas    every circuit outline on one sheet (a development check)
import { makeCircuit } from './circuits.js';
import { createRace, stepRace, classify, PHASE_DONE } from './race.js';
import { createCamera, snapCamera } from './camera.js';
import { startCup, entrantsFor, scoreRace, newSave } from './career.js';
import { tunedStats } from './cars.js';
import { driveRival } from './ai.js';
import { scorchCoverage, ownerAt } from './scorch.js';
import { STEP } from './config.js';

function tick(world) {
  let ctrl = null;
  if (world.player && world.phase !== 0) ctrl = driveRival(world.player, world, STEP);
  stepRace(world, ctrl, STEP);
}

function near(world, car, radius) {
  let count = 0;
  for (const other of world.cars) if (other !== car && Math.hypot(other.x - car.x, other.y - car.y) < radius) count += 1;
  return count;
}

/** Run `make()` once to find the step where `score` peaks (after `from` s, before `to` s), then again to stop there. */
function bestMoment(make, from, to, score) {
  let world = make();
  let best = -Infinity;
  let bestStep = Math.round(from / STEP);
  for (let k = 0; k < to / STEP; k += 1) {
    tick(world);
    if (k * STEP >= from && k % 6 === 0) {
      const s = score(world);
      if (s > best) {
        best = s;
        bestStep = k;
      }
    }
    if (world.phase === PHASE_DONE) break;
  }
  world = make();
  for (let k = 0; k <= bestStep; k += 1) tick(world);
  return world;
}

function baseState(world) {
  return { world, cam: createCamera(), save: newSave(), menuIndex: 0, partIndex: 0, buttons: [] };
}

function garageScene(seed) {
  const save = newSave();
  const cup = startCup(1, seed);
  cup.race = 2;
  cup.points = { YOU: 19 };
  cup.rivals.forEach((r, i) => {
    cup.points[r.name] = [21, 16, 12, 8, 5, 3, 2][i];
  });
  save.classId = 'kiln';
  save.parts = { engine: 2, tyres: 1, nitro: 2, turbo: 1, coolant: 1 };
  save.credits = 640;
  return { ...baseState(null), screen: 'garage', cup, save, partIndex: 4, stats: tunedStats(save.classId, save.parts), nextTrack: makeCircuit(cup.circuits[cup.race]) };
}

export function stageShot(name, seed) {
  if (name === 'atlas') {
    const ids = ['gp:0', 'gp:1', 'gp:2', 'gp:3', 'gp:4', 'gp:5', 'gp:6', 'gp:7', `wild:${seed}`, `wild:${seed + 1}`, `wild:${seed + 2}`, `wild:${seed + 3}`];
    return { screen: 'atlas', tracks: ids.map((id) => makeCircuit(id)), buttons: [] };
  }
  if (name === 'garage') return garageScene(seed);
  const cup = startCup(0, seed);
  const save = newSave();

  if (name === 'title') {
    const make = () => {
      const world = createRace(makeCircuit('gp:6', { weather: 'clear' }), entrantsFor(cup, { classId: 'kiln', parts: {} }), seed);
      world.player.isPlayer = false;
      world.player = null;
      world.countdown = 0.01;
      return world;
    };
    let featured = null;
    const world = bestMoment(make, 30, 75, (w) => {
      let top = -1;
      for (const car of w.cars) {
        const s = near(w, car, 300) * 2 + w.cars.filter((c) => c.drifting && Math.hypot(c.x - car.x, c.y - car.y) < 300).length * 1.5 + (car.drifting ? 2 : 0);
        if (s > top) top = s;
      }
      return top;
    });
    let top = -1;
    for (const car of world.cars) {
      const s = near(world, car, 300) * 2 + (car.drifting ? 2 : 0);
      if (s > top) {
        top = s;
        featured = car;
      }
    }
    const state = baseState(world);
    // Frame the featured car a little right of centre, in the clear band between the logo and the menu.
    state.cam.zoom = 1.45;
    state.cam.x = featured.x - 60 / state.cam.zoom;
    state.cam.y = featured.y - 40 / state.cam.zoom;
    return { ...state, screen: 'title', featured, info: { t: world.clock, car: featured.tag } };
  }

  if (name === 'results') {
    // A podium finish makes the better results screen: try the car classes in order and keep the
    // first whose autopilot race ends in the top two (else the last one tried).
    let world = null;
    for (const classId of ['lance', 'kiln', 'hornet', 'hauler', 'brute', 'moth']) {
      save.classId = classId;
      world = createRace(makeCircuit('gp:5'), entrantsFor(cup, save), seed);
      for (let k = 0; k < 400 / STEP && world.phase !== PHASE_DONE; k += 1) tick(world);
      if (classify(world).findIndex((r) => r.car.isPlayer) <= 1) break;
    }
    const results = classify(world);
    const prize = scoreRace(cup, save, results);
    return { ...baseState(world), screen: 'results', cup, save, results, prize, coverage: scorchCoverage(world.scorch, world.track, world.now) };
  }

  if (name === 'grid') {
    // On the grid, three reds lit, the player revving.
    save.classId = 'kiln';
    const world = createRace(makeCircuit('gp:1'), entrantsFor(cup, save), seed);
    for (let k = 0; k < 1.9 / STEP; k += 1) stepRace(world, { throttle: k * STEP > 1.2, brake: false, steer: 0, handbrake: false }, STEP);
    const state = baseState(world);
    snapCamera(state.cam, world.player, 1.3);
    state.cam.x += Math.cos(world.player.h) * 110;
    state.cam.y += Math.sin(world.player.h) * 110;
    return { ...state, screen: 'race' };
  }
  const scorch = name === 'scorch';
  save.classId = scorch ? 'kiln' : 'hornet';
  const circuit = scorch ? makeCircuit('gp:4') : makeCircuit('gp:3', { weather: 'clear' });
  const make = () => createRace(circuit, entrantsFor(cup, save), seed);
  const world = scorch
    ? bestMoment(make, 40, 80, (w) => {
      const p = w.player;
      const own = p.slick > 0.3 && ownerAt(w.scorch, p.x, p.y, w.now) === p.slot ? 3 : 0;
      return own + (p.drifting ? 3 : 0) + p.slick * 4 + Math.min(2, Math.abs(p.vr) / 150) + near(w, p, 300) * 0.8 + (p.lap >= 2 ? 2 : 0);
    })
    : bestMoment(make, 40, 110, (w) => {
      // Just over the chequered line into the final lap, in a pack.
      const p = w.player;
      const since = w.clock - p.lapStart;
      const line = p.lap === w.laps && since > 0.3 && since < 0.8 ? 8 : 0;
      const flames = w.cars.filter((c) => c.boost > 0 && Math.hypot(c.x - p.x, c.y - p.y) < 300).length;
      return line + near(w, p, 260) * 1.5 + flames + (p.boost > 0 ? 2 : 0) - (p.place === 1 ? 3 : 0) - (p.place > 5 ? 2 : 0);
    });
  const state = baseState(world);
  snapCamera(state.cam, world.player, scorch ? 1.25 : 1.1);
  if (!scorch) {
    // Hold the camera back a little so the chequered line and gantry stay in frame.
    state.cam.x = world.player.x + world.player.vx * 0.05;
    state.cam.y = world.player.y + world.player.vy * 0.05;
  }
  return { ...state, screen: 'race', info: { t: world.clock, lap: world.player.lap, place: world.player.place } };
}
