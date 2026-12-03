// The championship: three cups of four races, a generated grid of seven rivals per cup, points
// and prize credits after each race, and the player's garage (car class, part levels, credits)
// saved in localStorage between visits.
import { CUP_RACES, PARTS, PART_LEVELS, POINTS, PRIZES, SAVE_KEY, CAR_CLASSES } from './config.js';
import { createRandom, mixSeed } from './random.js';
import { driverName, tagOf, teamName } from './names.js';

export const CUPS = [
  { id: 'ember', name: 'EMBER CUP', circuits: ['gp:0', 'gp:1', 'gp:2', 'gp:3'], skill: 0.9 },
  { id: 'inferno', name: 'INFERNO CUP', circuits: ['gp:4', 'gp:5', 'gp:6', 'gp:7'], skill: 0.97 },
  { id: 'wild', name: 'WILDCARD CUP', circuits: null, skill: 1.0 },
];

const RIVAL_COLORS = ['#2e86de', '#e84393', '#20bf6b', '#f7c548', '#8854d0', '#eb3b5a', '#0fb9b1', '#dfe6e9'];
export const PLAYER_COLOR = '#ff5a1f';

export function newSave() {
  return { classId: 'hornet', parts: {}, credits: 200, cupsWon: [], bestTimes: {} };
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (raw) return { ...newSave(), ...JSON.parse(raw) };
  } catch {
    // Storage off: start fresh each visit.
  }
  return newSave();
}

export function storeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Ignore: progress lasts this visit only.
  }
}

/** Circuit number 1..1007 (1-8 the Grand Prix layouts, 9-1007 the Wildcards) to its id. */
export function circuitId(number) {
  return number <= 8 ? `gp:${number - 1}` : `wild:${number - 8}`;
}

/**
 * A fresh cup: its circuits and its seven rivals, all from `seed`. `quick` (a circuit number)
 * makes a one-race Quick Race on that circuit instead.
 */
export function startCup(cupIndex, seed, quick = 0) {
  const cup = quick ? { name: `QUICK RACE #${quick}`, circuits: [circuitId(quick)], skill: 0.95 } : CUPS[cupIndex];
  const rng = createRandom(mixSeed(seed, cupIndex + 11));
  const circuits = cup.circuits ?? Array.from({ length: CUP_RACES }, () => `wild:${rng.int(1, 999)}`);
  const rivals = [];
  const used = new Set();
  for (let k = 0; k < 7; k += 1) {
    // No two rivals share a first name or a timing-tower tag.
    let name = driverName(rng);
    while (used.has(name.split(' ')[0]) || used.has(tagOf(name))) name = driverName(rng);
    used.add(name.split(' ')[0]);
    used.add(tagOf(name));
    const parts = {};
    for (const part of PARTS) parts[part.id] = Math.min(PART_LEVELS - 1, rng.int(0, cupIndex + 1));
    rivals.push({
      name,
      tag: tagOf(name),
      team: teamName(rng),
      color: RIVAL_COLORS[k],
      trim: k % 2 ? '#111111' : '#ffffff',
      classId: rng.pick(CAR_CLASSES).id,
      parts,
      skill: cup.skill + rng.range(-0.05, 0.04) + k * 0.006,
      number: rng.int(2, 99),
    });
  }
  return { cupIndex, name: cup.name, circuits, total: circuits.length, quick, rivals, race: 0, points: { YOU: 0 }, history: [], seed };
}

/** The eight entrants for the cup's next race, the player starting from the back half of the grid. */
export function entrantsFor(cup, save) {
  const player = { name: 'YOU', tag: 'YOU', team: 'Scorchline', color: PLAYER_COLOR, trim: '#ffffff', classId: save.classId, parts: save.parts, isPlayer: true, skill: 1, number: 7 };
  const field = cup.rivals.slice();
  // Grid order: reverse championship standing for rivals, player slots in at 6th.
  field.sort((a, b) => (cup.points[a.name] ?? 0) - (cup.points[b.name] ?? 0) || a.skill - b.skill);
  field.reverse();
  field.splice(5, 0, player);
  return field;
}

/** Bank a finished race: points, prize credits and the history line. Returns credits won. */
export function scoreRace(cup, save, rows) {
  let prize = 0;
  rows.forEach((row, place) => {
    const key = row.car.isPlayer ? 'YOU' : row.car.name;
    cup.points[key] = (cup.points[key] ?? 0) + (POINTS[place] ?? 0);
    if (row.car.isPlayer) prize = PRIZES[place] ?? 0;
  });
  const me = rows.findIndex((r) => r.car.isPlayer);
  cup.history.push({ circuit: cup.circuits[cup.race], place: me + 1 });
  save.credits += prize;
  cup.race += 1;
  if (!cup.quick && cup.race >= cup.total && standings(cup)[0].name === 'YOU' && !save.cupsWon.includes(CUPS[cup.cupIndex].id)) save.cupsWon.push(CUPS[cup.cupIndex].id);
  storeSave(save);
  return prize;
}

export function standings(cup) {
  const names = ['YOU', ...cup.rivals.map((r) => r.name)];
  return names.map((name) => ({ name, points: cup.points[name] ?? 0, color: name === 'YOU' ? PLAYER_COLOR : cup.rivals.find((r) => r.name === name).color })).sort((a, b) => b.points - a.points);
}

/** Buy the next level of a part if the credits allow. */
export function buyPart(save, partId) {
  const part = PARTS.find((p) => p.id === partId);
  const level = save.parts[partId] ?? 0;
  if (!part || level >= PART_LEVELS - 1) return false;
  const cost = part.cost[level];
  if (save.credits < cost) return false;
  save.credits -= cost;
  save.parts[partId] = level + 1;
  storeSave(save);
  return true;
}
