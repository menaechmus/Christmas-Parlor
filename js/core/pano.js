// The room as a 360° panorama.
//
// The room is a square 600 x 600 cm box, 280 cm high. You stand in the
// middle with your eyes 160 cm up, and can only turn. Screen x is the
// direction you face (x = F * angle), so turning round is just panning across
// a picture P units wide that wraps. Screen y comes from height and distance,
// so walls are tallest at their middles and the ceiling and floor lines dip
// towards the corners.
//
// Walls are A, B, C, D going round to the right; A's middle is at x = 0, B's
// at 1500, C's at 3000 and D's at 4500. The corners are at 750 (AB, the tree),
// 2250, 3750 and 5250 (= -750). Along a wall, u runs from -300 (its left end
// as you face it) to 300; h is height in cm.

import { f1 } from './util.js';

export const P = 6000;
export const F = P / (2 * Math.PI);
export const R = 300;
export const EYE = 160;
export const CEIL = 280;
export const HZ = 450;
const Q = Math.PI / 2;

export const WALL = { A: 0, B: 1, C: 2, D: 3 };
export const wallX = w => WALL[w] * (P / 4);
export const CORNERS = [750, 2250, 3750, 5250];

// A point on (or `depth` cm out from) a wall.
export function wallPoint(w, u, h, depth = 0) {
  const r = R - depth;
  const a = Math.atan(u / r);
  return { x: wallX(w) + F * a, y: HZ - (h - EYE) * F / Math.hypot(u, r), k: F / Math.hypot(u, r) };
}

// The transform for art drawn flat in cm (x along the wall to the right, y
// down), placed with its origin at (u, h) on wall w. It follows the true
// projection exactly at that point and closely nearby.
export function wallMatrix(w, u, h, depth = 0) {
  const r = R - depth;
  const a = Math.atan(u / r), c = Math.cos(a), s = Math.sin(a);
  const p = wallPoint(w, u, h, depth);
  const A = F * c * c / r;
  const B = (h - EYE) * F * s * c * c / (r * r);
  const D = F * c / r;
  return `matrix(${A.toFixed(4)} ${B.toFixed(4)} 0 ${D.toFixed(4)} ${p.x.toFixed(2)} ${p.y.toFixed(2)})`;
}

// Units per cm for something on wall w at u (vertical scale).
export const wallScale = (w, u, depth = 0) => F / Math.hypot(u, R - depth);

// A closed outline of a rectangle on a wall, its top and bottom edges
// sampled so they curve as they should.
export function wallRect(w, u1, u2, h1, h2, depth = 0) {
  const n = Math.max(2, Math.ceil(Math.abs(u2 - u1) / 8));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(wallPoint(w, u1 + (u2 - u1) * i / n, h2, depth));
  for (let i = n; i >= 0; i--) pts.push(wallPoint(w, u1 + (u2 - u1) * i / n, h1, depth));
  return 'M' + pts.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L') + 'Z';
}

// The same as a list of points (for canvases).
export function wallRectPoints(w, u1, u2, h1, h2, depth = 0) {
  const n = Math.max(2, Math.ceil(Math.abs(u2 - u1) / 8));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(wallPoint(w, u1 + (u2 - u1) * i / n, h2, depth));
  for (let i = n; i >= 0; i--) pts.push(wallPoint(w, u1 + (u2 - u1) * i / n, h1, depth));
  return pts;
}

// The top of furniture whose front is drawn flat with wallMatrix(w, u0, h,
// depth): its back edge follows the wall's curve; its front edge is the
// straight top edge of that flat front, so the two meet with no gap.
export function flatTop(w, u0, h, depth, u1, u2, uFront1 = u1, uFront2 = u2) {
  const r = R - depth;
  const a = Math.atan(u0 / r), c = Math.cos(a), s = Math.sin(a);
  const o = wallPoint(w, u0, h, depth);
  const A = F * c * c / r, B = (h - EYE) * F * s * c * c / (r * r);
  const n = Math.max(2, Math.ceil(Math.abs(u2 - u1) / 6));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(wallPoint(w, u1 + (u2 - u1) * i / n, h, 0));
  for (const u of [uFront2, uFront1]) pts.push({ x: o.x + A * (u - u0), y: o.y + B * (u - u0) });
  return { d: 'M' + pts.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L') + 'Z', front: u => ({ x: o.x + A * (u - u0), y: o.y + B * (u - u0) }) };
}

// The top of a shelf, sill or sideboard at height h, from depth d1 (cm out
// from the wall) to d2: its edges are sampled, so the front edge bows
// towards you as it should and meets a front face drawn below it.
export function wallTop(w, u1, u2, h, d1, d2, uFront1 = u1, uFront2 = u2) {
  const n = Math.max(2, Math.ceil(Math.abs(u2 - u1) / 6));
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push(wallPoint(w, u1 + (u2 - u1) * i / n, h, d1));
  for (let i = n; i >= 0; i--) pts.push(wallPoint(w, uFront1 + (uFront2 - uFront1) * i / n, h, d2));
  return 'M' + pts.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L') + 'Z';
}

// A path through points given in wall cm: [[u, h], ...].
export function wallLine(w, pts, depth = 0) {
  return 'M' + pts.map(([u, h]) => { const p = wallPoint(w, u, h, depth); return `${f1(p.x)} ${f1(p.y)}`; }).join('L');
}

// The angle from the nearest wall's middle at panorama x (radians, ±45°).
export function alphaAt(x) {
  const psi = x / F;
  return psi - Math.round(psi / Q) * Q;
}
export const wallDist = (x, depth = 0) => (R - depth) / Math.cos(alphaAt(x));

// Screen y of height h at panorama x, `depth` cm out from the walls.
export const yAt = (x, h, depth = 0) => HZ - (h - EYE) * F / wallDist(x, depth);

// Sample points from x0 to x1 that include every corner on the way.
function samples(x0, x1, step = 16) {
  const xs = [];
  for (let x = x0; x < x1; x += step) xs.push(x);
  xs.push(x1);
  for (let c = Math.ceil((x0 - 750) / 1500) * 1500 + 750; c < x1; c += 1500) xs.push(c);
  return [...new Set(xs)].sort((a, b) => a - b);
}

// A horizontal band round the room between heights h1 and h2.
export function band(x0, x1, h1, h2, depth = 0) {
  const xs = samples(x0, x1);
  const top = xs.map(x => `${f1(x)} ${f1(yAt(x, h2, depth))}`);
  const bot = xs.slice().reverse().map(x => `${f1(x)} ${f1(yAt(x, h1, depth))}`);
  return 'M' + top.join('L') + 'L' + bot.join('L') + 'Z';
}
export function bandLine(x0, x1, h, depth = 0) {
  return 'M' + samples(x0, x1).map(x => `${f1(x)} ${f1(yAt(x, h, depth))}`).join('L');
}

// --- the floor --------------------------------------------------------------------
// Floor positions are given by panorama x (the direction) and d, the distance
// from you in cm. k is units per cm there, for scaling things that stand there.
export function at(x, d, h = 0) {
  return { x, y: HZ - (h - EYE) * F / d, k: F / d, d };
}
// The floor point (X, Z) in room cm: Z towards wall A, X towards wall B.
export function floorXZ(X, Z, h = 0) {
  const d = Math.hypot(X, Z);
  return { x: F * Math.atan2(X, Z), y: HZ - (h - EYE) * F / d, k: F / d, d };
}

// The floor point under a screen point (room units): its direction and distance.
export function floorAt(x, y) {
  const d = Math.max(150, EYE * F / Math.max(1, y - HZ));
  const psi = x / F;
  return { X: d * Math.sin(psi), Z: d * Math.cos(psi), d, x };
}

// --- wrapping -----------------------------------------------------------------------
// Each wrapped group sits at whichever of its copies (shifted by P) is
// nearest the camera.
const groups = { room: [], world: [] };
export function wrap(node, cx, kind = 'room') {
  groups[kind].push({ node, cx, off: 0 });
  return node;
}
export function updateWrap(kind, camCx) {
  for (const w of groups[kind]) {
    const off = P * Math.round((camCx - w.cx) / P);
    if (off !== w.off) {
      w.off = off;
      if (off) w.node.setAttribute('transform', `translate(${off} 0)`);
      else w.node.removeAttribute('transform');
    }
  }
}
export const wrapNear = (x, ref) => x + P * Math.round((ref - x) / P);
