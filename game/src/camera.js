// The chase camera: it leads the car by its velocity, pulls back as speed builds (so speed shows in
// the frame) and shakes on a hit.

export function createCamera() {
  return { x: 0, y: 0, zoom: 1, shakeX: 0, shakeY: 0 };
}

/** Jump straight to the car (race start, screenshots). */
export function snapCamera(cam, car, zoom = 1.05) {
  cam.x = car.x + car.vx * 0.32;
  cam.y = car.y + car.vy * 0.32;
  cam.zoom = zoom;
}

export function followCamera(cam, car, fx, dt, rng) {
  const f = Math.min(1.3, car.speed / car.stats.top);
  const tx = car.x + car.vx * 0.32;
  const ty = car.y + car.vy * 0.32;
  const k = 1 - Math.exp(-dt * 5);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const zoom = 1.32 - 0.36 * f;
  cam.zoom += (zoom - cam.zoom) * (1 - Math.exp(-dt * 1.6));
  const s = fx.shake * 9;
  cam.shakeX = (rng() - 0.5) * s;
  cam.shakeY = (rng() - 0.5) * s;
}
