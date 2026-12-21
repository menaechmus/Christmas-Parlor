// The front of the house, seen from the yard: a log cabin with a snowy shake
// roof and a fieldstone chimney on its gable end (the fireplace wall), a
// porch across the front with garland and red bows on its rails, a carriage
// lantern each side of the red door, and strings of lights along the eaves
// that twinkle with the tree's lights inside (the mode and colours chosen at
// the tree: room/lights.js). Through the windows, the parlor: its striped
// wallpaper, red curtains and wreaths, the tree in the right-hand window and
// a candle in the left. They go dim when the parlor's lamps are turned off
// (the lamp button), all but the tree's lights and the candle. A path is shoveled from the steps across the yard to
// the bridge path. Tap the door to go back in.
//
// It is drawn in a simple oblique view, like the barn and the church: the
// front wall square on, the right-hand gable end going back up and to the
// right. Seen only from the yard (no window looks out on it).

import { g, f1, makeRng, noise1, clamp, smoothPath, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, still, reducedMotion, every } from '../core/loop.js';
import { yardCam } from '../core/camera.js';
import { hit } from '../core/input.js';
import { store } from '../core/store.js';
import { level, SCHEMES, lightsPower } from '../room/lights.js';
import { goInside } from './outside.js';
import { smokeIn, sway } from '../core/ambient.js';
import { plantIn } from './scenery.js';

const SNOW = '#eef3fd';
const XL = -700, XR = -200;          // the front wall's ends
const FLOOR = 606;                   // floor level (and the porch floor) at the front wall
const GROUND = 640;                  // the snow at the foot of the walls
const WALL_H = 230;                  // floor to eaves
const SIDE = { x: 110, y: -46 };     // from the front corner through to the back of the gable end
const PORCH = { x: -6, y: 12 };      // from the wall out to the porch's front edge
const PC = -456;                     // the middle of the steps (the door's middle, seen at the porch front)
const DOOR = { x0: -488, x1: -412, top: 448 };
const WINS = [{ x0: -632, x1: -552, side: 'left' }, { x0: -348, x1: -268, side: 'right' }];
const WIN = { top: 442, sill: 542 };
const POSTS = [-712, PC - 78, PC + 78, -200];
const ROOF = { eave: 226, ridge: 370, over: 14, front: -0.07 };
const PROOF = { wall: 401, front: 420, fascia: 9 };     // the porch roof
const FRONT = FLOOR + PORCH.y;       // the porch floor's front edge
const FOOT = GROUND + PORCH.y;       // the snow at the foot of the porch
const STEP = { rise: 34 / 3, tread: 5 };
const STEPS_FOOT = FRONT + 3 * STEP.rise + 2 * STEP.tread;
let chimneySmoke = [];   // its smoke's paths, swayed by ambient.js
// The chimney: its firebox out w from the gable end, d0..d1 along it; the stack sx0..sx1 out, s0..s1 along.
const CHIMNEY = { d0: 0.6, d1: 0.88, s0: 0.66, s1: 0.82, w: 56, sx0: 12, sx1: 44, sh: 140, st: 178, top: 372 };

// A point on the house: x along the front, h above the floor, d through to
// the back (0 the front wall, 1 the back wall).
const P = (x, h, d = 0) => [x + d * SIDE.x, FLOOR - h + d * SIDE.y];
const xy = ([x, y]) => `${f1(x)} ${f1(y)}`;
const poly = pts => 'M' + pts.map(xy).join('L') + 'Z';
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const dot = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0z`;

const art = makeRng(1712);
const ar = (a, b) => a + art() * (b - a);

export const bulbs = [];      // { lit, index, seed, level }
const flames = [];            // the lanterns and the candle: { glow, flame, r, seed, cx, cy }
let house = null, front = null, door = null, lastKey = '';
// The parlor seen through the glass goes dim with the lamps off: a tint over
// every view in, and a glow round the tree in the window.
const DARK = '#120e2c';
const darks = [];
let dark = -1, treeGlow = null, lampGlow = null;

export function init() {
  if (!S.world.house || !S.worldSvg) return;
  defs();
  house = g(S.world.house, { class: 'house-front yard-only' });
  sideWall();
  soffits();
  backRake();
  chimney();
  frontWall();
  for (const w of WINS) frontWindow(w);
  frontDoor();
  porchShade();
  for (const x of [DOOR.x0 - 12, DOOR.x1 + 12]) lantern(x, 490);
  // The porch, then the main roof's eave and its lights in front of the porch
  // roof's back edge, then the little gable over the steps in front of both.
  porch();
  porchRoof();
  mainRoof();
  crossGable();
  // In front of the house: the drift along the porch, the shrubs, the shovel.
  front = g(S.world.house, { class: 'house-yard yard-only' });
  aroundTheHouse();
  shoveledPath(S.world.yard);
  hit(door, { label: 'Front door: go inside', size: 60, tap: () => { if (S.mode === 'outside') goInside(); } });
  S.houseDoor = { x: DOOR.x0, y: DOOR.top, w: DOOR.x1 - DOOR.x0, h: FLOOR - DOOR.top };
  onFrame(update, 21);
}

function defs() {
  const logs = `<stop offset="0" stop-color="#4e2f1b"/><stop offset=".14" stop-color="#9c6b40"/><stop offset=".5" stop-color="#875a31"/>
      <stop offset=".83" stop-color="#5c391f"/><stop offset=".85" stop-color="#d6cbb4"/><stop offset="1" stop-color="#b9ad94"/>`;
  S.worldSvg.querySelector('defs').insertAdjacentHTML('beforeend', `
    <linearGradient id="cabin-logs" x1="0" y1="${FLOOR - 20}" x2="0" y2="${FLOOR}" gradientUnits="userSpaceOnUse" spreadMethod="repeat">${logs}</linearGradient>
    <linearGradient id="cabin-logs-side" x1="0" y1="-20" x2="0" y2="0" gradientUnits="userSpaceOnUse" spreadMethod="repeat">${logs}</linearGradient>
    <radialGradient id="cabin-room" cx=".5" cy=".6" r=".8"><stop offset="0" stop-color="#ffe4a6"/><stop offset=".55" stop-color="#f3b966"/><stop offset="1" stop-color="#c27434"/></radialGradient>
    <linearGradient id="cabin-shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#160d08" stop-opacity=".6"/><stop offset="1" stop-color="#160d08" stop-opacity="0"/></linearGradient>
    <linearGradient id="cabin-roofsnow" x1="0" y1="213" x2="0" y2="392" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f6f8fe"/><stop offset="1" stop-color="#d3dbf0"/></linearGradient>
    <linearGradient id="cabin-porchsnow" x1="0" y1="${PROOF.wall}" x2="0" y2="${PROOF.front}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#b9c4e0"/><stop offset="1" stop-color="#f2f5fd"/></linearGradient>`);
}

const add = (html, parent = house) => { parent.insertAdjacentHTML('beforeend', html); return parent.lastElementChild; };

// --- the gable end -------------------------------------------------------------------------------------
// Drawn flat (x through the house 0..110, y = -height) and sheared into place.
function sideWall() {
  const W = SIDE.x;
  let stones = '';
  for (let x = 1; x < W - 2; x += ar(7, 11)) stones += `M${f1(x)} ${f1(ar(3, 6))}h${f1(ar(5, 8))}v${f1(ar(9, 12))}h${f1(-ar(5, 8))}zM${f1(x + 3)} ${f1(ar(18, 21))}h${f1(ar(5, 8))}v${f1(ar(9, 11))}h${f1(-ar(5, 8))}z`;
  let battens = '';
  for (let x = 6; x < W - 4; x += 9) battens += `M${x} -232V${f1(-230 - 140 * (1 - Math.abs(x - 55) / 55) + 4)}`;
  let ends = '';
  for (let k = 1; k <= 11; k++) ends += `M${W + 1} ${-20 * k}a3.6 9 0 1 0 7.2 0a3.6 9 0 1 0 -7.2 0z`;
  add(`<g transform="matrix(1 ${f1(SIDE.y / SIDE.x * 1000) / 1000} 0 1 ${XR} ${FLOOR})">
    <rect x="0" y="0" width="${W}" height="34" fill="#5f6578"/><path d="${stones}" fill="#7a8094"/>
    <rect x="0" y="-${WALL_H}" width="${W}" height="${WALL_H}" fill="url(#cabin-logs-side)"/>
    <path d="${ends}" fill="#b88d5a" stroke="#7a5532" stroke-width=".7"/>
    <path d="M0 -230L${W} -230L55 -370Z" fill="#6e4a2c"/><path d="${battens}" stroke="#523519" stroke-width="1.8"/>
    <rect x="0" y="-234" width="${W}" height="6" fill="#3e2a1e"/>
    <path d="M0 34V-230L55 -370L${W} -230V34Z" fill="#141a38" opacity=".3"/>
    <rect x="48" y="-304" width="14" height="20" fill="url(#cabin-room)"/>
    <rect class="house-dark" x="48" y="-304" width="14" height="20" fill="${DARK}" opacity="0"/>
    <path d="M55 -304v20M48 -294h14" stroke="#4a2e1c" stroke-width="1.6"/>
    <rect x="48" y="-304" width="14" height="20" fill="none" stroke="#3e2a1e" stroke-width="2.6"/>
    <rect x="17.6" y="-182" width="16.5" height="107" fill="url(#cabin-room)"/>
    <path d="M18 -182h4l-1 60l1 47h-4zM33.7 -182h-4l1 60l-1 47h4z" fill="#a3202e"/>
    <ellipse cx="25.8" cy="-150" rx="4.6" ry="10" fill="none" stroke="#245b30" stroke-width="3.4"/>
    <path d="M25.8 -182v22M23.6 -139l2.2 -2l2.2 2l-1 4l-1.2 -2l-1.2 2z" stroke="#b3202a" stroke-width="1" fill="#c4202e"/>
    <rect class="house-dark" x="17.6" y="-182" width="16.5" height="107" fill="${DARK}" opacity="0"/>
    <path d="M25.8 -182v107M17.6 -146h16.5M17.6 -110h16.5" stroke="#4a2e1c" stroke-width="2"/>
    <rect x="17.6" y="-182" width="16.5" height="107" fill="none" stroke="#3e2a1e" stroke-width="3.6"/>
    <path d="M14 -74h24v4h-24z" fill="#4a2e1c"/><path d="M14 -74q12 -4 24 0v1h-24z" fill="${SNOW}"/>
    <path d="M-2 36q8 -9 18 -6t20 -3t22 2t24 -3t28 5v6h-112z" fill="${SNOW}"/>
  </g>`);
}

// The undersides of the roof's overhang above the gable end.
function soffits() {
  const o = ROOF.over, e = ROOF.eave, r = ROOF.ridge, f = ROOF.front;
  add(`<path d="${poly([P(XR, WALL_H, 0), P(XR, r, 0.5), P(XR + o, r, 0.5), P(XR + o, e, f)])}${poly([P(XR, r, 0.5), P(XR, WALL_H, 1), P(XR + o, e, 1 - f), P(XR + o, r, 0.5)])}" fill="#2a1d15"/>`);
}

function rakeBoard(a, b, snowUp = [-1, -3]) {
  return `<path d="M${xy(a)}L${xy(b)}" stroke="#3e2a1e" stroke-width="8" stroke-linecap="round"/>
    <path d="M${xy([a[0] + snowUp[0], a[1] + snowUp[1]])}L${xy([b[0] + snowUp[0], b[1] + snowUp[1]])}" stroke="${SNOW}" stroke-width="4" stroke-linecap="round"/>`;
}

function backRake() {
  const o = ROOF.over, rR = P(XR + o, ROOF.ridge, 0.5), bR = P(XR + o, ROOF.eave, 1 - ROOF.front);
  lights([mix(rR, bR, 0.02).map((v, i) => v + [4, 3][i]), mix(rR, bR, 1).map((v, i) => v + [4, 3][i])], 15, 300);
  add(rakeBoard(rR, bR, [1, -3]));
}

// --- the chimney ------------------------------------------------------------------------------------------
// Fieldstone, outside the gable end: a broad firebox below, stepping in to
// a stack that rises past the ridge.
function chimney() {
  const { d0, d1, s0, s1, w, sx0, sx1, sh, st, top } = CHIMNEY;
  const at = (x, h, d) => P(XR + x, h, d);
  const box = (x0, x1, h0, h1, a, b) => ({
    front: poly([at(x0, h0, a), at(x1, h0, a), at(x1, h1, a), at(x0, h1, a)]),
    right: poly([at(x1, h0, a), at(x1, h0, b), at(x1, h1, b), at(x1, h1, a)]),
  });
  const base = box(0, w, -34, sh, d0, d1), stack = box(sx0, sx1, st, top, s0, s1);
  const shoulder = poly([at(0, sh, d0), at(w, sh, d0), at(sx1, st, s0), at(sx0, st, s0)]);
  const shoulderR = poly([at(w, sh, d0), at(w, sh, d1), at(sx1, st, s1), at(sx1, st, s0)]);
  // Rough stones on the faces that look this way.
  let stones = '', light = '';
  const lay = (x0, x1, h0, h1, d) => {
    for (let h = h0 + 2; h < h1 - 4; h += ar(9, 12)) {
      for (let x = x0 + 1 + art() * 3; x < x1 - 2; x += ar(7, 12)) {
        const sw = Math.min(ar(6, 10), x1 - 1 - x), shh = ar(7, 9.5);
        if (sw < 2.5) continue;
        const [px, py] = at(x, Math.min(h + shh, h1 - 1), d), c = Math.min(sw, shh) * 0.3;
        const d2 = `M${f1(px + c)} ${f1(py)}h${f1(sw - 2 * c)}l${f1(c)} ${f1(c)}v${f1(shh - 2 * c)}l${f1(-c)} ${f1(c)}h${f1(-(sw - 2 * c))}l${f1(-c)} ${f1(-c)}v${f1(-(shh - 2 * c))}z`;
        if (art() < 0.5) stones += d2; else light += d2;
      }
    }
  };
  lay(0, w, -34, sh, d0);
  lay(sx0, sx1, st, top, s0);
  // The cap: a slab a little wider than the stack, with snow on it.
  const cap = box(sx0 - 3, sx1 + 3, top, top + 8, s0 - 0.02, s1 + 0.02);
  const capTop = poly([at(sx0 - 3, top + 8, s0 - 0.02), at(sx1 + 3, top + 8, s0 - 0.02), at(sx1 + 3, top + 8, s1 + 0.02), at(sx0 - 3, top + 8, s1 + 0.02)]);
  const [mx, my] = at((sx0 + sx1) / 2, top + 12, (s0 + s1) / 2);
  chimneySmoke = smokeIn(add(`<g class="chimney">
    <path d="${base.right}" fill="#474c5e"/><path d="${base.front}" fill="#5d6276"/>
    <path d="${shoulderR}" fill="#525769"/><path d="${shoulder}" fill="#6c7184"/>
    <path d="M${xy(at(0, sh, d0))}L${xy(at(w, sh, d0))}L${xy(at(sx1, st, s0))}L${xy(at(sx0, st, s0))}Z" fill="${SNOW}" opacity=".55"/>
    <path d="${stack.right}" fill="#474c5e"/><path d="${stack.front}" fill="#5d6276"/>
    <path d="${stones}" fill="#7d8296"/><path d="${light}" fill="#8f94a6"/>
    <path d="${cap.right}" fill="#3e4252"/><path d="${cap.front}" fill="#6a6f80"/><path d="${capTop}" fill="${SNOW}"/>
    <path d="M${xy(at(sx0 - 4, top + 8, s0 - 0.02))}q${f1((sx1 - sx0 + 8) / 2)} -6 ${sx1 - sx0 + 8} 0" fill="${SNOW}"/>
    <path class="smoke" d="M${f1(mx)} ${f1(my)}q-8 -14 2 -26q10 -12 0 -26q-8 -10 4 -22" fill="none" stroke="#a7b2d2" stroke-width="6" stroke-linecap="round" opacity=".35"/>
    <path class="smoke" d="M${f1(mx + 4)} ${f1(my - 8)}q9 -12 0 -24q-8 -12 3 -24" fill="none" stroke="#c3cce6" stroke-width="3.5" stroke-linecap="round" opacity=".3"/>
  </g>`));
}

// --- the front wall -------------------------------------------------------------------------------------------
function frontWall() {
  let ends = '', rings = '';
  for (let k = 1; k <= 11; k++) {
    const y = FLOOR - 20 * k;
    for (const x of [XL - 4, XR + 3]) {
      ends += dot(x, y, 9.4);
      rings += dot(x + 0.6, y, 5.4) + dot(x + 0.6, y, 1.4);
    }
  }
  add(`<rect x="${XL}" y="${FLOOR - WALL_H}" width="${XR - XL}" height="${WALL_H}" fill="url(#cabin-logs)"/>
    <path d="${ends}" fill="#c79c66" stroke="#8a6338" stroke-width=".8"/>
    <path d="${rings}" fill="none" stroke="#a37848" stroke-width=".8"/>`);
}

// A garland swag between two points, sagging `sag`, with red berries.
function swag(x0, y0, x1, y1, sag, width = 5) {
  const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag * 2;
  const d = `M${f1(x0)} ${f1(y0)}Q${f1(mx)} ${f1(my)} ${f1(x1)} ${f1(y1)}`;
  let berries = '';
  for (let t = 0.15; t < 0.9; t += 0.22) {
    const x = (1 - t) * (1 - t) * x0 + 2 * t * (1 - t) * mx + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * my + t * t * y1;
    berries += dot(x + ar(-1, 1), y + ar(-1, 1), width * 0.28);
  }
  return `<path d="${d}" fill="none" stroke="#1d4628" stroke-width="${width}" stroke-linecap="round"/>
    <path d="${d}" fill="none" stroke="#2f6b3c" stroke-width="${f1(width * 0.5)}" stroke-dasharray="1.5 2.5" stroke-linecap="round"/>
    <path d="${berries}" fill="#c4262e"/>`;
}

// A wreath of radius r with a red bow at the bottom.
function wreath(cx, cy, r) {
  let berries = '';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    berries += dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(0.9, r * 0.1));
  }
  const b = r * 0.45;
  return `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="none" stroke="#1f4f2b" stroke-width="${f1(r * 0.5)}"/>
    <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="none" stroke="#3a7a45" stroke-width="${f1(r * 0.22)}" stroke-dasharray="${f1(r * 0.25)} ${f1(r * 0.3)}"/>
    <path d="${berries}" fill="#d0303a"/>
    <path d="M${f1(cx)} ${f1(cy + r)}l${f1(-b)} ${f1(-b * 0.55)}v${f1(b * 1.1)}zM${f1(cx)} ${f1(cy + r)}l${f1(b)} ${f1(-b * 0.55)}v${f1(b * 1.1)}z" fill="#c4202e"/>
    <path d="M${f1(cx - 1)} ${f1(cy + r)}l${f1(-b * 0.5)} ${f1(b * 1.3)}M${f1(cx + 1)} ${f1(cy + r)}l${f1(b * 0.5)} ${f1(b * 1.3)}" stroke="#a81a26" stroke-width="${f1(Math.max(1, r * 0.14))}" stroke-linecap="round"/>
    <circle cx="${f1(cx)}" cy="${f1(cy + r)}" r="${f1(Math.max(1, r * 0.13))}" fill="#8e1620"/>`;
}

// --- windows, with the parlor inside -------------------------------------------------------------------------------
function frontWindow(w) {
  const { x0, x1 } = w, { top, sill } = WIN, wd = x1 - x0, ht = sill - top, cx = (x0 + x1) / 2;
  let stripes = '';
  for (let x = x0 + 2; x < x1 - 1; x += 11) stripes += `M${x} ${top}h5.5v${ht}h-5.5z`;
  let inside = `<rect x="${x0}" y="${top}" width="${wd}" height="${ht}" fill="url(#cabin-room)"/>
    <path d="${stripes}" fill="#b8c49a" opacity=".38"/>
    ${swag(x0, top + 4, cx, top + 6, 3.5, 4)}${swag(cx, top + 6, x1, top + 4, 3.5, 4)}`;
  let lit = '';
  if (w.side === 'right') { const tree = windowTree(x1 - 36, sill, top); inside += tree.tree; lit = tree.lit; }
  else {
    // A lamp glowing on a table, and a candle on the sill.
    const lx = x1 - 19;
    inside += `<circle class="house-lamp" cx="${lx}" cy="${sill - 34}" r="22" fill="#fff4cc" opacity=".45"/>
      <path d="M${lx - 1} ${sill - 30}h2v12h-2zM${lx - 6} ${sill - 18}h12l-1 3h-10z" fill="#6a4426"/>
      <path d="M${lx - 8} ${sill - 30}h16l-4 -12h-8z" fill="#fff1c2" stroke="#d9a548" stroke-width="1"/>`;
  }
  const curtain = s => {
    const e = s < 0 ? x0 : x1, k = -s;   // the curtain's outer edge, and inwards
    return `M${e} ${top}h${f1(k * 16)}q${f1(-k * 9)} ${f1(ht * 0.35)} ${f1(-k * 8)} ${f1(ht * 0.58)}q${f1(k * 6)} ${f1(ht * 0.2)} ${f1(k * 4)} ${f1(ht * 0.42)}h${f1(-k * 12)}z`;
  };
  inside += `<path d="${curtain(-1)}${curtain(1)}" fill="#a3202e"/>
    <path d="M${x0 + 5} ${top + 4}q2 ${f1(ht * 0.3)} 1 ${f1(ht * 0.55)}M${x1 - 5} ${top + 4}q-2 ${f1(ht * 0.3)} -1 ${f1(ht * 0.55)}" stroke="#7e1822" stroke-width="1.4" fill="none"/>
    <path d="M${x0 + 3} ${f1(top + ht * 0.58)}h8M${x1 - 3} ${f1(top + ht * 0.58)}h-8" stroke="#e0b050" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M${cx} ${top}v12" stroke="#b3202a" stroke-width="1.6"/>${wreath(cx, top + 27, 12)}`;
  const kx = x0 + Math.round(wd * 0.27);   // the candle, in the left-hand pane
  if (w.side === 'left') {
    inside += `<ellipse cx="${kx}" cy="${sill - 2}" rx="5" ry="1.6" fill="#c89a3c"/><rect x="${kx - 2}" y="${sill - 20}" width="4" height="18" rx="1" fill="#f4ecd8"/>`;
  }
  // The dark over the whole room seen in it, then the tree's lights on top.
  inside += `<rect class="house-dark" x="${x0}" y="${top}" width="${wd}" height="${ht}" fill="${DARK}" opacity="0"/>${lit}`;
  add(`<g class="house-window">${inside}</g>`);
  if (w.side === 'left') {
    const glow = add(`<circle cx="${kx}" cy="${sill - 25}" r="16" fill="url(#w-lamp)" opacity=".8"/>`);
    const flame = add(`<path d="M${kx} ${sill - 29}q-2.4 4.5 0 7q2.4 -2.5 0 -7z" fill="#fff4c8"/>`);
    flames.push({ glow, flame, r: 16, seed: 7.3, cx: kx, cy: sill - 25, candle: true });
  }
  add(`<path class="house-bars" d="M${cx} ${top}v${ht}M${x0} ${f1(top + ht / 3)}h${wd}M${x0} ${f1(top + ht * 2 / 3)}h${wd}" stroke="#4a2e1c" stroke-width="3.4"/>
    <path d="M${x0 + 6} ${top + 40}l18 -36M${x0 + 14} ${top + 50}l22 -44M${x1 - 30} ${sill - 4}l20 -40" stroke="#fff" stroke-width="4" opacity=".1" stroke-linecap="round"/>
    <rect x="${x0}" y="${top}" width="${wd}" height="${ht}" fill="none" stroke="#3e2716" stroke-width="7"/>
    <rect x="${x0 - 5.5}" y="${top - 5.5}" width="${wd + 11}" height="${ht + 11}" fill="none" stroke="#6a4630" stroke-width="2"/>
    <path d="M${x0 - 9} ${sill + 3}h${wd + 18}v7h-${wd + 18}z" fill="#4a2e1c"/>
    <path d="M${x0 - 10} ${sill + 4}q${f1(wd * 0.3)} -6 ${f1(wd * 0.55)} -3t${f1(wd * 0.45 + 20)} 0v2h-${wd + 20}z" fill="${SNOW}"/>`);
}

// The parlor's tree, seen through the right-hand window, with its own lights.
function windowTree(cx, sill, top) {
  const tiers = [[top + 62, sill - 1, 34], [top + 36, top + 76, 26], [top + 12, top + 50, 17]];
  let body = '', shade = '';
  for (const [a, b, hw] of tiers) {
    body += `M${cx} ${a}L${cx + hw} ${b}Q${cx} ${b + 4} ${cx - hw} ${b}Z`;
    shade += `M${cx} ${a}L${cx + hw} ${b}Q${cx + hw * 0.4} ${b + 3} ${cx} ${b + 1}Z`;
  }
  let orn = '';
  for (const [dx, dy, c] of [[-14, 76, '#d23b3b'], [12, 70, '#e8b93a'], [-4, 58, '#4d8fe0'], [18, 92, '#9b4dd0'], [-22, 94, '#e8b93a'], [6, 40, '#d23b3b'], [-8, 30, '#dfe6f0'], [2, 88, '#4d8fe0']]) {
    orn += `<circle cx="${cx + dx}" cy="${top + dy}" r="2.6" fill="${c}"/>`;
  }
  const tree = `<g class="house-tree"><path d="${body}" fill="#2c5a33"/><path d="${shade}" fill="#1f4426" opacity=".8"/>${orn}
    <path d="M${cx} ${top + 4}l1.6 3.6l3.9 .4l-3 2.6l.9 3.8l-3.4 -2l-3.4 2l.9 -3.8l-3 -2.6l3.9 -.4z" fill="#ffd54a"/></g>`;
  // Its lights twinkle with the rest.
  const spots = [[-10, 48], [10, 56], [-18, 70], [4, 66], [20, 80], [-6, 84], [-26, 90], [14, 96]];
  let lit = '';
  const out = spots.map(([dx, dy], i) => ({ x: cx + dx, y: top + dy, i }));
  // Their glow lighting the dark room, when the lamps are off.
  lit += `<circle class="house-treeglow" cx="${cx}" cy="${top + 68}" r="44" fill="url(#w-lamp)" opacity="0"/>`;
  for (const s of out) lit += `<g data-bulb="${900 + s.i}" opacity="0"><circle cx="${f1(s.x)}" cy="${f1(s.y)}" r="4" opacity=".35"/><circle cx="${f1(s.x)}" cy="${f1(s.y)}" r="1.5"/></g>`;
  return { tree, lit };
}

// --- the door ----------------------------------------------------------------------------------------------------
function frontDoor() {
  const { x0, x1, top } = DOOR, wd = x1 - x0, cx = (x0 + x1) / 2;
  const gt = 458, gb = 500;
  door = add(`<g class="house-door">
    <path d="M${x0 - 9} ${FLOOR}V${top - 9}h${wd + 18}V${FLOOR}h-6V${top - 3}h-${wd + 6}V${FLOOR}z" fill="#4a2e1c"/>
    <rect x="${x0}" y="${top}" width="${wd}" height="${FLOOR - top}" fill="#9a1f2b"/>
    <rect x="${x0 + 8}" y="${gt}" width="${wd - 16}" height="${gb - gt}" fill="url(#cabin-room)"/>
    ${swag(x0 + 8, gt + 3, x1 - 8, gt + 3, 3, 3.4)}
    <rect class="house-dark" x="${x0 + 8}" y="${gt}" width="${wd - 16}" height="${gb - gt}" fill="${DARK}" opacity="0"/>
    <path d="M${cx} ${gt}v${gb - gt}M${x0 + 8} ${(gt + gb) / 2}h${wd - 16}" stroke="#5a1018" stroke-width="2.4"/>
    <rect x="${x0 + 8}" y="${gt}" width="${wd - 16}" height="${gb - gt}" fill="none" stroke="#6e141e" stroke-width="2.6"/>
    <path d="M${x0 + 8} ${gb + 8}h${wd / 2 - 11}v${(FLOOR - gb - 26) / 2}h-${wd / 2 - 11}zM${cx + 3} ${gb + 8}h${wd / 2 - 11}v${(FLOOR - gb - 26) / 2}h-${wd / 2 - 11}zM${x0 + 8} ${f1(gb + 14 + (FLOOR - gb - 26) / 2)}h${wd / 2 - 11}v${(FLOOR - gb - 26) / 2}h-${wd / 2 - 11}zM${cx + 3} ${f1(gb + 14 + (FLOOR - gb - 26) / 2)}h${wd / 2 - 11}v${(FLOOR - gb - 26) / 2}h-${wd / 2 - 11}z" fill="#7e1822" stroke="#b02a38" stroke-width=".8"/>
    <rect x="${x0 + 3}" y="${FLOOR - 10}" width="${wd - 6}" height="7" fill="#c9a24a"/>
    <circle cx="${x0 + 9}" cy="${FLOOR - 74}" r="3.2" fill="#e0b050"/><circle cx="${x0 + 8.2}" cy="${FLOOR - 75}" r="1" fill="#fff3c0"/>
    ${wreath(cx, 528, 17)}
  </g>`);
}

// The porch roof's shadow on the wall.
function porchShade() {
  add(`<rect x="${XL}" y="${PROOF.wall}" width="${XR - XL}" height="120" fill="url(#cabin-shade)"/>`);
}

// A carriage lantern on the wall, its candle flickering.
function lantern(x, y) {
  add(`<ellipse cx="${x}" cy="${y + 4}" rx="30" ry="40" fill="#ffcf7a" opacity=".16"/>`);
  const glow = add(`<circle cx="${x}" cy="${y}" r="46" fill="url(#w-lamp)" opacity=".85"/>`);
  add(`<g class="lantern">
    <rect x="${x - 3}" y="${y - 2}" width="6" height="20" rx="1.5" fill="#1b1b22"/>
    <path d="M${x - 7} ${y + 14}h14l-4 5h-6z" fill="#1b1b22"/>
    <rect x="${x - 7}" y="${y - 10}" width="14" height="24" fill="#ffd98a"/>
    <rect x="${x - 3.5}" y="${y - 7}" width="7" height="18" fill="#fff1c0"/>
    <path d="M${x - 7} ${y - 10}v24M${x + 7} ${y - 10}v24M${x - 7} ${y + 2}h14" stroke="#1b1b22" stroke-width="1.4"/>
    <path d="M${x - 10} ${y - 10}h20l-5 -7h-10z" fill="#1b1b22"/>
    <circle cx="${x}" cy="${y - 19}" r="2.2" fill="#1b1b22"/>
    <path d="M${x - 9} ${y - 12}q9 -8 18 0" fill="none" stroke="${SNOW}" stroke-width="2.4" stroke-linecap="round"/>
  </g>`);
  const flame = add(`<path d="M${x} ${y - 3}q-2.6 5 0 8q2.6 -3 0 -8z" fill="#fffbe6"/>`);
  flames.push({ glow, flame, r: 46, seed: x * 0.37, cx: x, cy: y });
}

// --- the roof -----------------------------------------------------------------------------------------------------
function mainRoof() {
  const o = ROOF.over, e = ROOF.eave, r = ROOF.ridge, f = ROOF.front;
  const eL = P(XL - o, e, f), eR = P(XR + o, e, f), rL = P(XL - o, r, 0.5), rR = P(XR + o, r, 0.5);
  const at = (u, t) => mix(mix(eL, eR, u), mix(rL, rR, u), t);   // u along the eave, t up the slope
  // Cedar shakes, seen low down where the snow ends.
  let rows = '', joints = '';
  for (let t = 0.03; t < 0.2; t += 0.045) {
    rows += `M${xy(at(0, t))}L${xy(at(1, t))}`;
    for (let u = art() * 0.02; u < 1; u += ar(0.014, 0.024)) joints += `M${xy(at(u, t))}L${xy(at(u, t + 0.04))}`;
  }
  // The snow: down from the ridge to a soft, lumpy edge, with drips.
  const edge = [], drips = [];
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, t = 0.14 + Math.sin(u * 23) * 0.012 + Math.sin(u * 61) * 0.008;
    edge.push(at(u, t));
    if (i % 3 === 1) { const [x, y] = at(u, t); drips.push(`M${f1(x - 2)} ${f1(y - 1)}q2 ${f1(ar(3, 6))} 4 0z`); }
  }
  const snow = smoothPath(edge) + `L${xy([rR[0], rR[1] - 2])}L${xy([rL[0], rL[1] - 2])}Z`;
  // Soft drifts across the snow, and a few glints, so it has some shape close up.
  let drifts = '', glints = '';
  for (const t0 of [0.3, 0.46, 0.62, 0.78, 0.9]) {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const u = 0.03 + i / 24 * 0.94;
      pts.push(at(u, t0 + Math.sin(u * 17 + t0 * 9) * 0.02 + Math.sin(u * 41) * 0.008));
    }
    drifts += smoothPath(pts);
  }
  for (let i = 0; i < 40; i++) {
    const [x, y] = at(ar(0.04, 0.96), ar(0.2, 0.95));
    glints += `M${f1(x)} ${f1(y)}h.01`;
  }
  lights([[eL[0] + 4, eL[1] + 8], [eR[0] - 2, eR[1] + 8]], 16, 0);
  add(`<path d="${poly([eL, eR, rR, rL])}" fill="#4a3428"/>
    <path d="${rows}" stroke="#2e2019" stroke-width="1.4"/><path d="${joints}" stroke="#2e2019" stroke-width=".8" opacity=".8"/>
    <path d="${snow}" fill="url(#cabin-roofsnow)"/><path d="${drips.join('')}" fill="#dfe6f6"/>
    <path d="${drifts}" fill="none" stroke="#c3cde9" stroke-width="2.4" stroke-dasharray="60 26 18 30" opacity=".7"/>
    <path d="${glints}" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".9"/>
    <path d="${smoothPath(edge)}" fill="none" stroke="#f6f8fe" stroke-width="2.2" opacity=".9"/>
    <path d="M${xy([rL[0], rL[1] - 1])}L${xy([rR[0], rR[1] - 1])}" stroke="${SNOW}" stroke-width="6" stroke-linecap="round"/>
    <path d="M${xy(eL)}L${xy(rL)}" stroke="#3a281d" stroke-width="5"/><path d="M${xy([eL[0] + 1.5, eL[1] - 1])}L${xy([rL[0] + 1.5, rL[1] - 1])}" stroke="${SNOW}" stroke-width="3"/>
    ${rakeBoard(eR, rR, [-1, -3])}
    <path d="${poly([eL, eR, [eR[0], eR[1] + 8], [eL[0], eL[1] + 8]])}" fill="#3e2a1e"/>
    <path d="${icicles(eL[0] + 6, eR[0] - 4, eL[1] + 8, 9)}" fill="#e8f0ff" opacity=".9"/>`);
  // Lights up the gable's front edge to the ridge.
  lights([[eR[0] - 4, eR[1] + 3], [rR[0] - 4, rR[1] + 5]], 15, 200);
}

function icicles(x0, x1, y, long) {
  let d = '';
  for (let x = x0; x < x1; x += ar(5, 11)) {
    const w = ar(1.6, 3), l = ar(long * 0.3, long);
    d += `M${f1(x - w)} ${f1(y)}L${f1(x)} ${f1(y + l)}L${f1(x + w)} ${f1(y)}Z`;
  }
  return d;
}

// --- the porch ----------------------------------------------------------------------------------------------------
function porch() {
  const L = XL - 6, R = XR + 6, px = PORCH.x;
  let planks = '';
  for (let x = L + 10; x < R; x += 12) planks += `M${x} ${FLOOR}L${x + px} ${FRONT}`;
  // The steps: three risers, each with its tread below.
  const stepW = k => 66 + k * 4;
  let steps = '';
  for (let k = 0; k < 3; k++) {
    const y = FRONT + k * (STEP.rise + STEP.tread), hw = stepW(k), sx = PC + px * 0.2 * k;
    steps += `<rect x="${f1(sx - hw)}" y="${f1(y)}" width="${2 * hw}" height="${f1(STEP.rise)}" fill="#5e4029"/>
      <path d="M${f1(sx - hw)} ${f1(y + 2)}h${2 * hw}" stroke="#4a301e" stroke-width="1"/>`;
    if (k < 2) {
      const ty = y + STEP.rise, hw2 = stepW(k + 1);
      steps += `<path d="M${f1(sx - hw)} ${f1(ty)}H${f1(sx + hw)}L${f1(sx + hw2)} ${f1(ty + STEP.tread)}H${f1(sx - hw2)}Z" fill="#8a6747"/>
        <path d="M${f1(sx - hw2)} ${f1(ty + STEP.tread)}q8 -6 18 -1v1zM${f1(sx + hw2)} ${f1(ty + STEP.tread)}q-8 -6 -18 -1v1z" fill="${SNOW}"/>`;
    }
  }
  // The skirt: fieldstone under the porch's front edge, either side of the steps.
  let stones = '', dark = '';
  for (const [a, b] of [[L + px, PC - stepW(0) - 1], [PC + stepW(0) + 1, R + px]]) {
    for (let row = 0; row < 3; row++) {
      for (let x = a + (row % 2) * 4; x < b - 3; x += ar(9, 15)) {
        const w = Math.min(ar(8, 13), b - x - 1), y = FRONT + 4 + row * 10;
        const d = `M${f1(x + 2)} ${f1(y)}h${f1(w - 4)}l2 2v6l-2 2h${f1(-(w - 4))}l-2 -2v-6z`;
        if (art() < 0.5) stones += d; else dark += d;
      }
    }
  }
  add(`<g class="porch">
    <path d="${poly([[L, FLOOR], [R, FLOOR], [R + px, FRONT], [L + px, FRONT]])}" fill="#6e4e36"/>
    <path d="${planks}" stroke="#56391f" stroke-width=".9"/>
    <path d="M${DOOR.x0 + 2} ${FLOOR + 1}h${DOOR.x1 - DOOR.x0 - 4}l-2 8h${-(DOOR.x1 - DOOR.x0 - 8)}z" fill="#6a2a22" stroke="#8a3a2c" stroke-width="1"/>
    <path d="M${L + px} ${FRONT - 1}q14 -5 30 -2t24 1v3h-54zM${R + px} ${FRONT - 1}q-14 -5 -30 -2t-24 1v3h54z" fill="${SNOW}"/>
    <path d="${poly([[L + px, FRONT], [R + px, FRONT], [R + px, FOOT], [L + px, FOOT]])}" fill="#3f4355"/>
    <path d="${stones}" fill="#7a8094"/><path d="${dark}" fill="#666c80"/>
    <path d="${poly([[R + px, FRONT], [R, FLOOR], [R, GROUND], [R + px, FOOT]])}" fill="#353949"/>
    <rect x="${L + px}" y="${FRONT - 1.5}" width="${R - L}" height="4.5" fill="#5b3d27"/>
    ${steps}
  </g>`);
  // Posts and railings, garland swagged along the rails with red bows.
  let posts = '', rails = '', balusters = '', railSnow = '';
  const railTop = FRONT - 66, railBot = FRONT - 8;
  for (const x of POSTS) {
    posts += `<rect x="${x - 6}" y="${PROOF.front + PROOF.fascia}" width="12" height="${FRONT - PROOF.front - PROOF.fascia}" fill="#5d3f28"/>
      <rect x="${x - 6}" y="${PROOF.front + PROOF.fascia}" width="3" height="${FRONT - PROOF.front - PROOF.fascia}" fill="#7a5638"/>
      <rect x="${x - 7.5}" y="${FRONT - 12}" width="15" height="12" fill="#4e3421"/>`;
  }
  const spans = [[POSTS[0], POSTS[1]], [POSTS[2], POSTS[3]]];
  let garland = '', bows = '';
  for (const [a, b] of spans) {
    rails += `<rect x="${a + 6}" y="${railTop}" width="${b - a - 12}" height="6" fill="#6a4a30"/><rect x="${a + 6}" y="${railBot - 4}" width="${b - a - 12}" height="4" fill="#5a3e28"/>`;
    for (let x = a + 14; x < b - 9; x += 10) balusters += `M${x} ${railTop + 6}V${railBot - 4}`;
    railSnow += `M${a + 5} ${railTop + 1}q${f1((b - a) * 0.25)} -5 ${f1((b - a) * 0.5 - 5)} -1.5t${f1((b - a) * 0.5 - 5)} 0.5v2h${-(b - a - 10)}z`;
    const m = (a + b) / 2;
    garland += swag(a + 4, railTop + 4, m, railTop + 4, 6) + swag(m, railTop + 4, b - 4, railTop + 4, 6);
    bows += bow(m, railTop + 5, 1);
  }
  for (const x of POSTS) bows += bow(x, railTop + 2, 1.15);
  add(`<g class="porch-rails">
    ${posts}
    <path d="${balusters}" stroke="#5a3e28" stroke-width="3"/>
    ${rails}<path d="${railSnow}" fill="${SNOW}"/>
    ${garland}${bows}
  </g>`);
}

// A red velvet bow: two loops, a knot and two tails.
function bow(x, y, s = 1) {
  return `<g class="porch-bow" transform="translate(${f1(x)} ${f1(y)}) scale(${s})">
    <path d="M0 0C-5 -7 -12 -6 -11 -1C-10 3 -4 2 0 0ZM0 0C5 -7 12 -6 11 -1C10 3 4 2 0 0Z" fill="#c4202e"/>
    <path d="M0 0C-4 -4 -8 -4 -8 -1.5M0 0C4 -4 8 -4 8 -1.5" fill="none" stroke="#8e1620" stroke-width="1.1"/>
    <path d="M-1 1L-5 13L-2.5 11.5L-1 14L1 2ZM1 1L5 12L2.5 10.5L1.5 13L-0.5 2Z" fill="#a81a26"/>
    <circle r="2.4" fill="#9a1622"/><circle cx="-.7" cy="-.7" r=".8" fill="#ff8a8a" opacity=".8"/>
  </g>`;
}

function porchRoof() {
  const L = XL - 10, R = XR + 10, px = PORCH.x, w = PROOF.wall, fr = PROOF.front, fz = PROOF.fascia;
  let lip = `M${L + px} ${fr + 1}`;
  for (let x = L + px; x < R + px; x += ar(10, 18)) lip += `Q${f1(x + 5)} ${f1(fr - ar(3, 5))} ${f1(x + 10)} ${f1(fr + 0.5)}`;
  lip += `L${R + px} ${fr + 1}L${R + px} ${fr + 3}L${L + px} ${fr + 3}Z`;
  add(`<g class="porch-roof">
    <path d="${poly([[L, w], [R, w], [R + px, fr], [L + px, fr]])}" fill="url(#cabin-porchsnow)"/>
    <path d="M${L} ${w + 1}H${R}" stroke="#97a3c4" stroke-width="2" opacity=".7"/>
    <path d="${poly([[R, w], [R + px, fr], [R + px, fr + fz], [R, w + fz]])}" fill="#2e2017"/>
    <rect x="${L + px}" y="${fr}" width="${R - L}" height="${fz}" fill="#4a3020"/>
    <path d="${lip}" fill="${SNOW}"/>
    <path d="${icicles(L + px + 4, R + px - 4, fr + fz, 10)}" fill="#e8f0ff" opacity=".9"/>
  </g>`);
  lights([[L + px + 6, fr + fz], [R + px - 6, fr + fz]], 16, 100);
}

// A little gable over the steps, with a wreath in it.
function crossGable() {
  const base = PROOF.front, apex = 381, hw = 68;
  let boards = '';
  for (let x = PC - hw + 8; x < PC + hw - 4; x += 8) {
    const t = 1 - Math.abs(x - PC) / hw;
    boards += `M${f1(x)} ${base}V${f1(base - (base - apex) * t + 3)}`;
  }
  add(`<g class="cross-gable">
    <path d="M${PC - hw + 4} ${base}L${PC} ${apex + 3}L${PC + hw - 4} ${base}Z" fill="#6e4a2c"/>
    <path d="${boards}" stroke="#523519" stroke-width="1.6"/>
    ${wreath(PC, base - 15, 9)}
    <path d="M${PC - hw - 4} ${base + 3}L${PC} ${apex - 1}L${PC + hw + 4} ${base + 3}" fill="none" stroke="#3e2a1e" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M${PC - hw - 4} ${base - 0.5}L${PC} ${apex - 4.5}L${PC + hw + 4} ${base - 0.5}" fill="none" stroke="${SNOW}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  </g>`);
  lights([[PC - hw - 1, base + 7], [PC, apex + 6], [PC + hw + 1, base + 7]], 14, 400);
}

// --- string lights --------------------------------------------------------------------------------------------------
// C9 bulbs hanging from a sagging wire along the polyline `pts`, `gap` apart.
function lights(pts, gap, first) {
  const spots = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / gap));
    for (let k = i ? 1 : 0; k <= n; k++) spots.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
  }
  let wire = `M${xy(spots[0])}`, sockets = '', dull = '';
  for (let i = 1; i < spots.length; i++) {
    const [ax, ay] = spots[i - 1], [bx, by] = spots[i];
    wire += `Q${f1((ax + bx) / 2)} ${f1((ay + by) / 2 + 3.2)} ${f1(bx)} ${f1(by)}`;
  }
  for (const [x, y] of spots) {
    sockets += `M${f1(x - 1.4)} ${f1(y - 0.5)}h2.8v2.6h-2.8z`;
    dull += `M${f1(x)} ${f1(y + 2)}c-2.6 1 -2.8 5.4 0 7c2.8 -1.6 2.6 -6 0 -7z`;
  }
  const node = add(`<g class="house-lights">
    <path d="${wire}" fill="none" stroke="#1d3324" stroke-width="1.1"/>
    <path d="${dull}" fill="#4a4f62"/><path d="${sockets}" fill="#1d3324"/>
    ${spots.map(([x, y], i) => `<g data-bulb="${first + i}" opacity="0"><circle cx="${f1(x)}" cy="${f1(y + 5.5)}" r="6.5" opacity=".32"/><path d="M${f1(x)} ${f1(y + 2)}c-2.6 1 -2.8 5.4 0 7c2.8 -1.6 2.6 -6 0 -7z"/><circle cx="${f1(x - 0.8)}" cy="${f1(y + 4.6)}" r=".8" fill="#fff" opacity=".75"/></g>`).join('')}
  </g>`);
  return node;
}

// Gathers every bulb (the strings and the tree's), once all are drawn.
function collectBulbs() {
  for (const lit of house.querySelectorAll('[data-bulb]')) {
    const index = Number(lit.dataset.bulb);
    bulbs.push({ lit, index, seed: (index * 7.31) % 97, level: -1 });
  }
  darks.push(...house.querySelectorAll('.house-dark'));
  treeGlow = house.querySelector('.house-treeglow');
  lampGlow = house.querySelector('.house-lamp');
}

// --- in front of the house, and the path ------------------------------------------------------------------------------
function aroundTheHouse() {
  const L = XL - 12, R = XR + 6, gap = [PC - 70, PC + 70];
  let drift = '';
  for (const [a, b] of [[L, gap[0]], [gap[1], R]]) {
    drift += `M${a} ${FOOT + 4}`;
    for (let x = a; x < b; x += ar(14, 26)) drift += `Q${f1(x + 7)} ${f1(FOOT - ar(4, 8))} ${f1(Math.min(b, x + 16))} ${f1(FOOT - ar(0, 2))}`;
    drift += `L${b} ${FOOT + 5}Z`;
  }
  add(`<path d="${drift}" fill="${SNOW}"/>`, front);
  plantIn(front, 'birch at the corner of the house', -762, 652, 'birch', 200);
  plantIn(front, 'boxwood by the porch', -668, 661, 'boxwood', 44);
  plantIn(front, 'holly by the porch', -588, 662, 'holly', 38);
  plantIn(front, 'holly by the porch steps', -322, 662, 'holly', 38);
  plantIn(front, 'boxwood by the porch corner', -244, 660, 'boxwood', 42);
  // A snow shovel stuck in the bank by the steps.
  const sx = -372, sy = 676;
  add(`<g class="shovel">
    <path d="M${sx} ${sy}L${sx - 9} ${sy - 46}" stroke="#8a6a4a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M${sx - 13} ${sy - 49}h9" stroke="#2a2a33" stroke-width="3" stroke-linecap="round"/>
    <path d="M${sx - 8} ${sy - 2}l13 -3l2 9l-13 3z" fill="#b03a2e"/><path d="M${sx - 8} ${sy - 2}l13 -3" stroke="#d65a48" stroke-width="1.2"/>
    <path d="M${sx - 14} ${sy + 6}q10 -8 24 -3t6 5z" fill="${SNOW}"/>
  </g>`, front);
}

// Piecewise-straight y along points sorted by x.
const along = pts => x => {
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return ay + (by - ay) * (x - ax) / (bx - ax); }
  }
  return pts[pts.length - 1][1];
};

// The path shoveled from the steps across the yard to the bridge path, with
// banks of snow thrown up either side and footprints along it.
function shoveledPath(layer) {
  const sL = PC - 70, sR = PC + 70, y0 = STEPS_FOOT - 2;
  const near = [[sL + 2, y0], [sL + 5, y0 + 11], [sL + 25, y0 + 18], [sL + 85, y0 + 20], [-150, 680], [150, 676], [450, 672], [700, 667], [880, 660], [960, 654], [1005, 650]];
  const far = [[1003, 640], [960, 643], [880, 648], [700, 654], [450, 659], [150, 664], [-150, 667], [sR + 54, 667], [sR + 12, 665], [sR, y0]];
  const surface = smoothPath(near) + 'L' + smoothPath(far).slice(1) + 'Z';
  const farLine = smoothPath(far.slice(0, -1));
  const nearY = along(near.slice(2)), farY = along(far.slice(0, -2).reverse());
  let farBank = '', nearBank = '', prints = '', scrapes = '';
  for (let x = sR + 10; x < 995; x += ar(10, 18)) {
    const y = farY(x), w = ar(8, 13);
    farBank += `M${f1(x - w)} ${f1(y + 1)}q${f1(w)} ${f1(-ar(4, 7))} ${f1(2 * w)} 0z`;
  }
  for (let x = sL + 20; x < 1000; x += ar(10, 18)) {
    const y = nearY(x), w = ar(8, 14);
    nearBank += `M${f1(x - w)} ${f1(y + 3)}q${f1(w)} ${f1(-ar(6, 9))} ${f1(2 * w)} 0z`;
  }
  // The banks at the foot of the steps.
  nearBank += `M${sL - 12} ${y0 + 2}q8 -8 16 -1t2 14q-14 2 -18 -4z`;
  farBank += `M${sR - 4} ${y0 + 1}q10 -7 20 -1t-2 8q-12 1 -18 -2z`;
  for (let x = sL + 70, i = 0; x < 990; x += 20, i++) {
    const y = (nearY(x) + farY(x)) / 2 + (i % 2 ? 2 : -2);
    prints += dot(x, y, 2.2).replace(/a2\.2 2\.2/g, 'a2.2 1.2');
  }
  for (const k of [0.3, 0.62]) {
    const pts = [];
    for (let x = sL + 90; x < 990; x += 40) pts.push([x, farY(x) + (nearY(x) - farY(x)) * k]);
    scrapes += smoothPath(pts);
  }
  g(layer, { class: 'shoveled-path yard-only' }, `
    <path d="${surface}" fill="#a3afce"/>
    <path d="${scrapes}" fill="none" stroke="#bcc6e2" stroke-width="1.4" stroke-dasharray="26 12"/>
    <path d="${prints}" fill="#8b98ba"/>
    <path d="${farLine}" fill="none" stroke="#7d8ab0" stroke-width="2.2" opacity=".8"/>
    <path d="${farBank}" fill="${SNOW}"/>
    <path d="${nearBank}" fill="#c3cce6" transform="translate(0 2.5)"/>
    <path d="${nearBank}" fill="${SNOW}"/>`);
}

// --- life: lights, lanterns, the candle -------------------------------------------------------------------------------
const flick = noise1(77);
function update(t, dt) {
  if (!bulbs.length) collectBulbs();
  // The lamps inside: faded while the house is in view, else set at once.
  const seen = S.mode === 'outside' && !S.scene && yardCam.x <= XR + SIDE.x + 40;
  const target = store.lamps ? 0 : 0.72;
  dark = seen && dark >= 0 ? dark + (target - dark) * clamp(dt * 3, 0, 1) : target;
  if (Math.abs(dark - target) < 0.004) dark = target;
  const tint = dark.toFixed(2);
  for (const d of darks) setAttr(d, 'opacity', tint);
  if (treeGlow) setAttr(treeGlow, 'opacity', (dark * 1.1 * lightsPower()).toFixed(2));
  if (lampGlow) setAttr(lampGlow, 'opacity', (0.45 * (1 - clamp(dark / 0.4, 0, 1))).toFixed(2));
  if (!seen) return;
  if (still) t = 4;
  if (reducedMotion && store.lightMode !== 'off') t = Math.floor(t / 2) * 2;
  const key = store.lightMode + store.lightColors;
  if (key !== lastKey) {
    const colors = SCHEMES[store.lightColors] || SCHEMES.multi;
    for (const b of bulbs) b.lit.setAttribute('fill', colors[b.index % colors.length]);
  }
  for (const b of bulbs) {
    const v = Math.round(level(b, t) * 6) / 6;
    if (v !== b.level) { b.level = v; b.lit.setAttribute('opacity', v.toFixed(2)); }
  }
  lastKey = key;
  if (every(6)) sway(chimneySmoke, t);
  if (!every(3)) return;
  for (const f of flames) {
    const k = f.candle
      ? 0.8 + 0.14 * flick(t * 5 + f.seed) + 0.06 * flick(t * 17 + f.seed)
      : 0.82 + 0.12 * flick(t * 3.1 + f.seed) + 0.06 * flick(t * 13 + f.seed * 2);
    const a = reducedMotion ? 0.92 : clamp(k, 0.4, 1.1);
    f.glow.setAttribute('opacity', (a * 0.85).toFixed(3));
    f.glow.setAttribute('r', (f.r * (0.9 + 0.12 * a)).toFixed(1));
    f.flame.setAttribute('transform', `translate(${f.cx} ${f.cy}) scale(${(0.9 + 0.15 * a).toFixed(2)} ${(0.8 + 0.3 * a).toFixed(2)}) translate(${-f.cx} ${-f.cy})`);
  }
}

export const houseApi = {
  bulbs, flames, DOOR,
  get door() { return door; },
  glow: () => flames.map(f => Number(f.glow.getAttribute('opacity'))),
  dark: () => dark,
};
