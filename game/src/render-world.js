// Everything in world space: the ground, the circuit (verge, white edges, asphalt, kerbs, grid
// boxes and the chequered start/finish under its light gantry), the scorch marks, decor, cars and
// particles, then the weather and light over the top.
import { DRIFT, WALL_GAP } from './config.js';
import { drawCar } from './render-cars.js';
import { SMOKE, SPARK, DUST, FLAME, EMBER } from './fx.js';
import { pointAt, wrapIndex } from './track.js';

function tracePath(ctx, track, lateral = 0, from = 0, to = track.n, close = true) {
  ctx.beginPath();
  for (let k = from; k <= to; k += 1) {
    const i = wrapIndex(track, k);
    const a = track.ang[i];
    const x = track.xs[i] - Math.sin(a) * lateral;
    const y = track.ys[i] + Math.cos(a) * lateral;
    if (k === from) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  if (close) ctx.closePath();
}

function drawGround(ctx, track, view) {
  const b = track.biome;
  ctx.fillStyle = b.ground;
  ctx.fillRect(view.x, view.y, view.w, view.h);
  // A big soft checker of tones so the ground reads as moving under you.
  const cell = 220;
  ctx.fillStyle = b.ground2;
  const x0 = Math.floor(view.x / cell);
  const y0 = Math.floor(view.y / cell);
  for (let gx = x0; gx * cell < view.x + view.w; gx += 1) {
    for (let gy = y0; gy * cell < view.y + view.h; gy += 1) {
      if ((gx + gy) % 2 === 0) ctx.fillRect(gx * cell, gy * cell, cell, cell);
    }
  }
}

function drawRoad(ctx, track) {
  const b = track.biome;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  tracePath(ctx, track);
  // Gravel trap out to the barrier, then the darker run-off verge.
  ctx.strokeStyle = 'rgba(70,60,50,0.16)';
  ctx.lineWidth = track.width + WALL_GAP * 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.16)';
  ctx.lineWidth = track.width + 64;
  ctx.stroke();
  ctx.strokeStyle = b.edge;
  ctx.lineWidth = track.width + 8;
  ctx.stroke();
  ctx.strokeStyle = b.road;
  ctx.lineWidth = track.width - 2;
  ctx.stroke();
  // The rubbered-in racing groove: a faint darker band down the middle.
  ctx.strokeStyle = 'rgba(0,0,0,0.10)';
  ctx.lineWidth = track.width * 0.4;
  ctx.stroke();
  // Kerbs: red and white on both edges of every real corner.
  for (const c of track.corners) {
    let to = c.to;
    if (to < c.from) to += track.n;
    for (const side of [-1, 1]) {
      tracePath(ctx, track, side * (track.width / 2 + 1), c.from, to, false);
      ctx.lineCap = 'butt';
      ctx.strokeStyle = '#f4f1ea';
      ctx.lineWidth = 10;
      ctx.setLineDash([]);
      ctx.stroke();
      ctx.strokeStyle = '#d9302c';
      ctx.setLineDash([14, 14]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  ctx.lineCap = 'round';
}

/** The main grandstand beside the start straight, crowd and all, and the league name painted on the road. */
function drawGrandstand(ctx, track) {
  const side = track.curv[wrapIndex(track, 20)] > 0 ? -1 : 1;
  const p = pointAt(track, wrapIndex(track, 14), side * (track.width / 2 + WALL_GAP + 52));
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-150 + 8, -38 + 10, 300, 76);
  ctx.fillStyle = '#3a3f4a';
  ctx.fillRect(-150, -38, 300, 76);
  // Rows of fans: deterministic colours from their seat.
  const shirts = ['#ff5a1f', '#ffd23f', '#2e86de', '#e84393', '#20bf6b', '#f4f1ea'];
  for (let row = 0; row < 5; row += 1) {
    for (let seat = 0; seat < 34; seat += 1) {
      ctx.fillStyle = shirts[(seat * 7 + row * 3 + ((seat * seat) % 5)) % shirts.length];
      ctx.beginPath();
      ctx.arc(-140 + seat * 8.4, (side < 0 ? -26 : 26) - side * row * 11, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ff5a1f';
  ctx.fillRect(-150, side < 0 ? 30 : -38, 300, 8);
  ctx.restore();
  // SCORCHLINE painted on the asphalt before the line.
  const q = pointAt(track, wrapIndex(track, -34));
  ctx.save();
  ctx.translate(q.x, q.y);
  ctx.rotate(q.a);
  ctx.font = 'italic 900 50px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillText('SCORCHLINE', 0, 0);
  ctx.restore();
}

function drawStartFinish(ctx, track, world) {
  drawGrandstand(ctx, track);
  const p = pointAt(track, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.a);
  const half = track.width / 2;
  const sq = 8;
  for (let row = 0; row < 3; row += 1) {
    for (let k = 0; k < track.width / sq; k += 1) {
      ctx.fillStyle = (row + k) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(-sq * 1.5 + row * sq, -half + k * sq, sq, sq);
    }
  }
  // Gantry across the track with the five start lights.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(-sq * 4 + 6, -half - 18 + 6, 10, track.width + 36);
  ctx.fillStyle = '#2b2d33';
  ctx.fillRect(-sq * 4, -half - 18, 10, track.width + 36);
  const lit = world ? lightsLit(world) : 0;
  for (let k = 0; k < 5; k += 1) {
    ctx.fillStyle = lit === 6 ? '#3dff6a' : k < lit ? '#ff2a2a' : '#4a1010';
    ctx.beginPath();
    ctx.arc(-sq * 4 + 5, -24 + k * 12, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Grid boxes.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  for (let slot = 0; slot < 8; slot += 1) {
    const g = pointAt(track, wrapIndex(track, -(4 + slot * 5)), slot % 2 === 0 ? 26 : -26);
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.a);
    ctx.beginPath();
    ctx.moveTo(26, -12);
    ctx.lineTo(26, 12);
    ctx.moveTo(26, -12);
    ctx.lineTo(14, -12);
    ctx.moveTo(26, 12);
    ctx.lineTo(14, 12);
    ctx.stroke();
    ctx.restore();
  }
}

/** Start lights: 0..5 red, 6 = green. */
export function lightsLit(world) {
  if (world.phase === 0) return Math.max(0, Math.min(5, Math.floor((3.4 - world.countdown) / 0.6) + 1));
  return world.clock < 1.2 ? 6 : 0;
}

function drawScorch(ctx, world, view) {
  const s = world.scorch;
  const now = world.now;
  const colors = world.cars.map((c) => c.color);
  ctx.lineCap = 'round';
  // Cold rubber first (dark, fading), then the hot glow's halo, then its burning core.
  for (let pass = 0; pass < 3; pass += 1) {
    ctx.globalCompositeOperation = pass === 1 ? 'lighter' : 'source-over';
    for (let k = 0; k < s.count; k += 1) {
      const x1 = s.x1[k];
      const y1 = s.y1[k];
      if (x1 < view.x - 20 || x1 > view.x + view.w + 20 || y1 < view.y - 20 || y1 > view.y + view.h + 20) continue;
      const age = now - s.born[k];
      if (age > DRIFT.life) continue;
      const life = 1 - age / DRIFT.life;
      const power = s.power[k];
      const heat = 1 - age / DRIFT.hot;
      if (pass === 0) {
        ctx.globalAlpha = Math.min(0.9, 0.3 + power * 0.6) * life;
        ctx.strokeStyle = '#140e0b';
        ctx.lineWidth = 7;
      } else if (pass === 1) {
        if (heat <= 0) {
          // Cooled but still slick: a coloured sheen in the colour of the car that laid it.
          ctx.globalAlpha = 0.22 * life * power;
          ctx.strokeStyle = colors[s.owner[k]] ?? '#ff7a2a';
          ctx.lineWidth = 10;
        } else {
          ctx.globalAlpha = 0.3 * heat * power;
          ctx.strokeStyle = '#ff6a1f';
          ctx.lineWidth = 16;
        }
      } else {
        if (heat <= 0) continue;
        ctx.globalAlpha = Math.min(1, heat * power * 1.4);
        ctx.strokeStyle = heat > 0.65 ? '#ffd86a' : heat > 0.3 ? '#ff7a22' : '#d8300f';
        ctx.lineWidth = 3 + heat * 4;
      }
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(s.x2[k], s.y2[k]);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

const DECOR = {
  tree(ctx, d) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.arc(d.x + 8, d.y + 10, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.shade > 0.5 ? '#1f4a24' : '#285a2b';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.5, 0, Math.PI * 2);
    ctx.fill();
  },
  rock(ctx, d) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(d.x + 5, d.y + 6, d.r, d.r * 0.7, d.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = d.shade > 0.5 ? '#7d7670' : '#8f8780';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r, d.r * 0.7, d.rot, 0, Math.PI * 2);
    ctx.fill();
  },
  cone(ctx, d) {
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2);
    ctx.fill();
  },
  lava(ctx, d) {
    ctx.fillStyle = '#ff5a1a';
    ctx.globalAlpha = 0.55 + 0.35 * d.shade;
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r * 1.4, d.r * 0.5, d.rot, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd04a';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, d.r * 0.6, d.r * 0.18, d.rot, 0, Math.PI * 2);
    ctx.fill();
  },
  cactus(ctx, d) {
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(d.x - 3, d.y + 4, 14, 6);
    ctx.fillStyle = '#3f7a3a';
    ctx.fillRect(d.x - 4, d.y - 14, 8, 24);
    ctx.fillRect(d.x - 12, d.y - 6, 8, 5);
    ctx.fillRect(d.x + 4, d.y - 10, 8, 5);
  },
  crate(ctx, d) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(-d.r + 5, -d.r * 0.6 + 6, d.r * 2, d.r * 1.2);
    ctx.fillStyle = ['#c0392b', '#2e86c1', '#d4ac0d', '#7d3c98'][Math.floor(d.shade * 4)];
    ctx.fillRect(-d.r, -d.r * 0.6, d.r * 2, d.r * 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let k = -d.r + 4; k < d.r; k += 6) ctx.fillRect(k, -d.r * 0.6, 2, d.r * 1.2);
    ctx.restore();
  },
  ice(ctx, d) {
    ctx.fillStyle = 'rgba(40,80,120,0.2)';
    ctx.beginPath();
    ctx.moveTo(d.x + 6, d.y - d.r + 6);
    ctx.lineTo(d.x + d.r + 6, d.y + 6);
    ctx.lineTo(d.x + 6, d.y + d.r * 0.6 + 6);
    ctx.lineTo(d.x - d.r + 6, d.y + 6);
    ctx.fill();
    ctx.fillStyle = d.shade > 0.5 ? '#eaf6ff' : '#bfe0f2';
    ctx.beginPath();
    ctx.moveTo(d.x, d.y - d.r);
    ctx.lineTo(d.x + d.r, d.y);
    ctx.lineTo(d.x, d.y + d.r * 0.6);
    ctx.lineTo(d.x - d.r, d.y);
    ctx.fill();
  },
  tyres(ctx, d) {
    ctx.fillStyle = '#1b1b1f';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e4dc';
    ctx.beginPath();
    ctx.arc(d.x, d.y, d.r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  },
};

function drawDecor(ctx, track, view) {
  for (const d of track.decor) {
    if (d.x < view.x - 40 || d.x > view.x + view.w + 40 || d.y < view.y - 40 || d.y > view.y + view.h + 40) continue;
    (DECOR[d.kind] ?? DECOR.rock)(ctx, d);
  }
}

function drawParticles(ctx, fx, under) {
  for (const p of fx.parts) {
    const isUnder = p.kind === DUST || p.kind === SMOKE;
    if (isUnder !== under) continue;
    const t = p.life / p.max;
    if (p.kind === SMOKE || p.kind === DUST) {
      ctx.globalAlpha = (p.kind === SMOKE ? 0.3 : 0.45) * t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === SPARK) {
      ctx.globalAlpha = t;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else if (p.kind === FLAME || p.kind === EMBER) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.globalAlpha = 1;
}

function drawCornerBoards(ctx, track) {
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  track.corners.forEach((c, n) => {
    if (c.tight < 0.0045) return;
    // Braking boards 300 / 200 / 100 before the turn-in, on the outside.
    for (const [dist, label] of [[30, '3'], [20, '2'], [10, '1']]) {
      const p = pointAt(track, wrapIndex(track, c.from - dist), -c.dir * (track.width / 2 + 26));
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(p.x - 9 + 3, p.y - 9 + 3, 18, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(p.x - 9, p.y - 9, 18, 18);
      ctx.fillStyle = '#d9302c';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(label, p.x, p.y + 1);
    }
    const q = pointAt(track, c.apex, -c.dir * (track.width / 2 + 60));
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(q.x, q.y, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`T${n + 1}`, q.x, q.y + 1);
  });
}

function drawWeather(ctx, world, cam, width, height) {
  const w = world.track.weather;
  if (w.light > 0) {
    ctx.fillStyle = w.sky ?? '#000';
    ctx.globalAlpha = w.light * 0.55;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    if (w.id === 'night' || w.id === 'dusk') {
      // Headlight cones, added back on top of the dark.
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(width / 2, height / 2);
      ctx.scale(cam.zoom, cam.zoom);
      ctx.translate(-cam.x, -cam.y);
      for (const car of world.cars) {
        const g = ctx.createRadialGradient(car.x, car.y, 10, car.x, car.y, 230);
        g.addColorStop(0, `rgba(255,240,200,${w.id === 'night' ? 0.16 : 0.08})`);
        g.addColorStop(1, 'rgba(255,240,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(car.x, car.y);
        ctx.arc(car.x, car.y, 230, car.h - 0.42, car.h + 0.42);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
  if (w.rain) {
    ctx.strokeStyle = 'rgba(200,220,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const t = world.now;
    for (let k = 0; k < 140; k += 1) {
      const x = ((k * 97.3 + t * 260) % (width + 100)) - 50;
      const y = ((k * 53.7 + t * 900 + k * k) % (height + 60)) - 30;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6, y + 18);
    }
    ctx.stroke();
  }
  if (w.ash) {
    const t = world.now;
    for (let k = 0; k < 90; k += 1) {
      const x = ((k * 131.7 + t * 40 + Math.sin(t + k) * 20) % (width + 40)) - 20;
      const y = ((k * 71.3 + t * 70) % (height + 40)) - 20;
      ctx.fillStyle = k % 7 === 0 ? 'rgba(255,140,60,0.8)' : 'rgba(80,70,70,0.55)';
      ctx.fillRect(x, y, k % 7 === 0 ? 3 : 4, k % 7 === 0 ? 3 : 4);
    }
  }
}

function drawSpeedLines(ctx, world, width, height) {
  const p = world.player;
  if (!p) return;
  const f = p.speed / p.stats.top;
  if (f < 0.55) return;
  const strength = Math.min(1, (f - 0.55) / 0.5) + (p.boost > 0 ? 0.4 : 0);
  ctx.strokeStyle = p.boost > 0 ? 'rgba(255,200,120,0.5)' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const cx = width / 2;
  const cy = height / 2;
  const t = world.now * 7;
  for (let k = 0; k < 46; k += 1) {
    const a = k * 2.399 + Math.floor(t + k * 0.37) * 1.3;
    const r0 = 330 + ((k * 37 + t * 140) % 260);
    const len = 40 + strength * 90;
    ctx.moveTo(cx + Math.cos(a) * r0 * 1.6, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * (r0 + len) * 1.6, cy + Math.sin(a) * (r0 + len));
  }
  ctx.globalAlpha = Math.min(1, strength);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** Paint the world through the camera onto a width x height canvas. */
export function drawWorld(ctx, world, cam, width, height) {
  const view = { x: cam.x - width / 2 / cam.zoom, y: cam.y - height / 2 / cam.zoom, w: width / cam.zoom, h: height / cam.zoom };
  ctx.save();
  ctx.translate(width / 2 + (cam.shakeX ?? 0), height / 2 + (cam.shakeY ?? 0));
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, world.track, view);
  drawRoad(ctx, world.track);
  drawStartFinish(ctx, world.track, world);
  drawCornerBoards(ctx, world.track);
  drawScorch(ctx, world, view);
  drawParticles(ctx, world.fx, true);
  drawDecor(ctx, world.track, view);
  for (const car of world.cars) {
    drawCar(ctx, car, { braking: car.isPlayer ? car.braking : car.vf < car.lastVf - 4, marker: car.isPlayer });
    car.lastVf = car.vf;
  }
  drawParticles(ctx, world.fx, false);
  ctx.restore();
  drawWeather(ctx, world, cam, width, height);
  drawSpeedLines(ctx, world, width, height);
}
