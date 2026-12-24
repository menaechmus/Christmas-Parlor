// The front of the house, seen from the yard: a log cabin with a snowy shake
// roof and a fieldstone chimney on its gable end (the fireplace wall), a
// porch across the front, and a carriage lantern each side of the red door.
// Its lights, garlands, bows and wreaths are yours to change: this module
// only marks the places they go (SPOTS), each an empty group at its proper
// depth; yarddecor.js fills them. Through the windows, the parlor: its striped
// wallpaper, red curtains and wreaths, the tree in the right-hand window and
// a candle in the left. They go dim when the parlor's lamps are turned off
// (the lamp button), all but the tree's lights and the candle. A path is shoveled from the steps across the yard to
// the bridge path. Tap the door to go back in.
//
// It is drawn in a simple oblique view, like the barn and the church: the
// front wall square on, the right-hand gable end going back up and to the
// right. Seen only from the yard (no window looks out on it).
//
// Snowballs (snowballs.js) find out what they hit here (houseHit) and set it
// off (hitHouse): snow slides off the roof, icicles snap off the porch, and
// the dog or the cat looks out of a window that is hit.

import { el, g, f1, rr, makeRng, noise1, clamp, lerp, smooth, smoothPath, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, tween, after, still, reducedMotion, every } from '../core/loop.js';
import { yardCam } from '../core/camera.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { store } from '../core/store.js';
import { level, SCHEMES, lightsPower } from '../room/lights.js';
import { goInside } from './outside.js';
import { smokeIn, sway } from '../core/ambient.js';
import { plantIn, intoFront } from './scenery.js';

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

export const bulbs = [];      // the lights of the tree in the window: { lit, index, seed, level }
const flames = [];            // the lanterns and the candle: { glow, flame, r, seed, cx, cy }
let house = null, door = null, lastKey = '';

// The places decorations hang, in the order they are drawn: { id, label,
// node, type }. For 'lights', the string goes along `runs` (polylines), a
// bulb every `gap`; `first` starts its colours off; `k` scales the bulbs; `up`
// stands them upright; `area` ([x0, y0, x1, y1]) is what a tap on it may hit. For 'trim': `line` is a garland's ends ([x0, y0, x1, y1,
// sag] each) and `wind` one wound round a post or a frame (a polyline); at x, y hang
// a wreath of radius r or a bow k times full size. All in yard units, but
// for the side window's (its own sheared ones: `seen` is where it shows), and
// `dy` moves the group of one that rides on a tree, whose art has its foot at 0.
export const SPOTS = new Map();
function spot(id, label, type, parent, geometry) {
  const node = g(parent, { class: `spot ${type}`, transform: geometry.dy ? `translate(0 ${geometry.dy})` : null });
  SPOTS.set(id, { id, label, type, ...geometry, node });
}
// Lights going round a post or a stack: slanting runs across its face(s), every `step` up from y0 to y1.
const wound = (y0, y1, step, run) => {
  const runs = [];
  for (let y = y0; y > y1; y -= step) runs.push(run(y));
  return runs;
};
// The parlor seen through the glass goes dim with the lamps off: a tint over
// every view in, and a glow round the tree in the window.
const DARK = '#120e2c';
const darks = [];
let dark = -1, treeGlow = null, lampGlow = null;
export let onRoofLayer = null;       // where yarddecor.js puts what stands on the roof
let slides = null, falls = null;     // where the snow slides on the roof, and where it (and icicles) fall, in front of the porch
let porchIce = null;                 // the porch's icicles: { node, y, pieces: [{ x, w, l, gone }] }

export function init() {
  if (!S.world.house || !S.worldSvg) return;
  defs();
  // Among the yard's pines, in order of where things stand (scenery.js): what
  // stands beside the house may be as far back as the end of its gable.
  house = g(null, { class: 'house-front yard-only' });
  intoFront(house, 590);
  sideWall();
  soffits();
  backRake();
  chimney();
  frontWall();
  for (const w of WINS) frontWindow(w);
  frontDoor();
  porchShade();
  for (const w of WINS) {
    const { x0, x1 } = w, { top, sill } = WIN;
    spot(`${w.side}Window`, `the ${w.side}-hand window`, 'lights', house, { area: [x0, top, x1, sill], runs: [[[x0 - 7, sill + 1], [x0 - 7, top - 7], [x1 + 7, top - 7], [x1 + 7, sill + 1]]], gap: 12, first: 0, k: 0.75 });
  }
  spot('door', 'the front door', 'lights', house, { area: [DOOR.x0, DOOR.top, DOOR.x1, FLOOR], runs: [[[DOOR.x0 - 8, FLOOR - 6], [DOOR.x0 - 8, DOOR.top - 8], [DOOR.x1 + 8, DOOR.top - 8], [DOOR.x1 + 8, FLOOR - 6]]], gap: 12, first: 0, k: 0.75 });
  spot('doorway', 'the front door', 'trim', house, { wind: [[DOOR.x0 - 7, FLOOR - 3], [DOOR.x0 - 7, DOOR.top - 8], [DOOR.x1 + 7, DOOR.top - 8], [DOOR.x1 + 7, FLOOR - 3]], width: 6 });
  for (const x of [DOOR.x0 - 12, DOOR.x1 + 12]) lantern(x, 490);
  // The porch, then the main roof's eave and its lights in front of the porch
  // roof's back edge, then the little gable over the steps in front of both.
  porch();
  porchRoof();
  mainRoof();
  crossGable();
  falls = g(house, { class: 'house-falls' });
  aroundTheHouse();
  shoveledPath(S.world.yard);
  hit(door, { label: 'Front door: go inside', size: 60, tap: () => { if (S.mode === 'outside' && !S.focus) goInside(); } });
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
    <g class="side-wreath"></g>
    <rect class="house-dark" x="17.6" y="-182" width="16.5" height="107" fill="${DARK}" opacity="0"/>
    <path d="M25.8 -182v107M17.6 -146h16.5M17.6 -110h16.5" stroke="#4a2e1c" stroke-width="2"/>
    <rect x="17.6" y="-182" width="16.5" height="107" fill="none" stroke="#3e2a1e" stroke-width="3.6"/>
    <path d="M14 -74h24v4h-24z" fill="#4a2e1c"/><path d="M14 -74q12 -4 24 0v1h-24z" fill="${SNOW}"/>
    <path d="M-2 36q8 -9 18 -6t20 -3t22 2t24 -3t28 5v6h-112z" fill="${SNOW}"/>
  </g>`);
  // (Seen edge on: squeezed to half its width.)
  spot('sideWindow', 'the side window', 'trim', house.querySelector('.side-wreath'), { x: 25.8, y: -150, r: 10, ribbon: 22, squeeze: 0.46, seen: P(XR, 150, 25.8 / SIDE.x) });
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
  spot('backRake', 'the back edge of the gable', 'lights', house, { runs: [[mix(rR, bR, 0.02).map((v, i) => v + [4, 3][i]), mix(rR, bR, 1).map((v, i) => v + [4, 3][i])]], gap: 15, first: 300 });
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
  // Lights wound round the stack and the firebox, over the two faces that show; a wreath on the stack.
  const runs = [];
  for (let h = st + 16; h < top - 14; h += 26) runs.push([at(sx0 - 1, h, s0), at(sx1 + 1, h + 9, s0), at(sx1 + 1, h + 14, s1)]);
  for (let h = -14; h < sh - 14; h += 26) runs.push([at(-1, h, d0), at(w + 1, h + 10, d0), at(w + 1, h + 16, d1)]);
  const stackNode = house.lastElementChild;
  spot('chimney', 'the chimney', 'lights', stackNode, { runs, gap: 12, first: 0, k: 0.9 });
  const [wx, wy] = at((sx0 + sx1) / 2, (st + top) / 2 + 26, s0);
  spot('stack', 'the chimney', 'trim', stackNode, { x: wx, y: wy, r: 14, k: 1.5 });
  // The top of it, for whoever gets stuck there.
  spot('flue', 'the chimney', 'stand', stackNode, { x: mx, y: my + 3 });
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
    <g class="window-wreath"></g>`;
  const kx = x0 + Math.round(wd * 0.27);   // the candle, in the left-hand pane
  if (w.side === 'left') {
    inside += `<ellipse cx="${kx}" cy="${sill - 2}" rx="5" ry="1.6" fill="#c89a3c"/><rect x="${kx - 2}" y="${sill - 20}" width="4" height="18" rx="1" fill="#f4ecd8"/>`;
  }
  // Where the dog or the cat looks out (lookOut), cut off at the sill.
  inside += `<clipPath id="peek-${w.side}"><rect x="${x0}" y="${top}" width="${wd}" height="${ht}"/></clipPath><g class="house-peek" clip-path="url(#peek-${w.side})"></g>`;
  // The dark over the whole room seen in it, then the tree's lights on top.
  inside += `<rect class="house-dark" x="${x0}" y="${top}" width="${wd}" height="${ht}" fill="${DARK}" opacity="0"/><g class="house-shine" clip-path="url(#peek-${w.side})"></g>${lit}`;
  w.node = add(`<g class="house-window">${inside}</g>`);
  spot(`${w.side}Wreath`, `the ${w.side}-hand window`, 'trim', w.node.querySelector('.window-wreath'), { x: cx, y: top + 27, r: 12, ribbon: 15, k: 1.3 });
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
  </g>`);
  spot('doorWreath', 'the front door', 'trim', door, { x: cx, y: 528, r: 17, k: 1.8 });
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
// Its front slope: the corners at the eave and the ridge, and the point u along the eave and t up the slope.
const SLOPE = {
  eL: P(XL - ROOF.over, ROOF.eave, ROOF.front), eR: P(XR + ROOF.over, ROOF.eave, ROOF.front),
  rL: P(XL - ROOF.over, ROOF.ridge, 0.5), rR: P(XR + ROOF.over, ROOF.ridge, 0.5),
};
export const onRoof = (u, t) => mix(mix(SLOPE.eL, SLOPE.eR, u), mix(SLOPE.rL, SLOPE.rR, u), t);

function mainRoof() {
  const { eL, eR, rL, rR } = SLOPE, at = onRoof;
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
  spot('eave', 'the edge of the roof', 'lights', house, { runs: [[[eL[0] + 4, eL[1] + 8], [eR[0] - 2, eR[1] + 8]]], gap: 16, first: 0 });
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
  slides = g(house, { class: 'roof-slides' });
  // Lights along the ridge and up the roof's left edge; what stands on the roof; and
  // lights up the gable's front edge to the ridge.
  spot('ridge', 'the ridge of the roof', 'lights', house, { runs: [[[rL[0] + 6, rL[1] - 3], [rR[0] - 8, rR[1] - 3]]], gap: 16, first: 0, up: true });
  spot('leftRake', 'the left edge of the roof', 'lights', house, { runs: [[[eL[0] + 1, eL[1] + 3], [rL[0] + 1, rL[1] + 5]]], gap: 15, first: 0 });
  onRoofLayer = g(house, { class: 'on-roof' });
  spot('rake', 'the front edge of the gable', 'lights', house, { runs: [[[eR[0] - 4, eR[1] + 3], [rR[0] - 4, rR[1] + 5]]], gap: 15, first: 200 });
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
  const garlands = [];
  for (const [a, b] of spans) {
    rails += `<rect x="${a + 6}" y="${railTop}" width="${b - a - 12}" height="6" fill="#6a4a30"/><rect x="${a + 6}" y="${railBot - 4}" width="${b - a - 12}" height="4" fill="#5a3e28"/>`;
    for (let x = a + 14; x < b - 9; x += 10) balusters += `M${x} ${railTop + 6}V${railBot - 4}`;
    railSnow += `M${a + 5} ${railTop + 1}q${f1((b - a) * 0.25)} -5 ${f1((b - a) * 0.5 - 5)} -1.5t${f1((b - a) * 0.5 - 5)} 0.5v2h${-(b - a - 10)}z`;
    // (Where each garland's berries sit, drawn from the same numbers as the rest of the house.)
    const m = (a + b) / 2, berries = Array.from({ length: 16 }, () => ar(-1, 1));
    garlands.push({ line: [[a + 4, railTop + 4, m, railTop + 4, 6], [m, railTop + 4, b - 4, railTop + 4, 6]], berries, bow: [m, railTop + 5, 1], width: 5 });
  }
  const node = add(`<g class="porch-rails">
    ${posts}
    <path d="${balusters}" stroke="#5a3e28" stroke-width="3"/>
    ${rails}<path d="${railSnow}" fill="${SNOW}"/>
  </g>`);
  // Lights and garlands wound up the posts, along the rails, and a bow on each post.
  const NAMES = ['the far left post', 'the post left of the steps', 'the post right of the steps', 'the far right post'];
  const y0 = FRONT - 16, y1 = PROOF.front + PROOF.fascia + 12;
  POSTS.forEach((x, i) => {
    spot(`postGarland${i}`, NAMES[i], 'trim', node, { wind: wound(y0, y1, 26, y => [[x - 7, y], [x + 7, y - 13]]).flat(), post: true, width: 4.4 });
    spot(`post${i}`, NAMES[i], 'lights', node, { runs: wound(y0, y1, 15, y => [[x - 6, y], [x + 6, y - 6]]), gap: 12, first: i * 3, k: 0.72 });
  });
  spans.forEach(([a, b], i) => {
    const side = i ? 'right' : 'left';
    spot(`${side}Rail`, `the ${side}-hand rail`, 'lights', node, { runs: [[[a + 9, railTop + 7], [b - 9, railTop + 7]]], gap: 13, first: 0, k: 0.8 });
    spot(`${side}Garland`, `the ${side}-hand rail`, 'trim', node, garlands[i]);
  });
  POSTS.forEach((x, i) => spot(`postBow${i}`, NAMES[i], 'trim', node, { x, y: railTop + 2, k: 1.15 }));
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
    <path class="porch-ice" d="${icicles(L + px + 4, R + px - 4, fr + fz, 10)}" fill="#e8f0ff" opacity=".9"/>
  </g>`);
  // Each of its icicles by itself, so a stretch can be knocked off.
  const ice = house.querySelector('.porch-ice');
  porchIce = {
    node: ice, y: fr + fz,
    pieces: ice.getAttribute('d').split('Z').filter(Boolean).map(d => {
      const [x0, y0, x, y, x1] = d.match(/-?[\d.]+/g).map(Number);
      return { d: `${d}Z`, x, w: (x1 - x0) / 2, l: y - y0, gone: false };
    }),
  };
  spot('porchGarland', 'the edge of the porch', 'trim', house, { line: porchSwags(L + px + 4, R + px - 4, fr + fz - 2), width: 6 });
  spot('porch', 'the edge of the porch', 'lights', house, { runs: [[[L + px + 6, fr + fz], [R + px - 6, fr + fz]]], gap: 16, first: 100 });
}
// A garland along the porch's edge, looped up at each of its posts and halfway between.
const porchSwags = (x0, x1, y) => {
  const at = [x0, (POSTS[0] + POSTS[1]) / 2, POSTS[1], PC, POSTS[2], (POSTS[2] + POSTS[3]) / 2, x1];
  return at.slice(1).map((x, i) => [at[i], y, x, y, 7]);
};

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
    <g class="gable-wreath"></g>
    <path d="M${PC - hw - 4} ${base + 3}L${PC} ${apex - 1}L${PC + hw + 4} ${base + 3}" fill="none" stroke="#3e2a1e" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M${PC - hw - 4} ${base - 0.5}L${PC} ${apex - 4.5}L${PC + hw + 4} ${base - 0.5}" fill="none" stroke="${SNOW}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
  </g>`);
  spot('gableWreath', 'the peak of the porch', 'trim', house.querySelector('.gable-wreath'), { x: PC, y: base - 15, r: 9, k: 1.1 });
  spot('gable', 'the peak of the porch', 'lights', house, { runs: [[[PC - hw - 1, base + 7], [PC, apex + 6], [PC + hw + 1, base + 7]]], gap: 14, first: 400 });
}

// --- the lights of the tree in the window, and the panes that go dim ----------------------------------------------------
// Gathers them once all are drawn.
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
  // (Each among the yard's pines, by where it stands, so what is put beside them goes in front or behind.)
  const standing = (base, html) => { const node = g(null, { class: 'house-yard yard-only' }, html); intoFront(node, base); return node; };
  standing(651, `<path d="${drift}" fill="${SNOW}"/>`);
  const birch = plantIn('birch at the corner of the house', -762, 652, 'birch', 200);
  const bushes = [
    ['bush0', 'the bush at the left end of the porch', plantIn('boxwood by the porch', -668, 661, 'boxwood', 44)],
    ['bush1', 'the holly left of the steps', plantIn('holly by the porch', -588, 662, 'holly', 38)],
    ['bush2', 'the holly right of the steps', plantIn('holly by the porch steps', -322, 662, 'holly', 38)],
    ['bush3', 'the bush at the right end of the porch', plantIn('boxwood by the porch corner', -244, 660, 'boxwood', 42)],
  ];
  // Lights draped over the bushes, wound up the birches, and swagged round the big pine beside the house.
  bushes.forEach(([id, label, p], i) => {
    const arc = (w, up, dip) => Array.from({ length: 7 }, (_, k) => { const q = k / 6; return [p.x + (q - 0.5) * w, p.y - up - Math.sin(q * Math.PI) * dip]; });
    spot(id, label, 'lights', p.node, { runs: [arc(p.w * 0.92, p.h * 0.1, p.h * 0.26), arc(p.w * 0.72, p.h * 0.42, p.h * 0.24)], gap: 7.5, first: i * 2, k: 0.55, dy: -p.y, area: [p.x - p.w / 2, p.y - p.h, p.x + p.w / 2, p.y] });
  });
  const wraps = [];
  for (const { pts, w } of birch.limbs) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.round((ay - by) / 9));
      for (let k = i ? 0 : 1; k < n; k++) {
        const x = lerp(ax, bx, k / n), y = lerp(ay, by, k / n) + birch.y, hw = w[i] / 2 + 1;
        wraps.push([[x - hw, y + 1.6], [x + hw, y - 1.6]]);
      }
    }
  }
  spot('birch', 'the birches', 'lights', birch.node, { runs: wraps, gap: 7, first: 0, k: 0.55, dy: -birch.y, area: [birch.x - 40, birch.y - 120, birch.x + 45, birch.y] });
  const pine = S.pines.find(q => q.x === 78);
  const swags = [];
  for (let i = 0; i < 6; i++) {                 // across the front of each of its tiers, and once more near the foot (see pine(), world.js)
    const up = [0.1, 0.24, 0.375, 0.51, 0.645, 0.8][i], hw = pine.h * [0.25, 0.205, 0.17, 0.135, 0.1, 0.055][i], y = pine.y - pine.h * up;
    swags.push(Array.from({ length: 9 }, (_, k) => { const q = k / 8; return [pine.x + (q * 2 - 1) * hw, y - 8 + 13 * 4 * q * (1 - q) + (i % 2 ? 4 : -4) * (q - 0.5)]; }));
  }
  spot('pine', 'the big pine', 'lights', pine.node, { runs: swags, gap: 14, first: 0, area: [pine.x - 45, pine.y - pine.h * 0.8, pine.x + 45, pine.y - 20] });
  // A snow shovel stuck in the bank by the steps.
  const sx = -372, sy = 676;
  standing(sy, `<g class="shovel">
    <path d="M${sx} ${sy}L${sx - 9} ${sy - 46}" stroke="#8a6a4a" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M${sx - 13} ${sy - 49}h9" stroke="#2a2a33" stroke-width="3" stroke-linecap="round"/>
    <path d="M${sx - 8} ${sy - 2}l13 -3l2 9l-13 3z" fill="#b03a2e"/><path d="M${sx - 8} ${sy - 2}l13 -3" stroke="#d65a48" stroke-width="1.2"/>
    <path d="M${sx - 14} ${sy + 6}q10 -8 24 -3t6 5z" fill="${SNOW}"/>
  </g>`);
}

// Piecewise-straight y along points sorted by x.
const along = pts => x => {
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i][0]) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return ay + (by - ay) * (x - ax) / (bx - ax); }
  }
  return pts[pts.length - 1][1];
};

// The path shoveled from the steps across the yard to the bridge path, with
// banks of snow thrown up either side and footprints along it. Its edges, y
// at x, from the steps (x0) to its far end (x1):
export const PATH = { x0: PC + 90, x1: 985, near: null, far: null };
function shoveledPath(layer) {
  const sL = PC - 70, sR = PC + 70, y0 = STEPS_FOOT - 2;
  const near = [[sL + 2, y0], [sL + 5, y0 + 11], [sL + 25, y0 + 18], [sL + 85, y0 + 20], [-150, 680], [150, 676], [450, 672], [700, 667], [880, 660], [960, 654], [1005, 650]];
  const far = [[1003, 640], [960, 643], [880, 648], [700, 654], [450, 659], [150, 664], [-150, 667], [sR + 54, 667], [sR + 12, 665], [sR, y0]];
  const surface = smoothPath(near) + 'L' + smoothPath(far).slice(1) + 'Z';
  const farLine = smoothPath(far.slice(0, -1));
  const nearY = PATH.near = along(near.slice(2)), farY = PATH.far = along(far.slice(0, -2).reverse());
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

// --- hit by a snowball ---------------------------------------------------------------------------------------------
const inPoly = (x, y, pts) => pts.reduce((on, [ax, ay], i) => {
  const [bx, by] = pts[(i + 1) % pts.length];
  return (ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax ? !on : on;
}, false);
const GABLE_END = [P(XR, -34, 0), P(XR, -34, 1), P(XR, WALL_H, 1), P(XR, ROOF.ridge, 0.5), P(XR, WALL_H, 0)];
const STACK = (() => {
  const { d0, d1, s0, s1, w, sx0, sx1, sh, st, top } = CHIMNEY, at = (x, h, d) => P(XR + x, h, d);
  return [
    [at(0, -34, d0), at(w, -34, d0), at(w, -34, d1), at(w, sh, d1), at(sx1, st, s1), at(sx0, st, s0), at(0, sh, d0)],
    [at(sx0, st, s0), at(sx1, st, s0), at(sx1, st, s1), at(sx1, top, s1), at(sx0, top, s1), at(sx0, top, s0)],
  ];
})();

// Where on the roof's slope a world point is: u along the eave, t up it.
export function roofSpot(x, y) {
  const t = (SLOPE.eL[1] - y) / (SLOPE.eL[1] - SLOPE.rL[1]);
  return { t, u: (x - lerp(SLOPE.eL[0], SLOPE.rL[0], t)) / (SLOPE.eR[0] - SLOPE.eL[0]) };
}

// What of the house is at a world point, front to back: { on, snowy } and
// where, or null. `room`: how much wider than drawn its icicles count (fingers).
export function houseHit(x, y, room = 0) {
  if (!house || x < XL - 40 || x > XR + 170 || y < 190 || y > FOOT + 12) return null;
  const ice = porchIce, half = Math.max(8, room);
  if (Math.abs(y - ice.y - 5) < half && x > XL - 14 && x < XR + 2) return { on: 'icicles', snowy: true };
  // The steps, and the porch down to its foot.
  if (y > FLOOR) {
    const down = y < FOOT && x > XL - 14 && x < XR + 2 || y < STEPS_FOOT && Math.abs(x - PC) < 78;
    if (down) return { on: 'porch' };
  }
  const up = (PROOF.front + 4 - y) / (PROOF.front - 376);      // up the little gable over the steps
  if (up >= 0 && Math.abs(x - PC) < 74 * (1 - up)) return { on: 'gable' };
  if (y >= PROOF.wall && y <= PROOF.front + PROOF.fascia && x > XL - 16 && x < XR + 10) return { on: 'porch roof', snowy: true };
  const { u, t } = roofSpot(x, y);
  if (t >= 0 && t <= 1.02 && u >= 0 && u <= 1) return { on: 'roof', snowy: true, u, t };
  if (y > SLOPE.eL[1] && y < FLOOR && x > XL - 14 && x < XR + 12) {
    const w = WINS.find(o => x > o.x0 - 9 && x < o.x1 + 9 && y > WIN.top - 9 && y < WIN.sill + 8);
    if (w) return { on: 'window', side: w.side };
    return { on: x > DOOR.x0 - 9 && x < DOOR.x1 + 9 && y > DOOR.top - 9 ? 'door' : 'wall' };
  }
  if (STACK.some(pts => inPoly(x, y, pts))) return { on: 'chimney' };
  return inPoly(x, y, GABLE_END) ? { on: 'wall' } : null;
}

// What a snowball sets off there. Returns the name of the find it is ('roof', 'icicles', 'pets'), or null.
export function hitHouse(part, pt) {
  if (part.on === 'roof') return slideRoof(part.u, part.t) ? 'roof' : null;
  if (part.on === 'icicles') return snapIcicles(pt.x) ? 'icicles' : null;
  if (part.on === 'window') return lookOut(part.side) ? 'pets' : null;
  if (part.on === 'door' || part.on === 'porch') play('knock', pt, { gain: 0.7 });
  if (part.on === 'porch roof') { play('swoosh', pt, { gain: 0.4 }); emit('puff', pt.x, PROOF.front + 4, 18, { space: 'world', spread: 40, vy: 50, jitter: 20 }); }
  return null;
}

// --- snow off the roof
// A slab of the roof's snow round (u, t) cracks loose, slides down over the
// eave and falls in lumps in front of the porch, where it lies in a heap for
// a while. The bare shakes it leaves whiten over again.
const EDGE = 0.13;           // t where the roof's snow ends
const bare = [];             // the bare places now: { u0, u1 }
export function slideRoof(u, t) {
  const half = rr(0.1, 0.125), mid = clamp(u, 0.03 + half, 0.97 - half), u0 = mid - half, u1 = mid + half;
  if (bare.some(b => b.u0 < u1 && b.u1 > u0) || bare.length > 2) return false;
  const spot = { u0, u1 };
  bare.push(spot);
  const t1 = clamp(t + 0.22, 0.52, 0.92), n = 9;
  // The slab's ragged outline, as [u, t] down its left side, and along its top.
  const top = Array.from({ length: n + 1 }, (_, i) => [lerp(u0, u1, i / n), t1 - Math.abs(i / n - 0.5) ** 2 * 0.5 + rr(-0.018, 0.018)]);
  const sides = k => Array.from({ length: 4 }, (_, i) => [(k < 0 ? u0 : u1) + rr(-0.007, 0.007), lerp(EDGE, top[k < 0 ? 0 : n][1], (i + 0.5) / 4)]);
  const left = sides(-1), right = sides(1);
  const low = Array.from({ length: n + 1 }, (_, i) => [lerp(u0, u1, i / n), EDGE + rr(-0.012, 0.012)]);
  // The outline, slid s down the slope, no lower than the eave.
  const outline = s => {
    const at = ([a, b]) => onRoof(a, Math.max(-0.05, b - s));
    return smoothPath([...left.map(at), ...top.map(at), ...right.slice().reverse().map(at), ...low.slice().reverse().map(at)], true);
  };

  // The shakes beneath: their rows, and the joints between, over the bare wood.
  let rows = '', joints = '';
  const tops = a => top[clamp(Math.round((a - u0) / (u1 - u0) * n), 0, n)][1];
  for (let b = 0.12; b < t1; b += 0.045) {
    const cells = [];
    for (let a = u0 + 0.004; a < u1; a += rr(0.014, 0.022)) if (b < tops(a) - 0.012) cells.push(a);
    if (cells.length < 2) continue;
    rows += `M${xy(onRoof(cells[0], b))}L${xy(onRoof(cells[cells.length - 1], b))}`;
    for (const a of cells) joints += `M${xy(onRoof(a, b))}L${xy(onRoof(a, Math.min(b + 0.04, tops(a) - 0.01)))}`;
  }
  const cut = smoothPath(top.map(([a, b]) => onRoof(a, b)));
  const gap = g(slides, { class: 'bare' }, `<path d="${outline(0)}" fill="#4a3428"/>
    <path d="${rows}" stroke="#2e2019" stroke-width="1.4"/><path d="${joints}" stroke="#2e2019" stroke-width=".8" opacity=".8"/>
    <path d="${cut}" fill="none" stroke="#a9b6d6" stroke-width="4" stroke-linecap="round" transform="translate(0 1.6)"/><path d="${cut}" fill="none" stroke="#f6f8fe" stroke-width="2.4" stroke-linecap="round" transform="translate(0 -.6)"/>`);
  const slab = g(slides, { class: 'slab' }, `<path fill="#9fadd0" transform="translate(1.6 3.6)"/><path fill="url(#cabin-roofsnow)" stroke="#f6f8fe" stroke-width="1.4"/><path fill="none" stroke="#b4c0de" stroke-width="1.6" stroke-linecap="round"/>`);
  const [under, snow, cracks] = slab.children;
  const lines = [0.3, 0.62].map((a, i) => [0, 1, 2, 3].map(k => [lerp(u0, u1, a + rr(-0.05, 0.05)), lerp(EDGE + 0.05, t1 - 0.12 * (i + 1), k / 3)]));
  const draw = s => {
    const d = outline(s);
    under.setAttribute('d', d); snow.setAttribute('d', d);
    cracks.setAttribute('d', lines.map(l => smoothPath(l.filter(([, b]) => b - s > -0.02).map(([a, b]) => onRoof(a, b - s)))).join(''));
  };
  draw(0);
  const xAt = k => onRoof(lerp(u0, u1, k), 0)[0], eave = SLOPE.eL[1];
  const far = t1 + 0.07;                    // slid this far, all of it has gone over
  const lumps = [];
  play('slide', { x: xAt(0.5), y: 330 });
  let shed = 0;
  tween(1.7, q => {
    const s = far * Math.max(0, (q - 0.08) / 0.92) ** 2;
    draw(s);
    // Over the eave it breaks up and falls.
    const over = clamp((s - EDGE) / (far - EDGE), 0, 1);
    while (shed < over * 16) {
      shed++;
      lumps.push(lumpFalls(xAt(Math.random()), eave + 6));
      emit('puff', xAt(Math.random()), eave + 8, 3, { space: 'world', spread: 40, vy: 60 });
    }
  }, { done: () => {
    slab.remove();
    heap(xAt(0.5), (u1 - u0) * 300);
  } });
  // The snow comes back over the shakes.
  after(14, () => tween(9, q => setAttr(gap, 'opacity', (1 - q).toFixed(2)), { done: () => { gap.remove(); bare.splice(bare.indexOf(spot), 1); } }));
  return true;
}

const footAt = x => (Math.abs(x - PC) < 86 ? STEPS_FOOT + 3 : FOOT + 5);      // the snow in front of the porch, or of its steps
// A lump of snow falling from (x, y) to the ground in front of the porch.
function lumpFalls(x, y) {
  const r = rr(4, 9), foot = footAt(x) + rr(-2, 3), T = Math.sqrt(2 * (foot - y) / 900), dx = rr(-8, 4), turn = rr(-140, 140);
  const node = g(falls, {}, `<path d="M${f1(-r)} 0C${f1(-r)} ${f1(-r)} ${f1(r * 0.8)} ${f1(-r * 1.1)} ${f1(r)} ${f1(-r * 0.1)}C${f1(r * 1.1)} ${f1(r * 0.8)} ${f1(-r * 0.7)} ${f1(r)} ${f1(-r)} 0Z" fill="#f4f7fe" stroke="#a9b6d6" stroke-width="1"/>`);
  tween(T, q => node.setAttribute('transform', `translate(${f1(x + dx * q)} ${f1(lerp(y, foot, q * q))}) rotate(${f1(turn * q)})`), {
    done: () => {
      node.remove();
      if (r > 6) play('thud', { x, y: foot }, { gain: 0.35 });
      emit('puff', x + dx, foot, 6, { space: 'world', spread: 60, vy: -40 });
    },
  });
}

// The heap it makes, which sinks away in the end.
function heap(x, w) {
  const y = footAt(x) + 3, hw = w * 0.62, h = 15;
  const pts = Array.from({ length: 9 }, (_, i) => { const k = i / 8 * 2 - 1; return [x + k * hw, y - h * (1 - k * k) * rr(0.75, 1.15)]; });
  pts[0][1] = pts[8][1] = y;
  const d = smoothPath(pts);
  const node = g(falls, { class: 'heap' }, `<path d="${d}L${f1(x - hw)} ${y}Z" fill="#aab7d8" transform="translate(2 2.4)"/><path d="${d}Q${f1(x)} ${y + 5} ${f1(x - hw)} ${y}Z" fill="#eef3fd"/>
    <path d="M${f1(x - hw * 0.5)} ${f1(y - h * 0.42)}q${f1(hw * 0.3)} -5 ${f1(hw * 0.6)} -1M${f1(x)} ${f1(y - 3)}q${f1(hw * 0.25)} -4 ${f1(hw * 0.5)} 0" stroke="#c3cde9" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
  const place = k => node.setAttribute('transform', `translate(0 ${f1(y * (1 - k))}) scale(1 ${k.toFixed(3)})`);
  tween(0.35, q => place(0.1 + 0.9 * q));
  after(18, () => tween(6, q => { place(1 - 0.8 * q); setAttr(node, 'opacity', (1 - q * q).toFixed(2)); }, { done: () => node.remove() }));
  while (falls.querySelectorAll('.heap').length > 3) falls.querySelector('.heap').remove();
}

// --- icicles off the porch
// The stretch round x snaps off, drops and shatters in the snow, and slowly
// grows back.
const iceLine = () => porchIce.node.setAttribute('d', porchIce.pieces.filter(p => !p.gone).map(p => p.d).join(''));
export function snapIcicles(x) {
  const off = porchIce.pieces.filter(p => !p.gone && Math.abs(p.x - x) < 38);
  if (off.length < 2) return false;
  for (const p of off) p.gone = true;
  iceLine();
  const y = porchIce.y;
  play('icicles', { x, y });
  let shattered = 0;
  for (const p of off) {
    const late = Math.abs(p.x - x) / 38 * 0.16 + rr(0, 0.05), foot = footAt(p.x) + rr(-3, 2), T = Math.sqrt(2 * (foot - y) / 1100), turn = rr(-50, 50);
    const node = el('path', { d: `M${f1(-p.w)} 0L0 ${f1(p.l)}L${f1(p.w)} 0Z`, fill: '#e8f0ff', stroke: '#a9c0ea', 'stroke-width': 0.5, transform: `translate(${p.x} ${y})` }, falls);
    tween(late + T, q => {
      const e = Math.max(0, q * (late + T) - late) / T;
      node.setAttribute('transform', `translate(${f1(p.x)} ${f1(lerp(y, foot, e * e))}) rotate(${f1(turn * e)})`);
    }, { done: () => {
      node.remove();
      emit('crumb', p.x, foot - 2, 4, { space: 'world', spread: 60, vy: -90, color: '#d6e6ff', scale: 0.8, floor: foot + 2 });
      if (shattered++ % 3 === 0) play('glass', { x: p.x, y: foot }, { gain: 0.25 });
    } });
  }
  // They grow back together, from nothing.
  after(rr(11, 14), () => {
    const node = el('path', { d: off.map(p => `M${f1(p.x - p.w)} 0L${f1(p.x)} ${f1(p.l)}L${f1(p.x + p.w)} 0Z`).join(''), fill: '#e8f0ff', opacity: 0.9 });
    porchIce.node.after(node);
    tween(8, q => node.setAttribute('transform', `translate(0 ${y}) scale(1 ${Math.max(0.02, q).toFixed(3)})`), { done: () => { node.remove(); for (const p of off) p.gone = false; iceLine(); } });
  });
  return true;
}

// --- who's there?
// A thump on the glass: the dog looks out of the right-hand window and woofs,
// the cat out of the left one and complains. (Each front on, its paws on the
// sill at 0,0; the face well below the wreath, clear of the panes' bars.)
const PEEKERS = {
  right: {
    x: -327, sound: 'woof',
    shine: '<g fill="#ffdf9a"><circle cx="-6.2" cy="-45" r="2.1"/><circle cx="6.2" cy="-45" r="2.1"/></g><g fill="#2a1a12"><circle cx="-6.2" cy="-45" r="1"/><circle cx="6.2" cy="-45" r="1"/></g>',
    art: `
      <path d="M-15 8C-17 -16 -11 -26 0 -26C11 -26 17 -16 15 8Z" fill="#d9a35a"/><path d="M-6 8C-9 -8 -7 -20 0 -20C7 -20 9 -8 6 8Z" fill="#f0c888"/>
      <path d="M-10.4 -24q10.4 7 20.8 0l.4 4q-10.8 7 -21.6 0z" fill="#c1272d"/><circle cx="0" cy="-16.4" r="2.2" fill="#e8c050" stroke="#a8842a" stroke-width=".5"/>
      <g class="peek-head">
        <ellipse cx="0" cy="-42" rx="14.6" ry="14" fill="#d9a35a"/><path d="M-13 -36q3 8 13 8t13 -8q-1 9 -13 9.6t-13 -9.6z" fill="#b5803e" opacity=".55"/>
        <path d="M-9 -54C-18 -57 -22 -46 -20 -33C-18.6 -28 -14 -30 -13 -37Z" fill="#b5803e"/><path d="M9 -54C18 -57 22 -46 20 -33C18.6 -28 14 -30 13 -37Z" fill="#a8742f"/>
        <path d="M-16.6 -50q-2 8 -.4 15M16.6 -50q2 8 .4 15" stroke="#8f6128" stroke-width=".8" fill="none" opacity=".7"/>
        <path d="M-2.4 -55.6q2.4 -1 4.8 0l1.4 14h-7.6z" fill="#f0c888"/>
        <path class="peek-mouth" d="M-4.4 -31.6q4.4 8.6 8.8 0z" fill="#7a2020" opacity="0"/><path class="peek-tongue" d="M-2.2 -30q-.4 7.4 2.2 7.6q2.6 -.2 2.2 -7.6z" fill="#e8788a"/>
        <ellipse cx="-3.6" cy="-34" rx="5" ry="4.2" fill="#f0c888"/><ellipse cx="3.6" cy="-34" rx="5" ry="4.2" fill="#f0c888"/>
        <ellipse cx="0" cy="-38" rx="3.2" ry="2.3" fill="#2a1a12"/><ellipse cx="-.9" cy="-38.7" rx="1" ry=".6" fill="#8a7a70"/><path d="M0 -36v3" stroke="#6a4420" stroke-width=".9"/>
        <path d="M-5.4 -34h.01M-3.6 -32.6h.01M5.4 -34h.01M3.6 -32.6h.01" stroke="#9a7038" stroke-width="1" stroke-linecap="round"/>
        <g class="peek-eyes"><circle cx="-6.2" cy="-45" r="2.3" fill="#2a1a12"/><circle cx="6.2" cy="-45" r="2.3" fill="#2a1a12"/><circle cx="-5.5" cy="-45.8" r=".8" fill="#fff"/><circle cx="6.9" cy="-45.8" r=".8" fill="#fff"/></g>
        <path d="M-9 -49.4q2.6 -2 5 -.6M9 -49.4q-2.6 -2 -5 -.6" stroke="#a8742f" stroke-width="1.3" fill="none" stroke-linecap="round"/>
      </g>
      <g><ellipse cx="-9.6" cy="-1" rx="5.2" ry="4" fill="#f0c888"/><ellipse cx="9.6" cy="-1" rx="5.2" ry="4" fill="#f0c888"/><path d="M-11.4 .6v-2.6M-8 .6v-2.6M8 .6v-2.6M11.4 .6v-2.6" stroke="#b5803e" stroke-width=".9" stroke-linecap="round"/></g>`,
  },
  left: {
    x: -572, sound: 'meow',
    shine: '<g fill="#c9f58a"><ellipse cx="-5.6" cy="-42" rx="2.9" ry="2.7"/><ellipse cx="5.6" cy="-42" rx="2.9" ry="2.7"/></g><g fill="#16160e"><ellipse cx="-5.6" cy="-42" rx=".8" ry="2.4"/><ellipse cx="5.6" cy="-42" rx=".8" ry="2.4"/></g>',
    art: `
      <path d="M-11.4 8C-14 -10 -10.6 -22 -8.4 -34H8.4C10.6 -22 14 -10 11.4 8Z" fill="#9c8a74"/><path d="M-5 8C-7.4 -6 -7 -20 -5 -31H5C7 -20 7.4 -6 5 8Z" fill="#f4efe6"/><path d="M-8 -30q8 7 16 0l.4 5q-8.4 5 -16.8 0z" fill="#5e4e3e" opacity=".28"/>
      <path d="M-11 -19l4.4 1M-11.6 -13l4.6 .8M-11.8 -7l4.6 .6M11 -19l-4.4 1M11.6 -13l-4.6 .8M11.8 -7l-4.6 .6" stroke="#5e4e3e" stroke-width="1.4" stroke-linecap="round"/>
      <g class="peek-head">
        <path d="M-12.4 -42L-12 -57L-3 -50.6ZM12.4 -42L12 -57L3 -50.6Z" fill="#9c8a74"/><path d="M-10.4 -47L-10.4 -53.4L-6 -49.6ZM10.4 -47L10.4 -53.4L6 -49.6Z" fill="#e8a8a8"/>
        <ellipse cx="0" cy="-40" rx="13" ry="11.4" fill="#9c8a74"/>
        <path d="M-3.6 -50.6l.8 5M0 -51.4v5.6M3.6 -50.6l-.8 5M-12.6 -41l4 .8M-12 -36.6l4 -.4M12.6 -41l-4 .8M12 -36.6l-4 -.4" stroke="#5e4e3e" stroke-width="1.4" stroke-linecap="round"/>
        <path class="peek-mouth" d="M-2.8 -32.6q2.8 6 5.6 0z" fill="#9a3a4a" opacity="0"/>
        <ellipse cx="-3" cy="-34.4" rx="4" ry="3.2" fill="#f4efe6"/><ellipse cx="3" cy="-34.4" rx="4" ry="3.2" fill="#f4efe6"/><path d="M-1.6 -37.4h3.2l-1.6 1.9z" fill="#d8707a"/><path d="M0 -35.6v1.6" stroke="#a8505a" stroke-width=".7"/>
        <g class="peek-eyes"><ellipse cx="-5.6" cy="-42" rx="3" ry="2.8" fill="#9ac84a"/><ellipse cx="5.6" cy="-42" rx="3" ry="2.8" fill="#9ac84a"/><ellipse cx="-5.6" cy="-42" rx="1" ry="2.5" fill="#16160e"/><ellipse cx="5.6" cy="-42" rx="1" ry="2.5" fill="#16160e"/><circle cx="-4.8" cy="-43" r=".6" fill="#fff"/><circle cx="6.4" cy="-43" r=".6" fill="#fff"/></g>
        <path d="M-6 -34.6l-10 -1.6M-6 -33.6l-9.6 1.4M6 -34.6l10 -1.6M6 -33.6l9.6 1.4" stroke="#fff" stroke-width=".5" opacity=".85"/>
      </g>
      <g><ellipse cx="-6.4" cy="-1" rx="4" ry="3.2" fill="#f4efe6"/><ellipse cx="6.4" cy="-1" rx="4" ry="3.2" fill="#f4efe6"/><path d="M-7.6 .6v-2M-5.2 .6v-2M5.2 .6v-2M7.6 .6v-2" stroke="#b8a890" stroke-width=".8" stroke-linecap="round"/></g>`,
  },
};
const looking = {};          // who is at a window now, by side
export function lookOut(side) {
  if (looking[side]) return false;
  const w = WINS.find(o => o.side === side), who = PEEKERS[side];
  const node = g(w.node.querySelector('.house-peek'), { class: `peek ${side}` }, who.art);
  // In the dark (the lamps off) there is little to see but their eyes, shining.
  const shine = g(w.node.querySelector('.house-shine'), { opacity: 0 }, who.shine);
  const head = node.querySelector('.peek-head'), mouth = node.querySelector('.peek-mouth'), eyes = node.querySelector('.peek-eyes');
  looking[side] = node;
  const at = { x: who.x, y: WIN.sill - 40 }, SECS = 3.6;
  const says = [0.75, 1.15];
  let said = 0;
  tween(SECS, q => {
    const e = q * SECS;
    const up = reducedMotion ? 1 : e < 0.45 ? smooth(e / 0.45) : e > SECS - 0.4 ? smooth((SECS - e) / 0.4) : 1;
    if (said < (side === 'right' ? 2 : 1) && e >= says[said]) { said++; play(who.sound, at, { gain: 0.8 }); }
    // Open wide for each woof (one long meow), then a tilt of the head and a blink.
    const open = side === 'right' ? says.some(s => e > s && e < s + 0.2) : e > says[0] && e < says[0] + 0.6;
    const tilt = e > 1.7 && e < 2.9 ? Math.sin((e - 1.7) / 1.2 * Math.PI) * (side === 'right' ? 11 : -8) : 0;
    const body = `translate(${who.x} ${f1(WIN.sill - 2 + (1 - up) * 64)})`, look = `translate(0 ${open ? -1.6 : 0}) rotate(${f1(tilt)} 0 -28)`;
    const blink = (e > 2.2 && e < 2.34) || (e > 0.5 && e < 0.62);
    setAttr(node, 'transform', body);
    setAttr(head, 'transform', look);
    setAttr(shine, 'transform', `${body} ${look}`);
    setAttr(shine, 'opacity', blink ? 0 : clamp(dark / 0.72, 0, 1).toFixed(2));
    setAttr(mouth, 'opacity', open ? 1 : 0);
    setAttr(eyes, 'transform', blink ? `translate(0 ${side === 'right' ? -45 : -42}) scale(1 .12) translate(0 ${side === 'right' ? 45 : 42})` : '');
  }, { done: () => { node.remove(); shine.remove(); delete looking[side]; } });
  return true;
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
  const key = store.lightMode + store.lightColors;      // the tree's lights, in the window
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
  bulbs, flames, DOOR, WINS, WIN, PC,
  houseHit, slideRoof, snapIcicles, lookOut, onRoof,
  get bare() { return bare.length; }, get looking() { return Object.keys(looking); }, get iceGone() { return porchIce.pieces.filter(p => p.gone).length; },
  get door() { return door; },
  glow: () => flames.map(f => Number(f.glow.getAttribute('opacity'))),
  dark: () => dark,
};
