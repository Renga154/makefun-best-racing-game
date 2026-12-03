// The four car silhouettes, drawn top-down facing +x: HORNET (short bubble wedge), BRUTE (wide box
// with bull bars), LANCE (open-wheel needle with wings) and KILN (wide-arched drift coupe with a
// big wing). Livery colour, trim stripe and race number come from the car.

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wheel(ctx, x, y, w, h, turn) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = '#16171b';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#3a3c44';
  ctx.fillRect(-w / 2 + 1, -h / 2 + 1, w - 2, 2);
  ctx.restore();
}

function lights(ctx, L, W, braking) {
  ctx.fillStyle = '#fff7d6';
  ctx.fillRect(L / 2 - 3, -W / 2 + 2, 3, 4);
  ctx.fillRect(L / 2 - 3, W / 2 - 6, 3, 4);
  ctx.fillStyle = braking ? '#ff2a2a' : '#8a1a1a';
  ctx.fillRect(-L / 2, -W / 2 + 2, 2, 4);
  ctx.fillRect(-L / 2, W / 2 - 6, 2, 4);
}

function number(ctx, car, x, r) {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111';
  ctx.font = `bold ${Math.round(r * 1.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText(String(car.number), 0, -x + 0.5);
  ctx.restore();
}

const SHAPES = {
  hornet(ctx, car, L, W, turn) {
    wheel(ctx, L * 0.28, -W / 2, 8, 4, turn);
    wheel(ctx, L * 0.28, W / 2, 8, 4, turn);
    wheel(ctx, -L * 0.3, -W / 2, 8, 5, 0);
    wheel(ctx, -L * 0.3, W / 2, 8, 5, 0);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(L / 2, 0);
    ctx.quadraticCurveTo(L * 0.4, -W / 2, 0, -W / 2);
    ctx.lineTo(-L / 2 + 3, -W / 2 + 1);
    ctx.lineTo(-L / 2, 0);
    ctx.lineTo(-L / 2 + 3, W / 2 - 1);
    ctx.lineTo(0, W / 2);
    ctx.quadraticCurveTo(L * 0.4, W / 2, L / 2, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.17, W * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(-L / 2 + 2, -1.5, L * 0.3, 3);
  },
  brute(ctx, car, L, W, turn) {
    wheel(ctx, L * 0.3, -W / 2 + 1, 9, 5, turn);
    wheel(ctx, L * 0.3, W / 2 - 1, 9, 5, turn);
    wheel(ctx, -L * 0.3, -W / 2 + 1, 9, 5, 0);
    wheel(ctx, -L * 0.3, W / 2 - 1, 9, 5, 0);
    ctx.fillStyle = car.color;
    roundRect(ctx, -L / 2, -W / 2 + 1, L, W - 2, 3);
    ctx.fill();
    ctx.fillStyle = '#2a2b30';
    ctx.fillRect(L / 2 - 2, -W / 2 + 1, 4, W - 2);
    ctx.fillRect(-L / 2 - 2, -W / 2 + 3, 3, W - 6);
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.fillRect(L * 0.05, -W / 2 + 4, L * 0.16, W - 8);
    ctx.fillStyle = car.trim;
    ctx.fillRect(-L * 0.32, -W / 2 + 4, L * 0.34, W - 8);
    ctx.fillStyle = car.color;
    ctx.fillRect(-L * 0.28, -W / 2 + 6, L * 0.26, W - 12);
  },
  lance(ctx, car, L, W, turn) {
    wheel(ctx, L * 0.28, -W / 2 - 1, 8, 5, turn);
    wheel(ctx, L * 0.28, W / 2 + 1, 8, 5, turn);
    wheel(ctx, -L * 0.3, -W / 2 - 1, 9, 6, 0);
    wheel(ctx, -L * 0.3, W / 2 + 1, 9, 6, 0);
    ctx.fillStyle = car.trim;
    ctx.fillRect(L * 0.38, -W / 2 - 2, 4, W + 4);
    ctx.fillRect(-L / 2, -W / 2 - 1, 5, W + 2);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(L / 2 + 2, 0);
    ctx.lineTo(L * 0.1, -W * 0.22);
    ctx.lineTo(-L * 0.2, -W * 0.36);
    ctx.lineTo(-L * 0.44, -W * 0.24);
    ctx.lineTo(-L * 0.44, W * 0.24);
    ctx.lineTo(-L * 0.2, W * 0.36);
    ctx.lineTo(L * 0.1, W * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.9)';
    ctx.beginPath();
    ctx.ellipse(-L * 0.05, 0, L * 0.09, W * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  moth(ctx, car, L, W, turn) {
    // One wheel up front, two at the back: a teardrop with a tail fin.
    wheel(ctx, L * 0.36, 0, 7, 4, turn);
    wheel(ctx, -L * 0.28, -W / 2, 8, 5, 0);
    wheel(ctx, -L * 0.28, W / 2, 8, 5, 0);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(L / 2, 0);
    ctx.quadraticCurveTo(L * 0.1, -W * 0.5, -L * 0.42, -W * 0.32);
    ctx.lineTo(-L / 2, 0);
    ctx.lineTo(-L * 0.42, W * 0.32);
    ctx.quadraticCurveTo(L * 0.1, W * 0.5, L / 2, 0);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.beginPath();
    ctx.ellipse(L * 0.05, 0, L * 0.16, W * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.trim;
    ctx.fillRect(-L / 2, -1.5, L * 0.34, 3);
  },
  hauler(ctx, car, L, W, turn) {
    wheel(ctx, L * 0.32, -W / 2, 9, 5, turn);
    wheel(ctx, L * 0.32, W / 2, 9, 5, turn);
    wheel(ctx, -L * 0.3, -W / 2, 9, 5, 0);
    wheel(ctx, -L * 0.3, W / 2, 9, 5, 0);
    ctx.fillStyle = car.color;
    roundRect(ctx, -L / 2, -W / 2 + 1, L, W - 2, 4);
    ctx.fill();
    // Open load bed behind the cab, with ribs.
    ctx.fillStyle = '#1e2026';
    ctx.fillRect(-L / 2 + 3, -W / 2 + 4, L * 0.46, W - 8);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    for (let k = 0; k < 4; k += 1) ctx.fillRect(-L / 2 + 6 + k * L * 0.1, -W / 2 + 4, 2, W - 8);
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.fillRect(L * 0.1, -W / 2 + 3, L * 0.12, W - 6);
    ctx.fillStyle = car.trim;
    ctx.fillRect(L * 0.24, -W / 2 + 1, L * 0.22, 3);
    ctx.fillRect(L * 0.24, W / 2 - 4, L * 0.22, 3);
  },
  kiln(ctx, car, L, W, turn) {
    wheel(ctx, L * 0.3, -W / 2 + 1, 8, 5, turn);
    wheel(ctx, L * 0.3, W / 2 - 1, 8, 5, turn);
    wheel(ctx, -L * 0.28, -W / 2 + 1, 9, 6, 0);
    wheel(ctx, -L * 0.28, W / 2 - 1, 9, 6, 0);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.moveTo(L / 2, -W * 0.3);
    ctx.lineTo(L * 0.4, -W / 2);
    ctx.lineTo(L * 0.18, -W / 2);
    ctx.lineTo(L * 0.1, -W * 0.36);
    ctx.lineTo(-L * 0.14, -W * 0.36);
    ctx.lineTo(-L * 0.2, -W / 2);
    ctx.lineTo(-L * 0.42, -W / 2);
    ctx.lineTo(-L / 2, -W * 0.3);
    ctx.lineTo(-L / 2, W * 0.3);
    ctx.lineTo(-L * 0.42, W / 2);
    ctx.lineTo(-L * 0.2, W / 2);
    ctx.lineTo(-L * 0.14, W * 0.36);
    ctx.lineTo(L * 0.1, W * 0.36);
    ctx.lineTo(L * 0.18, W / 2);
    ctx.lineTo(L * 0.4, W / 2);
    ctx.lineTo(L / 2, W * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.fillRect(L * 0.02, -W * 0.28, L * 0.14, W * 0.56);
    ctx.fillStyle = car.trim;
    ctx.fillRect(-L / 2 - 3, -W / 2 - 1, 5, W + 2);
    ctx.fillRect(L * 0.18, -2, L * 0.3, 4);
  },
};

/** Draw one car at its world position (the context is already in world space). */
export function drawCar(ctx, car, options = {}) {
  const L = car.stats.length;
  const W = car.stats.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.h);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 3, -W / 2 + 4, L, W, 5);
  ctx.fill();
  if (car.boost > 0) {
    ctx.fillStyle = 'rgba(255,140,40,0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 0, L * 0.8, W * 0.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const draw = SHAPES[car.stats.id] ?? SHAPES.hornet;
  draw(ctx, car, L, W, (car.steer ?? 0) * 0.45);
  number(ctx, car, -L * 0.14 + (car.stats.id === 'lance' ? -L * 0.12 : 0), car.stats.id === 'lance' ? 3.6 : 4.4);
  lights(ctx, L, W, options.braking);
  ctx.restore();
  if (options.marker) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-8, -L * 0.75 - 10);
    ctx.lineTo(0, -L * 0.75);
    ctx.lineTo(8, -L * 0.75 - 10);
    ctx.stroke();
    ctx.restore();
  }
}

/** A car drawn big and alone (garage and title cards). */
export function drawCarPortrait(ctx, car, x, y, scale, angle = -Math.PI / 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.rotate(angle);
  const L = car.stats.length;
  const W = car.stats.width;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -L / 2 + 2, -W / 2 + 3, L, W, 5);
  ctx.fill();
  (SHAPES[car.stats.id] ?? SHAPES.hornet)(ctx, car, L, W, 0);
  number(ctx, car, -L * 0.14 + (car.stats.id === 'lance' ? -L * 0.12 : 0), car.stats.id === 'lance' ? 3.6 : 4.4);
  lights(ctx, L, W, false);
  ctx.restore();
}
