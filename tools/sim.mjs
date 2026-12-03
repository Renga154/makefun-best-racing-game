// Headless race check for tuning: runs a full race on each Grand Prix circuit (and a few Wildcards)
// with every car on the rivals' autopilot, and prints the lap time, how spread out the field
// finished, how much scorch was laid, and how often the player's car went off.
// Usage: node tools/sim.mjs [seed]
import { makeCircuit } from '../game/src/circuits.js';
import { createRace, stepRace, classify } from '../game/src/race.js';
import { startCup, entrantsFor, newSave } from '../game/src/career.js';
import { driveRival } from '../game/src/ai.js';
import { scorchCoverage } from '../game/src/scorch.js';
import { STEP } from '../game/src/config.js';

const seed = Number(process.argv[2] ?? 1);

if (process.argv.includes('--career')) {
  // Every cup start to finish, plus every Wildcard number built once: nothing may throw.
  const { CUPS, scoreRace, standings } = await import('../game/src/career.js');
  const save = newSave();
  for (let c = 0; c < CUPS.length; c += 1) {
    const cup = startCup(c, seed);
    while (cup.race < 4) {
      const world = createRace(makeCircuit(cup.circuits[cup.race]), entrantsFor(cup, save), seed + cup.race);
      for (let k = 0; k < 60 * 400 && !world.player.finished; k += 1) stepRace(world, world.phase === 0 ? null : driveRival(world.player, world, STEP), STEP);
      const prize = scoreRace(cup, save, classify(world));
      console.log(`${cup.name} R${cup.race} ${world.track.name}: P${classify(world).findIndex((r) => r.car.isPlayer) + 1} +${prize}cr`);
    }
    console.log(`  standings: ${standings(cup).map((r) => `${r.name.split(' ')[0]} ${r.points}`).join(', ')}`);
  }
  const t0 = Date.now();
  let shortest = Infinity;
  let longest = 0;
  for (let n = 1; n <= 999; n += 1) {
    const t = makeCircuit(`wild:${n}`);
    shortest = Math.min(shortest, t.length);
    longest = Math.max(longest, t.length);
  }
  console.log(`999 wildcards built in ${Date.now() - t0} ms, lengths ${shortest}-${longest}, credits ${save.credits}`);
  process.exit(0);
}
const ids = ['gp:0', 'gp:1', 'gp:2', 'gp:3', 'gp:4', 'gp:5', 'gp:6', 'gp:7', 'wild:11', 'wild:222', 'wild:777'];
for (const id of ids) {
  const track = makeCircuit(id);
  const cup = startCup(0, seed);
  const save = newSave();
  const world = createRace(track, entrantsFor(cup, save), seed);
  let off = 0;
  let steps = 0;
  let midSpread = 0;
  while (steps < 60 * 400) {
    const ctrl = world.phase === 0 ? null : driveRival(world.player, world, STEP);
    stepRace(world, ctrl, STEP);
    if (world.player.offroad) off += 1;
    steps += 1;
    if (world.player.lap === 2 && !midSpread) {
      const ps = world.cars.map((c) => c.progress);
      midSpread = ((Math.max(...ps) - Math.min(...ps)) * track.spacing).toFixed(0);
    }
    if (world.cars.every((c) => c.finished)) break;
  }
  const rows = classify(world);
  const spread = rows[rows.length - 1].time - rows[0].time;
  const lap = world.player.bestLap;
  console.log(`${track.name.padEnd(18)} len ${String(track.length).padStart(5)} turns ${String(track.corners.length).padStart(2)} lap ${lap.toFixed(1)}s spread ${spread.toFixed(1)}s mid ${midSpread}px marks ${world.scorch.laidTotal} cover ${(scorchCoverage(world.scorch, track, world.now) * 100).toFixed(0)}% off ${(off / steps * 100).toFixed(1)}% P${rows.findIndex((r) => r.car.isPlayer) + 1}`);
}
