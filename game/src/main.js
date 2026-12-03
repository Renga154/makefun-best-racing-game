// Boot and the one loop. Screens: TITLE (menu over a live attract race), GARAGE (car, parts, next
// circuit), RACE, PAUSE and RESULTS. The race advances in fixed 1/60 s steps; the renderer paints
// whatever screen is up. ?shot=<scene>&seed=N stages a screenshot scene instead (see shots.js).
import { STEP } from './config.js';
import { createRandom } from './random.js';
import { createInput } from './input.js';
import { makeCircuit, CIRCUIT_COUNT } from './circuits.js';
import { createRace, stepRace, classify, PHASE_DONE, EV_LIGHT, EV_GO, EV_LAP, EV_FINISH, EV_BUMP, EV_BOOST, EV_DRIFT } from './race.js';
import { createCamera, followCamera, snapCamera } from './camera.js';
import { drawWorld } from './render-world.js';
import { drawHud, drawAttractHud } from './render-hud.js';
import { drawTitle, drawGarage, drawResults, drawPause, drawAtlas } from './render-screens.js';
import { loadSave, startCup, entrantsFor, scoreRace, buyPart, CUPS } from './career.js';
import { tunedStats } from './cars.js';
import { driveRival } from './ai.js';
import { scorchCoverage } from './scorch.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';
import { PARTS, CAR_CLASSES } from './config.js';

const W = 1280;
const H = 720;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const autopilot = params.has('autopilot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

function fit() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fit);
fit();

/** An all-rival race for the title screen's background. */
function attractRace(rng) {
  const cup = startCup(0, seed);
  const track = makeCircuit(cup.circuits[rng.int(0, 3)]);
  const field = cup.rivals.concat([{ ...cup.rivals[0], name: 'Ada Emberwick', tag: 'EMB', color: '#ff5a1f', classId: 'kiln' }]);
  const world = createRace(track, field, seed);
  world.countdown = 0.01;
  return world;
}

/** Paint one frame of whatever screen is up. Shared by the live loop and the screenshot scenes. */
export function paint(state) {
  ctx.clearRect(0, 0, W, H);
  let buttons = [];
  if (state.screen === 'title') {
    drawWorld(ctx, state.world, state.cam, W, H);
    buttons = drawTitle(ctx, W, H, state);
    drawAttractHud(ctx, state.world, state.featured ?? state.world.order[2] ?? state.world.cars[0], W);
  } else if (state.screen === 'garage') {
    buttons = drawGarage(ctx, W, H, state);
  } else if (state.screen === 'atlas') {
    drawAtlas(ctx, W, H, state.tracks);
  } else {
    drawWorld(ctx, state.world, state.cam, W, H);
    if (state.screen !== 'results') drawHud(ctx, state.world, state.cam, W, H);
    if (state.screen === 'pause') buttons = drawPause(ctx, W, H);
    if (state.screen === 'results') buttons = drawResults(ctx, W, H, state);
  }
  state.buttons = buttons;
}

function runGame() {
  const sound = createSound();
  const input = createInput(canvas, () => sound.unlock());
  const rng = createRandom(seed);
  const state = {
    screen: 'title',
    save: loadSave(),
    cup: null,
    world: attractRace(rng),
    cam: createCamera(),
    menuIndex: 0,
    quick: 1 + (seed % CIRCUIT_COUNT),
    partIndex: 0,
    results: null,
    prize: 0,
    coverage: 0,
    buttons: [],
  };
  snapCamera(state.cam, state.world.cars[0], 0.8);

  const announce = (msg) => {
    status.textContent = msg;
  };

  function openGarage() {
    state.screen = 'garage';
    state.stats = tunedStats(state.save.classId, state.save.parts);
    state.nextTrack = makeCircuit(state.cup.circuits[state.cup.race]);
    announce(`Garage. Next: ${state.nextTrack.name}.`);
  }

  function startRace() {
    sound.resume();
    const track = state.nextTrack ?? makeCircuit(state.cup.circuits[state.cup.race]);
    state.world = createRace(track, entrantsFor(state.cup, state.save), seed + state.cup.race);
    snapCamera(state.cam, state.world.player, 1.0);
    state.screen = 'race';
    sound.start();
    announce(`${track.name}. ${track.laps} laps. Lights.`);
  }

  function pauseRace() {
    state.screen = 'pause';
    sound.pause();
    announce('Paused.');
  }

  function resumeRace() {
    state.screen = 'race';
    sound.resume();
  }

  /** Back to the title: engine off, a fresh attract race, camera snapped onto it. */
  function toTitle() {
    sound.stop();
    sound.resume();
    state.screen = 'title';
    state.world = attractRace(rng);
    snapCamera(state.cam, state.world.cars[0], 0.8);
  }

  function finishRace() {
    state.results = classify(state.world);
    state.coverage = scorchCoverage(state.world.scorch, state.world.track, state.world.now);
    state.prize = scoreRace(state.cup, state.save, state.results);
    state.screen = 'results';
    announce(`Finished ${state.results.findIndex((r) => r.car.isPlayer) + 1}.`);
  }

  function act(action) {
    if (!action) return;
    sound.click();
    switch (action.type) {
      case 'cup':
        state.menuIndex = action.index;
        state.cup = action.index >= CUPS.length ? startCup(0, seed, state.quick) : startCup(action.index, seed);
        openGarage();
        break;
      case 'class':
        state.save.classId = action.id;
        state.stats = tunedStats(state.save.classId, state.save.parts);
        break;
      case 'buy':
        buyPart(state.save, action.id);
        state.stats = tunedStats(state.save.classId, state.save.parts);
        break;
      case 'race':
        startRace();
        break;
      case 'resume':
        resumeRace();
        break;
      case 'restart':
        sound.resume();
        startRace();
        break;
      case 'continue':
        if (state.cup.race >= state.cup.total) toTitle();
        else openGarage();
        break;
      case 'menu':
        toTitle();
        break;
      default:
        break;
    }
  }

  function handleKeys() {
    for (const code of input.takePresses()) {
      sound.unlock();
      if (code === 'KeyM') sound.toggle();
      if (state.screen === 'title') {
        const items = CUPS.length + 1;
        if (code === 'ArrowLeft' || code === 'KeyA') state.menuIndex = (state.menuIndex + items - 1) % items;
        if (code === 'ArrowRight' || code === 'KeyD') state.menuIndex = (state.menuIndex + 1) % items;
        if (state.menuIndex === CUPS.length && (code === 'ArrowUp' || code === 'KeyW')) state.quick = (state.quick % CIRCUIT_COUNT) + 1;
        if (state.menuIndex === CUPS.length && (code === 'ArrowDown' || code === 'KeyS')) state.quick = ((state.quick + CIRCUIT_COUNT - 2) % CIRCUIT_COUNT) + 1;
        if (code === 'Enter' || code === 'Space') act({ type: 'cup', index: state.menuIndex });
      } else if (state.screen === 'garage') {
        const classes = CAR_CLASSES.map((c) => c.id);
        const at = classes.indexOf(state.save.classId);
        if (code === 'ArrowLeft' || code === 'KeyA') act({ type: 'class', id: classes[(at + classes.length - 1) % classes.length] });
        if (code === 'ArrowRight' || code === 'KeyD') act({ type: 'class', id: classes[(at + 1) % classes.length] });
        if (code === 'ArrowUp' || code === 'KeyW') state.partIndex = (state.partIndex + PARTS.length - 1) % PARTS.length;
        if (code === 'ArrowDown' || code === 'KeyS') state.partIndex = (state.partIndex + 1) % PARTS.length;
        if (code === 'KeyU') act({ type: 'buy', id: PARTS[state.partIndex].id });
        if (code === 'Enter' || code === 'Space') act({ type: 'race' });
        if (code === 'Escape') act({ type: 'menu' });
      } else if (state.screen === 'race') {
        if (code === 'KeyP' || code === 'Escape') pauseRace();
        else if (code === 'KeyR') startRace();
      } else if (state.screen === 'pause') {
        if (code === 'KeyP' || code === 'Escape' || code === 'Enter') resumeRace();
        else if (code === 'KeyR') startRace();
      } else if (state.screen === 'results') {
        if (code === 'Enter' || code === 'Space') act({ type: 'continue' });
      }
    }
  }

  /** Clicks first, against the buttons the current screen painted last frame. */
  function handleClicks() {
    for (const click of input.takeClicks()) {
      const hit = state.buttons.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
      if (hit) {
        act(hit.action);
        input.takeClicks();
        break;
      }
    }
  }

  function step() {
    if (state.screen === 'title') {
      stepRace(state.world, null, STEP);
      const lead = state.world.order[2] ?? state.world.cars[0];
      followCamera(state.cam, lead, state.world.fx, STEP, state.world.rng);
      if (state.world.cars.every((c) => c.finished) || state.world.clock > 240) {
        state.world = attractRace(rng);
        snapCamera(state.cam, state.world.cars[0], 0.8);
      }
      return;
    }
    if (state.screen !== 'race') return;
    // ?autopilot lets the rivals' driver take the player's car (a demo, and an end-to-end test).
    const ctrl = autopilot && state.world.phase !== 0 ? driveRival(state.world.player, state.world, STEP) : input.controls();
    state.world.player.braking = ctrl.brake;
    const ev = stepRace(state.world, ctrl, STEP);
    followCamera(state.cam, state.world.player, state.world.fx, STEP, state.world.rng);
    sound.engine(state.world.player, state.world.phase);
    if (ev & EV_LIGHT) sound.light();
    if (ev & EV_GO) sound.go();
    if (ev & EV_LAP) {
      sound.lap();
      announce(`Lap ${state.world.player.lap}.`);
    }
    if (ev & EV_FINISH) sound.finish();
    if (ev & EV_BUMP) sound.bump();
    if (ev & EV_BOOST) sound.boost();
    if (ev & EV_DRIFT) sound.skid();
    if (state.world.phase === PHASE_DONE && state.world.doneTimer > 3.2) {
      sound.stop();
      finishRace();
    }
  }

  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const before = state.screen;
    handleClicks();
    if (state.screen === before) handleKeys();
    else input.takePresses();
    while (accumulator >= STEP) {
      step();
      accumulator -= STEP;
    }
    paint(state);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.screen === 'race') pauseRace();
  });
  announce('SCORCHLINE. Choose a cup and press Enter.');
  requestAnimationFrame(frame);
}

function runShot(name) {
  const state = stageShot(name, seed);
  requestAnimationFrame(() => {
    paint(state);
    requestAnimationFrame(() => {
      paint(state);
      window.__shotInfo = state.info ?? null;
      window.__shotReady = true;
    });
  });
}

if (shot) runShot(shot);
else runGame();
