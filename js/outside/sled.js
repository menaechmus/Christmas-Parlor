// Sledding: a race down a run in a scene of its own, seen from just behind
// the sled. Steer through the slalom gates (each one missed adds 3 seconds),
// round the rocks, logs, hay bales and snowmen (a crash costs time while you
// pick yourself up), over the ramps (one jumps a frozen creek), and grab the
// presents (each takes half a second off). Animals cross the run now and
// then: a bump only startles them, and they bound away while you spin out.
// Two runs, each with its own best time; you ride the child's red sled
// (sharp turns) or the long toboggan (faster, but it swings wide). Steer with
// the keys, a finger, or by tilting the phone (core/tilt.js).
//
// How it is drawn: the run is laid out in metres (z down the hill, x across)
// and seen through a camera that follows the sled. The sky, mountains and
// valley are one SVG, drawn once and slid sideways as the camera turns. The
// snow, the run and everything on it are drawn each frame on two canvases
// from bitmaps made once from the art in sledart.js: what is farther than
// the sled on the one behind it, what is nearer on the one in front. The
// sled and its rider (the skaters' turntable figure, seen from behind) are
// SVG between the two.

import { el, g, f1, setAttr, clamp, makeRng, smoothPath, mix } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, after, reducedMotion, still } from '../core/loop.js';
import { view } from '../core/camera.js';
import { play, setMuted, loop as soundLoop, RUNNER } from '../core/sound.js';
import { store, save } from '../core/store.js';
import { closeCloseup, ICONS, syncButtons } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { clockNow, onTimeChange } from '../core/clock.js';
import { listen, unlisten, canTilt, tiltReady, askTilt, setLevel, tiltAngle } from '../core/tilt.js';
import { refreshSky } from '../core/daylight.js';
import { yardAction } from './outside.js';
import { stopThrowing } from './snowballs.js';
import { pineMarkup } from './world.js';
import { makeFigure, POSES, mixPose, wobblePose } from './skater.js';
import { COURSES, buildCourse, GIFT_R } from './sledcourse.js';
import * as A from './sledart.js';

// --- tunables ---------------------------------------------------------------------------------------------
const COUNT = 3;                       // the count before the start: 3, 2, 1, Go!
export const RIDERS = {
  // vmax: top speed (m/s); turn: how fast the heading changes (radians/s); grip: how fast the sled
  // goes the way it points (low: it slides wide); seat: where the rider sits; size: the rider's size.
  sled: { name: 'Red sled', blurb: 'Turns sharply', vmax: 17, turn: 1.85, grip: 9, seatZ: -0.06, deckY: 0.11, size: 0.8 },
  toboggan: { name: 'Toboggan', blurb: 'Faster, swings wide', vmax: 20, turn: 1.2, grip: 3.2, seatZ: -0.42, deckY: 0.07, size: 0.9 },
};
const ROLL = 0.12;                     // the runners' friction (m/s²)
const DEEP = 5.5, DEEP_DRAG = 0.05;    // off the groomed run, in deep snow
const DEEP_CRAWL = 3.5;                // ...which slows you only down to this crawl (m/s), so you can steer back
const BRAKE = 7;                       // dragging your heels (m/s²)
const PUSH = 4.5;                      // the push off at Go (m/s)
const RETURN = 0.9;                    // with no steering, the heading eases back down the hill (per second)
const MAX_TURN = 1.05;                 // how far across the hill the sled can point (radians)
const SCRUB = 0.9;                     // sliding sideways bleeds speed
const GRAVITY = 9.8, AIR_STEER = 0.3;
const CRASH = 1.7, SPIN = 0.9, RESTART_V = 3, SAFE = 1.1;   // seconds down, seconds spun out, speed after, seconds safe after
const SLED_R = 0.35;                   // the sled's reach, for bumping into things
export const MISS = 3, GIFT = 0.5;     // seconds added for a missed gate, taken off for a present
const STEER_PX = 90;                   // a finger this far to the side of the sled steers fully
const STEER_EASE = 10;                 // how fast the steering follows the keys
// Steering by tilting the phone: tipped `full` degrees steers fully (lower: more sensitive), under `dead` is
// straight on; `curve` over 1 makes small tilts gentler.
const TILT = { full: 24, dead: 2, curve: 1.2 };
// The view: how far ahead anything is drawn, the fade-in at that distance, the nearest drawn.
const VIEW = 210, FADE = 35, NEAR = 0.6;
// The snow, as it should look on the screen. By day the scene is brightened (applySky), which would turn all of
// this pure white, so tintSnow() allows for that; `lift` is how far it then whitens by day (0: as at night).
const SNOW = {
  lift: 0.25,
  run: '#eef2fb', patch: '#e3e9f7', hollow: '#d3dcf0', light: '#fdfeff',        // the run: its snow, broad patches and shaded edges, hollows, lit rims
  bankIn: ['#fbfcff', '#e4eaf7'], bankOut: ['#c6d1ea', '#b9c7e4'],   // its banks (left, right)
  side: ['#c5d0ec', '#ccd6ef', '#d3dcf1'], sideDay: ['#e3ebfb', '#dae3f6', '#d5def3'],   // the deep snow (far to near), at night and by day
  drift: '#b9c6e4', driftLight: '#e4eaf8',                                     // ...and its drifts
  track: '#a4b3da',
  jump: ['#c0cde9', '#e9effb'], ridge: '#a3b4db', jumpSide: '#9dafd8', jumpLine: '#8698c8', jumpShade: '#a9b8dc', paint: '#3f7fd6',   // the jump: foot to lip, its ridges, sides, shadow and painted lines
};
// The marks on the run: a row of them every `row` metres, none lower than `min` on the screen (so none far off).
const MARKS = { row: 1.3, min: 1.6 };
// Sounds: the runners' hiss (level and pitch rise with speed), deep snow, landings.
const HISS = { gain: RUNNER.gain, low: 900, high: 2600, deep: 0.5 };
const CRUNCH_GAIN = 0.35, LAND_GAIN = 0.7;
// Snow thrown up in a hard turn: only this fast (m/s) and this hard over (0..1), about `rate` times a
// second, `n` puffs of `size` that last `life` seconds, flung to the outside of the turn.
const SPRAY = { speed: 9, steer: 0.7, rate: 6, n: 2, size: 0.7, life: 0.35 };
// The canvases' sharpness: if a run draws slower than `minFps` (over `window` seconds), they step
// down one of these pixel ratios (never back up during a visit).
const ADAPT = { steps: [2, 1.5, 1.25, 1], minFps: 45, window: 1.5 };

// --- state ------------------------------------------------------------------------------------------------
let root = null, els = {};
let open = false, busy = false;
let mode = 'closed';                   // closed | pick | count | run | finish | over
let courseKey = store.sledCourse, riderKey = store.sledRider;
let C = null, me = null, run = null, rider = null;
let countT = 0, lastCount = -1, hintT = 0;
const keys = { left: false, right: false, down: false };
let finger = null;
let tiltRun = false;                   // this run is steered by tilting the phone
let asking = null, steerNote = '';     // waiting for the player to allow the sensor; why tilt isn't on
let awake = null;                      // keeps the screen on while there is nothing to touch
const fx = [], flakes = [], puffs = [];
const cam = { f: 800, H: 3.4, HOR: 270, W: 1600, s: 1, dpr: 1, back: 7.5, x: 0, y: 3.4, z: -7.5, phi: 0, sp: 0, cp: 1 };
let ctxFar = null, ctxNear = null, snowGrad = null;
let lastMinute = -1, night = 1, skyT = '', dayL = 0;
let snow = null;                       // SNOW's colours, ready to draw with now
let hiss = null;
const hudCache = {};
let drawn = [];                        // what was drawn last frame, in order (for the driver)
let dprCap = 2;                        // the sharpest the canvases may be this visit
const frames = { t0: 0, n: 0, last: 0 };

export function init() {
  yardAction('sled', () => start());
  syncButton();
  onFrame(update, 46, { every: 'frame' });
  onTimeChange(() => { if (open) applySky(); });
}

const fmt = (t, dp = 1) => { const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s.toFixed(dp).padStart(dp + 3, '0')}`; };
function syncButton() {
  const b = document.querySelector('#yardbar [data-act="sled"]');
  if (!b) return;
  const bests = ['easy', 'hard'].filter(k => store.sledBest[k]).map(k => `${COURSES[k].name} ${fmt(store.sledBest[k], 2)}`);
  b.title = bests.length ? `Go sledding (best: ${bests.join(' · ')})` : 'Go sledding';
}

// --- bitmaps of the art ---------------------------------------------------------------------------------------
const ART_SPECS = {
  pine0: () => A.pine(800, 11), pine1: () => A.pine(960, 12), pine2: () => A.pine(700, 13),
  pine0L: () => A.pine(800, 11, true), pine1L: () => A.pine(960, 12, true), pine2L: () => A.pine(700, 13, true),
  'bare-oak': () => A.bare(820, 'oak', 21), 'bare-maple': () => A.bare(760, 'maple', 22), 'bare-birch': () => A.bare(720, 'birch', 23),
  'bare-oak-owl': () => A.bare(760, 'oak', 29),
  'shrub-boxwood': () => A.shrub(150, 'boxwood', 31), 'shrub-holly': () => A.shrub(160, 'holly', 32),
  'shrub-dogwood': () => A.shrub(150, 'dogwood', 33), 'shrub-winterberry': () => A.shrub(150, 'winterberry', 34),
  rock0: () => A.rock(41), rock1: () => A.rock(42), rock2: () => A.rock(43),
  snowman0: () => A.snowman(false, 1), snowman1: () => A.snowman(false, 2), snowman2: () => A.snowman(false, 5), cheer: () => A.snowman(true, 4),
  log: () => A.log(), 'pole-red': () => A.pole('red'), 'pole-green': () => A.pole('green'), lantern: () => A.lantern(), fence: () => A.fence(),
  'cardinal-perch': () => A.cardinal('perch'), 'cardinal-up': () => A.cardinal('up'), 'cardinal-down': () => A.cardinal('down'),
  owl0: () => A.owl(false), owl1: () => A.owl(true),
  'hare-sit': () => A.hare('sit'), 'hare-hop': () => A.hare('hop'),
  bigTree: () => A.bigTree(), sleigh: () => A.sleigh(), archPost: () => A.archPost(), bow: () => A.bow(), bell: () => A.bellArt(),
  'banner-START': () => A.banner('START'), 'banner-FINISH': () => A.banner('FINISH'),
  'house-hut': () => A.houseFront('hut'), 'house-gingerbread': () => A.houseFront('gingerbread'), 'house-cabin': () => A.houseFront('cabin'),
};
for (let i = 0; i < 4; i++) {
  ART_SPECS[`reindeer${i}`] = () => A.deer(i, 'reindeer');
  ART_SPECS[`deer${i}`] = () => A.deer(i, 'deer');
  ART_SPECS[`fox${i}`] = () => A.fox(i);
}
const ART = {};
let artReady = null;
const GLOW = {};

function loadArt() {
  if (artReady) return artReady;
  const jobs = Object.entries(ART_SPECS).map(([key, fn]) => rasterize(fn()).then(a => { ART[key] = a; }).catch(e => console.error('sled art', key, e)));
  artReady = Promise.all(jobs).then(() => true);
  return artReady;
}

// Draws a picture's SVG to a bitmap at its own resolution, then halves it a few times (for far away).
function rasterize(spec) {
  const [x0, y0, w, h] = spec.box;
  const px = Math.min(spec.px, 2048 / Math.max(w, h));
  const W = Math.max(2, Math.round(w * px)), H = Math.max(2, Math.round(h * px));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f1(x0)} ${f1(y0)} ${f1(w)} ${f1(h)}" width="${W}" height="${H}">${spec.svg}</svg>`;
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return img.decode().then(() => {
    const mips = [];
    let src = img, sw = W, sh = H, scale = px;
    for (let i = 0; i < 5 && sw >= 4 && sh >= 4; i++) {
      const c = document.createElement('canvas');
      c.width = sw; c.height = sh;
      const cx = c.getContext('2d');
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(src, 0, 0, sw, sh);
      mips.push({ c, px: scale });
      src = c; sw = Math.round(sw / 2); sh = Math.round(sh / 2); scale /= 2;
    }
    return { box: spec.box, mips, glow: spec.glows?.length ? bakeGlows(spec.glows) : null };
  });
}

// All of a picture's lights' glows in one soft bitmap, drawn at night with one image.
function bakeGlows(glows) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, r = 0;
  for (const [gx, gy, gr] of glows) { x0 = Math.min(x0, gx - gr); y0 = Math.min(y0, gy - gr); x1 = Math.max(x1, gx + gr); y1 = Math.max(y1, gy + gr); r = Math.max(r, gr); }
  const w = x1 - x0, h = y1 - y0, px = Math.min(0.35, 512 / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(2, Math.round(w * px)); c.height = Math.max(2, Math.round(h * px));
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'lighter';
  for (const [gx, gy, gr, col] of glows) g.drawImage(glowFor(col), (gx - gr - x0) * px, (gy - gr - y0) * px, gr * 2 * px, gr * 2 * px);
  return { c, box: [x0, y0, w, h], r };
}
// How strongly to draw a glow of radius r (cm) at scale k: big glows close up are toned down.
const glowAlpha = (r, k) => night * 0.8 * Math.min(1, 260 / (2 * r * k));

function glowFor(color) {
  if (GLOW[color]) return GLOW[color];
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color); gr.addColorStop(0.3, color + '88'); gr.addColorStop(1, color + '00');
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  return (GLOW[color] = c);
}

// --- building the scene ------------------------------------------------------------------------------------
function build() {
  root = document.createElement('div');
  root.id = 'sledrun';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Sledding race');
  root.innerHTML = `
    <div class="sl-view">
      <svg class="sl-sky" xmlns="http://www.w3.org/2000/svg" viewBox="-2400 -1500 4800 1560" preserveAspectRatio="none" aria-hidden="true"></svg>
      <canvas class="sl-far" aria-hidden="true"></canvas>
      <svg class="sl-live" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"></svg>
      <canvas class="sl-near" aria-hidden="true"></canvas>
    </div>
    <div class="rk-top">
      <div class="rk-hud" role="status">
        <span class="rk-time"><span class="ico" aria-hidden="true">${ICON.timer}</span><b>0:00.0</b></span>
        <span class="sl-gates" title="Gates"><span class="ico" aria-hidden="true">${ICON.gate}</span><b>0/0</b></span>
        <span class="sl-gifts" title="Presents"><span class="ico" aria-hidden="true">${ICON.gift}</span><b>0</b></span>
        <span class="rk-best"><span class="lbl">Best</span><b>–</b></span>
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
    view: q('.sl-view'), sky: q('.sl-sky'), far: q('.sl-far'), live: q('.sl-live'), near: q('.sl-near'),
    hud: q('.rk-hud'), time: q('.rk-time b'), gates: q('.sl-gates b'), gifts: q('.sl-gifts b'), best: q('.rk-best b'),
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
  drawSky(els.sky);
  const L = els.live;
  els.shadow = el('ellipse', { fill: '#33447a', opacity: 0.28 }, L);
  els.sled = g(L, { class: 'sl-sled' });
  els.rider = g(L, { class: 'sl-rider' });
  els.fx = g(L, { class: 'sl-fx' });
  ctxFar = els.far.getContext('2d');
  ctxNear = els.near.getContext('2d');
  root.addEventListener('pointerdown', onDown);
  root.addEventListener('pointermove', onMove);
  root.addEventListener('pointerup', onUp);
  root.addEventListener('pointercancel', onUp);
  root.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', onKey);
  addEventListener('keyup', onKey);
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; finger = null; });
  addEventListener('resize', () => { if (open) layout(); });
  hiss = soundLoop({ pitch: HISS.low });
}

function syncSound() {
  els.sound.innerHTML = store.muted ? ICONS.muted : ICONS.sound;
  els.sound.title = store.muted ? 'Sound on' : 'Sound off';
  els.sound.setAttribute('aria-label', els.sound.title);
  els.sound.setAttribute('aria-pressed', String(!store.muted));
}

// The sky, the mountains and the valley far below, drawn once. Units: 1000 to a radian of view; y 0 is
// where the snow of the run meets the sky (the run falls away, so the true horizon is higher, at y -70).
function drawSky(svg) {
  const r = makeRng(2026);
  const rr_ = (a, b) => a + r() * (b - a);
  const X0 = -2400, X1 = 2400, W = X1 - X0;
  let out = `<defs>
    <linearGradient id="sl-night" x1="0" y1="-900" x2="0" y2="-50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#070b22"/><stop offset=".55" stop-color="#121a46"/><stop offset=".85" stop-color="#25336a"/><stop offset="1" stop-color="#3d4a7c"/></linearGradient>
    <linearGradient id="sl-day" x1="0" y1="-900" x2="0" y2="-50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3a65a2"/><stop offset=".6" stop-color="#6e98ca"/><stop offset="1" stop-color="#b8cbe4"/></linearGradient>
    <linearGradient id="sl-dusk" x1="0" y1="-420" x2="0" y2="-50" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f29a6e" stop-opacity="0"/><stop offset=".55" stop-color="#f0a07c" stop-opacity=".55"/><stop offset="1" stop-color="#ffd09a" stop-opacity=".9"/></linearGradient>
    <linearGradient id="sl-vale" x1="0" y1="-70" x2="0" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#8e9cc8"/><stop offset="1" stop-color="#b9c4e4"/></linearGradient>
    <radialGradient id="sl-win"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/></radialGradient>
  </defs>`;
  out += `<rect x="${X0}" y="-1500" width="${W}" height="1560" fill="url(#sl-night)"/>
    <rect class="sl-dayrect" x="${X0}" y="-1500" width="${W}" height="1560" fill="url(#sl-day)" opacity="0"/>
    <rect class="sl-duskrect" x="${X0}" y="-420" width="${W}" height="420" fill="url(#sl-dusk)" opacity="0"/>`;
  let dim = '', bright = '';
  for (let i = 0; i < 420; i++) {
    const x = rr_(X0, X1), y = rr_(-1450, -110), rad = r() < 0.12 ? rr_(1.6, 2.4) : rr_(0.6, 1.4);
    const dot = `M${f1(x - rad)} ${f1(y)}a${f1(rad)} ${f1(rad)} 0 1 0 ${f1(2 * rad)} 0a${f1(rad)} ${f1(rad)} 0 1 0 ${f1(-2 * rad)} 0z`;
    if (rad > 1.5) bright += dot; else dim += dot;
  }
  out += `<g class="sl-stars"><path d="${dim}" fill="#cfd8ff" opacity=".75"/><path d="${bright}" fill="#fff8e8"/></g>
    <g class="sl-moon"><circle r="170" fill="url(#w-halo)" class="sl-halo"/><circle r="26" fill="url(#w-moon)"/>
      <g fill="#cfc7a6" opacity=".55"><circle cx="-9" cy="-6" r="6"/><circle cx="8" cy="8" r="4.6"/><circle cx="11" cy="-10" r="3"/><circle cx="-4" cy="13" r="2.5"/></g></g>
    <g class="sl-sun" display="none"><circle r="150" fill="url(#w-sunglow)"/><circle r="34" fill="#fff1b8" opacity=".35"/>
      <circle class="sl-sundisc" r="23" fill="#ffe9a0" stroke="#ffd97a" stroke-width="2"/></g>`;
  // Mountains: a far range, paler, and a nearer one, with snow on their tops.
  const ridge = (base, amp, seed, step) => {
    const rg = makeRng(seed), ph = [rg() * 6, rg() * 6, rg() * 6];
    const pts = [];
    for (let x = X0; x <= X1 + step; x += step) pts.push([x, base - amp * (0.55 + 0.3 * Math.sin(x / 260 + ph[0]) + 0.12 * Math.sin(x / 90 + ph[1]) + 0.05 * Math.sin(x / 31 + ph[2]))]);
    return pts;
  };
  const far = ridge(-66, 200, 31, 36), nr = ridge(-62, 110, 32, 30);
  out += `<path d="${smoothPath(far)}L${X1} 0L${X0} 0Z" fill="#5d6a98"/>
    <path d="${smoothPath(far)}" fill="none" stroke="#c4cdec" stroke-width="5" opacity=".6"/>
    <path d="${smoothPath(nr)}L${X1} 0L${X0} 0Z" fill="#4a5784"/>
    <path d="${smoothPath(nr.map(([x, y]) => [x, y + 3]))}" fill="none" stroke="#a8b4da" stroke-width="3" opacity=".5"/>`;
  // The valley floor below the true horizon, with dark woods and a village with lit windows.
  out += `<rect x="${X0}" y="-72" width="${W}" height="80" fill="url(#sl-vale)"/>`;
  let woods = '';
  for (let i = 0; i < 260; i++) {
    const x = rr_(X0, X1), y = rr_(-66, -10), h = 6 + (y + 70) * 0.25 + rr_(0, 4);
    woods += `M${f1(x)} ${f1(y - h)}l${f1(h * 0.3)} ${f1(h)}h${f1(-h * 0.6)}z`;
  }
  out += `<path d="${woods}" fill="#2f4058" opacity=".85"/>`;
  let houses = '', wins = '';
  for (let i = 0; i < 16; i++) {
    const x = rr_(-520, 520), y = rr_(-44, -22), s = 0.6 + (y + 70) * 0.012;
    houses += `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s.toFixed(2)})"><rect x="-9" y="-10" width="18" height="10" fill="#6a5a62"/><path d="M-11 -10L0 -19L11 -10Z" fill="#e6ecf8"/><rect x="-5" y="-7" width="3.4" height="3.4" fill="#ffd27a"/><rect x="2" y="-7" width="3.4" height="3.4" fill="#ffd27a"/></g>`;
    wins += `<circle cx="${f1(x)}" cy="${f1(y - 4 * s)}" r="${f1(14 * s)}" fill="url(#sl-win)"/>`;
  }
  houses += `<g transform="translate(40 -40)"><rect x="-6" y="-16" width="12" height="16" fill="#76666e"/><path d="M-6 -16L0 -38L6 -16Z" fill="#e6ecf8"/><rect x="-2" y="-12" width="4" height="5" fill="#ffd27a"/></g>`;
  out += houses + `<g class="sl-glowing">${wins}</g>`;
  // The run's own snow rises to y 0: a soft lip of drifts and the tops of pines peeping over it.
  const lip = [];
  for (let x = X0; x <= X1 + 40; x += 40) lip.push([x, -3 + Math.sin(x / 110) * 2 + Math.sin(x / 37)]);
  out += `<path d="${smoothPath(lip)}L${X1} 60L${X0} 60Z" fill="#c9d3ee"/>`;
  for (let i = 0; i < 40; i++) {
    const x = rr_(X0, X1), h = rr_(10, 22);
    out += pineMarkup(x, 4, h, { body: '#2a3e4c', shade: '#203240', snow: '#d4ddf2', tiers: 3, trunk: '#2a3e4c' });
  }
  svg.innerHTML = out;
  els.dayRect = svg.querySelector('.sl-dayrect');
  els.duskRect = svg.querySelector('.sl-duskrect');
  els.stars = svg.querySelector('.sl-stars');
  els.moon = svg.querySelector('.sl-moon');
  els.halo = svg.querySelector('.sl-halo');
  els.sun = svg.querySelector('.sl-sun');
  els.sunDisc = svg.querySelector('.sl-sundisc');
  els.glowing = svg.querySelector('.sl-glowing');
}

// --- opening and leaving ---------------------------------------------------------------------------------------
const $ = id => document.getElementById(id);
const otherScene = () => ['game', 'skating', 'recital'].some(c => document.body.classList.contains(c));

export function start() {
  if (open || busy || S.mode !== 'outside' || otherScene()) return false;
  closeCloseup();
  stopThrowing();
  if (!root) build();
  loadArt();
  listen();
  asking = null;
  steerNote = '';
  dprCap = ADAPT.steps[0];
  busy = true;
  $('fade').classList.add('on');
  after(0.4, () => {
    open = true;
    root.hidden = false;
    els.fade.classList.remove('on');
    document.body.classList.add('sledding');
    S.scene = 'sledding';
    $('fade').classList.remove('on');
    syncSound();
    setCourse(courseKey, riderKey);
    layout();
    applySky();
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
  hiss?.stop();
  unlisten();
  stayAwake(false);
  tiltRun = false;
  after(0.4, () => {
    open = false;
    root.hidden = true;
    document.body.classList.remove('sledding');
    S.scene = null;
    for (const k in keys) keys[k] = false;
    finger = null;
    run = null;
    for (const p of fx.splice(0)) p.node.remove();
    puffs.length = 0;
    after(0.05, () => { $('fade').classList.remove('on'); busy = false; });
    play('swoosh', { gain: 0.35 });
  });
  return true;
}

// A fresh run: the course rebuilt (presents back, animals waiting), the sled at the start line.
function setCourse(ck, rk) {
  courseKey = ck in COURSES ? ck : 'easy';
  riderKey = rk in RIDERS ? rk : 'sled';
  rider = RIDERS[riderKey];
  C = buildCourse(courseKey);
  me = {
    x: C.cx(-1.4), z: -1.4, y: 0, vy: 0, air: false, psi: 0, th: 0, v: 0, steer: 0, pitch: 0,
    state: 'ride', st: 0, safe: 0, deep: false, ice: false, lean: 0, spinA: 0, trail: [], trailT: 0, crunchT: 0, rampOn: null,
    rx: 0, rz: 0, ry: 0,
  };
  run = null;
  for (const p of fx.splice(0)) p.node.remove();
  puffs.length = 0;
  buildRider();
  placeCam(0, true);
}

const LOOKS = {
  sled: { coat: '#2f5fa8', coatDark: '#1f3f78', trim: '#f4efe2', tights: '#2a2a34', boots: '#2a2a30', skin: '#f3cfa8',
    hat: 'bobble', hatColor: '#c1272d', hatBand: '#fbf6ea', scarf: ['#2f8a4a', '#2f8a4a'], hair: '#6a3a1e', blades: false },
  toboggan: { coat: '#2f7a46', coatDark: '#1f5a32', trim: '#e8c46a', tights: '#2a2a34', boots: '#3a2a20', skin: '#e9b88e',
    hat: 'bobble', hatColor: '#f4efe2', hatBand: '#c1272d', scarf: ['#c1272d', '#f4efe2'], hair: '#4a2a18', blades: false },
};
// Riding poses: sitting with legs out in front, hands on the steering bar (sled) or the side ropes (toboggan).
const sym = ({ drop = 0, pitch = 0, knee, ankle, dir, elbow, hand }) => {
  const n = ([x, y, z]) => [-x, y, z];
  return { drop, pitch, legs: [[knee, ankle, dir], [n(knee), n(ankle), n(dir)]], arms: [[elbow, hand], [n(elbow), n(hand)]] };
};
const RIDE = {
  sled: sym({ drop: 66, pitch: -0.06, knee: [12, 26, 34], ankle: [14, 14, 62], dir: [0, 0.6, 0.8], elbow: [26, 100, 8], hand: [22, 82, 30] }),
  toboggan: sym({ drop: 66, pitch: -0.1, knee: [12, 24, 36], ankle: [14, 12, 64], dir: [0, 0.6, 0.8], elbow: [30, 98, -2], hand: [32, 74, 6] }),
};
const BACKWARD = sym({ drop: 66, pitch: -0.32, knee: [12, 22, 36], ankle: [16, 10, 66], dir: [0, 0.55, 0.83], elbow: [28, 104, -18], hand: [30, 74, -26] });
const CHEER = { ...sym({ drop: 66, pitch: -0.08, knee: [12, 26, 34], ankle: [14, 14, 62], dir: [0, 0.6, 0.8], elbow: [0, 0, 0], hand: [0, 0, 0] }), arms: POSES.star.arms };

function buildRider() {
  els.sled.innerHTML = '';
  els.rider.innerHTML = '';
  const P = {};
  const path = (attrs) => el('path', attrs, els.sled);
  if (riderKey === 'sled') {
    P.runners = path({ fill: 'none', stroke: '#5a6070', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    P.struts = path({ fill: 'none', stroke: '#5a6070' });
    P.back = path({ fill: '#8a1a1e' });
    P.side = path({ fill: '#a01c22' });
    P.top = path({ fill: '#c1272d', stroke: '#8a1a1e', 'stroke-linejoin': 'round' });
    P.boards = path({ fill: 'none', stroke: '#a51c26' });
    P.rope = path({ fill: 'none', stroke: '#c9a06a', 'stroke-linecap': 'round' });
    P.bar = path({ fill: 'none', stroke: '#7a4a24', 'stroke-linecap': 'round' });
  } else {
    P.curl = path({ fill: '#c08850', stroke: '#7a4a24', 'stroke-linejoin': 'round' });
    P.curlLines = path({ fill: 'none', stroke: '#8a5a30' });
    P.back = path({ fill: '#7a4a24' });
    P.side = path({ fill: '#8a5a30' });
    P.top = path({ fill: '#b07a44', stroke: '#7a4a24', 'stroke-linejoin': 'round' });
    P.boards = path({ fill: 'none', stroke: '#7a4a24' });
    P.rails = path({ fill: 'none', stroke: '#6a4a2a', 'stroke-linecap': 'round' });
    P.bar = path({ fill: 'none', stroke: '#6a3a1a', 'stroke-linecap': 'round' });
  }
  me.parts = P;
  me.fig = makeFigure(els.rider, LOOKS[riderKey]);
}

// --- the cards: which run and who rides, and the results ---------------------------------------------------------
function card(title, body) {
  const c = els.card;
  c.innerHTML = `<div class="rk-card-head"><h2>${title}</h2><button type="button" class="panel-close" aria-label="Close" title="Close">${ICONS.close}</button></div><div class="rk-card-body"></div>`;
  c.querySelector('.panel-close').addEventListener('click', () => { play('click'); exit(); });
  body(c.querySelector('.rk-card-body'));
  c.hidden = false;
}

// A little map of a run: its line from the start (left) to the finish (right), the gates, the creek.
function miniMap(key) {
  const D = COURSES[key], c = buildCourseCached(key);
  const sx = 150 / (D.finish + 20), sy = 1.1;
  const pts = [];
  for (let z = 0; z <= D.finish; z += 10) pts.push([6 + z * sx, 40 + c.cx(z) * sy]);
  let out = `<svg viewBox="0 0 162 80" aria-hidden="true" focusable="false"><rect width="162" height="80" rx="10" fill="#cdd6ee"/>
    <path d="${smoothPath(pts)}" fill="none" stroke="#f6f8fe" stroke-width="${f1(c.w(100) * sy)}" stroke-linecap="round"/>
    <path d="${smoothPath(pts)}" fill="none" stroke="#aab6d8" stroke-width="1" stroke-dasharray="3 3"/>`;
  if (D.creek) out += `<path d="M${f1(6 + D.creek[0] * sx)} 6V74" stroke="#7f98cc" stroke-width="3"/>`;
  D.gates.forEach(([z, off], i) => { out += `<circle cx="${f1(6 + z * sx)}" cy="${f1(40 + (c.cx(z) + off) * sy)}" r="2.2" fill="${i % 2 ? '#2f8a4a' : '#c1272d'}"/>`; });
  const fx_ = 6 + D.finish * sx, fy = 40 + c.cx(D.finish) * sy;
  out += `<path d="M${f1(fx_)} ${f1(fy + 6)}V${f1(fy - 14)}" stroke="#3a2a20" stroke-width="1.6"/><path d="M${f1(fx_)} ${f1(fy - 14)}h8v5h-8z" fill="#1e1e24"/><path d="M${f1(fx_)} ${f1(fy - 14)}h4v2.5h-4zM${f1(fx_ + 4)} ${f1(fy - 11.5)}h4v2.5h-4z" fill="#fff"/>`;
  return out + '</svg>';
}
const courseCache = {};
const buildCourseCached = key => (courseCache[key] ||= buildCourse(key));

// The rider on their sled, for the card: the figure three-quarters from behind.
function portrait(key) {
  const wrap = document.createElement('span');
  wrap.className = 'sl-portrait';
  const a = Math.PI - 0.55, c = Math.cos(a), s = Math.sin(a);
  const P = (x, y, z) => [(x * c + z * s) * 100, -y * 100 + (z * c - x * s) * 12];
  wrap.innerHTML = `<svg viewBox="-120 -150 240 170" aria-hidden="true" focusable="false"><ellipse cx="0" cy="8" rx="100" ry="10" fill="#8e9ac0" opacity=".4"/><g class="sl"></g><g class="fig"></g></svg>`;
  const R = RIDERS[key];
  const sledG = wrap.querySelector('.sl');
  const parts = sledPaths(key, P, 100, -1);
  sledG.innerHTML = parts.map(([d, attrs]) => `<path d="${d}" ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  const f = makeFigure(wrap.querySelector('.fig'), LOOKS[key]);
  const seat = P(0, R.deckY - 0.14 * R.size, R.seatZ);
  f.update({ th: a, exact: true, pose: RIDE[key], X: seat[0], Y: seat[1], k: R.size, wind: 0.6 });
  return wrap;
}

const coarse = () => matchMedia('(pointer: coarse)').matches;
const HOW_TOUCH = 'Hold a finger left or right of the sled to steer · hold below it to brake';
const HOW_KEYS = 'A and D (or ← →) to steer · S (or ↓) to brake';
const HOW_TILT = 'Tip the phone left or right to steer · press anywhere to brake';
const NO_TILT = {
  denied: 'The phone didn’t allow its motion sensor to be used, so steer with a finger',
  none: 'The phone’s motion sensor isn’t answering, so steer with a finger',
};

function showPicker() {
  mode = 'pick';
  hiss?.set(0);
  setHint('');
  call('');
  card('Go sledding', box => {
    box.classList.add('sl-pick');
    box.insertAdjacentHTML('beforeend', '<h3 class="sl-sub">Which run?</h3>');
    const runs = document.createElement('div');
    runs.className = 'sl-tiles';
    for (const key of ['easy', 'hard']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sl-tile sl-run';
      b.dataset.course = key;
      b.setAttribute('aria-pressed', String(key === courseKey));
      const best = store.sledBest[key];
      b.innerHTML = `${miniMap(key)}<span class="lbl">${COURSES[key].name}</span><span class="sub">${COURSES[key].blurb}</span><span class="sub best">${best ? `Best ${fmt(best, 2)}` : 'No time yet'}</span>`;
      b.addEventListener('click', () => { play('click'); courseKey = key; syncTiles(); });
      runs.appendChild(b);
    }
    box.appendChild(runs);
    box.insertAdjacentHTML('beforeend', '<h3 class="sl-sub">Who rides?</h3>');
    const riders = document.createElement('div');
    riders.className = 'sl-tiles';
    for (const key of ['sled', 'toboggan']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sl-tile sl-who';
      b.dataset.who = key;
      b.setAttribute('aria-pressed', String(key === riderKey));
      b.appendChild(portrait(key));
      b.insertAdjacentHTML('beforeend', `<span class="lbl">${RIDERS[key].name}</span><span class="sub">${RIDERS[key].blurb}</span>`);
      b.addEventListener('click', () => { play('click'); riderKey = key; syncTiles(); });
      riders.appendChild(b);
    }
    box.appendChild(riders);
    const tools = document.createElement('div');
    tools.className = 'tools sl-go';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'tool with-icon sl-start';
    go.innerHTML = `<span class="ico" aria-hidden="true">${ICON.sled}</span><span class="lbl">Start</span>`;
    go.addEventListener('click', () => { play('click'); launch(); });
    tools.append(steerChoice(), go);
    box.appendChild(tools);
    box.insertAdjacentHTML('beforeend', '<p class="rk-how" role="status"></p>');
    if (!Object.keys(ART).length) {
      go.disabled = true;
      go.querySelector('.lbl').textContent = 'Waxing the runners…';
      loadArt().then(() => { if (go.isConnected) { go.disabled = false; go.querySelector('.lbl').textContent = 'Start'; } });
    }
  });
  syncSteer();
  els.card.querySelector('.sl-start')?.focus();
}

// Steer by finger or by tilting the phone: only shown on a phone that has the sensor.
function steerChoice() {
  const box = document.createElement('div');
  box.className = 'sl-steer';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Steer by');
  box.innerHTML = '<span class="sl-sub" aria-hidden="true">Steer by</span>';
  for (const [key, label] of [['finger', 'Finger'], ['tilt', 'Tilt']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool with-icon';
    b.dataset.steer = key;
    b.innerHTML = `<span class="ico" aria-hidden="true">${ICON[key]}</span><span class="lbl">${label}</span>`;
    b.addEventListener('click', () => {
      play('click');
      if (key === 'tilt') withTilt(() => setSteer('tilt'));
      else { asking = null; setSteer('finger'); }
    });
    box.appendChild(b);
  }
  return box;
}

const byTilt = () => store.sledSteer === 'tilt' && canTilt();

function setSteer(key, note = '') {
  store.sledSteer = key;
  save();
  steerNote = note;
  syncSteer();
}

function syncSteer() {
  const box = els.card.querySelector('.sl-steer');
  if (!box) return;
  box.hidden = !canTilt();
  for (const b of box.querySelectorAll('button')) b.setAttribute('aria-pressed', String((b.dataset.steer === 'tilt') === byTilt()));
  els.card.querySelector('.rk-how').textContent = `${steerNote || (byTilt() ? HOW_TILT : coarse() ? HOW_TOUCH : HOW_KEYS)}. Missing a gate adds ${MISS} s; each present takes ${GIFT} s off.`;
}

// Calls fn once the phone's tilt can be read. An iPhone asks the player first, and only from inside a
// tap, so this must be called straight from one. If it can't be read, back to steering by finger.
function withTilt(fn) {
  if (asking) return;
  if (tiltReady()) { fn(); return; }
  const mine = asking = {};
  askTilt().then(answer => {
    if (asking !== mine) return;      // given up on: Finger tapped, or the race left
    asking = null;
    if (!open || busy || (mode !== 'pick' && mode !== 'over')) return;
    if (answer === 'ok') { fn(); return; }
    if (mode === 'over') { setCourse(courseKey, riderKey); showPicker(); }
    setSteer('finger', NO_TILT[answer]);
  });
}

// Start, or Play again.
function launch() {
  if (byTilt()) withTilt(() => begin());
  else if (!asking) begin();
}

// Keeps the screen from dimming, where the browser can: a run by tilt goes a minute without a touch.
function stayAwake(on) {
  awake?.then(lock => lock?.release()).catch(() => {});
  awake = on && navigator.wakeLock ? navigator.wakeLock.request('screen').catch(() => null) : null;
}

function syncTiles() {
  for (const b of els.card.querySelectorAll('.sl-run')) b.setAttribute('aria-pressed', String(b.dataset.course === courseKey));
  for (const b of els.card.querySelectorAll('.sl-who')) b.setAttribute('aria-pressed', String(b.dataset.who === riderKey));
}

// Off to the start line, and the count.
export function begin(ck = courseKey, rk = riderKey) {
  if (!open || (mode !== 'pick' && mode !== 'over')) return false;
  store.sledCourse = courseKey = ck;
  store.sledRider = riderKey = rk;
  save();
  els.card.hidden = true;
  document.activeElement?.blur?.();
  setCourse(courseKey, riderKey);
  run = { t: 0, gates: 0, missed: 0, gifts: 0, crashes: 0, spins: 0, wandT: 0, endT: 0, final: 0 };
  mode = 'count';
  countT = 0;
  lastCount = 0;
  tiltRun = byTilt();
  if (tiltRun) stayAwake(true);
  call(String(COUNT), 'count');
  play('tick', { gain: 1.4 });
  setHint(tiltRun ? HOW_TILT : coarse() ? HOW_TOUCH : HOW_KEYS);
  syncHud(true);
  return true;
}

function stepCount(dt) {
  countT += dt;
  const n = Math.floor(countT);
  if (n !== lastCount) {
    lastCount = n;
    if (n < COUNT) { call(String(COUNT - n), 'count'); play('tick', { gain: 1.4 }); }
    else {
      call('Go!', 'count');
      play('jingle', { gain: 0.6 });
      mode = 'run';
      me.v = PUSH;
      setLevel();                      // however the phone is held now is straight ahead
    }
  }
}

function finish() {
  mode = 'finish';
  run.endT = 0;
  run.final = Math.max(0, Math.round((run.t + run.missed * MISS - run.gifts * GIFT) * 100) / 100);
  play('sleigh');
  call('Finish!', 'trick');
  setHint('');
}

function results() {
  mode = 'over';
  stayAwake(false);
  hiss?.set(0);
  const R = run, best = store.sledBest[courseKey];
  const isBest = !best || R.final < best;
  if (isBest) {
    store.sledBest[courseKey] = R.final;
    save();
    syncButton();
    play('tada');
  } else play('jingle', { gain: 0.5 });
  card(`${COURSES[courseKey].name}: finished!`, box => {
    box.insertAdjacentHTML('beforeend', `<p class="status result"><b>${fmt(R.final, 2)}</b>${isBest ? ' — a new best!' : `<small> · best ${fmt(store.sledBest[courseKey], 2)}</small>`}</p>
      <div class="tally sl-tally">
        <span>Run ${fmt(R.t, 2)}</span>
        <span>Gates ${R.gates}/${C.gatesList.length}${R.missed ? ` · missed ${R.missed} (+${R.missed * MISS} s)` : ' · none missed'}</span>
        <span>Presents ${R.gifts}${R.gifts ? ` (−${(R.gifts * GIFT).toFixed(1)} s)` : ''}</span>
        ${R.crashes ? `<span>Crashes ×${R.crashes}</span>` : ''}${R.spins ? `<span>Startled animals ×${R.spins}</span>` : ''}
      </div>`);
    const tools = document.createElement('div');
    tools.className = 'tools';
    box.appendChild(tools);
    const btn = (cls, icon, label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `tool with-icon ${cls}`;
      b.innerHTML = `<span class="ico" aria-hidden="true">${icon}</span><span class="lbl">${label}</span>`;
      b.addEventListener('click', () => { play('click'); fn(); });
      tools.appendChild(b);
    };
    btn('sl-again', ICON.again, 'Play again', () => launch());
    btn('sl-change', ICON.gate, 'Change run', () => { setCourse(courseKey, riderKey); showPicker(); });
    btn('sl-done', ICON.sled, 'Done', () => exit());
  });
  els.card.querySelector('.sl-again')?.focus();
}

// --- the big words in the middle, and the hint at the foot -----------------------------------------------------------
function call(text, kind = '') {
  const c = els.call;
  c.textContent = text;
  c.className = 'rk-call';
  if (!text) return;
  void c.offsetWidth;
  c.classList.add('show');
  if (kind) c.classList.add(kind);
}
function setHint(text) {
  els.hint.textContent = text;
  els.hint.classList.toggle('show', !!text);
  hintT = text ? 7 : 0;
}

// --- each frame --------------------------------------------------------------------------------------------------------
function update(t, dt) {
  if (!open || !C) return;
  if (mode === 'pick' && els.card.querySelector('.sl-steer')?.hidden && canTilt()) syncSteer();   // a first reading, come late
  if (mode === 'count') stepCount(dt);
  if (mode === 'run') run.t += dt;
  if (mode === 'finish') { run.endT += dt; if (run.endT > 1.8) results(); }
  if (run && run.wandT < 1 && (mode === 'run' || mode === 'finish')) run.wandT = Math.min(1, run.wandT + dt * 2.2);
  if (hintT > 0 && mode === 'run') { hintT -= dt; if (hintT <= 0) setHint(''); }
  // Physics in small steps, so a long frame (or the driver's big steps) stays steady.
  const n = Math.max(1, Math.ceil(dt / (1 / 60)));
  for (let i = 0; i < n; i++) stepSled(dt / n, t);
  stepCourse(dt);
  placeCam(dt);
  render(t, dt);
  stepFx(dt);
  watchFrames();
  syncHud();
  syncHiss();
  const minute = Math.floor(clockNow().getTime() / 60000);
  if (minute !== lastMinute) applySky();
}

const groundAt = (x, z) => {
  for (const r of C.rampsList) {
    if (Math.abs(x - r.x) < r.w / 2 && z >= r.z && z <= r.z + r.len) return { y: (r.h * (z - r.z)) / r.len, ramp: r };
  }
  return { y: 0, ramp: null };
};

// The steering (-1..1) for the phone's tilt: exactly 0 near straight, so the sled eases back down the hill.
function tiltSteer() {
  const a = tiltAngle(), u = clamp((Math.abs(a) - TILT.dead) / (TILT.full - TILT.dead), 0, 1);
  return Math.sign(a) * u ** TILT.curve;
}

function stepSled(dt, t) {
  const k = me, R = rider;
  const riding = mode === 'run' || mode === 'finish';
  const tan = C.ang(k.z);
  // Steering: keys, or tilting the phone (then a touch anywhere brakes), or a finger to the side of the sled.
  let want = 0, brake = false;
  if (mode === 'run' && k.state === 'ride') {
    want = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    brake = keys.down;
    if (tiltRun && tiltReady()) {
      if (!want) want = tiltSteer();
      if (finger) brake = true;
    } else if (!want && finger) {
      const sx = me.sx ?? view.w / 2, sy = me.sy ?? view.h * 0.74;
      want = clamp((finger.x - sx) / STEER_PX, -1, 1);
      if (Math.abs(want) < 0.12) want = 0;
      if (finger.y > sy + Math.max(50, (view.h - sy) * 0.5)) brake = true;
    }
  }
  if (mode === 'finish') brake = true;
  k.steer = Math.abs(want - k.steer) < 0.002 ? want : k.steer + (want - k.steer) * Math.min(1, dt * STEER_EASE);
  k.brake = brake;
  k.st += dt;
  k.safe = Math.max(0, k.safe - dt);
  if (k.state === 'crash') {
    k.v = Math.max(0, k.v - 14 * dt);
    k.spinA += k.v * dt * 1.6;
    if (k.st >= CRASH) recover();
  } else if (k.state === 'spin') {
    k.v = Math.max(0, k.v - 3 * dt);
    k.spinA = Math.sin((k.st / SPIN) * Math.PI) * 1.4;
    if (k.st >= SPIN) { k.state = 'ride'; k.st = 0; k.spinA = 0; k.psi = k.th; }
  }
  const steering = k.state === 'ride' ? k.steer : 0;
  const ground = groundAt(k.x, k.z);
  k.ice = !k.air && !!C.creekZ && k.z >= C.creekZ[0] && k.z <= C.creekZ[1];
  const off = Math.abs(k.x - C.cx(k.z)) - C.w(k.z) / 2;
  k.deep = !k.air && off > 0.2;
  const grip = R.grip * (k.ice ? 0.15 : 1), turn = R.turn * (k.ice ? 0.35 : 1) * (k.air ? AIR_STEER : 1);
  if (riding && k.state === 'ride') {
    k.psi += steering * turn * dt * (0.4 + 0.6 * Math.min(1, k.v / 6));
    if (Math.abs(steering) < 0.05 && !k.air) k.psi += (tan - k.psi) * Math.min(1, dt * RETURN);
    k.psi = clamp(k.psi, tan - MAX_TURN, tan + MAX_TURN);
  }
  if (!k.air) k.th += (k.psi - k.th) * Math.min(1, grip * dt);
  // Speed: the hill pulls along the way you go; friction, air, deep snow, brakes and sliding slow you.
  if (riding || k.state !== 'ride') {
    let a = 0;
    if (!k.air) {
      if (k.state === 'ride' && riding) a += C.slope * Math.cos(k.th - tan);
      a -= (k.ice ? 0 : ROLL) + (C.slope / (R.vmax * R.vmax)) * k.v * k.v;
      if (k.deep) a -= (DEEP + DEEP_DRAG * k.v * k.v) * clamp((k.v - DEEP_CRAWL) / 1.5, 0, 1);
      if (k.brake) a -= BRAKE;
      a -= Math.abs(k.psi - k.th) * k.v * SCRUB;
      if (ground.ramp) a -= GRAVITY * (ground.ramp.h / ground.ramp.len) * 0.4;
    } else a -= 0.3 * (C.slope / (R.vmax * R.vmax)) * k.v * k.v;
    k.v = Math.max(0, k.v + a * dt);
    if (mode === 'finish') k.v = Math.max(0, k.v - 4 * dt);
  } else if (mode === 'over' || mode === 'pick') k.v = Math.max(0, k.v - 6 * dt);
  const pz = k.z, px = k.x;
  k.x += k.v * Math.sin(k.th) * dt;
  k.z += k.v * Math.cos(k.th) * dt;
  // Up a ramp, off its lip into the air, and down again.
  if (!k.air) {
    const g2 = groundAt(k.x, k.z);
    if (!g2.ramp && k.rampOn && k.y > 0.2) {
      k.air = true;
      k.vy = k.v * (k.rampOn.h / k.rampOn.len) * 1.15 + 1;
      play('swoosh', { gain: 0.5 });
    } else k.y = g2.y;
    k.rampOn = g2.ramp;
    k.pitch = g2.ramp ? Math.atan(g2.ramp.h / g2.ramp.len) : k.pitch * Math.max(0, 1 - dt * 10);
  }
  if (k.air) {
    k.vy -= GRAVITY * dt;
    k.y += k.vy * dt;
    k.pitch = clamp(Math.atan2(k.vy, Math.max(4, k.v)) * 0.7, -0.4, 0.4);
    const gy = groundAt(k.x, k.z).y;
    if (k.y <= gy) {
      const hard = -k.vy;
      k.y = gy; k.air = false; k.vy = 0; k.rampOn = null;
      play('thud', { gain: LAND_GAIN * Math.min(1, hard / 6) });
      if (hard > 4) play('crunch', { gain: CRUNCH_GAIN });
      puffAtSled(14, 1.3);
    }
  }
  // Far out of the run: brought back.
  const cxz = C.cx(k.z), lim = C.w(k.z) / 2 + 36;
  if (Math.abs(k.x - cxz) > lim) { k.x = cxz + Math.sign(k.x - cxz) * lim; k.v *= 0.5; }
  if (k.deep && k.v > 2) {
    k.crunchT -= dt;
    if (k.crunchT <= 0) { k.crunchT = 0.32; play('crunch', { gain: CRUNCH_GAIN * Math.min(1, k.v / 10) }); puffAtSled(4, 0.8); }
  }
  if (riding && k.state === 'ride') {
    checkGates(pz, px);
    checkHits();
    checkGifts();
    if (mode === 'run' && pz < C.finish && k.z >= C.finish) finish();
  }
  // The rider leans into the turn.
  const wantLean = k.state === 'ride' ? k.steer * Math.min(1, k.v / 7) * 14 : 0;
  k.lean = Math.abs(wantLean - k.lean) < 0.01 ? wantLean : k.lean + (wantLean - k.lean) * Math.min(1, dt * 8);
  // Runner tracks behind.
  k.trailT += dt;
  if (k.trailT > 0.05) {
    k.trailT = 0;
    if (!k.air && k.v > 0.5) k.trail.push({ x: k.x, z: k.z, th: k.th });
    else if (k.trail.length && k.trail[k.trail.length - 1]) k.trail.push(null);
    while (k.trail.length > 70) k.trail.shift();
  }
  if (!k.air && k.v > SPRAY.speed && Math.abs(k.steer) > SPRAY.steer && Math.random() < dt * SPRAY.rate) puffAtSled(SPRAY.n, SPRAY.size, { dir: -Math.sign(k.steer), life: SPRAY.life });
}

function checkGates(pz, px) {
  for (const gt of C.gatesList) {
    if (gt.passed != null || pz >= gt.z || me.z < gt.z) continue;
    const t = (gt.z - pz) / (me.z - pz || 1), x = px + (me.x - px) * t;
    const dx = x - gt.x;
    // Clipping a pole: it bends, and the sled loses a little speed.
    for (const [i, p] of gt.poles.entries()) {
      const s = i ? 1 : -1;
      if (Math.abs(x - p.x) < 0.32) { p.bendV += Math.sign(p.x - x || s) * clamp(me.v * 0.25, 1, 4); me.v *= 0.9; play('thud', { gain: 0.35 }); }
    }
    if (Math.abs(dx) < gt.half - 0.05) {
      gt.passed = true;
      run.gates++;
      play('pop', { gain: 0.7 });
      if (gt.n === C.gatesList.length || run.gates % 4 === 0) call(`Gate ${gt.n}/${C.gatesList.length}`, 'trick');
    } else {
      gt.passed = false;
      run.missed++;
      call(`Missed gate +${MISS}s`, 'oops');
      play('wobble', { gain: 0.5 });
    }
    syncHud();
  }
}

function checkHits() {
  if (me.safe > 0) return;
  const S_ = C.solids;
  let lo = 0, hi = S_.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (S_[m].z < me.z - 3) lo = m + 1; else hi = m; }
  for (let i = lo; i < S_.length && S_[i].z < me.z + 3; i++) {
    const s = S_[i];
    if (me.y > s.h) continue;
    const dx = me.x - s.x, dz = me.z - s.z;
    let hit;
    if (s.kind === 'house') hit = Math.abs(dx) < s.half && Math.abs(dz) < s.depth;
    else if (s.half) hit = Math.abs(dx) < s.half + SLED_R * 0.6 && Math.abs(dz) < s.r + SLED_R * 0.6;
    else hit = Math.hypot(dx, dz) < s.r + SLED_R;
    if (!hit) continue;
    if (s.soft) {
      if (s.item.hitT && s.item.hitT > performance.now() - 1500) continue;
      s.item.hitT = performance.now();
      s.item.shake = 1;
      me.v *= 0.6;
      play('crunch', { gain: CRUNCH_GAIN });
      puffAtSled(16, 1.2);
      continue;
    }
    crash(s);
    return;
  }
  // Animals crossing.
  for (const c of C.crossingsList) for (const a of c.animals) bumpAnimal(a);
  for (const w of C.watchersList) if (w.type === 'animal') bumpAnimal(w);
}

const ANIMAL_R = { hare: 0.45, fox: 0.7, deer: 1.0, reindeer: 1.05 };
function bumpAnimal(a) {
  if (a.state !== 'walk' && a.state !== 'sit' && a.state !== 'hop') return;
  if (me.y > 1 || Math.abs(me.z - a.z) > 0.9 || Math.abs(me.x - a.x) > ANIMAL_R[a.kind] + SLED_R) return;
  a.state = 'flee';
  a.speed *= 2.3;
  a.hopT = 0;
  spinOut();
  play(a.kind === 'reindeer' ? 'jingle' : 'swoosh', { gain: 0.6 });
}

function crash() {
  me.state = 'crash';
  me.st = 0;
  me.spinA = 0;
  me.crashDir = me.steer >= 0 ? 1 : -1;
  run.crashes++;
  call('Crash!', 'oops');
  play('thump', { gain: 0.9 });
  play('crunch', { gain: CRUNCH_GAIN });
  puffAtSled(22, 1.6);
}

function spinOut() {
  me.state = 'spin';
  me.st = 0;
  me.v *= 0.5;
  run.spins++;
  call('Whoa!', 'oops');
  play('wobble', { gain: 0.6 });
}

// Back on the sled after a crash: nudged clear of what was hit, towards the middle of the run.
function recover() {
  const k = me;
  k.state = 'ride';
  k.st = 0;
  k.spinA = 0;
  const cx = C.cx(k.z);
  for (let tries = 0; tries < 12; tries++) {
    const blocked = C.solids.some(s => !s.soft && Math.abs(s.z - k.z) < (s.depth || s.r) + 1.2 && Math.abs(s.x - k.x) < (s.half || s.r) + 1);
    if (!blocked) break;
    k.x += Math.sign(cx - k.x || 1) * 0.8;
  }
  k.psi = k.th = C.ang(k.z);
  k.v = RESTART_V;
  k.safe = SAFE;
}

function checkGifts() {
  for (const gf of C.giftsList) {
    if (gf.got || Math.abs(gf.z - me.z) > GIFT_R || Math.abs(gf.x - me.x) > GIFT_R || me.y > 1.2) continue;
    gf.got = true;
    gf.gotT = 0;
    run.gifts++;
    play('sparkle', { gain: 0.7 });
    const p = proj(gf.x, 0.5, gf.z);
    if (p) { sparkle(p[0], p[1], p[2] * 100); floatText(`−${GIFT}s`, p[0], p[1] - 40 * p[2]); }
    syncHud();
  }
}

function puffAtSled(n, size, opts) {
  const p = proj(me.x, me.y, me.z);
  if (p) puff(p[0], p[1], n, p[2] * size * 1.2, opts);
}

// Animals crossing, birds flying off, owls blinking, gates' poles springing back.
function stepCourse(dt) {
  for (const c of C.crossingsList) {
    if (!c.started && mode === 'run') {
      const a0 = c.animals[0];
      const reach = (Math.abs(a0.x - C.cx(a0.z)) / a0.speed) * Math.max(me.v, 6);
      if (c.z - me.z < reach) { c.started = true; for (const a of c.animals) { a.state = 'walk'; a.wait = a.delay; } }
    }
    for (const a of c.animals) stepAnimal(a, dt);
  }
  for (const w of C.watchersList) {
    if (w.type === 'bird') {
      if (w.state === 'perch' && w.z - me.z < 16 && mode !== 'pick') { w.state = 'fly'; w.t = 0; if (w.z - me.z < 15.5) play('chatter', { gain: 0.3 }); }
      if (w.state === 'fly') {
        w.t += dt;
        w.y += (1.6 + w.t * 1.2) * dt;
        w.x += w.dir * (1.2 + w.t) * dt;
        w.flap += dt * 14;
        if (w.t > 4) w.state = 'gone';
      }
    } else if (w.type === 'owl') {
      w.blinkT -= dt;
      if (w.blinkT < -0.18) w.blinkT = 2 + Math.random() * 3;
    } else if (w.type === 'animal') {
      if (w.state === 'sit' && w.z - me.z < 14 && mode === 'run') { w.state = 'hop'; w.hopT = 0; }
      stepAnimal(w, dt);
    }
  }
  for (const gt of C.gatesList) for (const p of gt.poles) {
    if (!p.bend && !p.bendV) continue;
    p.bendV += (-p.bend * 60 - p.bendV * 6) * dt;
    p.bend += p.bendV * dt;
    if (Math.abs(p.bend) < 0.002 && Math.abs(p.bendV) < 0.01) p.bend = p.bendV = 0;
  }
  for (const gf of C.giftsList) if (gf.got && gf.gotT < 1) gf.gotT += dt * 2;
}

function stepAnimal(a, dt) {
  if (a.state === 'wait' || a.state === 'gone' || a.state === 'sit') return;
  if (a.wait > 0) { a.wait -= dt; return; }
  const dir = -a.from;
  const hops = a.kind === 'hare' || a.state === 'flee';
  a.phase += dt * (a.kind === 'fox' ? 9 : a.kind === 'hare' ? 0 : 6) * (a.state === 'flee' ? 1.6 : 1);
  if (hops) {
    a.hopT = (a.hopT || 0) + dt;
    const per = a.kind === 'hare' ? 0.42 : 0.6, u = (a.hopT % per) / per;
    const high = a.kind === 'hare' ? 0.35 : a.state === 'flee' ? 0.9 : 0.5;
    a.y = Math.sin(u * Math.PI) * high;
    a.air = u > 0.08 && u < 0.92;
    if (a.kind === 'hare' && !a.air && a.state !== 'flee') return;
  }
  a.x += dir * a.speed * dt;
  if (a.state === 'flee') a.z += dt * 1.5;
  if (Math.abs(a.x - C.cx(a.z)) > C.w(a.z) / 2 + 16 && Math.sign(a.x - C.cx(a.z)) === dir) a.state = 'gone';
}

// Watches how fast a run is really drawn (wall-clock time between frames, so the driver's quick steps
// never count as slow), and makes the canvases less sharp if it can't keep up.
function watchFrames() {
  const now = performance.now();
  if (mode !== 'run') { frames.t0 = 0; return; }
  if (!frames.t0 || now - frames.last > 250) { frames.t0 = frames.last = now; frames.n = 0; return; }
  frames.n++;
  frames.last = now;
  const span = (now - frames.t0) / 1000;
  if (span < ADAPT.window) return;
  const fps = frames.n / span;
  frames.t0 = now; frames.n = 0;
  if (fps < ADAPT.minFps && cam.dpr > 1) {
    dprCap = ADAPT.steps.find(d => d < cam.dpr - 0.01) ?? 1;
    layout();
  }
}

// --- the camera --------------------------------------------------------------------------------------------------------
function layout() {
  const s = view.h / 900;
  cam.s = s;
  cam.W = view.w / s;
  cam.dpr = Math.min(dprCap, devicePixelRatio || 1);
  const narrow = cam.W < 800;
  cam.back = narrow ? 9 : 7.5;
  const hw = narrow ? 4.6 : 7;
  cam.f = (cam.W / 2) * cam.back / hw;
  cam.H = clamp((0.44 * 900 * cam.back) / cam.f, 3, 6);
  cam.HOR = 0.74 * 900 - (cam.f * cam.H) / cam.back;
  for (const c of [els.far, els.near]) {
    c.width = Math.round(view.w * cam.dpr);
    c.height = Math.round(view.h * cam.dpr);
    c.style.width = `${view.w}px`;
    c.style.height = `${view.h}px`;
  }
  for (const c of [ctxFar, ctxNear]) { c.setTransform(s * cam.dpr, 0, 0, s * cam.dpr, 0, 0); c.imageSmoothingQuality = 'low'; }
  setAttr(els.live, 'viewBox', `0 0 ${f1(cam.W)} 900`);
  els.live.style.width = `${view.w}px`;
  els.live.style.height = `${view.h}px`;
  const sc = cam.f / 1000;
  els.sky.style.width = `${(4800 * sc * s).toFixed(1)}px`;
  els.sky.style.height = `${(1560 * sc * s).toFixed(1)}px`;
  tintSnow();
  if (!flakes.length) for (let i = 0; i < 70; i++) flakes.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2, v: 18 + Math.random() * 30, ph: Math.random() * 6 });
  skyT = '';
  placeCam(0, true);
}

function placeCam(dt, snap = false) {
  if (!C) return;
  const k = me;
  const wantPhi = clamp(C.ang(k.z + 6) * 0.72 + k.th * 0.28, -0.9, 0.9);
  cam.phi = snap || Math.abs(wantPhi - cam.phi) < 1e-4 ? wantPhi : cam.phi + (wantPhi - cam.phi) * Math.min(1, dt * 3);
  cam.sp = Math.sin(cam.phi); cam.cp = Math.cos(cam.phi);
  const tx = k.x - cam.sp * cam.back;
  cam.x = snap || Math.abs(tx - cam.x) < 1e-3 ? tx : cam.x + (tx - cam.x) * Math.min(1, dt * 6);
  cam.z = k.z - cam.cp * cam.back;
  cam.y = cam.H + k.y * 0.5;
  const sc = cam.f / 1000;
  const tr = `translate(${((cam.W / 2 - cam.phi * cam.f - 2400 * sc) * cam.s).toFixed(1)}px, ${((cam.HOR - 1500 * sc) * cam.s).toFixed(1)}px)`;
  if (tr !== skyT) { skyT = tr; els.sky.style.transform = tr; }
}

// A point in the world into camera space: [right, up, ahead].
const toCam = (x, y, z) => { const dx = x - cam.x, dz = z - cam.z; return [dx * cam.cp - dz * cam.sp, y, dx * cam.sp + dz * cam.cp]; };
const scr = c => [cam.W / 2 + (cam.f * c[0]) / c[2], cam.HOR + (cam.f * (cam.y - c[1])) / c[2]];
// A point in the world onto the screen: [X, Y, scale (screen units per metre / 100), ahead], or null if behind.
function proj(x, y, z) {
  const c = toCam(x, y, z);
  if (c[2] < NEAR) return null;
  return [cam.W / 2 + (cam.f * c[0]) / c[2], cam.HOR + (cam.f * (cam.y - y)) / c[2], cam.f / c[2] / 100, c[2]];
}
// A polygon in camera space cut at the near plane.
function clipNear(pts) {
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ina = a[2] >= NEAR, inb = b[2] >= NEAR;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); }
  }
  return out;
}
// Adds a polygon in the world to the path; false if it is all behind us.
function trace(ctx, pts) {
  const c = clipNear(pts.map(p => toCam(p[0], p[1], p[2])));
  if (c.length < 3) return false;
  c.forEach((q, i) => { const s = scr(q); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
  ctx.closePath();
  return true;
}
function poly(ctx, pts, fill, stroke, lw) {
  ctx.beginPath();
  if (!trace(ctx, pts)) return false;
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
  return true;
}
function line(ctx, pts, stroke, lw) {
  ctx.beginPath();
  let pen = false;
  for (const p of pts) {
    if (!p) { pen = false; continue; }
    const c = toCam(p[0], p[1], p[2]);
    if (c[2] < NEAR) { pen = false; continue; }
    const s = scr(c);
    if (pen) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]);
    pen = true;
  }
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lw;
  ctx.stroke();
}

// --- drawing -------------------------------------------------------------------------------------------------------------
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

function render(t, dt) {
  const F = ctxFar, N = ctxNear;
  F.clearRect(0, 0, cam.W, 900);
  N.clearRect(0, 0, cam.W, 900);
  drawGround(F);
  // Everything on the run in range, farthest first; the nearer than the sled go on the front canvas.
  const items = C.items;
  const zLo = cam.z - 6, zHi = cam.z + VIEW;
  let lo = 0, hi = items.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (items[m].z < zLo - 4) lo = m + 1; else hi = m; }
  const list = [];
  for (let i = lo; i < items.length && items[i].z < zHi; i++) {
    const it = items[i];
    if (it.state === 'gone' || (it.type === 'gift' && it.got && it.gotT >= 1)) continue;
    const d = toCam(it.x, 0, it.z)[2];
    if (d < (it.type === 'sprite' || it.type === 'animal' || it.type === 'bird' || it.type === 'owl' ? 1.2 : -8)) continue;
    list.push({ it, d });
  }
  list.sort((a, b) => b.d - a.d);
  const split = toCam(me.x, 0, me.z)[2] - 0.2;
  drawn = [];
  for (const { it, d } of list) {
    // (A jump is never in front of the sled: riding up it, the sled is on top.)
    const ctx = d >= split || it.type === 'ramp' ? F : N;
    const alpha = clamp((VIEW - (it.z - cam.z)) / FADE, 0, 1);
    if (alpha <= 0) continue;
    ctx.globalAlpha = alpha;
    const shown = drawItem(ctx, it, d, t);
    ctx.globalAlpha = 1;
    if (shown) drawn.push({ type: it.type, art: it.art || it.kind, d, near: ctx === N, x: it.x, z: it.z });
  }
  drawSled(t);
  drawPuffs(N, dt);
  drawSnow(N, dt);
}

function drawGround(ctx) {
  ctx.fillStyle = snowGrad;
  ctx.fillRect(0, cam.HOR - 2, cam.W, 900 - cam.HOR + 2);
  // Samples down the run: close together near, farther apart far away.
  const zs = [];
  for (let z = cam.z - 4; z < cam.z + VIEW; z += 0.6 + Math.max(0, z - cam.z) * 0.045) zs.push(z);
  const L = zs.map(z => [C.cx(z) - C.w(z) / 2, z]), Rr = zs.map(z => [C.cx(z) + C.w(z) / 2, z]);
  const marks = snowMarks();
  stampMarks(ctx, marks.drifts);
  // Sparkles in the deep snow either side.
  ctx.fillStyle = snow.sparkle;
  ctx.beginPath();
  const c0 = Math.floor(cam.z / 4);
  for (let i = c0; i < c0 + VIEW / 4; i++) {
    for (let j = 0; j < 6; j++) {
      const z = i * 4 + hash(i * 7 + j) * 4, side = j % 2 ? 1 : -1;
      const x = C.cx(z) + side * (C.w(z) / 2 + 1.5 + hash(i * 13 + j * 3) * 26);
      const p = proj(x, 0, z);
      if (!p) continue;
      const r = clamp(p[2] * 4, 0.5, 3);
      ctx.rect(p[0] - r, p[1] - r * 0.4, r * 2, r * 0.8);
    }
  }
  ctx.fill();
  // The groomed run, and its banks of snow pushed up either side.
  poly(ctx, [...L.map(([x, z]) => [x, 0, z]), ...Rr.slice().reverse().map(([x, z]) => [x, 0, z])], snow.run);
  // Its edges, shaded a little towards the banks, and its texture.
  const inset = (side, [x, z]) => [x - side * (0.85 + 0.3 * Math.sin(z * 0.19) + 0.15 * Math.sin(z * 0.43)), 0, z];
  for (const [side, edge] of [[-1, L], [1, Rr]]) poly(ctx, [...edge.map(([x, z]) => [x, 0, z]), ...edge.map(p => inset(side, p)).reverse()], snow.patch);
  stampMarks(ctx, marks.patches);
  stampMarks(ctx, marks.small);
  for (const side of [-1, 1]) {
    const edge = side < 0 ? L : Rr, i = side < 0 ? 0 : 1;
    const crest = edge.map(([x, z]) => [x + side * 0.55, 0.3, z]), outer = edge.map(([x, z]) => [x + side * 1.4, 0, z]);
    poly(ctx, [...edge.map(([x, z]) => [x, 0, z]), ...crest.slice().reverse()], snow.bankIn[i]);
    poly(ctx, [...crest, ...outer.slice().reverse()], snow.bankOut[i]);
  }
  // The start line, the finish line (chequered) and the frozen creek.
  const band = (z0, z1, fill, x0, x1) => poly(ctx, [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]], fill);
  if (Math.abs(cam.z) < VIEW) band(-0.15, 0.15, '#c1272d', C.cx(0) - C.w(0) / 2, C.cx(0) + C.w(0) / 2);
  const F = C.finish;
  if (F - cam.z < VIEW && F - cam.z > -10) {
    const w = C.w(F) + 1.6, x0 = C.cx(F) - w / 2, n = Math.round(w / 0.6), sq = w / n;
    for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) band(F + row * sq - sq, F + row * sq, (i + row) % 2 ? '#1e1e24' : '#f8faff', x0 + i * sq, x0 + (i + 1) * sq);
  }
  if (C.creekZ && C.creekZ[0] - cam.z < VIEW && C.creekZ[1] - cam.z > -10) {
    const [z0, z1] = C.creekZ, x0 = C.cx(z0) - 60, x1 = C.cx(z0) + 60;
    band(z0, z1, '#93a9d8', x0, x1);
    band(z0 + 1.5, z1 - 1.8, '#a9bde4', x0, x1);
    line(ctx, [[x0, 0, z0], [x1, 0, z0]], '#f4f7fe', 3);
    line(ctx, [[x0, 0, z1], [x1, 0, z1]], '#f4f7fe', 3);
    for (let i = 0; i < 10; i++) {
      const xa = x0 + 30 + hash(i) * 60, za = z0 + 1 + hash(i + 4) * (z1 - z0 - 2);
      line(ctx, [[xa, 0, za], [xa + 1.6, 0, za + 0.8], [xa + 2.2, 0, za + 0.2]], 'rgba(240, 246, 255, 0.7)', 1);
    }
  }
  // The sled's own tracks.
  const tr = me.trail;
  if (tr.length > 1) {
    const offs = riderKey === 'sled' ? [-0.19, 0.19] : [-0.2, -0.07, 0.07, 0.2];
    for (const o of offs) line(ctx, tr.map(p => p && [p.x + Math.cos(p.th) * o, 0, p.z - Math.sin(p.th) * o]), snow.track, riderKey === 'sled' ? 1.4 : 1.1);
  }
}

// The snow's texture: marks lying at fixed spots, so they rush past with the snow. On the run, broad patches a
// shade off white, and small hollows, wind ripples and lumps, each shaded with a lit rim; in the deep snow on
// either side, larger drifts. Each is a stamp from one small sheet of pictures (many little curves drawn afresh
// each frame cost far more), baked again when the daylight changes.
const STAMP_W = 256, STAMP_H = 128, STAMP_LEVELS = 4;
// Each kind: how deep it lies down the hill for its half-width, and its slivers of [colour, middle (from the
// far edge, 0..1, and all of it must stay between), half-width, thickness, arch (over 0 like the top of a mound, under 0 like the rim of a bowl)].
const STAMPS = {
  patch: { deep: 0.62, parts: [['patch', 0.52, 0.97, 0.44, 0.1], ['patch', 0.54, 0.8, 0.4, -0.2, 0.12]] },
  hollow: { deep: 0.62, parts: [['hollow', 0.2, 0.97, 0.24, -0.42], ['light', 0.46, 0.86, 0.13, -0.4]] },
  lump: { deep: 0.95, parts: [['hollow', 0.9, 0.97, 0.3, 0.4], ['light', 0.66, 0.86, 0.32, 0.36]] },
  ripples: { deep: 1.7, parts: [['hollow', 0.16, 0.66, 0.05, 0.09], ['hollow', 0.38, 0.7, 0.05, 0.09, 0.26], ['hollow', 0.62, 0.62, 0.05, 0.08, -0.24], ['hollow', 0.86, 0.5, 0.05, 0.07, 0.1]] },
  drift: { deep: 0.6, parts: [['drift', 0.84, 0.97, 0.3, 0.4], ['driftLight', 0.63, 0.9, 0.26, 0.38]] },
};
const KINDS = Object.keys(STAMPS);
let sheet = null, sheetL = -1;

// The sheet: a row for each kind and its mirror image, each at full size and halved a few times for far off.
function bakeStamps() {
  if (sheet && Math.abs(sheetL - dayL) < 0.01) return;
  sheetL = dayL;
  sheet ||= document.createElement('canvas');
  sheet.width = STAMP_W * 2; sheet.height = STAMP_H * KINDS.length * 2;
  const c = sheet.getContext('2d');
  KINDS.forEach((kind, row) => {
    for (const flip of [0, 1]) for (let level = 0; level < STAMP_LEVELS; level++) {
      const q = 0.5 ** level, w = (STAMP_W / 2) * q, h = STAMP_H * q;
      c.setTransform(flip ? -w : w, 0, 0, h, stampX(level) + w, (row * 2 + flip) * STAMP_H);
      for (const [tone, y, a, thick, arch, dx = 0] of STAMPS[kind].parts) {
        c.fillStyle = snow[tone];
        c.beginPath();
        c.moveTo(dx - a, y);
        c.bezierCurveTo(dx - a * 0.55, y - arch - thick * 0.9, dx + a * 0.3, y - arch - thick * 1.1, dx + a, y);
        c.bezierCurveTo(dx + a * 0.4, y - arch + thick * 0.5, dx - a * 0.4, y - arch + thick * 0.4, dx - a, y);
        c.fill();
      }
    }
  });
}
const stampX = level => STAMP_W * 2 * (1 - 0.5 ** level);

// Where they lie on this run, in order down the hill, worked out once: [x, z, half-width, row of the sheet, depth].
const marksOf = {};
function snowMarks() {
  if (marksOf[courseKey]) return marksOf[courseKey];
  const M = { patches: [], small: [], drifts: [] };
  const lay = (list, kind, x, z, a, r) => list.push({ x, z, a, row: KINDS.indexOf(kind) * 2 + (r < 0.5 ? 0 : 1), deep: a * STAMPS[kind].deep });
  for (let i = Math.floor(C.z0 / MARKS.row); i * MARKS.row < C.zEnd; i++) {
    for (let j = 0; j < 3; j++) {
      const h = n => hash(i * 17.3 + j * 5.7 + n * 1.31), z = (i + h(0)) * MARKS.row, kind = h(1), u = h(3);
      const x = C.cx(z) + (h(2) - 0.5) * (C.w(z) - 4.5);
      if (kind < 0.4) lay(M.small, 'hollow', x, z, 0.5 + u * 0.8, h(4));
      else if (kind < 0.75) lay(M.small, 'ripples', x, z, 0.75 + u * 0.45, h(4));
      else lay(M.small, 'lump', x, z, 0.22 + u * 0.3, h(4));
    }
  }
  for (let i = Math.floor(C.z0 / 4); i * 4 < C.zEnd; i++) {
    const h = n => hash(i + n), z = (i + h(0.5)) * 4, a = 1.6 + h(0.2) * 2.4;
    lay(M.patches, 'patch', C.cx(z) + (h(0.7) - 0.5) * (C.w(z) - 2 * a - 1), z, a, h(0.9));
  }
  for (let i = Math.floor(C.z0 / 5); i * 5 < C.zEnd; i++) {
    for (let j = 0; j < 6; j++) {
      const h = n => hash(i * 11.9 + j * 3.3 + n * 1.7), z = (i + h(0)) * 5, a = 1.2 + h(1) * 2.6;
      lay(M.drifts, 'drift', C.cx(z) + (j % 2 ? 1 : -1) * (C.w(z) / 2 + 2 + a + h(2) * 24), z, a, h(3));
    }
  }
  for (const list of Object.values(M)) {
    list.sort((p, q) => p.z - q.z);
    list.deepest = Math.max(...list.map(m => m.deep));
  }
  return (marksOf[courseKey] = M);
}

// Stamps a list of marks, as far as the deepest of them can be seen.
function stampMarks(ctx, list) {
  const flat = MARKS.min / (cam.f * cam.y), end = cam.z + Math.sqrt(list.deepest / flat) / Math.max(0.5, cam.cp);
  let lo = 0, hi = list.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (list[m].z < cam.z) lo = m + 1; else hi = m; }
  for (let i = lo; i < list.length && list[i].z < end; i++) {
    const m = list[i], dx = m.x - cam.x, dz = m.z - cam.z, d = dx * cam.sp + dz * cam.cp;
    if (d < 1.2 || m.deep < flat * d * d) continue;
    const k = cam.f / d, h = (m.deep * k * cam.y) / d;    // screen units to the metre there; how low it lies
    const X = cam.W / 2 + k * (dx * cam.cp - dz * cam.sp), rx = m.a * k, Y = cam.HOR + k * cam.y - h / 2;
    if (X + rx < 0 || X - rx > cam.W || Y > 900) continue;
    let level = 0;
    for (let w = rx * 2 * cam.s * cam.dpr; w < STAMP_W * 0.6 && level < STAMP_LEVELS - 1; w *= 2) level++;
    const q = 0.5 ** level;
    ctx.drawImage(sheet, stampX(level), m.row * STAMP_H, STAMP_W * q, STAMP_H * q, X - rx, Y, rx * 2, h);
  }
}

// One thing on the run.
function drawItem(ctx, it, d, t) {
  switch (it.type) {
    case 'sprite': {
      let y = 0, rot = 0;
      if (it.cheer && !reducedMotion) y = Math.abs(Math.sin(t * 5 + it.phase)) * 0.12;
      if (it.pole) rot = it.bend;
      if (it.shake) { rot = Math.sin(t * 40) * 0.05 * it.shake; it.shake = Math.max(0, it.shake - 0.03); }
      return billboard(ctx, it.art, it.x, y, it.z, it.s || 1, rot);
    }
    case 'animal': {
      const dir = -it.from;
      let art;
      if (it.kind === 'hare') art = it.state === 'sit' || it.state === 'wait' || !it.air ? 'hare-sit' : 'hare-hop';
      else art = `${it.kind}${it.state === 'wait' ? 0 : Math.floor(it.phase) % 4}`;
      return billboard(ctx, art, it.x, it.y || 0, it.z, 1, 0, dir < 0);
    }
    case 'bird': {
      const art = it.state === 'perch' ? 'cardinal-perch' : Math.floor(it.flap) % 2 ? 'cardinal-up' : 'cardinal-down';
      return billboard(ctx, art, it.x, it.y, it.z, 1, 0, it.dir < 0);
    }
    case 'owl': return billboard(ctx, it.blinkT < 0 ? 'owl1' : 'owl0', it.x, it.y, it.z, 1, 0);
    case 'box': drawBox(ctx, it); break;
    case 'gift': drawGift(ctx, it); break;
    case 'ramp': drawRamp(ctx, it); break;
    case 'house': drawHouse(ctx, it); break;
    case 'banner': drawBanner(ctx, it, t); break;
    case 'garland': drawGarland(ctx, it, t); break;
  }
  return true;
}

// A picture standing upright, facing you, its foot at x, y, z.
// Returns false if it was not drawn (off the side of the screen, or too small to see).
function billboard(ctx, key, x, y, z, s = 1, rot = 0, flip = false) {
  const a = ART[key];
  if (!a) return false;
  const p = proj(x, y, z);
  if (!p) return false;
  const k = p[2] * s;
  const [x0, y0, w, h] = a.box;
  if (h * k * cam.s < 3) return false;
  const left = flip ? p[0] - (x0 + w) * k : p[0] + x0 * k, pad = rot ? h * k * 0.3 : 0;
  if (left + w * k < -pad || left > cam.W + pad) return false;
  const need = k * cam.s * cam.dpr;
  let m = a.mips[0];
  for (const q of a.mips) { if (q.px >= need) m = q; else break; }
  ctx.save();
  ctx.translate(p[0], p[1]);
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(m.c, x0 * k, y0 * k, w * k, h * k);
  if (night > 0.05 && a.glow) {
    const [gx, gy, gw, gh] = a.glow.box;
    ctx.globalCompositeOperation = 'lighter';
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * glowAlpha(a.glow.r, k);
    ctx.drawImage(a.glow.c, gx * k, gy * k, gw * k, gh * k);
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  return true;
}

// A box in true perspective: the faces turned towards you, then the top.
function boxFaces(x, z, w, h, dd, rot = 0) {
  const c = Math.cos(rot), s = Math.sin(rot);
  const P = (lx, ly, lz) => [x + lx * c + lz * s, ly, z - lx * s + lz * c];
  const hw = w / 2, hd = dd / 2;
  const faces = [
    { pts: [P(-hw, 0, -hd), P(hw, 0, -hd), P(hw, h, -hd), P(-hw, h, -hd)], n: [-s, 0, -c], role: 'front' },
    { pts: [P(hw, 0, hd), P(-hw, 0, hd), P(-hw, h, hd), P(hw, h, hd)], n: [s, 0, c], role: 'back' },
    { pts: [P(-hw, 0, hd), P(-hw, 0, -hd), P(-hw, h, -hd), P(-hw, h, hd)], n: [-c, 0, s], role: 'side' },
    { pts: [P(hw, 0, -hd), P(hw, 0, hd), P(hw, h, hd), P(hw, h, -hd)], n: [c, 0, -s], role: 'side' },
  ];
  const top = { pts: [P(-hw, h, -hd), P(hw, h, -hd), P(hw, h, hd), P(-hw, h, hd)], n: [0, 1, 0], role: 'top' };
  const vis = faces.filter(f => {
    const p = f.pts[0];
    return (cam.x - p[0]) * f.n[0] + (cam.z - p[2]) * f.n[2] > 0;
  });
  if (cam.y > h) vis.push(top);
  return vis;
}

function drawBox(ctx, it) {
  const [w, h, dd] = it.size;
  const faces = boxFaces(it.x, it.z, w, h, dd, it.rot || 0);
  const col = it.kind === 'hay' ? { front: '#c9a24a', side: '#a8842e', top: '#e4c66a', back: '#a8842e', line: '#8a6a22' }
    : it.kind === 'crates' ? { front: '#9a6a3a', side: '#7a5028', top: '#b88a52', back: '#7a5028', line: '#5a3818' }
      : { front: it.colors[0], side: it.colors[1], top: it.colors[2], back: it.colors[1], line: it.colors[1] };
  for (const f of faces) {
    poly(ctx, f.pts, col[f.role]);
    if (it.stripes && f.role !== 'top') {
      for (let y = 0.2; y < h; y += 0.5) {
        const [a, b] = [f.pts[0], f.pts[1]];
        poly(ctx, [[a[0], y, a[2]], [b[0], y, b[2]], [b[0], y + 0.22, b[2]], [a[0], y + 0.22, a[2]]], '#f4efe2');
      }
    } else if (it.kind === 'hay' && f.role !== 'top') {
      const [a, b] = [f.pts[0], f.pts[1]];
      for (const u of [0.3, 0.7]) line(ctx, [[a[0] + (b[0] - a[0]) * u, 0, a[2] + (b[2] - a[2]) * u], [a[0] + (b[0] - a[0]) * u, h, a[2] + (b[2] - a[2]) * u]], col.line, 1.2);
    } else if (it.kind === 'crates' && f.role !== 'top') {
      const [a, b] = [f.pts[0], f.pts[1]];
      for (const v of [0.33, 0.66]) line(ctx, [[a[0], h * v, a[2]], [b[0], h * v, b[2]]], col.line, 1.2);
      line(ctx, [[a[0], 0, a[2]], [b[0], h, b[2]]], col.line, 1.4);
    }
  }
  // Snow on top.
  if (it.kind !== 'post') {
    const top = faces.find(f => f.role === 'top');
    if (top) poly(ctx, top.pts.map(([x, y, z]) => [it.x + (x - it.x) * 0.86, y + 0.04, it.z + (z - it.z) * 0.86]), '#f4f7fe');
  }
}

function drawGift(ctx, it) {
  const s = it.size, [c, rb] = it.colors;
  let lift = 0, scale = 1;
  if (it.got) { lift = it.gotT * 1.6; scale = 1 - it.gotT; if (scale <= 0.02) return; }
  const w = s * scale, h = s * 0.8 * scale;
  const faces = boxFaces(it.x, it.z, w, h, w, 0.3);
  for (const f of faces) {
    poly(ctx, f.pts.map(([x, y, z]) => [x, y + lift, z]), f.role === 'top' ? mix(c, '#ffffff', 0.2) : f.role === 'side' ? mix(c, '#000000', 0.25) : c);
    const [a, b, , d4] = f.pts;
    if (f.role === 'top') {
      const m = (p, q) => [(p[0] + q[0]) / 2, h + lift + 0.005, (p[2] + q[2]) / 2];
      line(ctx, [m(a, b), m(f.pts[2], d4)], rb, Math.max(1, s * 6 * scale));
      line(ctx, [m(b, f.pts[2]), m(d4, a)], rb, Math.max(1, s * 6 * scale));
    } else {
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2;
      line(ctx, [[mx, lift, mz], [mx, h + lift, mz]], rb, Math.max(1, s * 6 * scale));
    }
  }
  const p = proj(it.x, h + lift, it.z);
  if (p) {
    const r = p[2] * 100 * s * 0.16 * scale;
    ctx.fillStyle = rb;
    ctx.beginPath();
    ctx.ellipse(p[0] - r * 0.8, p[1] - r * 0.5, r, r * 0.6, -0.4, 0, Math.PI * 2);
    ctx.ellipse(p[0] + r * 0.8, p[1] - r * 0.5, r, r * 0.6, 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

// A jump of packed snow: a soft shadow round its foot, dark sides, a slope of ridges that lightens as it rises,
// and thin blue lines painted across it and along its lip, as on a ski jump.
function drawRamp(ctx, it) {
  const { x, z, w, len, h } = it, hw = w / 2;
  const at = (dx, u) => [x + dx, h * u, z + len * u];
  // Its shadow falls to the right, wider as the jump rises, over a little shade all round its foot.
  poly(ctx, [[x - hw - 0.2, 0, z - 0.15], [x + hw + 0.2, 0, z - 0.15], [x + hw + 0.2, 0, z + len + 0.2], [x - hw - 0.2, 0, z + len + 0.2]], snow.jumpShade);
  for (const g of [1.9, 1.35]) poly(ctx, [[x + hw, 0, z], [x + hw + g * 0.55, 0, z + len * 0.5], [x + hw + g, 0, z + len + 0.1], [x + hw + g * 0.8, 0, z + len + 0.7], [x, 0, z + len + 0.7]], snow.jumpShade);
  for (const s of [-1, 1]) {
    const X = x + s * hw;
    if ((cam.x - X) * s <= 0) continue;
    poly(ctx, [[X, 0, z], [X, 0, z + len], [X, h, z + len]], snow.jumpSide);
    for (const v of [0.35, 0.7]) line(ctx, [[X, h * v * 0.5, z + len * 0.5 + len * v * 0.12], [X, h * v, z + len]], snow.jumpLine, 1);
  }
  const foot = proj(x, 0, z), lip = proj(x, h, z + len), slope = ctx.createLinearGradient(0, foot ? foot[1] : 1200, 0, lip ? lip[1] : 900);
  snow.jump.forEach((color, i) => slope.addColorStop(i, color));
  poly(ctx, [at(-hw, 0), at(hw, 0), at(hw, 1), at(-hw, 1)], slope);
  ctx.fillStyle = snow.ridge;
  ctx.beginPath();
  for (let i = 1; i < 9; i += 2) trace(ctx, [at(-hw, i / 9), at(hw, i / 9), at(hw, (i + 1) / 9), at(-hw, (i + 1) / 9)]);
  ctx.fill();
  const p = proj(x, h / 2, z + len / 2), px = p ? p[2] * 100 : 40;   // screen units to the metre there
  for (const s of [-1, 1]) line(ctx, [at(s * hw, 0), at(s * hw, 1)], snow.light, clamp(px * 0.03, 1, 4));
  for (const u of [0.36, 0.68]) line(ctx, [at(-hw + 0.12, u), at(hw - 0.12, u)], snow.paint, clamp(px * 0.035, 1, 4));
  line(ctx, [at(-hw, 1), at(hw, 1)], snow.light, clamp(px * 0.09, 2.5, 9));
  line(ctx, [at(-hw, 0.95), at(hw, 0.95)], snow.paint, clamp(px * 0.045, 1.4, 5));
  line(ctx, [[x - hw - 0.3, 0, z - 0.1], [x + hw + 0.3, 0, z - 0.1]], '#c1272d', 2);
}

function drawHouse(ctx, it) {
  const H = A.HOUSES[it.kind], w = H.w / 100, dd = H.d / 100, wall = H.wall / 100, ridge = H.ridge / 100;
  const x = it.x, zf = it.z, zb = it.z + dd, hw = w / 2, ov = 0.3, ovf = 0.25;
  // Side walls, where you can see them.
  for (const s of [-1, 1]) {
    const sx = x + s * hw;
    if ((cam.x - sx) * s <= 0) continue;
    poly(ctx, [[sx, 0, zf], [sx, 0, zb], [sx, wall, zb], [sx, wall, zf]], H.side);
    if (it.kind !== 'hut') {
      const lit = mix('#3a2c38', '#ffcf6a', night);
      poly(ctx, [[sx, wall * 0.35, zf + dd * 0.35], [sx, wall * 0.35, zf + dd * 0.65], [sx, wall * 0.7, zf + dd * 0.65], [sx, wall * 0.7, zf + dd * 0.35]], lit, '#3a2418', 1.5);
    }
  }
  // The front, its picture laid on the wall.
  const a = ART[`house-${it.kind}`];
  if (a) {
    const o = proj(x, 0, zf), u = proj(x + 1, 0, zf), v = proj(x, 1, zf);
    if (o && u && v) {
      const m = a.mips[0], [x0, y0, bw, bh] = a.box;
      ctx.save();
      // Art centimetres → screen: x along the wall, y up it (art y is down).
      ctx.transform((u[0] - o[0]) / 100, (u[1] - o[1]) / 100, -(v[0] - o[0]) / 100, -(v[1] - o[1]) / 100, o[0], o[1]);
      ctx.drawImage(m.c, x0, y0, bw, bh);
      if (night > 0.05 && a.glow) {
        const [gx, gy, gw, gh] = a.glow.box;
        ctx.globalCompositeOperation = 'lighter';
        const al = ctx.globalAlpha;
        ctx.globalAlpha = al * glowAlpha(a.glow.r, o[2]);
        ctx.drawImage(a.glow.c, gx, gy, gw, gh);
        ctx.globalAlpha = al;
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
    }
  }
  // The roof: two snowy slopes, overhanging, the one turned from the moon a little darker.
  for (const s of [-1, 1]) {
    const ex = x + s * (hw + ov), ey = wall - ov * (ridge - wall) / hw;
    const pts = [[ex, ey, zf - ovf], [x, ridge, zf - ovf], [x, ridge, zb + ovf], [ex, ey, zb + ovf]];
    const n = [s * (ridge - wall), hw, 0];
    if ((cam.x - ex) * n[0] + (cam.y - ey) * n[1] <= 0) continue;
    poly(ctx, pts, s < 0 ? H.roof : mix(H.roof, '#9aa8cc', 0.25));
    line(ctx, [[ex, ey, zf - ovf], [x, ridge, zf - ovf]], H.trim, 3);
    line(ctx, [[ex, ey - 0.02, zf - ovf], [ex, ey - 0.02, zb + ovf]], '#ffffff', 2);
  }
}

function drawBanner(ctx, it, t) {
  const L = it.x - it.span / 2, R = it.x + it.span / 2, z = it.z, top = it.y, bot = it.y - 1;
  poly(ctx, [[L, bot, z], [R, bot, z], [R, top, z], [L, top, z]], it.text === 'FINISH' ? '#b3202a' : '#2f7a46');
  const a = ART[`banner-${it.text}`];
  if (a) {
    const pw = Math.min(6.6, it.span * 0.7), o = proj(it.x - pw / 2, top, z), u = proj(it.x + pw / 2, top, z), v = proj(it.x - pw / 2, bot, z);
    if (o && u && v) {
      const m = a.mips[0], [x0, y0, bw, bh] = a.box;
      ctx.save();
      ctx.transform((u[0] - o[0]) / 1000, (u[1] - o[1]) / 1000, (v[0] - o[0]) / 150, (v[1] - o[1]) / 150, o[0], o[1]);
      ctx.drawImage(m.c, x0, y0, bw, bh);
      ctx.restore();
    }
  }
  line(ctx, [[L, top, z], [R, top, z]], '#f4f7fe', 2);
  // Bells along the foot of the finish banner, swinging as the sled goes under.
  if (it.bells) {
    const near = Math.max(0, 1 - Math.abs(me.z - z) / 12);
    for (let i = 0; i < it.bells; i++) {
      const bx = L + ((i + 1) / (it.bells + 1)) * it.span;
      billboard(ctx, 'bell', bx, bot - 0.55, z, 1, Math.sin(t * 7 + i) * (0.06 + 0.4 * near));
    }
  }
  // The start wand: a striped bar across, lifting at Go.
  if (it.wand && !(run && run.wandT >= 1)) {
    const ang = (run?.wandT || 0) * 1.4, len = it.span;
    const pts = [];
    for (let i = 0; i <= 12; i++) { const r = (i / 12) * len; pts.push([L + Math.cos(ang) * r, 0.9 + Math.sin(ang) * r, z - 0.1]); }
    line(ctx, pts, '#fbf6ee', Math.max(2, (proj(it.x, 0.9, z)?.[2] || 0.05) * 10));
    ctx.setLineDash([10, 10]);
    line(ctx, pts, '#c1272d', Math.max(2, (proj(it.x, 0.9, z)?.[2] || 0.05) * 10));
    ctx.setLineDash([]);
  }
}

function drawGarland(ctx, it, t) {
  const a = proj(it.x - it.span / 2, it.y, it.z), b = proj(it.x + it.span / 2, it.y, it.z), m = proj(it.x, it.y - 1.1, it.z);
  if (!a || !b || !m) return;
  const cx = 2 * m[0] - (a[0] + b[0]) / 2, cy = 2 * m[1] - (a[1] + b[1]) / 2;
  const k = m[2];
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(cx, cy, b[0], b[1]);
  ctx.strokeStyle = '#1f4a32'; ctx.lineWidth = Math.max(2, k * 34); ctx.stroke();
  ctx.setLineDash([k * 10, k * 8]);
  ctx.strokeStyle = '#2f6a44'; ctx.lineWidth = Math.max(1, k * 20); ctx.stroke();
  ctx.setLineDash([]);
  const at = u => [(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * cx + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * cy + u * u * b[1]];
  for (let i = 1; i < 20; i++) {
    const [px, py] = at(i / 20), col = ['#ff5a4e', '#ffd34a', '#5ad06a', '#5aa8ff', '#ff8ad8'][i % 5];
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(px, py + k * 12, Math.max(1, k * 8), 0, Math.PI * 2); ctx.fill();
    if (night > 0.05 && i % 2) {
      ctx.globalCompositeOperation = 'lighter';
      const al = ctx.globalAlpha; ctx.globalAlpha = al * night * 0.7;
      const r = k * 50; ctx.drawImage(glowFor(col), px - r, py + k * 12 - r, r * 2, r * 2);
      ctx.globalAlpha = al; ctx.globalCompositeOperation = 'source-over';
    }
  }
  ctx.lineCap = 'butt';
  billboard(ctx, 'bow', it.x, it.y - 1.1 + 0.05, it.z - 0.05, 1, Math.sin(t * 2) * 0.03);
}

// --- the sled and its rider ------------------------------------------------------------------------------------------------
// The sled's outline from a projector P(x, y, z) in the sled's own metres (x right, y up, z forward).
// Returns [[d, attrs]] in drawing order (used for the card's picture; the live sled reuses its paths).
function sledPaths(kind, P, k, side = 1) {
  const pt = q => `${f1(q[0])} ${f1(q[1])}`;
  const path = pts => 'M' + pts.map(q => pt(P(...q))).join('L');
  const shape = pts => path(pts) + 'Z';
  const out = [];
  if (kind === 'sled') {
    let runners = '';
    for (const s of [-0.19, 0.19]) runners += path([[s, 0.05, -0.5], [s, 0.012, -0.45], [s, 0, -0.38], [s, 0, 0.4], [s, 0.035, 0.52], [s, 0.1, 0.59], [s, 0.15, 0.55], [s, 0.12, 0.47]]);
    let struts = '';
    for (const s of [-0.19, 0.19]) for (const z of [-0.3, 0.05, 0.32]) struts += path([[s, 0, z], [s, 0.08, z]]);
    out.push([runners, { fill: 'none', stroke: '#5a6070', 'stroke-width': f1(0.028 * k), 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }]);
    out.push([struts, { fill: 'none', stroke: '#5a6070', 'stroke-width': f1(0.02 * k) }]);
    out.push([shape([[-0.22, 0.075, -0.5], [0.22, 0.075, -0.5], [0.22, 0.11, -0.5], [-0.22, 0.11, -0.5]]), { fill: '#8a1a1e' }]);
    const e = side * 0.22;
    out.push([shape([[e, 0.075, -0.5], [e, 0.075, 0.46], [e, 0.11, 0.46], [e, 0.11, -0.5]]), { fill: '#a01c22' }]);
    out.push([shape([[-0.22, 0.11, -0.5], [0.22, 0.11, -0.5], [0.22, 0.11, 0.46], [-0.22, 0.11, 0.46]]), { fill: '#c1272d', stroke: '#8a1a1e', 'stroke-width': f1(0.008 * k) }]);
    out.push([path([[-0.075, 0.111, -0.5], [-0.075, 0.111, 0.46]]) + path([[0.075, 0.111, -0.5], [0.075, 0.111, 0.46]]), { fill: 'none', stroke: '#a51c26', 'stroke-width': f1(0.008 * k) }]);
    out.push([`M${pt(P(-0.25, 0.14, 0.44))}Q${pt(P(0, 0.08, 0.85))} ${pt(P(0.25, 0.14, 0.44))}`, { fill: 'none', stroke: '#c9a06a', 'stroke-width': f1(0.012 * k), 'stroke-linecap': 'round' }]);
    out.push([path([[-0.28, 0.14, 0.44], [0.28, 0.14, 0.44]]), { fill: 'none', stroke: '#7a4a24', 'stroke-width': f1(0.035 * k), 'stroke-linecap': 'round' }]);
  } else {
    const curl = [[0.82, 0.05], [0.98, 0.09], [1.1, 0.22], [1.13, 0.38], [1.06, 0.5], [0.95, 0.48]];
    let c = '';
    for (let i = 0; i < curl.length - 1; i++) {
      const [z1, y1] = curl[i], [z2, y2] = curl[i + 1];
      c += shape([[-0.25, y1, z1], [0.25, y1, z1], [0.25, y2, z2], [-0.25, y2, z2]]);
    }
    out.push([c, { fill: '#c08850', stroke: '#7a4a24', 'stroke-width': f1(0.008 * k), 'stroke-linejoin': 'round' }]);
    let seams = '';
    for (const s of [-0.125, 0, 0.125]) seams += path(curl.map(([z, y]) => [s, y + 0.002, z]));
    out.push([seams, { fill: 'none', stroke: '#8a5a30', 'stroke-width': f1(0.006 * k) }]);
    out.push([shape([[-0.25, 0.02, -0.85], [0.25, 0.02, -0.85], [0.25, 0.06, -0.85], [-0.25, 0.06, -0.85]]), { fill: '#7a4a24' }]);
    const e = side * 0.25;
    out.push([shape([[e, 0.02, -0.85], [e, 0.02, 0.84], [e, 0.06, 0.84], [e, 0.06, -0.85]]), { fill: '#8a5a30' }]);
    out.push([shape([[-0.25, 0.06, -0.85], [0.25, 0.06, -0.85], [0.25, 0.06, 0.84], [-0.25, 0.06, 0.84]]), { fill: '#b07a44', stroke: '#7a4a24', 'stroke-width': f1(0.008 * k) }]);
    seams = '';
    for (const s of [-0.125, 0, 0.125]) seams += path([[s, 0.061, -0.85], [s, 0.061, 0.84]]);
    for (const z of [-0.6, -0.1, 0.4]) seams += path([[-0.25, 0.062, z], [0.25, 0.062, z]]);
    out.push([seams, { fill: 'none', stroke: '#7a4a24', 'stroke-width': f1(0.007 * k) }]);
    let rails = '';
    for (const s of [-0.27, 0.27]) rails += path([[s, 0.13, -0.8], [s, 0.13, 0.78]]) + path([[s, 0.06, -0.6], [s, 0.13, -0.6]]) + path([[s, 0.06, 0.2], [s, 0.13, 0.2]]);
    out.push([rails, { fill: 'none', stroke: '#6a4a2a', 'stroke-width': f1(0.014 * k), 'stroke-linecap': 'round' }]);
    out.push([path([[-0.27, 0.13, 0.8], [0.27, 0.13, 0.8]]), { fill: 'none', stroke: '#6a3a1a', 'stroke-width': f1(0.03 * k), 'stroke-linecap': 'round' }]);
  }
  return out;
}

function drawSled(t) {
  const k = me, R = rider;
  const spin = k.state === 'crash' ? k.spinA * (k.crashDir || 1) : k.spinA;
  const yaw = k.psi + spin;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(k.pitch), sp = Math.sin(k.pitch);
  // Sled metres → world → screen.
  const P = (lx, ly, lz) => {
    const y2 = ly * cp + lz * sp, z2 = lz * cp - ly * sp;
    const wx = k.x + lx * cy + z2 * sy, wz = k.z - lx * sy + z2 * cy;
    const p = toCam(wx, k.y + y2, wz);
    return scr([p[0], p[1], Math.max(NEAR, p[2])]);
  };
  const c = proj(k.x, k.y, k.z);
  if (!c) return;
  const kk = c[2] * 100;
  const side = (cam.x - k.x) * cy - (cam.z - k.z) * sy >= 0 ? 1 : -1;
  const paths = sledPaths(riderKey, P, kk, side);
  const nodes = els.sled.children;
  paths.forEach(([d, attrs], i) => {
    const n = nodes[i];
    if (!n) return;
    setAttr(n, 'd', d);
    if (attrs['stroke-width']) setAttr(n, 'stroke-width', attrs['stroke-width']);
  });
  // The shadow on the snow (on the ground below, when flying).
  const gy = groundAt(k.x, k.z).y;
  const sh = proj(k.x, gy, k.z);
  if (sh) {
    const rx = sh[2] * 100 * (riderKey === 'sled' ? 0.42 : 0.6) * (1 - Math.min(0.5, (k.y - gy) * 0.3));
    setAttr(els.shadow, 'cx', f1(sh[0])); setAttr(els.shadow, 'cy', f1(sh[1]));
    setAttr(els.shadow, 'rx', f1(rx)); setAttr(els.shadow, 'ry', f1(rx * 0.32 + 1));
  }
  // The rider: on the seat, or thrown off into the snow in a crash.
  let pose = RIDE[riderKey], lean = k.lean, oh = false, sx = 0, sz = R.seatZ, sy2 = R.deckY - 0.14 * R.size, th = Math.PI - (yaw - cam.phi);
  if (k.brake && k.state === 'ride') pose = mixPose(pose, BACKWARD, 0.7);
  if (k.air) pose = mixPose(pose, CHEER, Math.min(1, Math.max(0, k.vy + 2) / 4) * 0.5);
  if (mode === 'finish' || mode === 'over') pose = CHEER;
  if (k.state === 'crash') {
    const e = k.st, dir = k.crashDir || 1;
    if (e < 0.5) { pose = wobblePose(e); oh = true; lean = dir * 70 * (e / 0.5); sx = dir * 0.9 * (e / 0.5); sz += 0.9 * (e / 0.5); sy2 += Math.sin((e / 0.5) * Math.PI) * 0.5; }
    else if (e < 1.3) { pose = POSES.sit; lean = dir * 70 * Math.max(0, 1 - (e - 0.5) * 3); sx = dir * 0.9; sz += 0.9; oh = e < 0.9; th = Math.PI - (k.psi - cam.phi) + dir * 0.5; }
    else { const u = (e - 1.3) / (CRASH - 1.3); pose = mixPose(POSES.sit, RIDE[riderKey], u); sx = dir * 0.9 * (1 - u); sz += 0.9 * (1 - u); lean = 0; th = Math.PI - (k.psi - cam.phi) + dir * 0.5 * (1 - u); }
  } else if (k.state === 'spin') { pose = wobblePose(k.st); oh = true; }
  const seat = P(sx, sy2, sz);
  const sd = toCam(k.x, k.y, k.z)[2];
  me.fig.update({ th, exact: true, pose, X: seat[0], Y: seat[1], k: (cam.f / Math.max(NEAR, sd) / 100) * R.size, lean, wind: Math.min(1, k.v / 10), oh });
  // Where the sled is on screen, for steering by finger (client pixels).
  me.sx = c[0] * cam.s; me.sy = c[1] * cam.s;
}

// --- input -----------------------------------------------------------------------------------------------------------------
const KEYMAP = { KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', KeyS: 'down', ArrowDown: 'down' };

function onKey(e) {
  if (!open || e.target.closest?.('dialog')) return;
  const down = e.type === 'keydown';
  if (e.key === 'Escape') { if (down) exit(); e.preventDefault(); return; }
  const dir = KEYMAP[e.code] || KEYMAP[e.key];
  if (dir) {
    if (!down || mode === 'run' || !e.target.closest?.('button')) { keys[dir] = down; e.preventDefault(); }
  }
}

function onDown(e) {
  if (!open || e.target.closest('button, .rk-card') || (e.pointerType === 'mouse' && e.button !== 0)) return;
  e.preventDefault();
  finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { root.setPointerCapture(e.pointerId); } catch {}
}
function onMove(e) {
  if (!finger || e.pointerId !== finger.id) return;
  finger.x = e.clientX; finger.y = e.clientY;
}
function onUp(e) {
  if (finger && e.pointerId === finger.id) finger = null;
}

// --- effects: puffs of snow, sparkles and words ----------------------------------------------------------------------------
// Puffs of snow (screen units; k: their scale there), drawn on the front canvas. opts.dir flings them
// to one side (-1 left, 1 right), opts.life sets how long they last.
function puff(X, Y, n, k, opts = {}) {
  for (let i = 0; i < n && puffs.length < 120; i++) {
    const a = opts.dir ? (opts.dir > 0 ? -0.35 : Math.PI + 0.35) + (Math.random() - 0.5) * 0.8 : Math.PI * (1 + Math.random());
    const sp = (30 + Math.random() * 70) * k, life = opts.life ?? 0.5 + Math.random() * 0.35;
    puffs.push({ x: X + (Math.random() - 0.5) * 20 * k, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * 0.8, g: 140 * k, r: (2 + Math.random() * 3) * k, life, max: life });
  }
}
function drawPuffs(ctx, dt) {
  if (!puffs.length) return;
  ctx.fillStyle = '#f4f8ff';
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.life -= dt;
    if (p.life <= 0) { puffs.splice(i, 1); continue; }
    p.vy += p.g * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    ctx.globalAlpha = Math.min(1, (p.life / p.max) * 1.4);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function sparkle(X, Y, k) {
  for (let i = 0; i < 12 && fx.length < 140; i++) {
    const s = (3 + Math.random() * 3) * Math.max(0.6, k * 0.012) * 1.5;
    const node = el('path', { d: `M0 ${f1(-s)}L${f1(s * 0.25)} 0L0 ${f1(s)}L${f1(-s * 0.25)} 0ZM${f1(-s)} 0L0 ${f1(s * 0.25)}L${f1(s)} 0L0 ${f1(-s * 0.25)}Z`, fill: '#ffe08a' }, els.fx);
    const a = Math.random() * Math.PI * 2, sp = 40 + Math.random() * 90;
    fx.push({ node, x: X, y: Y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0, life: 0.7, max: 0.7 });
  }
}
function floatText(text, X, Y) {
  const node = el('text', { 'text-anchor': 'middle', 'font-family': 'Georgia, serif', 'font-weight': 'bold', 'font-size': 34, fill: '#ffe08a', stroke: '#5a2a10', 'stroke-width': 4, 'paint-order': 'stroke' }, els.fx);
  node.textContent = text;
  fx.push({ node, x: X, y: Y, vx: 0, vy: -60, g: 0, life: 1.1, max: 1.1, text: true });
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
function drawSnow(ctx, dt) {
  if (reducedMotion || still) return;
  const w = cam.W, h = 900;
  ctx.fillStyle = 'rgba(246, 249, 255, 0.85)';
  ctx.beginPath();
  for (const f of flakes) {
    f.y += (f.v * dt) / h * 2.4;
    f.ph += dt;
    if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
    const x = f.x * w + Math.sin(f.ph * 0.8) * 12, y = f.y * h;
    ctx.moveTo(x + f.r * 1.4, y);
    ctx.arc(x, y, f.r * 1.4, 0, Math.PI * 2);
  }
  ctx.fill();
}

// --- the score bar and the sound --------------------------------------------------------------------------------------------
function text(node, key, value) {
  if (hudCache[key] === value) return;
  hudCache[key] = value;
  node.textContent = value;
}
function syncHud(force = false) {
  if (!els.hud) return;
  if (force) for (const k in hudCache) delete hudCache[k];
  text(els.time, 'time', fmt(run ? run.t : 0));
  text(els.gates, 'gates', `${run?.gates ?? 0}/${C ? C.gatesList.length : 0}`);
  text(els.gifts, 'gifts', String(run?.gifts ?? 0));
  const best = store.sledBest[courseKey];
  text(els.best, 'best', best ? fmt(best, 2) : '–');
}
function syncHiss() {
  if (!hiss) return;
  const on = open && (mode === 'run' || mode === 'finish') && me.state !== 'crash' && !me.air && me.v > 0.5;
  if (!on) { hiss.set(0); return; }
  const u = Math.min(1, me.v / rider.vmax);
  hiss.set(HISS.gain * (0.25 + 0.75 * u) * (me.deep ? HISS.deep : 1), (me.deep ? HISS.low * 0.7 : HISS.low) + (HISS.high - HISS.low) * u);
}

// --- day and night, as outdoors ------------------------------------------------------------------------------------------------
const brightness = L => 1 + 0.24 * L;

// The snow's colours for the light now: whitened a little by day, then darkened by as much as the scene's
// filter will brighten them, so what shows is the colour meant.
function tintSnow() {
  const up = SNOW.lift * dayL, down = brightness(dayL);
  const rgb = (hex, lift = up) => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return (v + (255 - v) * lift) / down; });
  const css = (c, a = 1) => `rgba(${c.map(v => Math.round(clamp(v, 0, 255))).join(', ')}, ${a})`;
  const one = (hex, a) => css(rgb(hex), a);
  snow = {
    run: one(SNOW.run), patch: one(SNOW.patch), hollow: one(SNOW.hollow), light: one(SNOW.light),
    bankIn: SNOW.bankIn.map(h => one(h)), bankOut: SNOW.bankOut.map(h => one(h)),
    drift: one(SNOW.drift), driftLight: one(SNOW.driftLight), sparkle: one(SNOW.light, 0.8), track: one(SNOW.track, 0.6),
    jump: SNOW.jump.map(h => one(h)), ridge: one(SNOW.ridge, 0.22),
    jumpSide: one(SNOW.jumpSide), jumpLine: one(SNOW.jumpLine), jumpShade: one(SNOW.jumpShade, 0.35), paint: one(SNOW.paint, 0.85),
  };
  bakeStamps();
  if (!ctxFar) return;
  snowGrad = ctxFar.createLinearGradient(0, cam.HOR, 0, 900);
  [0, 0.3, 1].forEach((at, i) => snowGrad.addColorStop(at, css(rgb(SNOW.side[i], 0).map((v, k) => v + (rgb(SNOW.sideDay[i], 0)[k] - v) * dayL))));
}

function applySky() {
  if (!els.dayRect) return;
  const st = refreshSky(clockNow());
  const L = st.L, tw = st.twilight;
  lastMinute = Math.floor(clockNow().getTime() / 60000);
  night = clamp(1 - L * 1.4, 0, 1);
  dayL = L;
  tintSnow();
  setAttr(els.dayRect, 'opacity', L.toFixed(3));
  setAttr(els.duskRect, 'opacity', (tw * 0.85).toFixed(3));
  setAttr(els.stars, 'opacity', Math.max(0, 1 - L * 1.7).toFixed(3));
  setAttr(els.stars, 'display', L > 0.6 ? 'none' : 'inline');
  setAttr(els.glowing, 'opacity', night.toFixed(2));
  const arc = p => { const q = clamp(p, -0.1, 1.1); return { x: -800 + 1600 * q, y: -110 - 380 * Math.sin(Math.PI * q) }; };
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
  const filter = L < 0.01 && tw < 0.05 ? '' : `brightness(${brightness(L).toFixed(3)}) saturate(${(1 - 0.1 * L).toFixed(3)}) sepia(${(0.2 * tw).toFixed(3)})`;
  if (els.view.style.filter !== filter) els.view.style.filter = filter;
}

// --- for the driver ----------------------------------------------------------------------------------------------------------------
export const sledApi = {
  start, exit, begin, keys, RIDERS, MISS, GIFT,
  get open() { return open; }, get busy() { return busy; }, get mode() { return mode; },
  get me() { return me; }, get run() { return run; }, get course() { return C; }, get cam() { return cam; },
  get courseKey() { return courseKey; }, get riderKey() { return riderKey; }, get drawn() { return drawn; },
  get tiltRun() { return tiltRun; }, get awake() { return !!awake; }, TILT,
  get puffs() { return puffs; }, get dprLevel() { return cam.dpr; },
  ready: () => loadArt(),
  // Puts the sled at z down the run, off the middle by x, heading straight down at speed v.
  place(z, x = 0, v) { me.z = z; me.x = C.cx(z) + x; me.psi = me.th = C.ang(z); if (v != null) me.v = v; me.trail = []; placeCam(0, true); },
  // A finger held at client x, y (or lifted with null).
  finger(x, y) { finger = x == null ? null : { id: 1, x, y }; },
  // Where a spot on the run is on screen (client pixels).
  toClient(x, z, y = 0) { const p = proj(x, y, z); return p && { x: p[0] * cam.s, y: p[1] * cam.s }; },
  get sledScreen() { return { x: me.sx, y: me.sy }; },
};
