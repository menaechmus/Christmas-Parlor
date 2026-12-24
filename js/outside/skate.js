// Skating on the pond: a game in a scene of its own. The pond is drawn big,
// seen from the bank, and you skate anywhere on the ice: hold a finger down
// (or the mouse) and the skater skates towards it, or push with WASD or the
// arrow keys. A tap or Space jumps; a second one while still in the air
// turns the jump into a trick, picked by how you are moving: standing or
// slow, a spin (all the way round); across, a split leap; away from you, a
// star jump; towards you, a tuck jump. Different tricks in a row raise the
// streak's multiplier; a trick started too late lands mid-trick and you sit
// down hard on the ice. A run lasts 90 seconds, and the best score is kept.
// You pick the red or the blue skater; the other skates loops round the
// pond meanwhile (mind you don't bump into them).

import { el, g, f1, setAttr, clamp, makeRng, smoothPath, mix } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, after, reducedMotion, still, time } from '../core/loop.js';
import { view } from '../core/camera.js';
import { play, setMuted } from '../core/sound.js';
import { store, save } from '../core/store.js';
import { toast, closeCloseup, ICONS, syncButtons } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { clockNow, onTimeChange } from '../core/clock.js';
import { refreshSky } from '../core/daylight.js';
import { yardAction } from './outside.js';
import { stopThrowing } from './snowballs.js';
import { LOOKS, benchMarkup } from './pond.js';
import { pineMarkup } from './world.js';
import { bareTree, bush, stoneWall, hedge } from './scenery.js';
import { makeFigure, POSES, mixPose, wobblePose, viewOf } from './skater.js';

// --- tunables ---------------------------------------------------------------------------------------
export const RUN = 90;                 // seconds in a run
const COUNT = 3;                       // the count before it: 3, 2, 1, Go!
const ICE = { rx: 11, rz: 6 };         // the ice: half its width and depth, metres
// The view from the bank: focal length, eye height (m), the horizon and the ice's middle in the picture.
const CAM = { f: 760, h: 4.2, horizon: 240, cx: 800, near: 6 };
const SCENE = { x0: -700, x1: 2300, h: 900 };   // the picture drawn, in its own units
// Moving (metres and seconds).
const ACC = 8.5;                       // a push
const DRAG = 0.5;                      // how fast a glide dies away (per second)
const VMAX = 6.5;                      // top speed
const STEER = 2.4;                     // following a finger: speed per metre still to go
const AIR_CONTROL = 0.25;              // how much a push still does in the air
const TURN_RATE = 9;                   // how fast a skater turns to face the way they go
const SKATER_R = 0.45;                 // how near the bank a skater comes
const BOUNCE = 0.4;                    // how much of a run into the bank bounces back
const BUMP_R = 0.8;                    // two skaters this close bump
// Jumps and tricks.
const AIR = 0.86;                      // seconds in the air
const HOP = 0.55;                      // how high (m)
const GRACE = 0.06;                    // a trick may finish this late and still land
const LAND = 0.22, FALL = 2.3, WOBBLE = 0.8;
const SLOW = 1.6;                      // slower than this (m/s), a trick is a spin
const JUMP_PTS = 10;
export const TRICKS = {
  spin: { pts: 40, dur: 0.56, name: 'Spin' },
  split: { pts: 30, dur: 0.5, name: 'Split leap' },
  star: { pts: 30, dur: 0.48, name: 'Star jump' },
  tuck: { pts: 30, dur: 0.5, name: 'Tuck jump' },
};
export const MULTS = [1, 1.5, 2, 2.5, 3];
// Sounds: the blades' "shhk" on each push (louder with speed), and landings.
const BLADE_GAIN = 0.55, LAND_GAIN = 0.6, CRUNCH_GAIN = 0.5;
// Touch: a tap is short and barely moves; holding longer steers.
const TAP_MS = 260, TAP_PX = 14, HOLD_MS = 140;
const SIZES = { red: 1, blue: 0.9 };
const NAMES = { red: 'Red skater', blue: 'Blue skater' };
// The other skater's loop round the ice.
const LOOP = { cx: 0.6, cz: 0.9, rx: 7.2, rz: 3.1, w: 0.42 };

// --- the view ------------------------------------------------------------------------------------------
const dist = z => z + CAM.near + ICE.rz;
const yAt = d => CAM.horizon + (CAM.f * CAM.h) / d;
const pxAt = (m, d) => (CAM.f * m) / d;
// Where a spot on the ice (x across, z away from you) is in the picture, and how big a metre is there.
export function project(x, z, y = 0) {
  const d = dist(z);
  return { X: CAM.cx + (CAM.f * x) / d, Y: CAM.horizon + (CAM.f * (CAM.h - y)) / d, k: CAM.f / d / 100 };
}
// The spot on the ice under a point in the picture.
function ground(X, Y) {
  const d = (CAM.f * CAM.h) / Math.max(24, Y - CAM.horizon);
  return { x: ((X - CAM.cx) * d) / CAM.f, z: d - CAM.near - ICE.rz };
}
const edge = (x, z, m = 0) => (x / (ICE.rx - m)) ** 2 + (z / (ICE.rz - m)) ** 2;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

// --- state ---------------------------------------------------------------------------------------------
let root = null, els = {};
let open = false, busy = false;
let mode = 'closed';                   // closed | pick | count | run | over
let who = 'red';
let me = null, pal = null;
let run = null;
let countT = 0;
const keys = { up: false, down: false, left: false, right: false };
let finger = null;
const extraTaps = new Map();
const fx = [];
const cam = { s: 1, x: 0, top: 0, visW: 1600, visH: 900, follow: true };
let lastMinute = -1, lastTransform = '';
const flakes = [];
let snowCtx = null;
const hudCache = {};

export function init() {
  yardAction('skate', () => start());
  syncButton();
  onFrame(update, 46, { every: 'frame' });
  onTimeChange(() => { if (open) applySky(); });
}

function syncButton() {
  const b = document.querySelector('#yardbar [data-act="skate"]');
  if (b) b.title = store.skateBest ? `Go skating (best ${store.skateBest})` : 'Go skating';
}

// --- building the scene --------------------------------------------------------------------------------
function build() {
  root = document.createElement('div');
  root.id = 'rink';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Skating on the pond');
  const svg = cls => `<svg class="${cls}" xmlns="http://www.w3.org/2000/svg" viewBox="${SCENE.x0} 0 ${SCENE.x1 - SCENE.x0} ${SCENE.h}" preserveAspectRatio="none" aria-hidden="true"></svg>`;
  root.innerHTML = `
    <div class="rk-view">${svg('rk-back')}${svg('rk-live')}${svg('rk-front')}</div>
    <canvas class="rk-snow" aria-hidden="true"></canvas>
    <div class="rk-top">
      <div class="rk-hud" role="status">
        <span class="rk-time"><span class="ico" aria-hidden="true">${ICON.timer}</span><b>1:30</b></span>
        <span class="rk-score"><span class="lbl">Score</span><b>0</b></span>
        <span class="rk-mult" title="Streak: different tricks in a row">×1</span>
        <span class="rk-best"><span class="lbl">Best</span><b>0</b></span>
      </div>
      <span class="grow"></span>
      <button type="button" class="round rk-sound"></button>
      <button type="button" class="round rk-close" aria-label="Back to the yard" title="Back to the yard">${ICONS.close}</button>
    </div>
    <div class="rk-call" aria-live="polite"></div>
    <p class="rk-hint"></p>
    <div class="rk-card" hidden></div>
    <div class="rk-fade" aria-hidden="true"></div>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  els = {
    view: q('.rk-view'), back: q('.rk-back'), live: q('.rk-live'), front: q('.rk-front'), snow: q('.rk-snow'),
    hud: q('.rk-hud'), time: q('.rk-time b'), score: q('.rk-score b'), mult: q('.rk-mult'), best: q('.rk-best b'),
    sound: q('.rk-sound'), close: q('.rk-close'), call: q('.rk-call'), hint: q('.rk-hint'), card: q('.rk-card'), fade: q('.rk-fade'),
  };
  els.close.addEventListener('click', () => { play('click'); exit(); });
  els.sound.addEventListener('click', () => {
    store.muted = !store.muted;
    setMuted(store.muted);
    save();
    syncButtons();
    syncSound();
    play('click');
  });
  drawBack(els.back);
  drawFront(els.front);
  const L = els.live;
  els.trails = g(L, { class: 'rk-trails', fill: 'none', stroke: '#f4f8ff', 'stroke-width': 1.5, 'stroke-linecap': 'round', opacity: 0.6 });
  els.shadows = g(L, { class: 'rk-shadows' });
  els.actors = g(L, { class: 'rk-actors' });
  els.fx = g(L, { class: 'rk-fx' });
  snowCtx = els.snow.getContext('2d');
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; finger = null; });
  addEventListener('resize', () => { if (open) layout(); });
}

function syncSound() {
  els.sound.innerHTML = store.muted ? ICONS.muted : ICONS.sound;
  els.sound.title = store.muted ? 'Sound on' : 'Sound off';
  els.sound.setAttribute('aria-label', els.sound.title);
  els.sound.setAttribute('aria-pressed', String(!store.muted));
}

// The sky, the far shore and the ice: drawn once (only the sky changes, by the clock).
function drawBack(svg) {
  const r = makeRng(1931);
  const rr_ = (a, b) => a + r() * (b - a);
  const X0 = SCENE.x0, X1 = SCENE.x1, W = X1 - X0;
  const iceFar = yAt(dist(ICE.rz)), iceNear = yAt(dist(-ICE.rz));
  let out = `<defs>
    <linearGradient id="rk-sky" x1="0" y1="0" x2="0" y2="262" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#070b22"/><stop offset=".5" stop-color="#121a46"/><stop offset=".85" stop-color="#25336a"/><stop offset="1" stop-color="#3d4a7c"/></linearGradient>
    <linearGradient id="rk-day" x1="0" y1="0" x2="0" y2="262" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3a65a2"/><stop offset=".6" stop-color="#6e98ca"/><stop offset="1" stop-color="#b8cbe4"/></linearGradient>
    <linearGradient id="rk-dusk" x1="0" y1="60" x2="0" y2="262" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f29a6e" stop-opacity="0"/><stop offset=".55" stop-color="#f0a07c" stop-opacity=".55"/><stop offset="1" stop-color="#ffd09a" stop-opacity=".9"/></linearGradient>
    <linearGradient id="rk-snow" x1="0" y1="250" x2="0" y2="900" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#aab6d8"/><stop offset=".25" stop-color="#c6d0ea"/><stop offset=".6" stop-color="#d9e0f2"/><stop offset="1" stop-color="#c4cee8"/></linearGradient>
    <linearGradient id="rk-ice" x1="0" y1="${f1(iceFar)}" x2="0" y2="${f1(iceNear)}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#6a7fb4"/><stop offset=".4" stop-color="#8ea5d4"/><stop offset=".8" stop-color="#b3c4e8"/><stop offset="1" stop-color="#c8d5ef"/></linearGradient>
    <radialGradient id="rk-sheen"><stop offset="0" stop-color="#ffffff" stop-opacity=".22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
  </defs>`;
  // The sky: night, with day laid over it by daylight and a glow low down at dawn and dusk.
  out += `<rect x="${X0}" y="-20" width="${W}" height="300" fill="url(#rk-sky)"/>
    <rect class="rk-dayrect" x="${X0}" y="-20" width="${W}" height="300" fill="url(#rk-day)" opacity="0"/>
    <rect class="rk-duskrect" x="${X0}" y="60" width="${W}" height="220" fill="url(#rk-dusk)" opacity="0"/>`;
  let dim = '', bright = '';
  for (let i = 0; i < 260; i++) {
    const x = rr_(X0, X1), y = rr_(4, 215), rad = r() < 0.12 ? rr_(1.3, 2) : rr_(0.5, 1.2);
    const dot = `M${f1(x - rad)} ${f1(y)}a${f1(rad)} ${f1(rad)} 0 1 0 ${f1(2 * rad)} 0a${f1(rad)} ${f1(rad)} 0 1 0 ${f1(-2 * rad)} 0z`;
    if (rad > 1.3) bright += dot; else dim += dot;
  }
  out += `<g class="rk-stars"><path d="${dim}" fill="#cfd8ff" opacity=".75"/><path d="${bright}" fill="#fff8e8"/>`;
  for (const [x, y] of [[180, 60], [620, 34], [1080, 70], [1480, 46], [-300, 80], [1900, 56]]) {
    out += `<g transform="translate(${x} ${y})"><path d="M0 -6L.9 -.9L6 0L.9 .9L0 6L-.9 .9L-6 0L-.9 -.9Z" fill="#fffbe8"/><circle r="1.4" fill="#fff"/></g>`;
  }
  out += `</g>
    <g class="rk-moon"><circle class="rk-halo" r="150" fill="url(#w-halo)"/><circle r="22" fill="url(#w-moon)"/>
      <g fill="#cfc7a6" opacity=".55"><circle cx="-8" cy="-5" r="5.4"/><circle cx="7" cy="7" r="4"/><circle cx="10" cy="-9" r="2.7"/><circle cx="-4" cy="12" r="2.2"/></g></g>
    <g class="rk-sun" display="none"><circle r="130" fill="url(#w-sunglow)"/><circle r="30" fill="#fff1b8" opacity=".35"/>
      <circle class="rk-sundisc" r="20" fill="#ffe9a0" stroke="#ffd97a" stroke-width="2"/></g>`;
  // Two ranges of hills far away, the farther paler.
  const ridge = (base, amp, seed, step = 30) => {
    const rg = makeRng(seed), ph = [rg() * 6, rg() * 6, rg() * 6];
    const pts = [];
    for (let x = X0; x <= X1 + step; x += step) {
      pts.push([x, base - amp * (0.55 + 0.25 * Math.sin(x / 190 + ph[0]) + 0.14 * Math.sin(x / 71 + ph[1]) + 0.06 * Math.sin(x / 23 + ph[2]))]);
    }
    return pts;
  };
  const far = ridge(238, 78, 11), nearR = ridge(252, 40, 12);
  out += `<path d="${smoothPath(far)}L${X1} 300L${X0} 300Z" fill="#5d6a98"/>
    <path d="${smoothPath(far)}" fill="none" stroke="#b9c4e6" stroke-width="3" opacity=".55"/>
    <path d="${smoothPath(nearR)}L${X1} 300L${X0} 300Z" fill="#4a5784"/>
    <path d="${smoothPath(nearR.map(([x, y]) => [x, y + 2]))}" fill="none" stroke="#9aa8d2" stroke-width="2" opacity=".45"/>`;
  // The snowfields, with a soft wandering edge at the hills' feet.
  const fieldTop = [];
  for (let x = X0; x <= X1 + 40; x += 40) fieldTop.push([x, 262 + Math.sin(x / 130) * 3 + Math.sin(x / 47) * 1.5]);
  out += `<path d="${smoothPath(fieldTop)}L${X1} 900L${X0} 900Z" fill="url(#rk-snow)"/>`;
  // A forest of pines far off, paler with distance.
  const pines = [];
  for (let i = 0; i < 70; i++) pines.push({ X: rr_(X0, X1), d: rr_(42, 80), h: rr_(6.5, 10) });
  pines.sort((a, b) => b.d - a.d);
  for (const p of pines) {
    const haze = clamp((p.d - 42) / 38, 0, 1) * 0.55;
    out += pineMarkup(p.X, yAt(p.d), pxAt(p.h, p.d), { body: mix('#1d3438', '#5d6a98', haze), shade: mix('#14262a', '#4a5784', haze), snow: mix('#e6eefc', '#c3cde8', haze), tiers: 4, trunk: '#2e2420' });
  }
  // Drifts across the far fields.
  for (let i = 0; i < 6; i++) {
    const d = rr_(30, 40), y = yAt(d), x = rr_(X0, X1), w = rr_(200, 420);
    out += `<path d="M${f1(x - w / 2)} ${f1(y + 3)}q${f1(w / 2)} ${f1(-rr_(6, 12))} ${w} 0z" fill="#e2e8f6" opacity=".6"/>`;
  }
  // A hedge beyond the lane, the lane, and the dry-stone wall in front of it.
  const hedgeD = 30, hedgeY = yAt(hedgeD), hedgeH = pxAt(1.5, hedgeD);
  for (const [a, b] of [[X0, 120], [190, 640], [700, 1120], [1200, 1700], [1770, X1]]) {
    out += hedge(a, b, () => hedgeY, hedgeH, Math.round(a + 3000));
  }
  const laneA = yAt(29), laneB = yAt(24.6);
  out += `<path d="M${X0} ${f1(laneA)}H${X1}V${f1(laneB)}H${X0}Z" fill="#cfd6ea"/>
    <path d="M${X0} ${f1(laneA + (laneB - laneA) * 0.35)}H${X1}M${X0} ${f1(laneA + (laneB - laneA) * 0.7)}H${X1}" stroke="#aeb8d4" stroke-width="1.6" opacity=".6"/>`;
  const wallD = 23.6, wallY = yAt(wallD), wallH = pxAt(1.05, wallD);
  const wallScale = wallH / 15;
  for (const [a, b] of [[X0, 1130], [1215, X1]]) {
    out += `<g transform="translate(0 ${f1(wallY)}) scale(${wallScale.toFixed(3)})">${stoneWall(a / wallScale, b / wallScale, () => 0, 15, Math.round(a + 4000))}</g>`;
  }
  // Gateposts at the gap in the wall.
  for (const x of [1130, 1215]) {
    out += `<rect x="${x - 6}" y="${f1(wallY - wallH - 10)}" width="12" height="${f1(wallH + 10)}" fill="#6c7286"/><rect x="${x - 6}" y="${f1(wallY - wallH - 10)}" width="4" height="${f1(wallH + 10)}" fill="#8a8fa2"/>
      <path d="M${x - 8} ${f1(wallY - wallH - 10)}q8 -6 16 0z" fill="#eef3fd"/>`;
  }
  // Bare trees along the far bank, and the willow at the side.
  const trees = [
    { X: -380, d: 21, h: 9.5, kind: 'oak' }, { X: 240, d: 20, h: 9, kind: 'oak' }, { X: 650, d: 22.4, h: 8, kind: 'maple' },
    { X: 1180, d: 19.4, h: 7.6, kind: 'birch' }, { X: 1960, d: 20.5, h: 9, kind: 'maple' }, { X: 1400, d: 17.2, h: 7.2, kind: 'willow' },
    { X: -80, d: 18.5, h: 6.5, kind: 'birch' },
  ].sort((a, b) => b.d - a.d);
  trees.forEach((t, i) => { out += bareTree(t.X, yAt(t.d), pxAt(t.h, t.d), t.kind, 60 + i).markup; });
  // Bushes on the bank behind the ice.
  const bushes = [[100, 18.6, 1.6, 'dogwood'], [455, 18.4, 1.3, 'holly'], [930, 18.9, 1.5, 'boxwood'], [1260, 18.3, 1.4, 'winterberry'], [1700, 18.5, 1.7, 'holly'], [-500, 18.8, 1.5, 'boxwood'], [2100, 18.6, 1.4, 'dogwood']];
  bushes.forEach(([X, d, w, kind], i) => { out += bush(X, yAt(d), pxAt(w, d), kind, 80 + i).markup; });
  // A bank of snow round the ice.
  const icePts = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2, x = ICE.rx * Math.cos(a), z = ICE.rz * Math.sin(a);
    const p = project(x, z);
    icePts.push([p.X, p.Y]);
  }
  const iceD = smoothPath(icePts, true);
  const farHalf = smoothPath(icePts.filter((_, i) => i >= 0 && i <= 36).map(([x, y]) => [x, y + 3.5]));
  // The bench and its lantern on the far-left bank.
  const bp = project(-9.7, 4.7), bs = pxAt(1.7, dist(4.7)) / 42;
  out += `<g transform="translate(${f1(bp.X)} ${f1(bp.Y)}) scale(${bs.toFixed(3)})">${benchMarkup(0, 0)}</g>`;
  out += cattails(project(-10.6, 1.2), 5, 1, 91) + cattails(project(10.4, 2.4), 6, 1, 92) + cattails(project(4.5, 6.15), 4, 1, 93);
  out += `<path d="${iceD}" fill="none" stroke="#e8eef9" stroke-width="16"/>
    <path d="${iceD}" fill="url(#rk-ice)"/>
    <path d="${farHalf}" fill="none" stroke="#4a5e94" stroke-width="7" opacity=".3"/>`;
  // Old skate tracks: loops and a figure eight, laid on the ice in perspective.
  let tracks = '';
  const loopOn = (cx, cz, rx, rz) => {
    const pts = [];
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; const p = project(cx + rx * Math.cos(a), cz + rz * Math.sin(a)); pts.push([p.X, p.Y]); }
    return smoothPath(pts, true);
  };
  for (let i = 0; i < 6; i++) tracks += loopOn(rr_(-5, 5), rr_(-2.5, 2.5), rr_(2, 4.5), rr_(0.8, 2));
  {
    const pts = [];
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; const p = project(-1 + 3.4 * Math.sin(a), 1 + 1.4 * Math.sin(2 * a)); pts.push([p.X, p.Y]); }
    tracks += smoothPath(pts);
  }
  let glints = '';
  for (let i = 0; i < 22; i++) {
    let x, z;
    do { x = rr_(-10, 10); z = rr_(-5.5, 5.5); } while (edge(x, z) > 0.85);
    const p = project(x, z), len = pxAt(rr_(0.6, 1.8), dist(z));
    glints += `M${f1(p.X)} ${f1(p.Y)}h${f1(len)}`;
  }
  out += `<ellipse class="rk-moonice" cx="800" cy="470" rx="70" ry="10" fill="#ffffff" opacity=".14" display="none"/>
    <ellipse cx="${f1(CAM.cx - 120)}" cy="${f1(yAt(dist(0.5)))}" rx="380" ry="34" fill="url(#rk-sheen)"/>
    <path d="${tracks}" fill="none" stroke="#eef4ff" stroke-width="1" opacity=".35"/>
    <path d="${glints}" stroke="#f6f9ff" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>
    <path d="${iceD}" fill="none" stroke="#f4f7fe" stroke-width="3.6" opacity=".95"/>`;
  svg.innerHTML = out;
  els.dayRect = svg.querySelector('.rk-dayrect');
  els.duskRect = svg.querySelector('.rk-duskrect');
  els.stars = svg.querySelector('.rk-stars');
  els.moon = svg.querySelector('.rk-moon');
  els.halo = svg.querySelector('.rk-halo');
  els.sun = svg.querySelector('.rk-sun');
  els.sunDisc = svg.querySelector('.rk-sundisc');
  els.moonIce = svg.querySelector('.rk-moonice');
}

// Cattails poking up through the snow at p, sized for where they are.
function cattails(p, n, s, seed) {
  const r = makeRng(seed), k = p.k * 100 / 60 * s;
  let out = `<g transform="translate(${f1(p.X)} ${f1(p.Y)}) scale(${k.toFixed(3)})">`;
  for (let i = 0; i < n; i++) {
    const cx = (r() - 0.5) * 30, h = 20 + r() * 14, lean = (r() - 0.5) * 8;
    out += `<path d="M${f1(cx)} 0q${f1(lean * 0.4)} ${f1(-h * 0.5)} ${f1(lean)} ${f1(-h)}" stroke="#6a5a3a" stroke-width="1.2" fill="none"/>`;
    out += `<rect x="${f1(cx + lean - 1.8)}" y="${f1(-h - 4)}" width="3.6" height="9" rx="1.8" fill="#5a3a22"/>`;
    out += `<path d="M${f1(cx + lean - 1.8)} ${f1(-h - 3.4)}h3.6" stroke="#f4f7fe" stroke-width="1.5" stroke-linecap="round"/>`;
    out += `<path d="M${f1(cx)} 0q${f1(-3 - lean * 0.2)} ${f1(-h * 0.4)} -6 ${f1(-h * 0.55)}" stroke="#7a7048" stroke-width=".9" fill="none"/>`;
  }
  return out + '<ellipse cx="0" cy="1" rx="20" ry="3.4" fill="#eef3fd"/></g>';
}

// In front of the ice: the near bank, with cattails and bushes at the corners.
function drawFront(svg) {
  const r = makeRng(77);
  const pts = [];
  for (let x = SCENE.x0; x <= SCENE.x1 + 40; x += 40) pts.push([x, 856 + Math.sin(x / 160) * 10 + Math.sin(x / 57) * 4 + (r() - 0.5) * 3]);
  let out = `<path d="${smoothPath(pts)}L${SCENE.x1} 910L${SCENE.x0} 910Z" fill="#e4eaf7"/>
    <path d="${smoothPath(pts)}" fill="none" stroke="#f6f9ff" stroke-width="4"/>`;
  out += cattails({ X: 60, Y: 870, k: 2.2 }, 7, 1, 31) + cattails({ X: 1560, Y: 880, k: 2.4 }, 6, 1, 32) + cattails({ X: 860, Y: 905, k: 1.9 }, 3, 0.8, 33);
  out += bush(-150, 902, 230, 'winterberry', 34).markup + bush(1750, 908, 260, 'holly', 35).markup + bush(-560, 900, 240, 'boxwood', 36).markup + bush(2140, 900, 220, 'dogwood', 37).markup;
  svg.innerHTML = out;
}

// --- skaters ---------------------------------------------------------------------------------------------
function makeSkater(key) {
  const look = LOOKS[key];
  const k = {
    key, look, size: SIZES[key], x: 0, z: 0, vx: 0, vz: 0, th: 0, lean: 0, axs: 0,
    air: null, state: 'skate', st: 0, landT: 0, stroke: 0, amp: 0, lastStroke: 0, crunchT: 0,
    trail: [], trailAcc: 0,
  };
  k.shadow = el('ellipse', { fill: '#33447a', opacity: 0.25 }, els.shadows);
  k.fig = makeFigure(els.actors, look);
  k.trailNode = el('path', {}, els.trails);
  return k;
}

// Takes every skater off the ice (figures, shadows and trails), and the
// puffs, sparkles and points still floating, so nothing from a run before
// is left behind, frozen where it stopped.
function clearSkaters() {
  els.actors.replaceChildren();
  els.shadows.replaceChildren();
  els.trails.replaceChildren();
  me = pal = null;
  for (const p of fx.splice(0)) p.node.remove();
}

function addPal() {
  pal = makeSkater(who === 'red' ? 'blue' : 'red');
  pal.phi = 2.2; pal.nextJump = 6; pal.go = 1;
  placePal(0);
}

// Opening the scene: only the other skater on the ice, behind the card.
function resetScene() {
  clearSkaters();
  addPal();
}

// A run starting (or Play again): a fresh pair of skaters.
function addPlayer() {
  clearSkaters();
  addPal();
  me = makeSkater(who);
  Object.assign(me, { x: 0, z: -2.6, vx: 0, vz: 0, th: 0 });
}

// --- opening and leaving ----------------------------------------------------------------------------------
const $ = id => document.getElementById(id);

export function start() {
  if (open || busy || S.mode !== 'outside' || document.body.classList.contains('game')) return false;
  closeCloseup();
  stopThrowing();
  if (!root) build();
  busy = true;
  $('fade').classList.add('on');
  after(0.4, () => {
    open = true;
    root.hidden = false;
    els.fade.classList.remove('on');
    document.body.classList.add('skating');
    S.scene = 'skating';
    $('fade').classList.remove('on');
    syncSound();
    layout();
    applySky();
    resetScene();
    showPicker();
    play('swoosh', { gain: 0.4 });
    busy = false;
  });
  return true;
}

export function exit() {
  if (!open || busy) return false;
  busy = true;
  mode = 'closed';
  els.card.hidden = true;
  els.fade.classList.add('on');
  $('fade').classList.add('on');
  after(0.4, () => {
    open = false;
    root.hidden = true;
    document.body.classList.remove('skating');
    S.scene = null;
    for (const k in keys) keys[k] = false;
    finger = null;
    clearSkaters();
    run = null;
    after(0.05, () => { $('fade').classList.remove('on'); busy = false; });
    play('swoosh', { gain: 0.35 });
  });
  return true;
}

// --- the cards: who's skating, and the results ---------------------------------------------------------------
function card(title, body) {
  const c = els.card;
  c.innerHTML = `<div class="rk-card-head"><h2>${title}</h2><button type="button" class="panel-close" aria-label="Close" title="Close">${ICONS.close}</button></div><div class="rk-card-body"></div>`;
  c.querySelector('.panel-close').addEventListener('click', () => { play('click'); exit(); });
  body(c.querySelector('.rk-card-body'));
  c.hidden = false;
}

function portrait(key) {
  const svg = `<svg viewBox="-64 -192 128 200" aria-hidden="true" focusable="false"><g></g></svg>`;
  const wrap = document.createElement('span');
  wrap.className = 'rk-portrait';
  wrap.innerHTML = svg;
  const f = makeFigure(wrap.querySelector('g'), LOOKS[key]);
  f.update({ th: 0, pose: POSES.glide, X: 0, Y: 0, k: 1, lift: 0, lean: 0, wind: 0.3 });
  return wrap;
}

const coarse = () => matchMedia('(pointer: coarse)').matches;
const HOW_TOUCH = 'Hold and drag to skate · tap to jump · tap again in the air for a trick';
const HOW_KEYS = 'WASD or arrows to skate · Space to jump · Space again in the air for a trick';

function showPicker() {
  mode = 'pick';
  setHint('');
  call('');
  card("Who's skating?", box => {
    const row = document.createElement('div');
    row.className = 'rk-picks';
    for (const key of ['red', 'blue']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rk-pick';
      b.dataset.who = key;
      b.appendChild(portrait(key));
      b.insertAdjacentHTML('beforeend', `<span class="lbl">${NAMES[key]}</span>`);
      b.addEventListener('click', () => { play('click'); pick(key); });
      row.appendChild(b);
    }
    box.appendChild(row);
    box.insertAdjacentHTML('beforeend', `<p class="rk-how">${coarse() ? HOW_TOUCH : HOW_KEYS}. Different tricks in a row score more; ${RUN} seconds a run.</p>`);
  });
  els.card.querySelector('.rk-pick')?.focus();
}

export function pick(key = 'red') {
  if (!open || (mode !== 'pick' && mode !== 'over')) return false;
  who = key === 'blue' ? 'blue' : 'red';
  els.card.hidden = true;
  document.activeElement?.blur?.();
  addPlayer();
  run = { score: 0, left: RUN, streak: 0, mult: 1, last: null, bestMult: 1, ending: 0, tally: { jump: 0, spin: 0, split: 0, star: 0, tuck: 0, fall: 0 } };
  mode = 'count';
  countT = 0;
  lastCount = -1;
  setHint(coarse() ? HOW_TOUCH : HOW_KEYS);
  syncHud(true);
  return true;
}

let lastCount = -1;
function stepCount(dt) {
  countT += dt;
  const n = Math.floor(countT);
  if (n !== lastCount) {
    lastCount = n;
    if (n < COUNT) { call(String(COUNT - n), 'count'); play('tick', { gain: 1.4 }); }
    else { call('Go!', 'count'); play('jingle', { gain: 0.6 }); mode = 'run'; }
  }
}

function results() {
  mode = 'over';
  const R = run;
  const isBest = R.score > store.skateBest;
  if (isBest) {
    store.skateBest = R.score;
    save();
    syncButton();
    play('tada');
  } else play('jingle', { gain: 0.5 });
  setHint('');
  const T = R.tally;
  card("Time's up!", box => {
    box.insertAdjacentHTML('beforeend', `<p class="status result"><b>${R.score}</b> points${isBest && R.score > 0 ? ' — a new best!' : `<small> · best ${store.skateBest}</small>`}</p>
      <div class="tally">
        <span>Spins ×${T.spin}</span><span>Split leaps ×${T.split}</span><span>Star jumps ×${T.star}</span><span>Tuck jumps ×${T.tuck}</span>
        <span>Jumps ×${T.jump}</span><span>Best streak ×${R.bestMult}</span>${T.fall ? `<span>Bumps and falls ×${T.fall}</span>` : ''}
      </div>`);
    const tools = document.createElement('div');
    tools.className = 'tools';
    box.appendChild(tools);
    const again = document.createElement('button');
    again.type = 'button';
    again.className = 'tool with-icon rk-again';
    again.innerHTML = `<span class="ico" aria-hidden="true">${ICON.again}</span><span class="lbl">Play again</span>`;
    again.addEventListener('click', () => { play('click'); pick(who); });
    const done = document.createElement('button');
    done.type = 'button';
    done.className = 'tool with-icon rk-done';
    done.innerHTML = `<span class="ico" aria-hidden="true">${ICON.skate}</span><span class="lbl">Done</span>`;
    done.addEventListener('click', () => { play('click'); exit(); });
    tools.append(again, done);
  });
  els.card.querySelector('.rk-again')?.focus();
}

// --- the big words in the middle, and the hint at the foot ------------------------------------------------------
function call(text, kind = '') {
  const c = els.call;
  c.textContent = text;
  c.className = 'rk-call';
  if (!text) return;
  void c.offsetWidth;
  c.classList.add('show');
  if (kind) c.classList.add(kind);
}
let hintT = 0;
function setHint(text) {
  els.hint.textContent = text;
  els.hint.classList.toggle('show', !!text);
  hintT = text ? 7 : 0;
}

// --- jumping, tricks and falls -----------------------------------------------------------------------------------
// A tap or Space: a jump from the ice; in the air, a trick.
export function press() {
  if (!open || mode !== 'run' || !me || run.left <= 0) return false;
  const k = me;
  if (k.state !== 'skate') return false;
  if (!k.air) {
    if (k.landT > LAND * 0.5) return false;
    jump(k);
    return 'jump';
  }
  if (!k.air.trick) return trick(k);
  return false;
}

function jump(k, quiet = false) {
  k.air = { t: 0, trick: null, t0: 0, doomed: false, th0: k.th, dir: 1 };
  k.landT = 0;
  if (!quiet) play('swoosh', { gain: 0.22 });
}

// How you are moving picks the trick: standing or slow, a spin; across, a
// split leap; away from you, a star jump; towards you, a tuck jump.
export const trickFor = (vx, vz) => (Math.hypot(vx, vz) < SLOW ? 'spin' : Math.abs(vx) >= Math.abs(vz) ? 'split' : vz > 0 ? 'star' : 'tuck');

function trick(k, kind, quiet = false) {
  const a = k.air;
  kind ||= trickFor(k.vx, k.vz);
  a.trick = kind;
  a.t0 = a.t;
  a.doomed = a.t + TRICKS[kind].dur > AIR + GRACE;
  a.th0 = k.th;
  a.dir = k.vx < -0.2 ? -1 : 1;
  if (!quiet) play(kind === 'spin' ? 'spin' : 'swoosh', { gain: kind === 'spin' ? 1.2 : 0.35 });
  return kind;
}

function land(k) {
  const a = k.air;
  k.air = null;
  const p = project(k.x, k.z);
  if (a.trick === 'spin') k.th = wrapA(a.th0 + Math.PI * 2 * a.dir);
  if (a.trick && (a.doomed || a.t - a.t0 < TRICKS[a.trick].dur - 0.02)) { fall(k); return; }
  k.landT = LAND;
  play('skate', { gain: k === me ? LAND_GAIN : LAND_GAIN * 0.5 });
  puff(p.X, p.Y, 8 * p.k * 1.4, p.k);
  if (k === me && run) award(a.trick);
}

function fall(k) {
  k.state = 'fall';
  k.st = 0;
  k.thumped = false;
  if (k === me && run) {
    run.streak = 0; run.mult = 1; run.last = null;
    run.tally.fall++;
    call('Oops!', 'oops');
    syncHud();
  }
}

function wobble(k) {
  if (k.air || k.state !== 'skate') return;
  k.state = 'wobble';
  k.st = 0;
}

function award(kind) {
  const R = run;
  let pts, words;
  if (!kind) {
    pts = JUMP_PTS;
    R.tally.jump++;
    words = 'Jump';
  } else {
    if (kind !== R.last) R.streak = Math.min(R.streak + 1, MULTS.length);
    R.last = kind;
    R.mult = MULTS[Math.max(0, R.streak - 1)];
    R.bestMult = Math.max(R.bestMult, R.mult);
    pts = Math.round(TRICKS[kind].pts * R.mult);
    R.tally[kind]++;
    words = TRICKS[kind].name + (R.mult > 1 ? ` ×${R.mult}` : '');
    call(words, 'trick');
    play(R.mult > 1 ? 'sparkle' : 'pop', { gain: 0.6 });
  }
  R.score += pts;
  const p = project(me.x, me.z);
  floatText(`+${pts}`, p.X, p.Y - 175 * p.k * me.size);
  if (kind) sparkle(p.X, p.Y - 90 * p.k, p.k);
  syncHud();
}

// --- each frame -------------------------------------------------------------------------------------------------
function update(t, dt) {
  if (!open) return;
  if (mode === 'count') stepCount(dt);
  if (mode === 'run' && run) {
    run.left = Math.max(0, run.left - dt);
    const sec = Math.ceil(run.left);
    if (sec !== run.lastSec) {
      if (run.lastSec != null && sec <= 5 && sec > 0) play('tick', { gain: 1.2 });
      run.lastSec = sec;
    }
    if (run.left <= 0) {
      run.ending += dt;
      if ((me && !me.air && me.state === 'skate' && me.landT <= 0) || run.ending > 2.5) results();
    }
  }
  if (hintT > 0 && mode === 'run') { hintT -= dt; if (hintT <= 0) setHint(''); }
  if (me) stepPlayer(dt);
  if (pal) stepPal(dt);
  if (me && pal) bump();
  if (me) placeCam(dt);
  for (const k of [pal, me]) if (k) draw(k, t);
  sortActors();
  stepFx(dt);
  stepSnow(dt);
  syncHud();
  const minute = Math.floor(clockNow().getTime() / 60000);
  if (minute !== lastMinute) applySky();
}

function stepPlayer(dt) {
  const k = me;
  let ax = 0, az = 0, pushing = false;
  if (mode === 'run' && k.state === 'skate') {
    const kx = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), kz = (keys.up ? 1 : 0) - (keys.down ? 1 : 0);
    if (kx || kz) {
      const l = Math.hypot(kx, kz);
      ax = (kx / l) * ACC; az = (kz / l) * ACC;
      pushing = true;
    } else if (finger) {
      if (!finger.steer && performance.now() - finger.t0 > HOLD_MS) finger.steer = true;
      if (finger.steer) {
        const tg = fingerTarget();
        const dx = tg.x - k.x, dz = tg.z - k.z, d = Math.hypot(dx, dz);
        if (d > 0.3) {
          const want = Math.min(VMAX, d * STEER);
          ax = ((dx / d) * want - k.vx) * 3; az = ((dz / d) * want - k.vz) * 3;
          const a = Math.hypot(ax, az);
          if (a > ACC) { ax *= ACC / a; az *= ACC / a; }
          pushing = want > 0.8;
        }
      }
    }
  }
  if (k.air) { ax *= AIR_CONTROL; az *= AIR_CONTROL; pushing = false; }
  move(k, ax, az, dt, pushing);
  stepState(k, dt);
}

function move(k, ax, az, dt, pushing) {
  const pvx = k.vx;
  k.vx += ax * dt; k.vz += az * dt;
  const f = Math.exp(-(k.state === 'fall' ? 2.6 : k.state === 'wobble' ? 1.4 : DRAG) * dt);
  k.vx *= f; k.vz *= f;
  const sp = Math.hypot(k.vx, k.vz);
  if (sp > VMAX) { k.vx *= VMAX / sp; k.vz *= VMAX / sp; }
  k.x += k.vx * dt; k.z += k.vz * dt;
  // The bank: a bump back, with a puff of snow.
  const e = edge(k.x, k.z, SKATER_R);
  k.crunchT -= dt;
  if (e > 1) {
    const sc = 1 / Math.sqrt(e);
    k.x *= sc; k.z *= sc;
    let nx = k.x / (ICE.rx - SKATER_R) ** 2, nz = k.z / (ICE.rz - SKATER_R) ** 2;
    const nl = Math.hypot(nx, nz) || 1;
    nx /= nl; nz /= nl;
    const vn = k.vx * nx + k.vz * nz;
    if (vn > 0) {
      k.vx -= (1 + BOUNCE) * vn * nx; k.vz -= (1 + BOUNCE) * vn * nz;
      if (vn > 1.5 && k.crunchT <= 0) {
        k.crunchT = 0.4;
        const p = project(k.x + nx * 0.4, k.z + nz * 0.4);
        puff(p.X, p.Y, 12, p.k * 1.3);
        if (k === me) play('crunch', { gain: CRUNCH_GAIN * Math.min(1, vn / 4) });
      }
    }
  }
  // Facing the way they go, and leaning into turns.
  const spin = k.air?.trick === 'spin';
  const speed = Math.hypot(k.vx, k.vz);
  if (speed > 0.35 && !spin && k.state !== 'fall') {
    const want = Math.atan2(k.vx, -k.vz);
    k.th = wrapA(k.th + wrapA(want - k.th) * Math.min(1, TURN_RATE * dt));
  }
  if (dt > 0) k.axs += ((k.vx - pvx) / dt - k.axs) * Math.min(1, dt * 6);
  k.lean = clamp(k.axs * 1.5, -12, 12) * (k.air || k.state === 'fall' ? 0.3 : 1);
  // Strokes: one blade pushes out, then the other, with a "shhk".
  k.amp += ((pushing ? 1 : 0) - k.amp) * Math.min(1, dt * 5);
  if (k.amp > 0.02 && !k.air) {
    k.stroke += dt * (3.4 + speed * 0.35);
    const n = Math.floor(k.stroke / Math.PI);
    if (n !== k.lastStroke) {
      k.lastStroke = n;
      if (k === me && k.amp > 0.3) play('blade', { gain: BLADE_GAIN * (0.35 + 0.65 * Math.min(1, speed / VMAX)) * k.amp });
    }
  }
  trailStep(k, dt, speed);
}

function stepState(k, dt) {
  if (k.air) {
    k.air.t += dt;
    if (k.air.t >= AIR) land(k);
  }
  if (k.landT > 0) k.landT = Math.max(0, k.landT - dt);
  if (k.state === 'fall') {
    k.st += dt;
    if (!k.thumped && k.st > 0.45) {
      k.thumped = true;
      const p = project(k.x, k.z);
      play('thump', { gain: k === me ? 0.8 : 0.4 });
      puff(p.X, p.Y, 14, p.k * 1.5);
    }
    if (k.st >= FALL) { k.state = 'skate'; k.st = 0; }
  } else if (k.state === 'wobble') {
    k.st += dt;
    if (k.st >= WOBBLE) { k.state = 'skate'; k.st = 0; }
  }
}

// The other skater, round and round their loop, with a star jump now and then.
function placePal(dt) {
  const k = pal, L = LOOP;
  k.phi += L.w * dt * k.go;
  const x = L.cx + L.rx * Math.cos(k.phi), z = L.cz + L.rz * Math.sin(k.phi);
  if (dt > 0) { k.vx = (x - k.x) / dt; k.vz = (z - k.z) / dt; }
  else { k.vx = -L.rx * Math.sin(k.phi) * L.w; k.vz = L.rz * Math.cos(k.phi) * L.w; k.th = Math.atan2(k.vx, -k.vz); }
  k.x = x; k.z = z;
}

function stepPal(dt) {
  const k = pal;
  k.go += ((k.hold ? 0 : k.state === 'skate' ? 1 : 0.25) - k.go) * Math.min(1, k.hold ? 1 : dt * 2);
  const pvx = k.vx;
  placePal(dt);
  const speed = Math.hypot(k.vx, k.vz);
  if (speed > 0.35 && k.state !== 'fall') k.th = wrapA(k.th + wrapA(Math.atan2(k.vx, -k.vz) - k.th) * Math.min(1, TURN_RATE * dt));
  if (dt > 0) k.axs += ((k.vx - pvx) / dt - k.axs) * Math.min(1, dt * 6);
  k.lean = clamp(k.axs * 1.5, -10, 10) * (k.air ? 0.3 : 1);
  k.amp += ((k.air || k.state !== 'skate' ? 0 : 0.75) - k.amp) * Math.min(1, dt * 4);
  if (!k.air) k.stroke += dt * k.go * (3.2 + speed * 0.3);
  trailStep(k, dt, speed);
  if (!reducedMotion && !k.hold && k.state === 'skate' && !k.air) {
    k.nextJump -= dt;
    if (k.nextJump <= 0) { k.nextJump = 8 + Math.random() * 8; jump(k, true); trick(k, 'star', true); k.air.t0 = 0.12; k.air.doomed = false; }
  }
  stepState(k, dt);
}

// Trails behind the blades on the ice, a moment long.
function trailStep(k, dt, speed) {
  k.trailAcc += dt;
  if (k.trailAcc > 0.035) {
    k.trailAcc = 0;
    if (!k.air && k.state === 'skate' && speed > 0.6) k.trail.push({ x: k.x, z: k.z, t: time.t });
    else if (k.trail.length && k.trail[k.trail.length - 1]) k.trail.push(null);
  }
  while (k.trail.length && (!k.trail[0] || time.t - k.trail[0].t > 1.7)) k.trail.shift();
}

// Two skaters too close on the ice: both wobble, and the streak is lost.
function bump() {
  const a = me, b = pal;
  if (a.air || b.air || a.state !== 'skate' || b.state !== 'skate') return;
  const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz);
  if (d > BUMP_R || d < 1e-4) return;
  const nx = dx / d, nz = dz / d;
  a.x = b.x + nx * BUMP_R; a.z = b.z + nz * BUMP_R;
  const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
  if (rel < 0) { a.vx -= 1.2 * rel * nx; a.vz -= 1.2 * rel * nz; }
  a.vx += nx * 1.5; a.vz += nz * 1.5;
  wobble(a); wobble(b);
  play('thud', { gain: 0.6 });
  if (run && mode === 'run') {
    run.streak = 0; run.mult = 1; run.last = null;
    run.tally.fall++;
    call('Bump!', 'oops');
    syncHud();
  }
}

// The pose and facing for this moment.
function poseOf(k, t) {
  const sw = Math.sin(k.stroke);
  const skating = () => mixPose(mixPose(POSES.glide, POSES.pushL, k.amp * Math.max(0, sw)), POSES.pushR, k.amp * Math.max(0, -sw));
  let pose, th = k.th, oh = false;
  if (k.state === 'fall') {
    const e = k.st;
    if (e < 0.28) { pose = wobblePose(e); oh = true; }
    else if (e < 0.5) { pose = mixPose(wobblePose(e), POSES.sit, (e - 0.28) / 0.22); oh = true; }
    else if (e < 1.7) { pose = POSES.sit; th = k.th + (e > 0.8 && e < 1.4 ? Math.sin(e * 14) * 0.45 : 0); }
    else pose = mixPose(POSES.sit, POSES.glide, (e - 1.7) / (FALL - 1.7));
  } else if (k.state === 'wobble') {
    pose = mixPose(wobblePose(k.st), POSES.glide, Math.max(0, (k.st - WOBBLE + 0.2) / 0.2));
    oh = true;
  } else if (k.air) {
    const a = k.air, u = a.t / AIR;
    pose = a.t < 0.1 ? mixPose(POSES.crouch, POSES.air, a.t / 0.1) : POSES.air;
    if (a.trick) {
      const T = TRICKS[a.trick], e = clamp((a.t - a.t0) / T.dur, 0, 1);
      const w = e < 0.25 ? e / 0.25 : e > 0.8 ? (1 - e) / 0.2 : 1;
      pose = mixPose(pose, POSES[a.trick], w);
      if (a.trick === 'spin') th = a.th0 + Math.PI * 2 * a.dir * (e * e * (3 - 2 * e));
      oh = a.doomed && e > 0.5;
    } else if (u > 0.85) pose = mixPose(pose, POSES.crouch, ((u - 0.85) / 0.15) * 0.6);
  } else if (k.landT > 0) {
    pose = mixPose(skating(), POSES.crouch, k.landT / LAND);
  } else pose = skating();
  return { pose, th, oh };
}

function draw(k, t) {
  const p = project(k.x, k.z);
  const h = k.air ? 4 * HOP * (k.air.t / AIR) * (1 - k.air.t / AIR) : 0;
  const { pose, th, oh } = poseOf(k, t);
  const speed = Math.hypot(k.vx, k.vz);
  k.view = k.fig.update({ th, pose, X: p.X, Y: p.Y, k: p.k * k.size, lift: pxAt(h, dist(k.z)), lean: k.lean, wind: Math.min(1, speed / 5), oh });
  const rx = 34 * p.k * k.size * (1 - h * 0.6);
  setAttr(k.shadow, 'cx', f1(p.X));
  setAttr(k.shadow, 'cy', f1(p.Y + 1));
  setAttr(k.shadow, 'rx', f1(rx));
  setAttr(k.shadow, 'ry', f1(rx * 0.26));
  // The trail, in perspective.
  let d = '', pen = false;
  for (const q of k.trail) {
    if (!q) { pen = false; continue; }
    const pp = project(q.x, q.z);
    d += `${pen ? 'L' : 'M'}${f1(pp.X)} ${f1(pp.Y)}`;
    pen = true;
  }
  setAttr(k.trailNode, 'd', d || 'M0 0');
}

// The nearer skater is drawn in front.
function sortActors() {
  if (!me || !pal) return;
  const front = me.z < pal.z ? me : pal;
  if (els.actors.lastChild !== front.fig.root) els.actors.appendChild(front.fig.root);
}

// --- the camera: the whole pond where it fits, else following the skater ---------------------------------------
function layout() {
  const W = SCENE.x1 - SCENE.x0;
  // On a short screen (a phone on its side), less sky and a closer look.
  let s = view.h / (view.h < 560 ? 600 : SCENE.h);
  if (view.w / s > W - 200) s = view.w / (W - 200);
  cam.s = s;
  cam.visW = view.w / s;
  cam.visH = view.h / s;
  cam.top = clamp(560 - cam.visH / 2, 0, Math.max(0, SCENE.h - cam.visH));
  for (const svg of [els.back, els.live, els.front]) {
    svg.style.width = `${(W * s).toFixed(1)}px`;
    svg.style.height = `${(SCENE.h * s).toFixed(1)}px`;
  }
  const dpr = Math.min(2, devicePixelRatio || 1);
  els.snow.width = Math.round(view.w * dpr);
  els.snow.height = Math.round(view.h * dpr);
  snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!flakes.length) for (let i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2, v: 18 + Math.random() * 30, ph: Math.random() * 6 });
  cam.x = clamp((me?.x != null ? project(me.x, me.z).X : CAM.cx) - cam.visW / 2, ...camRange());
  placeCam(0);
}

function camRange() {
  if (cam.visW >= 1600) { const c = CAM.cx - cam.visW / 2; return [c, c]; }
  return [-160, 1760 - cam.visW];
}

function placeCam(dt) {
  if (me && cam.visW < 1600) {
    const want = clamp(project(me.x, me.z).X - cam.visW / 2, ...camRange());
    cam.x = dt ? cam.x + (want - cam.x) * Math.min(1, dt * 4) : want;
  } else cam.x = clamp(cam.x, ...camRange());
  const tr = `translate(${(-(cam.x - SCENE.x0) * cam.s).toFixed(1)}px, ${(-cam.top * cam.s).toFixed(1)}px)`;
  if (tr !== lastTransform) { lastTransform = tr; els.view.style.transform = tr; }
}

// From a point on screen to the spot on the ice under it (kept on the ice).
function screenToIce(cx, cy) {
  const p = ground(cam.x + cx / cam.s, cam.top + cy / cam.s);
  const e = edge(p.x, p.z, SKATER_R);
  if (e > 1) { const sc = 1 / Math.sqrt(e); p.x *= sc; p.z *= sc; }
  return p;
}
const fingerTarget = () => screenToIce(finger.x, finger.y);

// --- input --------------------------------------------------------------------------------------------------------
const KEYMAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };

function onKey(e) {
  if (!open || e.target.closest?.('dialog')) return;
  const down = e.type === 'keydown';
  if (e.key === 'Escape') { if (down) exit(); e.preventDefault(); return; }
  const dir = KEYMAP[e.code] || KEYMAP[e.key];
  if (dir) {
    if (!down || mode === 'run' || !e.target.closest?.('button')) { keys[dir] = down; e.preventDefault(); }
    return;
  }
  if (e.code === 'Space' || e.key === ' ') {
    if (mode !== 'run' && e.target.closest?.('button')) return;   // the button takes it
    e.preventDefault();
    if (down && !e.repeat) press();
  }
}

function onDown(e) {
  if (!open || e.target.closest('button, .rk-card') || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  if (finger && finger.id !== e.pointerId) {
    // Another finger while one steers: a tap with it jumps (or tricks).
    extraTaps.set(e.pointerId, { t0: performance.now(), x: e.clientX, y: e.clientY });
    return;
  }
  finger = { id: e.pointerId, sx: e.clientX, sy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), steer: false };
  try { root.setPointerCapture(e.pointerId); } catch {}
}

function onMove(e) {
  if (!finger || e.pointerId !== finger.id) return;
  finger.x = e.clientX; finger.y = e.clientY;
  if (!finger.steer && Math.hypot(finger.x - finger.sx, finger.y - finger.sy) > TAP_PX) finger.steer = true;
}

function onUp(e) {
  const x = extraTaps.get(e.pointerId);
  if (x) {
    extraTaps.delete(e.pointerId);
    if (e.type === 'pointerup' && performance.now() - x.t0 < TAP_MS && Math.hypot(e.clientX - x.x, e.clientY - x.y) < TAP_PX) press();
    return;
  }
  if (!finger || e.pointerId !== finger.id) return;
  const f = finger;
  finger = null;
  if (e.type === 'pointerup' && !f.steer && performance.now() - f.t0 < TAP_MS && Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < TAP_PX) press();
}

// --- effects: puffs of snow, sparkles and points ---------------------------------------------------------------------
function puff(X, Y, n, k) {
  for (let i = 0; i < n && fx.length < 120; i++) {
    const node = el('circle', { r: f1((2 + Math.random() * 3) * k * 1.6), fill: '#f4f8ff' }, els.fx);
    const a = Math.PI * (1 + Math.random()), sp = (30 + Math.random() * 60) * k * 1.4;
    fx.push({ node, x: X + (Math.random() - 0.5) * 20 * k, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, g: 120 * k, life: 0.6 + Math.random() * 0.3, max: 0.9 });
  }
}

function sparkle(X, Y, k) {
  for (let i = 0; i < 10 && fx.length < 120; i++) {
    const s = (3 + Math.random() * 3) * k * 1.5;
    const node = el('path', { d: `M0 ${f1(-s)}L${f1(s * 0.25)} 0L0 ${f1(s)}L${f1(-s * 0.25)} 0ZM${f1(-s)} 0L0 ${f1(s * 0.25)}L${f1(s)} 0L0 ${f1(-s * 0.25)}Z`, fill: '#ffe08a' }, els.fx);
    const a = Math.random() * Math.PI * 2, sp = (40 + Math.random() * 80) * k;
    fx.push({ node, x: X, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: 0.7, max: 0.7 });
  }
}

function floatText(text, X, Y) {
  const node = el('text', { 'text-anchor': 'middle', 'font-family': 'Georgia, serif', 'font-weight': 'bold', 'font-size': 30, fill: '#ffe08a', stroke: '#5a2a10', 'stroke-width': 4, 'paint-order': 'stroke' }, els.fx);
  node.textContent = text;
  fx.push({ node, x: X, y: Y, vx: 0, vy: -50, g: 0, life: 1.1, max: 1.1, text: true });
}

function stepFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const p = fx[i];
    p.life -= dt;
    if (p.life <= 0) { p.node.remove(); fx.splice(i, 1); continue; }
    p.vy += p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    setAttr(p.node, 'transform', `translate(${f1(p.x)} ${f1(p.y)})`);
    setAttr(p.node, 'opacity', Math.min(1, (p.life / p.max) * (p.text ? 2 : 1.4)).toFixed(2));
  }
}

function stepSnow(dt) {
  if (!snowCtx) return;
  const w = view.w, h = view.h;
  snowCtx.clearRect(0, 0, w, h);
  if (reducedMotion || still) return;
  snowCtx.fillStyle = 'rgba(246, 249, 255, 0.85)';
  snowCtx.beginPath();
  for (const f of flakes) {
    f.y += (f.v * dt) / h;
    f.ph += dt;
    if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
    const x = f.x * w + Math.sin(f.ph * 0.8) * 12, y = f.y * h;
    snowCtx.moveTo(x + f.r, y);
    snowCtx.arc(x, y, f.r, 0, Math.PI * 2);
  }
  snowCtx.fill();
}

// --- the score bar ----------------------------------------------------------------------------------------------------
function text(node, key, value) {
  if (hudCache[key] === value) return;
  hudCache[key] = value;
  node.textContent = value;
}

function syncHud(force = false) {
  if (!els.hud) return;
  if (force) for (const k in hudCache) delete hudCache[k];
  const left = run ? Math.ceil(run.left) : RUN;
  text(els.time, 'time', `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  text(els.score, 'score', String(run?.score ?? 0));
  text(els.mult, 'mult', `×${run?.mult ?? 1}`);
  text(els.best, 'best', String(store.skateBest));
  const low = !!run && mode === 'run' && run.left <= 10;
  if (hudCache.low !== low) { hudCache.low = low; els.hud.classList.toggle('low', low); }
  const hot = (run?.mult ?? 1) > 1;
  if (hudCache.hot !== hot) { hudCache.hot = hot; els.mult.classList.toggle('hot', hot); }
}

// --- day and night, as outdoors -------------------------------------------------------------------------------------------
function applySky() {
  if (!els.dayRect) return;
  const st = refreshSky(clockNow());
  const L = st.L, tw = st.twilight;
  lastMinute = Math.floor(clockNow().getTime() / 60000);
  setAttr(els.dayRect, 'opacity', L.toFixed(3));
  setAttr(els.duskRect, 'opacity', (tw * 0.85).toFixed(3));
  setAttr(els.stars, 'opacity', Math.max(0, 1 - L * 1.7).toFixed(3));
  setAttr(els.stars, 'display', L > 0.6 ? 'none' : 'inline');
  const arc = p => { const q = clamp(p, -0.1, 1.1); return { x: 120 + 1360 * q, y: 236 - 170 * Math.sin(Math.PI * q) }; };
  if (st.sun.up) {
    const p = arc(st.sun.p), alt = Math.max(0, Math.sin(Math.PI * clamp(st.sun.p, 0, 1)));
    setAttr(els.sun, 'display', 'inline');
    setAttr(els.sun, 'transform', `translate(${f1(p.x)} ${f1(p.y)})`);
    setAttr(els.sunDisc, 'fill', alt < 0.3 ? '#ffb85a' : '#ffe9a0');
  } else setAttr(els.sun, 'display', 'none');
  const m = arc(st.moon.p);
  setAttr(els.moon, 'display', st.moon.up ? 'inline' : 'none');
  setAttr(els.moon, 'transform', `translate(${f1(m.x)} ${f1(m.y)})`);
  setAttr(els.halo, 'display', L < 0.5 ? 'inline' : 'none');
  setAttr(els.moonIce, 'display', st.moon.up && L < 0.4 ? 'inline' : 'none');
  setAttr(els.moonIce, 'cx', f1(CAM.cx + (m.x - CAM.cx) * 0.6));
  const filter = L < 0.01 && tw < 0.05 ? '' : `brightness(${(1 + 0.24 * L).toFixed(3)}) saturate(${(1 - 0.1 * L).toFixed(3)}) sepia(${(0.2 * tw).toFixed(3)})`;
  if (els.view.style.filter !== filter) els.view.style.filter = filter;
}

// --- for the driver ------------------------------------------------------------------------------------------------------
export const skateApi = {
  start, exit, pick, press, keys, RUN, ICE, TRICKS, MULTS, AIR, project,
  get open() { return open; }, get busy() { return busy; }, get mode() { return mode; },
  get me() { return me; }, get pal() { return pal; }, get run() { return run; }, get cam() { return cam; },
  // A trick of a given kind at once (for screenshots): jump, then trick.
  trick(kind) { if (!me || me.air || me.state !== 'skate') return false; jump(me, true); trick(me, kind); return true; },
  // Holds the other skater still where they are (on) or lets them go on (off).
  holdPal(on = true) { if (pal) pal.hold = on; },
  // Ends the run now.
  endRun() { if (run) run.left = 0; },
  // Where the player is on screen (client pixels), and a point on the ice there.
  toClient(x, z) { const p = project(x, z); return { x: (p.X - cam.x) * cam.s, y: (p.Y - cam.top) * cam.s }; },
  viewOf,
};
