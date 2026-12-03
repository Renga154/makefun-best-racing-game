// Track geometry: a closed Catmull-Rom spline through a circuit's control points, resampled every
// SPACING px into a centreline the whole game shares. Each sample knows its arc length, heading,
// normal and signed curvature; from those come the corner speed limits the rivals brake for, the
// kerbs the renderer paints and the "where on the lap am I" lookup every car uses.
import { TRACK_WIDTH } from './config.js';

const SPACING = 10;
/** Lateral grip (px/s²) the rivals' corner speeds assume. */
const CORNER_GRIP = 950;
const BRAKE_PLAN = 700;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

/** Dense closed polyline through the control points. */
function splinePoints(points) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const a = points[(i - 1 + n) % n];
    const b = points[i];
    const c = points[(i + 1) % n];
    const d = points[(i + 2) % n];
    const len = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const steps = Math.max(4, Math.ceil(len / 4));
    for (let k = 0; k < steps; k += 1) {
      const t = k / steps;
      out.push([catmull(a[0], b[0], c[0], d[0], t), catmull(a[1], b[1], c[1], d[1], t)]);
    }
  }
  return out;
}

/** Resample a closed polyline at an even spacing. */
function resample(dense) {
  const out = [];
  let carry = 0;
  for (let i = 0; i < dense.length; i += 1) {
    const a = dense[i];
    const b = dense[(i + 1) % dense.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let t = carry;
    while (t < len) {
      out.push([a[0] + (b[0] - a[0]) * (t / len), a[1] + (b[1] - a[1]) * (t / len)]);
      t += SPACING;
    }
    carry = t - len;
  }
  return out;
}

/**
 * Build a track from control points (world px). `info` carries the circuit's name, biome and so on
 * and is copied onto the result.
 */
export function buildTrack(points, info) {
  const pts = resample(splinePoints(points));
  const n = pts.length;
  const xs = new Float32Array(n);
  const ys = new Float32Array(n);
  const ang = new Float32Array(n);
  const curv = new Float32Array(n);
  const vmax = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    xs[i] = pts[i][0];
    ys[i] = pts[i][1];
  }
  for (let i = 0; i < n; i += 1) {
    const j = (i + 1) % n;
    ang[i] = Math.atan2(ys[j] - ys[i], xs[j] - xs[i]);
  }
  for (let i = 0; i < n; i += 1) {
    const a = ang[(i - 3 + n) % n];
    const b = ang[(i + 3) % n];
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    curv[i] = d / (6 * SPACING);
  }
  // Corner speed: what the bend allows, then planned backwards so a car can brake down to it.
  for (let i = 0; i < n; i += 1) vmax[i] = Math.min(900, Math.sqrt(CORNER_GRIP / Math.max(Math.abs(curv[i]), 1e-4)));
  for (let pass = 0; pass < 2; pass += 1) {
    for (let k = n * 2; k > 0; k -= 1) {
      const i = k % n;
      const next = vmax[(i + 1) % n];
      const allowed = Math.sqrt(next * next + 2 * BRAKE_PLAN * SPACING);
      if (allowed < vmax[i]) vmax[i] = allowed;
    }
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i += 1) {
    minX = Math.min(minX, xs[i]);
    minY = Math.min(minY, ys[i]);
    maxX = Math.max(maxX, xs[i]);
    maxY = Math.max(maxY, ys[i]);
  }
  const pad = TRACK_WIDTH * 3;
  return {
    ...info,
    n,
    spacing: SPACING,
    length: n * SPACING,
    width: TRACK_WIDTH,
    xs,
    ys,
    ang,
    curv,
    vmax,
    bounds: { x: minX - pad, y: minY - pad, w: maxX - minX + pad * 2, h: maxY - minY + pad * 2 },
    corners: findCorners(curv, n),
  };
}

/** Runs of sharp curvature become named corners (kerbs, braking boards, corner numbers). */
function findCorners(curv, n) {
  const corners = [];
  const sharp = 0.0034;
  let i = 0;
  // Start scanning from a straight so a corner never wraps the seam.
  while (i < n && Math.abs(curv[i]) > sharp) i += 1;
  const start = i;
  let inCorner = false;
  let from = 0;
  let peak = 0;
  for (let k = 0; k <= n; k += 1) {
    const idx = (start + k) % n;
    const c = Math.abs(curv[idx]);
    if (!inCorner && c > sharp) {
      inCorner = true;
      from = idx;
      peak = idx;
    } else if (inCorner && (c <= sharp || k === n)) {
      inCorner = false;
      corners.push({ from, to: idx, apex: peak, dir: Math.sign(curv[peak]), tight: Math.abs(curv[peak]) });
    }
    if (inCorner && c > Math.abs(curv[peak])) peak = idx;
  }
  return corners;
}

/** Wrap a sample index into the lap. */
export function wrapIndex(track, i) {
  return ((i % track.n) + track.n) % track.n;
}

/**
 * Where (x, y) is along the track, searching near `hint` first (so a figure-eight crossing never
 * swaps a car onto the other leg): index, signed lateral offset (+ is left of travel) and distance.
 */
export function locate(track, x, y, hint = -1) {
  let best = -1;
  let bestD = Infinity;
  const scan = (from, to) => {
    for (let k = from; k <= to; k += 1) {
      const i = wrapIndex(track, k);
      const dx = x - track.xs[i];
      const dy = y - track.ys[i];
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  };
  if (hint >= 0) scan(hint - 30, hint + 60);
  if (best < 0 || bestD > (track.width * 2.4) ** 2) {
    bestD = Infinity;
    scan(0, track.n - 1);
  }
  const a = track.ang[best];
  const dx = x - track.xs[best];
  const dy = y - track.ys[best];
  const lateral = -dx * Math.sin(a) + dy * Math.cos(a);
  return { i: best, lateral, dist: Math.sqrt(bestD) };
}

/** A point at sample i offset sideways by `lateral` px. */
export function pointAt(track, i, lateral = 0) {
  const k = wrapIndex(track, Math.round(i));
  const a = track.ang[k];
  return { x: track.xs[k] - Math.sin(a) * lateral, y: track.ys[k] + Math.cos(a) * lateral, a };
}
