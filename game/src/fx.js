// Particles and popups: tyre smoke off a drift, sparks from a scrape, dust off the verge, flame
// from a boost, and the floating "+BOOST" / "SLICK!" words. Pure data here; render-world.js and
// render-hud.js draw them.

const MAX_PARTS = 900;

export const SMOKE = 0;
export const SPARK = 1;
export const DUST = 2;
export const FLAME = 3;
export const EMBER = 4;

export function createFx() {
  return { parts: [], popups: [], shake: 0, flash: 0 };
}

export function emit(fx, kind, x, y, vx, vy, life, size, color) {
  if (fx.parts.length >= MAX_PARTS) fx.parts.shift();
  fx.parts.push({ kind, x, y, vx, vy, life, max: life, size, color });
}

/** A word that floats up from a car for a second ("BOOST!", "SLICK!", "P3"). */
export function popup(fx, text, x, y, color, big = false) {
  fx.popups.push({ text, x, y, life: big ? 1.6 : 1.1, max: big ? 1.6 : 1.1, color, big });
  if (fx.popups.length > 12) fx.popups.shift();
}

export function stepFx(fx, dt, rng) {
  for (let i = fx.parts.length - 1; i >= 0; i -= 1) {
    const p = fx.parts[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.parts.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = p.kind === SPARK ? 3 : p.kind === SMOKE ? 1.6 : 2.4;
    p.vx -= p.vx * drag * dt;
    p.vy -= p.vy * drag * dt;
    if (p.kind === SMOKE) p.size += dt * 18;
    if (p.kind === EMBER) p.vy -= 10 * dt + (rng() - 0.5) * 4;
  }
  for (let i = fx.popups.length - 1; i >= 0; i -= 1) {
    const q = fx.popups[i];
    q.life -= dt;
    q.y -= 30 * dt;
    if (q.life <= 0) fx.popups.splice(i, 1);
  }
  fx.shake = Math.max(0, fx.shake - dt * 3);
  fx.flash = Math.max(0, fx.flash - dt * 2);
}
