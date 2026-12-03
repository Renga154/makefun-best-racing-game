// SCORCHLINE tuning in one place: the fixed step, the unit conversions, the four car classes, the
// garage parts and the championship rules. Every other module reads its numbers from here.

export const STEP = 1 / 60;
export const SAVE_KEY = 'scorchline.save.v1';

/** World pixels per second to the km/h the speedometer shows. */
export const KMH = 0.62;
export const TRACK_WIDTH = 128;
export const CAR_LENGTH = 38;
export const CAR_WIDTH = 19;
export const FIELD_SIZE = 8;
export const LAPS = 3;
export const COUNTDOWN = 3.4;

/**
 * Car classes. Each one handles differently and has its own silhouette in render-cars.js:
 * accel (px/s²), top (px/s), grip (lateral damping /s), turn (rad/s at full lock), brake (px/s²),
 * mass (for bumps), heat (how strongly its drifts scorch the track, 0..1).
 */
export const CAR_CLASSES = [
  { id: 'hornet', name: 'HORNET', role: 'light & twitchy', accel: 520, top: 455, grip: 7.4, turn: 3.55, brake: 820, mass: 0.85, heat: 0.75, length: 34, width: 17 },
  { id: 'brute', name: 'BRUTE', role: 'heavy, grips hard', accel: 430, top: 440, grip: 9.2, turn: 2.75, brake: 980, mass: 1.35, heat: 0.55, length: 40, width: 23 },
  { id: 'lance', name: 'LANCE', role: 'top-speed needle', accel: 470, top: 505, grip: 6.3, turn: 2.6, brake: 760, mass: 1.0, heat: 0.9, length: 44, width: 17 },
  { id: 'kiln', name: 'KILN', role: 'drift monster', accel: 490, top: 465, grip: 5.4, turn: 3.25, brake: 800, mass: 1.05, heat: 1.0, length: 38, width: 21 },
  { id: 'moth', name: 'MOTH', role: 'three-wheel dart', accel: 560, top: 430, grip: 8.0, turn: 3.9, brake: 860, mass: 0.7, heat: 0.6, length: 30, width: 16 },
  { id: 'hauler', name: 'HAULER', role: 'pickup bruiser', accel: 410, top: 485, grip: 7.0, turn: 2.5, brake: 900, mass: 1.6, heat: 0.7, length: 46, width: 22 },
];

/** Garage parts: each has 4 levels bought with prize credits; `stat` and `per` say what a level adds. */
export const PARTS = [
  { id: 'engine', name: 'ENGINE', stat: 'top', per: 0.035, cost: [120, 220, 360] },
  { id: 'turbo', name: 'TURBO', stat: 'accel', per: 0.06, cost: [100, 200, 320] },
  { id: 'tyres', name: 'TYRES', stat: 'grip', per: 0.06, cost: [110, 210, 340] },
  { id: 'brakes', name: 'BRAKES', stat: 'brake', per: 0.1, cost: [80, 160, 260] },
  { id: 'nitro', name: 'NITRO TANK', stat: 'boost', per: 0.15, cost: [130, 240, 380] },
  { id: 'coolant', name: 'COOLANT', stat: 'cool', per: 0.18, cost: [90, 180, 300] },
];
export const PART_LEVELS = 4;

/** Championship points by finishing place, and the prize credits that go with them. */
export const POINTS = [12, 9, 7, 5, 4, 3, 2, 1];
export const PRIZES = [300, 220, 170, 130, 100, 80, 60, 40];
export const CUP_RACES = 4;

/** The drift mechanic. */
export const DRIFT = {
  /** Lateral speed (px/s) above which a car is drifting and lays scorch. */
  slip: 88,
  /** Boost charge gained per second of full drift. */
  charge: 0.55,
  /** Boost seconds released per unit of charge when the drift ends. */
  burst: 2.2,
  /** Extra top speed and thrust while boosting. */
  boostTop: 1.22,
  boostAccel: 1.9,
  /** Seconds a scorch mark stays slick: about two laps. */
  life: 46,
  /** Seconds a mark glows red-hot after it is laid. */
  hot: 9,
  /** How much grip a fully slick patch takes away (fraction). */
  slick: 0.65,
};

export const OFFROAD = { grip: 0.7, drag: 1.6, top: 0.55 };
/** How far past the road edge the gravel trap runs before the barrier. */
export const WALL_GAP = 92;
