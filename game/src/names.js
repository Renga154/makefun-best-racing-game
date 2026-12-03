// Generated names for the Cinder Isles: rival drivers (first name, surname, team) and Wildcard
// circuit names, all from syllable tables, so every seed brings its own grid.

const FIRST = ['Ada', 'Bram', 'Cyra', 'Dax', 'Elko', 'Fenna', 'Galt', 'Hesper', 'Ivo', 'Juno', 'Kestra', 'Lior', 'Mirela', 'Nox', 'Oona', 'Pell', 'Quill', 'Rhea', 'Soren', 'Tamsin', 'Ulla', 'Vesna', 'Wren', 'Xavi', 'Yara', 'Zed', 'Ines', 'Rook', 'Sable', 'Teo'];
const SUR_A = ['Ash', 'Brand', 'Cinder', 'Dusk', 'Ember', 'Flint', 'Gale', 'Hollow', 'Iron', 'Kettle', 'Lumen', 'Marrow', 'North', 'Oak', 'Pike', 'Quarry', 'Rust', 'Slate', 'Thorn', 'Vale'];
const SUR_B = ['wick', 'ford', 'mere', 'holt', 'stone', 'well', 'gard', 'ley', 'by', 'croft', 'more', 'ridge'];
const TEAMS = ['Kilnworks', 'Saltpan Motors', 'Vantor', 'Redline Coop', 'Basalt Bros', 'Moth & Gear', 'Tidewater', 'Orbital Oil', 'Sunder', 'Glasshouse'];
const PLACE_A = ['Cal', 'Dor', 'Fen', 'Grim', 'Hal', 'Kor', 'Lun', 'Mar', 'Nim', 'Orr', 'Pyr', 'Sel', 'Tor', 'Ul', 'Vor', 'Zan'];
const PLACE_B = ['ava', 'ech', 'ine', 'ost', 'ura', 'ex', 'iel', 'ond', 'arra', 'is'];
const PLACE_C = ['RING', 'LOOP', 'RACEWAY', 'CIRCUIT', 'SPEEDWAY', 'HAIRPINS', 'BENDS'];

/** Every distinct driver the generator can field. */
export const DRIVER_COUNT = FIRST.length * SUR_A.length * SUR_B.length;

export function driverName(rng) {
  return `${rng.pick(FIRST)} ${rng.pick(SUR_A)}${rng.pick(SUR_B)}`;
}

export function teamName(rng) {
  return rng.pick(TEAMS);
}

export function placeName(rng) {
  return `${rng.pick(PLACE_A)}${rng.pick(PLACE_B)} ${rng.pick(PLACE_C)}`.toUpperCase();
}

/** Short three-letter tag for the timing tower. */
export function tagOf(name) {
  const parts = name.split(' ');
  return (parts[1] ?? parts[0]).slice(0, 3).toUpperCase();
}
