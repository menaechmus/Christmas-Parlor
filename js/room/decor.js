// Christmas greenery and trimmings: pine garland (with cones, glass balls,
// berries and little lights) under the shelf all round the room and over the
// windows and door; wreaths; poinsettias; the gilt mirror. (The painting is painting.js.)
// The builders are shared: the fireplace, buffet and bookcase use them too.

import { el, g, f1, makeRng, smoothPath } from '../core/util.js';
import { S, WINDOWS, DOOR } from '../core/scene.js';
import { wallPoint, wallMatrix, wallRect, at, wallX } from '../core/pano.js';
import { hit } from '../core/input.js';
import { emit } from '../core/fx.js';
import { play } from '../core/sound.js';
import { tween } from '../core/loop.js';
import { part, H } from './room.js';
import { addBulb } from './lights.js';

let bulbIndex = 0;
const rng = makeRng(2512);
const rr = (a, b) => a + rng() * (b - a);

// --- small trimmings, drawn in cm round their centre ---------------------------------
export const CONE = `<g><ellipse rx="2.3" ry="3.5" fill="#6b4226"/>
  <path d="M-2 -1.6h4M-2.3 .4h4.6M-2 2.3h4" stroke="#3e2414" stroke-width=".55"/>
  <path d="M-1.4 -2.6l1.4 1.2l1.4-1.2M-1.8 -.6l1.8 1.2l1.8-1.2M-1.6 1.4l1.6 1.1l1.6-1.1" fill="none" stroke="#9a6a40" stroke-width=".4"/></g>`;
export const ball = (c, r = 2.6) => `<g><rect x="-.8" y="${-r - .9}" width="1.6" height="1.1" rx=".3" fill="#d9b25a"/>
  <circle r="${r}" fill="${c}"/><circle r="${r}" fill="url(#ballShine)"/></g>`;
export const BERRIES = `<g fill="#c4161c"><circle cx="-1" cy="0" r="1"/><circle cx="1" cy="-.4" r="1"/><circle cx=".1" cy="1.2" r="1"/></g>
  <g fill="#fff" opacity=".6"><circle cx="-1.3" cy="-.3" r=".3"/><circle cx=".7" cy="-.7" r=".3"/></g>`;
export const BOW = (s = 1) => `<g transform="scale(${s})">
  <path d="M-1 1C-3 5 -4 9 -6 12L-3.6 11.2L-2.6 13.4C-1.6 10 0 5 0 1Z" fill="#a51c24"/>
  <path d="M1 1C3 5 4 9 6 12L3.6 11.2L2.6 13.4C1.6 10 0 5 0 1Z" fill="#a51c24"/>
  <path d="M0 0C-3 -4 -9 -5 -9.5 -1C-10 3 -4 3 0 0Z" fill="#d42a33"/>
  <path d="M0 0C3 -4 9 -5 9.5 -1C10 3 4 3 0 0Z" fill="#d42a33"/>
  <path d="M-1.5 -.6C-4 -3 -7 -3.4 -8 -1.4" fill="none" stroke="#f05a60" stroke-width=".8" opacity=".7"/>
  <path d="M1.5 -.6C4 -3 7 -3.4 8 -1.4" fill="none" stroke="#f05a60" stroke-width=".8" opacity=".7"/>
  <ellipse rx="2" ry="1.8" fill="#9e1b22"/></g>`;

// Shared gradients for the trimmings.
export function decorDefs(defs) {
  defs.insertAdjacentHTML('beforeend', `
    <radialGradient id="ballShine" cx=".35" cy=".3" r=".75">
      <stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".25" stop-color="#fff" stop-opacity=".15"/>
      <stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/>
    </radialGradient>
    <linearGradient id="foil" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#9a6b1f"/><stop offset=".3" stop-color="#f6d77c"/><stop offset=".5" stop-color="#c9952f"/>
      <stop offset=".75" stop-color="#fbe39a"/><stop offset="1" stop-color="#8a5e1a"/>
    </linearGradient>
    <radialGradient id="bulbGlass" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></radialGradient>`);
}

// A little light: a dark glass base and a coloured lit part over it.
function bulbAt(parent, x, y, k, rot = 0) {
  const b = g(parent, { transform: `translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${(k).toFixed(3)})` });
  el('rect', { x: -0.55, y: -2.1, width: 1.1, height: 0.9, fill: '#2a3a2a' }, b);
  el('ellipse', { rx: 0.95, ry: 1.45, fill: '#4a4038' }, b);
  const lit = el('ellipse', { rx: 0.95, ry: 1.45, fill: '#ffd43b' }, b);
  el('ellipse', { rx: 0.95, ry: 1.45, fill: 'url(#bulbGlass)' }, b);
  addBulb(lit, x, y, 9 * k, bulbIndex++);
  return b;
}

// --- garland along a path of room points {x, y, k} ----------------------------------------
export function garland(parent, pts, { cones = true, balls = true, lights = true, berries = true, thick = 7, colors = ['#c1272d', '#e0b040', '#c1272d', '#d8dde6'], bulbParent = null } = {}) {
  const k = pts.reduce((s, p) => s + p.k, 0) / pts.length;
  const w = thick * k;
  const d = smoothPath(pts.map(p => [p.x, p.y]));
  const gg = g(parent, { 'pointer-events': 'none' });
  el('path', { d, fill: 'none', stroke: '#1d4729', 'stroke-width': f1(w * 1.2), 'stroke-dasharray': `${f1(w * 0.07)} ${f1(w * 0.1)}`, 'stroke-linecap': 'round', opacity: 0.9 }, gg);
  el('path', { d, fill: 'none', stroke: '#173d24', 'stroke-width': f1(w), 'stroke-linecap': 'round' }, gg);
  el('path', { d, fill: 'none', stroke: '#24572f', 'stroke-width': f1(w * 0.8), 'stroke-dasharray': `${f1(w * 0.3)} ${f1(w * 0.18)}`, 'stroke-linecap': 'round' }, gg);
  el('path', { d, fill: 'none', stroke: '#3c7c46', 'stroke-width': f1(w * 0.42), 'stroke-dasharray': `${f1(w * 0.16)} ${f1(w * 0.34)}`, 'stroke-linecap': 'round', transform: `translate(0 ${f1(-w * 0.18)})` }, gg);
  el('path', { d, fill: 'none', stroke: '#5a9a5a', 'stroke-width': f1(w * 0.14), 'stroke-dasharray': `${f1(w * 0.05)} ${f1(w * 0.6)}`, 'stroke-linecap': 'round', transform: `translate(0 ${f1(-w * 0.3)})`, opacity: 0.7 }, gg);
  // Walk along the path, dropping trimmings at intervals.
  const segs = [];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    segs.push({ a: pts[i - 1], b: pts[i], len, start: total });
    total += len;
  }
  const pointAt = s => {
    const seg = segs.find(sg => s <= sg.start + sg.len) || segs[segs.length - 1];
    const t = seg.len ? (s - seg.start) / seg.len : 0;
    return { x: seg.a.x + (seg.b.x - seg.a.x) * t, y: seg.a.y + (seg.b.y - seg.a.y) * t, k: seg.a.k + (seg.b.k - seg.a.k) * t };
  };
  const step = 5.5 * k;
  const kinds = [];
  if (lights) kinds.push('bulb');
  if (cones) kinds.push('cone');
  if (lights) kinds.push('bulb');
  if (balls) kinds.push('ball');
  if (lights) kinds.push('bulb');
  if (berries) kinds.push('berries');
  if (lights) kinds.push('bulb');
  if (balls) kinds.push('ball2');
  let i = Math.floor(rng() * kinds.length);
  for (let s = step * 0.6; s < total - step * 0.3; s += step, i++) {
    const p = pointAt(s);
    const kind = kinds[i % kinds.length];
    const jy = (rng() - 0.4) * w * 0.35;
    if (kind === 'bulb') bulbAt(bulbParent || gg, p.x, p.y + jy, p.k, rr(-30, 30));
    else {
      const art = kind === 'cone' ? CONE : kind === 'berries' ? BERRIES : ball(colors[(i >> 1) % colors.length], kind === 'ball2' ? 2.1 : 2.6);
      g(gg, { transform: `translate(${f1(p.x)} ${f1(p.y + jy + (kind === 'cone' ? w * 0.2 : 0))}) rotate(${f1(kind === 'cone' ? rr(-40, 40) : 0)}) scale(${p.k.toFixed(3)})` }, art);
    }
  }
  return gg;
}

// A swag on a wall from u1 to u2, hanging from height h and dipping by sag cm.
export function swagPoints(w, u1, u2, h, sag, depth = 10) {
  const pts = [];
  const n = Math.max(6, Math.ceil(Math.abs(u2 - u1) / 6));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    pts.push(wallPoint(w, u1 + (u2 - u1) * t, h - sag * 4 * t * (1 - t), depth));
  }
  return pts;
}

// --- a wreath, drawn in cm round its centre, radius r ----------------------------------------
// bulbsInto: where the little lights go, if not with the greenery (a live layer
// over a static one, so only the lights ever redraw).
export function wreath(parent, r, { seed = 1, lights = true, bow = 'bottom', place, bulbsInto = null } = {}) {
  const rn = makeRng(seed * 977);
  const gg = g(parent);
  const greens = ['#173d24', '#1f4a2c', '#24572f', '#2f6b3d', '#3c7c46'];
  let html = `<circle r="${r}" fill="none" stroke="#173d24" stroke-width="${f1(r * 0.5)}"/>`;
  for (let i = 0; i < 70; i++) {
    const a = rn() * Math.PI * 2;
    const rad = r + (rn() - 0.5) * r * 0.45;
    const x = Math.cos(a) * rad, y = Math.sin(a) * rad;
    const rot = (a * 180) / Math.PI + 90 + (rn() - 0.5) * 70;
    html += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(r * 0.2)}" ry="${f1(r * 0.055)}" fill="${greens[Math.floor(rn() * greens.length)]}" transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})"/>`;
  }
  const trims = [];
  for (let i = 0; i < 4; i++) trims.push(['cone', i / 4 + 0.06]);
  for (let i = 0; i < 6; i++) trims.push(['berries', i / 6 + 0.15]);
  for (let i = 0; i < 4; i++) trims.push(['ball', i / 4 + 0.19]);
  const s = r / 20;
  for (const [kind, f] of trims) {
    const a = f * Math.PI * 2;
    const x = Math.cos(a) * r * (0.95 + rn() * 0.1), y = Math.sin(a) * r * (0.95 + rn() * 0.1);
    const art = kind === 'cone' ? CONE : kind === 'berries' ? BERRIES : ball(rn() < 0.5 ? '#e0b040' : '#c1272d', 2.2);
    html += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(rn() * 360)}) scale(${f1(s * 1.1)})">${art}</g>`;
  }
  gg.innerHTML = html;
  if (lights && place) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + 0.1;
      const bx = Math.cos(a) * r * 1.02, by = Math.sin(a) * r * 1.02;
      const p = place(bx, by);
      // None under a bow at the top, which would sit on them.
      if (bulbsInto && bow === 'top' && Math.abs(Math.sin(a) + 1) < 0.12) continue;
      const b = g(bulbsInto || gg, { transform: `translate(${f1(bx)} ${f1(by)}) rotate(${f1((a * 180) / Math.PI + 90)}) scale(${f1(s * 0.9)})` });
      el('ellipse', { rx: 0.95, ry: 1.45, fill: '#4a4038' }, b);
      const lit = el('ellipse', { rx: 0.95, ry: 1.45, fill: '#ffd43b' }, b);
      el('ellipse', { rx: 0.95, ry: 1.45, fill: 'url(#bulbGlass)' }, b);
      addBulb(lit, p.x, p.y, 8 * p.k * s, bulbIndex++);
    }
  }
  if (bow) {
    const y = bow === 'top' ? -r * 1.05 : r * 1.0;
    g(gg, { transform: `translate(0 ${f1(y)}) scale(${f1(s * 1.15)})` }, BOW(1));
  }
  return gg;
}

// A wreath hung on a wall at (u, h), radius r cm.
export function wallWreath(layerPart, w, u, h, r, opts = {}) {
  const transform = wallMatrix(w, u, h, opts.depth ?? 3);
  const gg = g(layerPart, { transform });
  const bulbsInto = opts.bulbParent ? g(opts.bulbParent, { transform, 'pointer-events': 'none' }) : null;
  wreath(gg, r, { ...opts, bulbsInto, place: (bx, by) => wallPoint(w, u + bx, h - by, opts.depth ?? 3) });
  return gg;
}

// --- a poinsettia, drawn in cm with its pot's foot at the origin ------------------------------------
export function poinsettia(parent, { seed = 1, size = 1, pot = true } = {}) {
  const rn = makeRng(seed * 131);
  const gg = g(parent, { transform: size !== 1 ? `scale(${size})` : null });
  let html = '';
  if (pot) {
    html += `<ellipse cx="0" cy="0" rx="12" ry="2.6" fill="#000" opacity=".2"/>
      <path d="M-8 0L8 0L11.5 -16L-11.5 -16Z" fill="url(#foil)"/>
      <path d="M-11.5 -16L11.5 -16L12.6 -18.5L-12.6 -18.5Z" fill="#f6d77c"/>
      <path d="M-10.2 -10.5L10.2 -10.5L10.8 -13L-10.8 -13Z" fill="#c1272d"/>
      <path d="M-4 -16L-2 -10M3 -16L5 -9M-9 -16L-8 -12" stroke="#7a5418" stroke-width=".5" opacity=".5"/>`;
  }
  // Leaves under the bracts, then two rings of red bracts and the yellow buds.
  for (let i = 0; i < 9; i++) {
    const a = -180 + (i / 8) * 180 + (rn() - 0.5) * 14;
    html += `<path d="M0 0C3 -3 4 -10 0 -16C-4 -10 -3 -3 0 0Z" fill="${i % 2 ? '#1f5a2e' : '#2a6a38'}" transform="translate(0 -20) rotate(${f1(a + 90)}) scale(1 .9)"/>`;
  }
  const bract = (a, len, color, y0, squash) =>
    `<g transform="translate(0 ${y0}) scale(1 ${squash}) rotate(${f1(a)})"><path d="M0 0C3.2 -3 4.4 -${f1(len * 0.62)} 0 -${len}C-4.4 -${f1(len * 0.62)} -3.2 -3 0 0Z" fill="${color}"/>` +
    `<path d="M0 -1L0 -${f1(len * 0.85)}" stroke="#7a0c18" stroke-width=".35" opacity=".6"/></g>`;
  for (let i = 0; i < 11; i++) html += bract(-100 + i * 20 + (rn() - 0.5) * 10, 13 + rn() * 3, i % 2 ? '#c8102e' : '#b30d26', -22, 0.8);
  for (let i = 0; i < 8; i++) html += bract(-80 + i * 23 + (rn() - 0.5) * 12, 9 + rn() * 2, i % 2 ? '#e0213a' : '#d01a33', -24, 0.75);
  for (let i = 0; i < 5; i++) html += bract(-60 + i * 30, 6, '#ea3448', -25, 0.7);
  html += `<g fill="#e8d44a" stroke="#6a7a1a" stroke-width=".3"><circle cx="-1.2" cy="-25.5" r=".9"/><circle cx=".8" cy="-26" r=".9"/><circle cx="0" cy="-24.6" r=".9"/><circle cx="1.6" cy="-25" r=".7"/></g>`;
  gg.innerHTML = html;
  return gg;
}

// Puts a poinsettia on the floor at panorama x, distance d, and lets it be rustled.
export function floorPoinsettia(x, d, opts = {}) {
  const p = at(x, d, opts.h ?? 0);
  const root = part('mid', x);
  const holder = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(3)})` });
  const plant = g(holder);
  poinsettia(plant, opts);
  rustleOnTap(plant, p.x, p.y - 25 * p.k);
  return holder;
}

export function rustleOnTap(node, x, y) {
  hit(node, {
    label: 'Poinsettia',
    tap: () => {
      play('sparkle', { x, y, gain: 0.6 });
      emit('sparkle', x, y, 6, { spread: 60 });
      tween(0.7, p => node.setAttribute('transform', `rotate(${(Math.sin(p * 18) * 6 * (1 - p)).toFixed(2)} 0 -5)`));
    },
  });
}

// --- placing it all ---------------------------------------------------------------------------
export function initDecor() {
  decorDefs(S.defs);
  shelfSwags();
  for (const win of WINDOWS) windowTrim(win);
  doorTrim();
  mirror();
  // A big poinsettia on a plant stand in corner BC.
  const stand = part('mid', 2250);
  const sp = at(2250, 380);
  g(stand, { transform: `translate(${f1(sp.x)} ${f1(sp.y)}) scale(${sp.k.toFixed(3)})` }, `
    <ellipse rx="22" ry="5" fill="#000" opacity=".18"/>
    <path d="M-14 0L-10 -60M14 0L10 -60M0 2L0 -60" stroke="#5a3422" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cy="-60" rx="17" ry="4" fill="#7a4a2c"/><ellipse cy="-61.5" rx="17" ry="4" fill="#9a6a40"/>
    <path d="M-12 -28h24" stroke="#5a3422" stroke-width="1.6"/>`);
  floorPoinsettia(2250, 380, { seed: 7, size: 1.35, h: 61 });
}

function shelfSwags() {
  const spans = { A: [], B: [], C: [], D: [] };
  for (const o of [...WINDOWS, DOOR]) spans[o.wall].push([o.u1 - 40, o.u2 + 40]);
  for (const w of ['A', 'B', 'C', 'D']) {
    const root = part('shelf', wallX(w));
    const live = part('train', wallX(w));
    const hooks = [-300, -225, -150, -75, 0, 75, 150, 225, 300];
    for (let i = 0; i < hooks.length - 1; i++) {
      const [u1, u2] = [hooks[i], hooks[i + 1]];
      if (spans[w].some(([a, b]) => u2 > a && u1 < b)) continue;
      garland(root, swagPoints(w, u1, u2, H.shelf - 1, 13, 12), { thick: 6, bulbParent: live });
    }
    for (const u of hooks) {
      if (spans[w].some(([a, b]) => u > a && u < b)) continue;
      if (u === -300) continue; // the corner bow belongs to the wall before
      g(root, { transform: wallMatrix(w, u, H.shelf - 1, 12) }, BOW(0.55));
    }
  }
}

function windowTrim(win) {
  const { wall: w, u1, u2, h2 } = win;
  const uc = (u1 + u2) / 2;
  const root = win.group;
  // Garland over the head, in two dips, with a bow in the middle.
  const top = h2 + 18;
  const live = win.live;
  garland(root, swagPoints(w, u1 - 26, uc, top, 9, 8), { thick: 6, bulbParent: live });
  garland(root, swagPoints(w, uc, u2 + 26, top, 9, 8), { thick: 6, bulbParent: live });
  for (const u of [u1 - 26, u2 + 26]) g(root, { transform: wallMatrix(w, u, top, 8) }, `<g transform="scale(.9)">${CONE}</g>`);
  g(root, { transform: wallMatrix(w, uc, top + 1, 9) }, BOW(0.7));
  // A wreath on a red ribbon in the upper sash.
  const wh = (win.h1 + h2) / 2 + 36;
  g(root, { transform: wallMatrix(w, uc, h2, 4), 'pointer-events': 'none' }, `<path d="M-.8 0h1.6v${f1(h2 - wh - 14)}h-1.6z" fill="#b51f2a"/>`);
  wallWreath(root, w, uc, wh, 15, { seed: win.id.charCodeAt(0), depth: 4, bow: 'top', bulbParent: live });
  // A poinsettia on the sill.
  const p = wallPoint(w, u1 + 13, win.h1, 6);
  const plant = g(live, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${(p.k * 0.62).toFixed(3)})` });
  poinsettia(plant, { seed: win.id.charCodeAt(0) + 3 });
  rustleOnTap(plant, p.x, p.y - 20 * p.k);
}

function doorTrim() {
  const { wall: w, u1, u2, h2 } = DOOR;
  const root = part('trim', DOOR.cx);
  const live = part('windows', DOOR.cx);
  const top = h2 + 19;
  garland(root, swagPoints(w, u1 - 24, 0, top, 10, 8), { thick: 6.5, bulbParent: live });
  garland(root, swagPoints(w, 0, u2 + 24, top, 10, 8), { thick: 6.5, bulbParent: live });
  g(root, { transform: wallMatrix(w, 0, top + 1, 9) }, BOW(0.75));
  DOOR.wreath = wallWreath(S.doorPanel, w, 0, 108, 21, { seed: 9, depth: 5 });
}

function mirror() {
  const w = 'D';
  const root = part('trim', wallX(w));
  const live = part('windows', wallX(w));
  g(root, { transform: wallMatrix(w, 0, 205, 2) }, `
    <path d="M-44 75V18C-44 -8 -24 -22 0 -22C24 -22 44 -8 44 18V75Z" fill="url(#gilt)"/>
    <path d="M-38 71V19C-38 -2 -21 -16 0 -16C21 -16 38 -2 38 19V71Z" fill="#8a6420"/>
    <path d="M-36 69V20C-36 0 -20 -14 0 -14C20 -14 36 0 36 20V69Z" fill="url(#mirror)"/>
    <path d="M-30 60L-8 -8M-20 66L6 -10M14 66L30 20" stroke="#fff" stroke-width="2.4" opacity=".14"/>
    <circle cx="0" cy="-22" r="5" fill="url(#gilt)"/><path d="M-10 -24q10 -12 20 0" fill="none" stroke="#d9a93e" stroke-width="2"/>`);
  garland(root, swagPoints(w, -52, 0, 208, 8, 6), { thick: 6, bulbParent: live });
  garland(root, swagPoints(w, 0, 52, 208, 8, 6), { thick: 6, bulbParent: live });
  g(root, { transform: wallMatrix(w, 0, 210, 7) }, BOW(0.7));
}
