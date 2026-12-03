// Keyboard and mouse. Driving is held keys (arrows or WASD, Space for the handbrake); menus take
// one-shot presses and mouse clicks on the buttons the screens register each frame.

const HELD = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  handbrake: ['Space', 'ShiftLeft', 'ShiftRight'],
};

/** `onGesture` runs inside each real key or mouse event (browsers only start audio from one). */
export function createInput(canvas, onGesture = () => {}) {
  const down = new Set();
  const presses = [];
  const clicks = [];
  const mouse = { x: 0, y: 0 };
  window.addEventListener('keydown', (e) => {
    onGesture();
    if (!down.has(e.code)) presses.push(e.code);
    down.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => down.delete(e.code));
  window.addEventListener('blur', () => down.clear());
  const toCanvas = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * canvas.width, y: ((e.clientY - r.top) / r.height) * canvas.height };
  };
  canvas.addEventListener('mousemove', (e) => Object.assign(mouse, toCanvas(e)));
  canvas.addEventListener('mousedown', (e) => {
    onGesture();
    clicks.push(toCanvas(e));
    e.preventDefault();
  });
  const held = (name) => HELD[name].some((code) => down.has(code));
  return {
    mouse,
    /** The driving controls this step. */
    controls() {
      return {
        throttle: held('up'),
        brake: held('down'),
        steer: (held('right') ? 1 : 0) - (held('left') ? 1 : 0),
        handbrake: held('handbrake'),
      };
    },
    /** Key codes pressed since the last call. */
    takePresses() {
      return presses.splice(0);
    },
    /** Canvas-space clicks since the last call. */
    takeClicks() {
      return clicks.splice(0);
    },
  };
}
