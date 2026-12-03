// The menu screens drawn over the game: the title (over a live attract race), the garage (car,
// parts and the next circuit), the race results with championship standings, and pause. Each draw
// returns the clickable buttons it painted so main.js can hit-test the mouse.
import { CAR_CLASSES, PARTS, PART_LEVELS, POINTS, KMH } from './config.js';
import { CIRCUIT_COUNT } from './circuits.js';
import { DRIVER_COUNT } from './names.js';
import { CUPS, standings, PLAYER_COLOR } from './career.js';
import { drawCarPortrait } from './render-cars.js';
import { drawMiniMap, formatTime, panel, text } from './render-hud.js';

const HOT = '#ff6a1f';
const GOLD = '#ffd23f';
const DIM = '#9aa3b5';

function button(ctx, buttons, label, x, y, w, h, action, active = false, size = 26) {
  panel(ctx, x, y, w, h, 10, active ? HOT : 'rgba(255,255,255,0.1)');
  if (active) {
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  }
  text(ctx, label, x + w / 2, y + h / 2 + size * 0.36, size, '#fff', 'center', '900');
  buttons.push({ x, y, w, h, action });
}

/** The SCORCHLINE wordmark with its burning underline. */
export function drawLogo(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.transform(1, 0, -0.18, 1, 0, 0);
  ctx.font = `900 ${size}px system-ui, "Segoe UI", Roboto, sans-serif`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillText('SCORCH', 6, 6);
  const w1 = ctx.measureText('SCORCH').width;
  ctx.fillText('LINE', w1 + 6, 6);
  const g = ctx.createLinearGradient(0, -size, 0, 0);
  g.addColorStop(0, '#ffe27a');
  g.addColorStop(0.55, '#ff8a2a');
  g.addColorStop(1, '#e0300f');
  ctx.fillStyle = g;
  ctx.fillText('SCORCH', 0, 0);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('LINE', w1, 0);
  const total = w1 + ctx.measureText('LINE').width;
  // Burning underline: a tyre streak that cools from white-hot to black.
  const u = ctx.createLinearGradient(0, 0, total, 0);
  u.addColorStop(0, '#16100c');
  u.addColorStop(0.5, '#e0300f');
  u.addColorStop(0.85, '#ffb347');
  u.addColorStop(1, '#fff6d0');
  ctx.fillStyle = u;
  ctx.fillRect(4, size * 0.16, total - 4, size * 0.09);
  ctx.restore();
  return total;
}

export function drawTitle(ctx, W, H, state) {
  const buttons = [];
  // Shade the top and bottom bands only: the live race stays bright in the middle.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(7,8,12,0.88)');
  g.addColorStop(0.3, 'rgba(7,8,12,0.0)');
  g.addColorStop(0.7, 'rgba(7,8,12,0.0)');
  g.addColorStop(1, 'rgba(7,8,12,0.9)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  drawLogo(ctx, 44, 128, 118);
  panel(ctx, 40, 150, 700, 52, 12, 'rgba(255,90,31,0.92)');
  text(ctx, 'DRIFT TO BOOST. YOUR RUBBER BURNS.', 58, 188, 32, '#ffffff', 'left', '900');
  text(ctx, 'Every drift scorches the road — next lap, that rubber is ice.', 44, 236, 22, '#ffffff', 'left', '800', false);
  // Content strip.
  const facts = [[`${CIRCUIT_COUNT}`, 'CIRCUITS'], [`${CAR_CLASSES.length}`, 'CAR CLASSES'], [`${DRIVER_COUNT.toLocaleString('en')}`, 'RIVALS'], ['5', 'WEATHERS'], [`${PARTS.length * (PART_LEVELS - 1)}`, 'UPGRADES']];
  facts.forEach(([big, small], i) => {
    const x = 40 + i * 128;
    panel(ctx, x, 560, 120, 64, 10, 'rgba(10,12,18,0.82)');
    text(ctx, big, x + 60, 596, 30, HOT, 'center', '900');
    text(ctx, small, x + 60, 615, 12, '#e8ecf4', 'center', '800', false);
  });
  CUPS.forEach((cup, i) => {
    const won = state.save.cupsWon.includes(cup.id);
    button(ctx, buttons, `${cup.name}${won ? ' ★' : ''}`, 690 + i * 144, 560, 136, 64, { type: 'cup', index: i }, state.menuIndex === i, 17);
  });
  // Quick Race: any of the circuits by number, ↑↓ to choose.
  const quick = state.quick ?? 1;
  button(ctx, buttons, `QUICK #${quick}`, 690 + 3 * 144, 560, 136, 64, { type: 'cup', index: CUPS.length }, state.menuIndex === CUPS.length, 17);
  if (state.menuIndex === CUPS.length) text(ctx, `↑↓ circuit 1-${CIRCUIT_COUNT}`, 690 + 3 * 144 + 68, 548, 13, GOLD, 'center', '800', false);
  text(ctx, '◀ ▶ choose  ·  ENTER race  ·  ARROWS/WASD drive  ·  SPACE handbrake  ·  P pause  ·  M mute', 40, 662, 16, '#e8ecf4', 'left', '700', false);
  text(ctx, `CREDITS ${state.save.credits}`, W - 40, 662, 18, GOLD, 'right', '900');
  return buttons;
}

function statBar(ctx, label, value, x, y, w) {
  text(ctx, label, x, y + 12, 13, DIM, 'left', '800', false);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x + 70, y + 2, w - 70, 10);
  ctx.fillStyle = HOT;
  ctx.fillRect(x + 70, y + 2, (w - 70) * Math.max(0.05, Math.min(1, value)), 10);
}

export function drawGarage(ctx, W, H, state) {
  const buttons = [];
  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,106,31,0.06)';
  for (let k = 0; k < 18; k += 1) ctx.fillRect(k * 90 - 200, 0, 30, H);
  const cup = state.cup;
  text(ctx, 'GARAGE', 40, 64, 48, '#ffffff', 'left', '900');
  text(ctx, `${cup.name}  ·  RACE ${cup.race + 1} OF ${cup.total}`, 250, 62, 24, GOLD, 'left', '900');
  text(ctx, `CREDITS ${state.save.credits}`, W - 40, 62, 26, GOLD, 'right', '900');
  // Car classes.
  const cw = 590 / CAR_CLASSES.length;
  CAR_CLASSES.forEach((cls, i) => {
    const x = 40 + i * cw;
    const y = 96;
    const w = cw - 6;
    const active = state.save.classId === cls.id;
    panel(ctx, x, y, w, 210, 12, active ? 'rgba(255,106,31,0.3)' : 'rgba(255,255,255,0.06)');
    if (active) {
      ctx.strokeStyle = HOT;
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1.5, y + 1.5, w - 3, 207);
    }
    const car = { stats: cls, color: active ? PLAYER_COLOR : '#8b93a7', trim: '#ffffff', number: 7, steer: 0 };
    drawCarPortrait(ctx, car, x + w / 2, y + 76, 1.9);
    text(ctx, cls.name, x + w / 2, y + 150, 19, '#fff', 'center', '900');
    text(ctx, cls.role, x + w / 2, y + 172, 11, DIM, 'center', '700', false);
    text(ctx, `${Math.round(cls.top * KMH)} km/h`, x + w / 2, y + 196, 13, GOLD, 'center', '800', false);
    buttons.push({ x, y, w, h: 210, action: { type: 'class', id: cls.id } });
  });
  // Stats of the chosen car with parts.
  const st = state.stats;
  panel(ctx, 40, 320, 590, 140, 12, 'rgba(255,255,255,0.06)');
  statBar(ctx, 'SPEED', (st.top - 380) / 220, 60, 340, 260);
  statBar(ctx, 'ACCEL', (st.accel - 380) / 300, 60, 366, 260);
  statBar(ctx, 'GRIP', (st.grip - 4) / 7, 60, 392, 260);
  statBar(ctx, 'BRAKES', (st.brake - 600) / 600, 60, 418, 260);
  statBar(ctx, 'TURN', (st.turn - 2) / 2, 350, 340, 260);
  statBar(ctx, 'SCORCH', st.heat * (1 - st.cool), 350, 366, 260);
  statBar(ctx, 'BOOST', (st.boost - 0.6) / 1, 350, 392, 260);
  text(ctx, 'SCORCH = how slick your drifts leave the road', 350, 446, 13, DIM, 'left', '700', false);
  // Parts.
  panel(ctx, 40, 474, 590, 226, 12, 'rgba(255,255,255,0.06)');
  text(ctx, 'PARTS  ·  ↑↓ choose, U buy', 60, 504, 18, '#fff', 'left', '900');
  PARTS.forEach((part, i) => {
    const y = 518 + i * 29;
    const level = state.save.parts[part.id] ?? 0;
    const active = state.partIndex === i;
    if (active) {
      ctx.fillStyle = 'rgba(255,106,31,0.25)';
      ctx.fillRect(50, y, 570, 27);
    }
    text(ctx, part.name, 62, y + 20, 16, '#fff', 'left', '800', false);
    for (let l = 0; l < PART_LEVELS - 1; l += 1) {
      ctx.fillStyle = l < level ? HOT : 'rgba(255,255,255,0.15)';
      ctx.fillRect(210 + l * 46, y + 7, 40, 13);
    }
    const cost = level >= PART_LEVELS - 1 ? 'MAX' : `${part.cost[level]} cr`;
    button(ctx, buttons, level >= PART_LEVELS - 1 ? 'MAX' : `BUY ${cost}`, 470, y + 1, 140, 25, { type: 'buy', id: part.id }, false, 14);
  });
  // Next circuit.
  const track = state.nextTrack;
  panel(ctx, 660, 96, 580, 420, 14, 'rgba(255,255,255,0.06)');
  text(ctx, 'NEXT CIRCUIT', 684, 132, 18, DIM, 'left', '900', false);
  text(ctx, track.name, 684, 172, 40, '#fff', 'left', '900');
  text(ctx, `${track.biome.name}  ·  ${track.weather.name}  ·  ${track.laps} LAPS  ·  ${(track.length / 1000).toFixed(1)} km  ·  ${track.corners.length} TURNS`, 684, 200, 16, GOLD, 'left', '800', false);
  ctx.fillStyle = track.biome.ground;
  ctx.fillRect(684, 214, 532, 280);
  drawMiniMap(ctx, track, null, 694, 222, 512, 264, { thick: 18, outline: 'rgba(0,0,0,0.5)', color: track.biome.road === '#45464d' ? '#e8e4dc' : '#2b2d33' });
  // Standings.
  panel(ctx, 660, 530, 580, 98, 14, 'rgba(255,255,255,0.06)');
  text(ctx, 'STANDINGS', 684, 558, 16, DIM, 'left', '900', false);
  standings(cup).slice(0, 4).forEach((row, i) => {
    const x = 684 + i * 140;
    ctx.fillStyle = row.color;
    ctx.fillRect(x, 572, 6, 40);
    text(ctx, `${i + 1}. ${row.name === 'YOU' ? 'YOU' : row.name.split(' ')[1]}`, x + 14, 590, 15, row.name === 'YOU' ? GOLD : '#fff', 'left', '800', false);
    text(ctx, `${row.points} pts`, x + 14, 610, 14, DIM, 'left', '800', false);
  });
  button(ctx, buttons, 'RACE ▶', 960, 640, 280, 62, { type: 'race' }, true, 32);
  button(ctx, buttons, '◀ MENU', 660, 640, 160, 62, { type: 'menu' }, false, 22);
  return buttons;
}

export function drawResults(ctx, W, H, state) {
  const buttons = [];
  ctx.fillStyle = 'rgba(7,8,12,0.8)';
  ctx.fillRect(0, 0, W, H);
  const rows = state.results;
  const me = rows.findIndex((r) => r.car.isPlayer) + 1;
  text(ctx, 'RESULTS', 40, 70, 54, '#ffffff', 'left', '900');
  text(ctx, `${state.world.track.name}  ·  ${state.world.track.weather.name}`, 300, 66, 22, GOLD, 'left', '900');
  // Podium.
  const podium = [[1, 260, 150], [0, 160, 210], [2, 360, 120]];
  for (const [i, x, h] of podium) {
    const row = rows[i];
    if (!row) continue;
    const base = 420;
    ctx.fillStyle = i === 0 ? '#d4a52a' : i === 1 ? '#b8c0cc' : '#b06a3a';
    ctx.fillRect(x - 46, base - h, 92, h);
    text(ctx, String(i + 1), x, base - h + 56, 52, '#111', 'center', '900');
    drawCarPortrait(ctx, row.car, x, base - h - 44, 1.7, -Math.PI / 2);
    text(ctx, row.car.isPlayer ? 'YOU' : row.car.tag, x, base + 28, 20, row.car.isPlayer ? GOLD : '#fff', 'center', '900');
  }
  text(ctx, `YOU FINISHED ${me}${me === 1 ? 'ST' : me === 2 ? 'ND' : me === 3 ? 'RD' : 'TH'}`, 260, 500, 34, me <= 3 ? GOLD : '#fff', 'center', '900');
  text(ctx, `+${state.prize} credits   ·   +${POINTS[me - 1] ?? 0} points`, 260, 534, 20, '#e8ecf4', 'center', '800', false);
  text(ctx, `Track left scorched: ${Math.round(state.coverage * 100)}%`, 260, 562, 16, DIM, 'center', '700', false);
  // Awards: fastest lap, scorch king (most rubber laid), boost hog (most drift charge banked).
  const fastest = rows.reduce((a, b) => (b.best < a.best ? b : a));
  const scorcher = rows.reduce((a, b) => (b.car.stats_marks > a.car.stats_marks ? b : a));
  const drifter = rows.reduce((a, b) => (b.car.driftScore > a.car.driftScore ? b : a));
  const awards = [['FASTEST LAP', fastest.car, formatTime(fastest.best)], ['SCORCH KING', scorcher.car, `${scorcher.car.stats_marks} marks`], ['DRIFT KING', drifter.car, `${Math.round(drifter.car.driftScore)} pts`]];
  awards.forEach(([title, car, detail], i) => {
    const x = 20 + i * 166;
    panel(ctx, x, 586, 156, 80, 10, car.isPlayer ? 'rgba(255,106,31,0.35)' : 'rgba(255,255,255,0.07)');
    text(ctx, title, x + 78, 606, 14, GOLD, 'center', '900', false);
    ctx.fillStyle = car.color;
    ctx.fillRect(x + 14, 616, 6, 40);
    text(ctx, car.isPlayer ? 'YOU' : car.tag, x + 30, 636, 22, '#fff', 'left', '900');
    text(ctx, detail, x + 30, 656, 13, '#e8ecf4', 'left', '800', false);
  });
  // Classification table.
  panel(ctx, 520, 100, 720, 330, 14, 'rgba(255,255,255,0.06)');
  text(ctx, 'POS', 556, 130, 14, DIM, 'center', '800', false);
  text(ctx, 'DRIVER', 598, 130, 14, DIM, 'left', '800', false);
  text(ctx, 'CAR', 836, 130, 14, DIM, 'left', '800', false);
  text(ctx, 'TIME', 1050, 130, 14, DIM, 'right', '800', false);
  text(ctx, 'BEST LAP', 1210, 130, 14, DIM, 'right', '800', false);
  rows.forEach((row, i) => {
    const y = 150 + i * 34;
    if (row.car.isPlayer) {
      ctx.fillStyle = 'rgba(255,106,31,0.3)';
      ctx.fillRect(530, y, 700, 32);
    }
    text(ctx, String(i + 1), 556, y + 23, 20, '#fff', 'center', '900');
    ctx.fillStyle = row.car.color;
    ctx.fillRect(582, y + 6, 6, 20);
    text(ctx, row.car.isPlayer ? 'YOU' : row.car.name, 598, y + 23, 18, row.car.isPlayer ? GOLD : '#fff', 'left', '800', false);
    text(ctx, row.car.stats.name, 836, y + 23, 16, DIM, 'left', '800', false);
    text(ctx, i === 0 ? formatTime(row.time) : `+${(row.time - rows[0].time).toFixed(2)}`, 1050, y + 23, 18, '#fff', 'right', '800', false);
    text(ctx, formatTime(row.best), 1210, y + 23, 18, '#e8ecf4', 'right', '700', false);
  });
  // Championship.
  panel(ctx, 520, 446, 720, 180, 14, 'rgba(255,255,255,0.06)');
  text(ctx, `${state.cup.name} STANDINGS  ·  AFTER RACE ${state.cup.race} OF ${state.cup.total}`, 540, 476, 16, GOLD, 'left', '900', false);
  standings(state.cup).forEach((row, i) => {
    const col = i < 4 ? 0 : 1;
    const y = 500 + (i % 4) * 30;
    const x = 540 + col * 350;
    ctx.fillStyle = row.color;
    ctx.fillRect(x, y, 6, 22);
    text(ctx, `${i + 1}. ${row.name}`, x + 14, y + 18, 17, row.name === 'YOU' ? GOLD : '#fff', 'left', '800', false);
    text(ctx, `${row.points}`, x + 320, y + 18, 18, '#fff', 'right', '900', false);
  });
  const last = state.cup.race >= state.cup.total;
  button(ctx, buttons, last ? (state.cup.quick ? 'MENU ▶' : 'FINISH CUP ▶') : 'GARAGE ▶', 960, 640, 280, 62, { type: 'continue' }, true, 30);
  return buttons;
}

/** A sheet of circuit outlines with their names (the ?shot=atlas development check). */
export function drawAtlas(ctx, W, H, tracks) {
  ctx.fillStyle = '#0c0e14';
  ctx.fillRect(0, 0, W, H);
  tracks.forEach((track, i) => {
    const x = (i % 4) * 320;
    const y = Math.floor(i / 4) * 240;
    ctx.fillStyle = track.biome.ground;
    ctx.fillRect(x + 6, y + 6, 308, 228);
    drawMiniMap(ctx, track, null, x + 14, y + 14, 292, 180, { thick: 10, outline: 'rgba(0,0,0,0.5)' });
    text(ctx, `${track.name} ${Math.round(track.length)}px ${track.corners.length}T`, x + 14, y + 224, 14, '#111', 'left', '800', false);
  });
}

export function drawPause(ctx, W, H) {
  const buttons = [];
  ctx.fillStyle = 'rgba(7,8,12,0.7)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 40, 80, '#fff', 'center', '900');
  button(ctx, buttons, 'RESUME', W / 2 - 290, H / 2, 180, 56, { type: 'resume' }, true, 24);
  button(ctx, buttons, 'RESTART', W / 2 - 90, H / 2, 180, 56, { type: 'restart' }, false, 24);
  button(ctx, buttons, 'QUIT', W / 2 + 110, H / 2, 180, 56, { type: 'menu' }, false, 24);
  return buttons;
}
