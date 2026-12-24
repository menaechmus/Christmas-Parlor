// The big globe: a scene of its own, opened from the globe by the bookcase.
//
// - Drag it round, pinch or scroll to zoom (or + and −). It turns slowly until
//   you touch it.
// - 24 countries are colored, with an ornament on each. Tap one (or choose it
//   from the Countries card) and a card tells how Christmas is kept there:
//   Customs, History, Food. Drag the card by its title bar; the globe moves
//   over to stay in sight. Where the ornaments crowd, the first tap zooms in.
// - Santa: follow him on Christmas Eve, or watch a practice flight any day.
// The words are in customs.js, the map in atlasmap.js (fetched the first time
// the globe is opened), and where Santa is in santatrack.js.
//
// The globe is one canvas, drawn again only when something on it has changed.

import { clamp, lerp, ease, f1, makeRng, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, after, tween, time, still, reducedMotion } from '../core/loop.js';
import { play, setMuted } from '../core/sound.js';
import { store, save } from '../core/store.js';
import { clockNow } from '../core/clock.js';
import { closeCloseup, ICONS, syncButtons, tabs, movable, placePanel } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { flag } from '../core/flags.js';
import { COUNTRIES, countryById } from './customs.js';
import { byId as dishById } from './dishes.js';
import { santaAt, santaNow, flight, startPractice, endPractice } from './santatrack.js';
import { open as openFeast } from './feast.js';

// --- tunables ------------------------------------------------------------------------------------------
const HOME = { lon: 8, lat: 36 };      // how it is turned at first
const MAX_ZOOM = 4, MAX_LAT = 80;
const SPIN = 3;                        // degrees a second it turns by itself
const STEP = 0.1;                      // it's drawn again after turning this far (degrees)
const CROWD_ZOOM = 2.2;                // below this, a tap among several ornaments zooms in
const LABEL_ZOOM = 1.6;                // the names show from here
const FINGER = 22, MOUSE = 9;          // how near an ornament a tap must be (px)
const PRESENTS = 2.4e9;                // what Santa delivers in a night
const FINE = 2.5;                      // the map's lines are cut at least this fine (degrees), to bend with the globe

const RAD = Math.PI / 180;
const TINT = { red: ['#c55a4d', '#e08573'], green: ['#5d9a66', '#84bd8b'], gold: ['#d9a740', '#f3cd72'] };
const BALL = { red: 'gold', green: 'red', gold: 'green' };   // the ornament that shows up on each tint
const BALLS = { red: ['#ff9a8a', '#d3222c', '#7a0e16'], green: ['#a8e4ae', '#2c8a48', '#0f4424'], gold: ['#fff3c0', '#e8b83a', '#8a5e12'] };

let root = null, els = {}, ctx = null;
let isOpen = false, busy = false, hintOff = null;
let W = 0, H = 0, dpr = 1, top = 0;
const view = { lon: HOME.lon, lat: HOME.lat, zoom: 1 };
const geo = { cx: 0, cy: 0, r: 100 };        // the globe's place on screen, and its radius at zoom 1
let home = { ...geo };                       // where it stands with no card open
let dirty = true, drawn = { lon: 0, lat: 0 };
let spinning = false, vel = { lon: 0, lat: 0 }, fly = null;
let cur = null, tab = 'customs', tabset = null, moved = false, listing = false;
let hover = null, pop = 1;                   // pop: the chosen ornament's bounce
let follow = false, santa = null, santaAtT = -9, trail = [], lastStatus = '';
let map = null, mapWait = null;

export function init() {
  onFrame(update, 46, { every: 'frame' });
}

// --- the map ---------------------------------------------------------------------------------------------
const vec = (lon, lat) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};

function load() {
  mapWait ??= import('./atlasmap.js').then(m => { map = prepare(m); dirty = true; }).catch(error => {
    console.error(error);
    mapWait = null;                          // the next opening tries again
    if (isOpen) showHint('The map didn’t load. Check your connection, then open the globe again.', 8);
  });
  return mapWait;
}

// Turns the packed map into points on a unit ball, with what can be skipped
// when it's round the back: each edge's and shape's middle c, and s, the least
// its middle can face us (its dot with the view) and still have a point in sight.
function prepare({ UNIT, ARCS, BORDERS, INNER, POLYS, PICKS }) {
  const border = new Set(BORDERS), inner = new Set(INNER);
  const cap = vs => {
    const c = [0, 0, 0];
    for (const v of vs) for (let i = 0; i < v.length; i++) c[i % 3] += v[i];
    const m = Math.hypot(...c) || 1;
    c[0] /= m; c[1] /= m; c[2] /= m;
    let near = 1;
    for (const v of vs) for (let i = 0; i < v.length; i += 3) near = Math.min(near, v[i] * c[0] + v[i + 1] * c[1] + v[i + 2] * c[2]);
    return { c, s: near <= 0 ? -1 : -Math.sqrt(1 - near * near) };
  };
  const arcs = ARCS.map((a, id) => {
    const ll = [], v = [], cut = [], round = 360 / UNIT;
    let x = 0, y = 0;
    for (let i = 0; i < a.length; i += 2) {
      const px = x, py = y;
      x += a[i]; y += a[i + 1];
      if (i && Math.abs(x - px) > round / 2) x -= Math.sign(x - px) * round;      // over the date line, not round the world
      const lon = x * UNIT, lat = y * UNIT, lon0 = px * UNIT, lat0 = py * UNIT;
      // The map's own edges (the date line, the bottom of Antarctica) aren't coasts.
      const seam = i > 0 && ((Math.abs(lon) > 179.9 && Math.abs(lon0) > 179.9) || (lat < -89.9 && lat0 < -89.9)) ? 1 : 0;
      const n = i ? Math.max(1, Math.ceil(Math.max(Math.abs(lon - lon0) * Math.cos(lat * RAD), Math.abs(lat - lat0)) / FINE)) : 1;
      for (let k = 1; k <= n; k++) {
        const lo = i ? lerp(lon0, lon, k / n) : lon, la = i ? lerp(lat0, lat, k / n) : lat;
        ll.push(lo, la);
        v.push(...vec(lo, la));
        cut.push(seam);
      }
    }
    return { ll, v: Float32Array.from(v), n: ll.length / 2, cut, p: new Float32Array(v.length), at: -1, line: inner.has(id) ? null : border.has(id) ? 'border' : 'coast', ...cap([v]) };
  });
  const polys = POLYS.map(rings => {
    const used = rings.flat().map(i => arcs[i < 0 ? ~i : i]);
    const ll = rings.map(ring => ring.flatMap(i => {
      if (i >= 0) return arcs[i].ll;
      const back = [], a = arcs[~i].ll;
      for (let k = a.length - 2; k >= 0; k -= 2) back.push(a[k], a[k + 1]);
      return back;
    }));
    const lons = ll[0].filter((_, i) => !(i % 2)), lats = ll[0].filter((_, i) => i % 2);
    return { rings, ll, box: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], ...cap(used.map(a => a.v)) };
  });
  const picks = {};
  for (const [id, list] of Object.entries(PICKS)) picks[id] = list.map(i => polys[i]);
  return { arcs, polys, picks };
}

// Is a place inside a shape? (Crossings of its edges due east of it: odd means inside.)
function inside(poly, lon, lat) {
  const [x0, y0, x1, y1] = poly.box;
  if (lon < x0) lon += 360; else if (lon > x1) lon -= 360;       // (a shape over the date line runs on past 180)
  if (lon < x0 || lon > x1 || lat < y0 || lat > y1) return false;
  let odd = false;
  for (const p of poly.ll) {
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      if ((p[i + 1] > lat) !== (p[j + 1] > lat) && lon < ((p[j] - p[i]) * (lat - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd;
    }
  }
  return odd;
}

// --- from the ball to the screen and back -----------------------------------------------------------------
const cam = { r: [0, 0, 0], u: [0, 0, 0], f: [0, 0, 0] };       // right, up and towards us
function aim() {
  const a = view.lon * RAD, b = view.lat * RAD, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  cam.r = [-sa, ca, 0];
  cam.u = [-sb * ca, -sb * sa, cb];
  cam.f = [cb * ca, cb * sa, sb];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const radius = () => geo.r * view.zoom;
// Where a point of the ball is on screen: { x, y, z } (z above 0: on our side).
const project = v => ({ x: geo.cx + dot(v, cam.r) * radius(), y: geo.cy - dot(v, cam.u) * radius(), z: dot(v, cam.f) });
// The place under a point of the screen, or null off the globe.
function placeAt(x, y) {
  aim();
  const px = (x - geo.cx) / radius(), py = -(y - geo.cy) / radius(), rr = px * px + py * py;
  if (rr > 1) return null;
  const pz = Math.sqrt(1 - rr), v = [0, 1, 2].map(i => cam.r[i] * px + cam.u[i] * py + cam.f[i] * pz);
  return { lon: Math.atan2(v[1], v[0]) / RAD, lat: Math.asin(clamp(v[2], -1, 1)) / RAD };
}
const turnBetween = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;   // the short way round
const angleBetween = (a, b) => Math.acos(clamp(dot(vec(a.lon, a.lat), vec(b.lon, b.lat)), -1, 1)) / RAD;

// --- little pictures ---------------------------------------------------------------------------------------
const PIC = {
  list: icon('0 0 24 24', '<path d="M4 21V4" stroke="#c9a24a" stroke-width="1.800" stroke-linecap="round"/><path d="M5 4.600q3 -1.600 6 0t6 0v7q-3 1.600 -6 0t-6 0z" fill="#c1272d" stroke="#7a1218" stroke-width=".6"/><path d="M13 21V9" stroke="#c9a24a" stroke-width="1.800" stroke-linecap="round"/><path d="M14 9.600q2.200 -1.400 4.300 0t3.700 0v6.400q-1.800 1.400 -3.700 0t-4.300 0z" fill="#2c8a48" stroke="#0f4424" stroke-width=".6"/>'),
  santa: icon('0 0 24 24', '<path d="M4.200 16Q5 5.600 13 4.600Q18.600 4.200 20.600 9.800L19 10.400Q17.200 8 15.600 8.600Q18.600 11.600 18.800 16Z" fill="#c1272d" stroke="#7a1218" stroke-width=".6"/><path d="M7 14Q7.600 8 12.600 6.600" stroke="#f08a80" stroke-width="1.200" fill="none" stroke-linecap="round"/><rect x="2.400" y="15.200" width="18.600" height="4.800" rx="2.400" fill="#fff8ea" stroke="#c8b898" stroke-width=".6"/><circle cx="20.200" cy="11.200" r="2.300" fill="#fff8ea" stroke="#c8b898" stroke-width=".6"/>'),
  stop: icon('0 0 24 24', '<circle cx="12" cy="12" r="9.600" fill="#8a1f28" stroke="#e8c46a" stroke-width="1.200"/><rect x="8.200" y="8.200" width="7.600" height="7.600" rx="1.200" fill="#fff6dc"/>'),
  customs: icon('0 0 24 24', '<circle cx="12" cy="11.600" r="7" fill="none" stroke="#2c7440" stroke-width="4.600"/><path d="M7 7.600l-2 -2M12 4.600v-2.600M17 7.600l2 -2M19 12h2.600M5 12H2.400M6.800 16.600l-2 2M17.200 16.600l2 2" stroke="#3f9a58" stroke-width="1.500" stroke-linecap="round"/><g fill="#d3222c"><circle cx="7" cy="9" r="1.300"/><circle cx="17" cy="9" r="1.300"/><circle cx="12" cy="4.900" r="1.300"/><circle cx="6.200" cy="14" r="1.300"/><circle cx="17.800" cy="14" r="1.300"/></g><path d="M12 18.600L7.400 16v6.400zM12 18.600L16.600 16v6.400z" fill="#c1272d" stroke="#7a1218" stroke-width=".5"/><circle cx="12" cy="18.800" r="1.500" fill="#e0525a"/>'),
  history: icon('0 0 24 24', '<path d="M6 4h11q2 0 2 2v12H8z" fill="#f6e6c4" stroke="#b08a50" stroke-width=".8"/><path d="M4 5.600Q4 3.600 6 3.600T8 5.600V8H4z" fill="#e2c68e" stroke="#b08a50" stroke-width=".8"/><path d="M8 18.400q0 2 2 2h10.600q1.600 0 1.600 -2.400H8.200" fill="#e2c68e" stroke="#b08a50" stroke-width=".8"/><path d="M10 7.400h6.600M10 10h6.600M10 12.600h4.400" stroke="#8a5a30" stroke-width="1.100"/>'),
  food: icon('0 0 24 24', '<ellipse cx="12" cy="19.400" rx="10" ry="2.400" fill="#e8e2d4" stroke="#a89c84" stroke-width=".7"/><path d="M4 18Q3.600 7.600 12 7.600T20 18Q12 21 4 18z" fill="#5a2a16" stroke="#2e1208" stroke-width=".6"/><path d="M5 12.400Q7 6.800 12 6.800T19 12.400Q17.600 14.600 16 12.600Q14.600 15.600 12.600 12.800Q10.600 15.200 9 12.600Q7 14.800 5 12.400z" fill="#fff8ea" stroke="#d8c8a8" stroke-width=".5"/><path d="M12 6.800Q8 6.400 7.600 3.400Q10.600 2.600 12 6.800Q13.400 2.600 16.400 3.400Q16 6.400 12 6.800z" fill="#2f7a3e"/><circle cx="12" cy="6" r="1.500" fill="#d3222c"/>'),
  recipe: icon('0 0 24 24', '<path d="M14.600 11.400L22.400 8.600" stroke="#f3dcae" stroke-width="2.400" stroke-linecap="round"/><path d="M2 11h14.600v4.400q0 4 -4 4H6q-4 0 -4 -4z" fill="#f3dcae"/><ellipse cx="9.300" cy="11" rx="7.300" ry="1.900" fill="#fff6dc"/><path d="M6.400 7.600q-1.200 -1.400 0 -2.800t0 -2.600M10.600 7.600q-1.200 -1.400 0 -2.800t0 -2.600" stroke="#fff6dc" stroke-width="1.300" fill="none" stroke-linecap="round"/>'),
  plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/></svg>',
  minus: '<svg viewBox="0 0 24 24"><path d="M5 12h14" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/></svg>',
};
const pill = (cls, picture, label, title) => `<button type="button" class="pill ${cls}" title="${title}" aria-label="${title}"><span class="ico" aria-hidden="true">${picture}</span><span class="lbl">${label}</span></button>`;

// --- building ----------------------------------------------------------------------------------------------
function build() {
  root = document.createElement('div');
  root.id = 'atlas';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Christmas around the world');
  root.innerHTML = `
    <svg class="at-room" aria-hidden="true"></svg>
    <canvas class="at-globe" tabindex="-1" role="img" aria-label="A globe. Turn it with the arrow keys; the Countries button lists the countries."></canvas>
    <div class="at-zoom">
      <button type="button" class="round at-in" aria-label="Zoom in" title="Zoom in">${PIC.plus}</button>
      <button type="button" class="round at-out" aria-label="Zoom out" title="Zoom out">${PIC.minus}</button>
    </div>
    <div class="at-top">
      <button type="button" class="round at-close" aria-label="Back to the parlor" title="Back to the parlor">${ICONS.close}</button>
      <div class="at-name"><b class="at-title">Christmas around the world</b><span class="at-status" role="status"></span></div>
      ${pill('at-list', PIC.list, 'Countries', 'Choose a country from a list')}
      ${pill('at-santa', PIC.santa, 'Santa', 'Santa')}
      <button type="button" class="round at-sound"></button>
    </div>
    <div class="at-pop" role="dialog" tabindex="-1" hidden>
      <div class="at-head" tabindex="0" title="Drag to move" aria-label="Move this card: drag it, or use the arrow keys">
        <span class="at-grip" aria-hidden="true"></span><span class="at-flag"></span><h2></h2>
        <button type="button" class="at-x at-popx" aria-label="Close" title="Close">${ICONS.close}</button>
      </div>
      <div class="at-intro"></div>
      <div class="at-tabs"></div>
    </div>
    <div class="at-over" hidden></div>
    <p class="at-hint" role="status" aria-live="polite"></p>
    <div class="at-fade" aria-hidden="true"></div>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  els = {
    room: q('.at-room'), canvas: q('.at-globe'), zoom: q('.at-zoom'), in: q('.at-in'), out: q('.at-out'), top: q('.at-top'), close: q('.at-close'),
    name: q('.at-name'), status: q('.at-status'), list: q('.at-list'), santa: q('.at-santa'), sound: q('.at-sound'),
    pop: q('.at-pop'), head: q('.at-head'), flag: q('.at-flag'), title: q('.at-head h2'), popx: q('.at-popx'), intro: q('.at-intro'), tabs: q('.at-tabs'),
    over: q('.at-over'), hint: q('.at-hint'), fade: q('.at-fade'),
  };
  ctx = els.canvas.getContext('2d');
  const on = (node, fn, sound = 'click') => node.addEventListener('click', () => { if (sound) play(sound); fn(); });
  on(els.close, close);
  on(els.list, showList);
  on(els.santa, pressSanta);
  on(els.popx, () => unchoose());
  on(els.in, () => zoomBy(1.6));
  on(els.out, () => zoomBy(1 / 1.6));
  els.sound.addEventListener('click', () => {
    store.muted = !store.muted;
    setMuted(store.muted);
    save();
    syncButtons();
    syncSound();
    play('click');
  });
  movable(els.pop, els.head, () => { moved = true; settle(); });
  bindGlobe();
  root.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', onKeyDown);
  addEventListener('resize', () => { if (isOpen) layout(); });
}

// --- opening and leaving --------------------------------------------------------------------------------
// Opens the globe, with country `id` chosen if one is given. `now`: at once, fading in
// (from another scene, already black).
export function open(id, { tab: want, now = false } = {}) {
  if (isOpen || busy) return false;
  closeCloseup();
  if (!root) build();
  load();
  if (want) tab = want;
  if (now) {
    els.fade.classList.add('on');
    show(id);
    after(0.05, () => els.fade.classList.remove('on'));
    return true;
  }
  busy = true;
  document.getElementById('fade')?.classList.add('on');
  after(0.4, () => {
    busy = false;
    show(id);
    document.getElementById('fade')?.classList.remove('on');
  });
  return true;
}

function show(id) {
  isOpen = true;
  root.hidden = false;
  document.body.classList.add('touring');
  S.scene = 'atlas';
  syncSound();
  hideOver();
  hover = null;
  fly = null;
  vel = { lon: 0, lat: 0 };
  trail = [];
  santaAtT = -9;
  readSanta();
  follow = !id && santa.phase === 'flying';
  spinning = !id && !follow && !still && !reducedMotion;
  Object.assign(view, { ...HOME, zoom: 1 });
  if (follow) { Object.assign(view, santaView()); seedTrail(); }
  cur = null;
  els.pop.hidden = true;
  moved = false;
  layout();
  syncSanta();
  if (countryById[id]) choose(id);
  else {
    showHint(follow ? 'Santa is on his way! Tap a country to read about it' : 'Tap a country to see how Christmas is kept there', 4.5);
    els.canvas.focus({ preventScroll: true });
  }
  play('page', { gain: 0.5 });
}

function shut() {
  isOpen = false;
  busy = false;
  endPractice();
  hideOver();
  root.hidden = true;
  els.fade.classList.remove('on');
  document.body.classList.remove('touring');
  S.scene = null;
}

export function close() {
  if (!isOpen || busy) return false;
  busy = true;
  els.fade.classList.add('on');
  after(0.35, shut);
  return true;
}

// From a country's Food to its dish on the Christmas table; closing that comes back here.
function seeRecipe() {
  if (!isOpen || busy || !cur?.dish) return false;
  const { id, dish } = cur;
  busy = true;
  els.fade.classList.add('on');
  after(0.35, () => {
    shut();
    openFeast(dish, { label: 'Back to the globe', go: () => open(id, { tab: 'food', now: true }) });
  });
  return true;
}

function showHint(text, seconds = 3) {
  els.hint.textContent = text;
  els.hint.classList.add('show');
  hintOff?.();
  hintOff = after(seconds, () => els.hint.classList.remove('show'));
}

function syncSound() {
  els.sound.innerHTML = store.muted ? ICONS.muted : ICONS.sound;
  els.sound.title = store.muted ? 'Sound on' : 'Sound off';
  els.sound.setAttribute('aria-label', els.sound.title);
  els.sound.setAttribute('aria-pressed', String(!store.muted));
}

// --- the layout ------------------------------------------------------------------------------------------
let limits = { l: 8, r: 0 };                 // the sides of the top bar: what a phone's notch leaves
function layout() {
  W = innerWidth; H = innerHeight;
  dpr = Math.min(2, devicePixelRatio || 1);
  els.canvas.width = Math.round(W * dpr);
  els.canvas.height = Math.round(H * dpr);
  Object.assign(els.canvas.style, { width: `${W}px`, height: `${H}px` });
  const tall = W < H * 0.95, short = H < 480;
  root.classList.toggle('tall', tall);
  root.classList.toggle('short', short);
  root.classList.toggle('narrow', W < 720);
  const bar = els.top.getBoundingClientRect();
  top = Math.round(bar.bottom + 6);
  limits = { l: bar.left, r: bar.right };
  // The whole of it, ring, knob and foot, stands on the table.
  const r = Math.min(W * 0.43, (H - top - 10) / 2.72), spare = H - top - 10 - r * 2.72;
  home = { cx: W / 2, cy: Math.round(top + 8 + r * 1.2 + spare * 0.4), r };
  drawRoom(home.cy + r * 1.3);
  if (moved) { moved = false; placePanel(null, els.pop); }
  if (cur) fitPop();
  Object.assign(geo, standing());
  if (fly) Object.assign(fly.to, geo);
  placeControls();
  dirty = true;
}

// The widest clear part of the screen: all of it under the top bar, or beside the card, or over it.
function clearPart() {
  const all = { x: limits.l, y: top, w: limits.r - limits.l, h: H - top - 8 };
  if (els.pop.hidden) return all;
  const b = els.pop.getBoundingClientRect(), x1 = all.x + all.w, y1 = all.y + all.h;
  return [
    { x: all.x, y: all.y, w: b.left - all.x, h: all.h }, { x: b.right, y: all.y, w: x1 - b.right, h: all.h },
    { x: all.x, y: all.y, w: all.w, h: b.top - all.y }, { x: all.x, y: b.bottom, w: all.w, h: y1 - b.bottom },
  ].reduce((a, c) => (Math.min(c.w, c.h) > Math.min(a.w, a.h) ? c : a));
}

// Where the globe goes in it. With no card, or the card beside it, it stays on the table.
function standing() {
  if (els.pop.hidden) return { ...home };
  const a = clearPart();
  if (a.h > (H - top) * 0.9) return { cx: a.x + a.w / 2, cy: home.cy, r: Math.min(home.r, a.w * 0.45) };
  return { cx: a.x + a.w / 2, cy: a.y + a.h / 2, r: Math.min(a.w, a.h) * 0.44 };
}

let clear = { x: 0, y: 0, w: 0, h: 0 };      // the clear part, as last laid out
function placeControls() {
  const a = clear = clearPart(), box = els.zoom.getBoundingClientRect();
  Object.assign(els.zoom.style, { left: `${Math.round(a.x + 4)}px`, top: `${Math.round(a.y + a.h - box.height - 6)}px` });
  Object.assign(els.hint.style, { left: `${Math.round(a.x + a.w / 2)}px`, top: `${Math.round(a.y + 2)}px`, maxWidth: `${Math.round(Math.min(560, a.w - 12))}px` });
}

// Moves the globe over to the clear part, keeping what it shows.
function settle() {
  startFly({ lon: view.lon, lat: view.lat, zoom: view.zoom });
  placeControls();
}

// The wall's foot and the table it stands on.
function drawRoom(y) {
  const r = makeRng(7), out = [], edge = Math.min(H - 6, y + Math.max(60, (H - y) * 0.72));
  out.push(`<defs><linearGradient id="at-top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2814"/><stop offset=".25" stop-color="#7a4a28"/><stop offset="1" stop-color="#8f5a32"/></linearGradient>
    <linearGradient id="at-front" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a3218"/><stop offset="1" stop-color="#2e170a"/></linearGradient>
    <radialGradient id="at-glow" cx=".5" cy=".1" r=".8"><stop offset="0" stop-color="#ffd896" stop-opacity=".3"/><stop offset="1" stop-color="#1a0a04" stop-opacity=".35"/></radialGradient></defs>`);
  // A chair rail along the wall, and the tabletop.
  out.push(`<rect x="0" y="${f1(y - 26)}" width="${W}" height="26" fill="#5e3a22"/><rect x="0" y="${f1(y - 26)}" width="${W}" height="4" fill="#9a6a40"/><rect x="0" y="${f1(y - 22)}" width="${W}" height="2" fill="#3a2212"/>`);
  out.push(`<rect x="0" y="${f1(y)}" width="${W}" height="${f1(edge - y)}" fill="url(#at-top)"/>`);
  let grain = '';
  const depth = edge - y;
  for (let i = 0; i < 26; i++) {
    const p = (i + r()) / 26, gy = y + depth * p * p, x = r() * W * 0.8, w = W * (0.15 + r() * 0.4), b = (r() - 0.5) * 5 * p;
    grain += `M${f1(x)} ${f1(gy)}q${f1(w / 4)} ${f1(b)} ${f1(w / 2)} 0t${f1(w / 2)} 0`;
  }
  out.push(`<path d="${grain}" stroke="#3a1c0a" stroke-width="1" fill="none" opacity=".35"/><rect x="0" y="${f1(y)}" width="${W}" height="${f1(depth)}" fill="url(#at-glow)"/>`);
  out.push(`<rect x="0" y="${f1(edge)}" width="${W}" height="${f1(H - edge)}" fill="url(#at-front)"/><rect x="0" y="${f1(edge - 1)}" width="${W}" height="3" fill="#c08a54"/>`);
  // Evergreens along the back of the table, with berries and gold balls.
  const k = clamp(W / 900, 0.55, 1.1), step = 13 * k;
  let green = '', dark = '', dots = '';
  for (let x = -6, i = 0; x < W + 10; x += step, i++) {
    const gy = y + 3 + Math.sin(i * 1.7) * 3 * k;
    for (let j = 0; j < 5; j++) {
      const a = -Math.PI * (0.12 + 0.19 * j) + Math.sin(i * 3.1 + j) * 0.2, L = (15 + 5 * Math.sin(i * 2.3 + j * 1.4)) * k;
      const s = `M${f1(x)} ${f1(gy)}l${f1(Math.cos(a) * L * 1.15)} ${f1(Math.sin(a) * L)}`;
      if ((i + j) % 3) green += s; else dark += s;
    }
    if (i % 4 === 1) dots += `<circle cx="${f1(x)}" cy="${f1(gy - 4 * k)}" r="${f1(2.7 * k)}" fill="#d3222c"/><circle cx="${f1(x - 0.9 * k)}" cy="${f1(gy - 5 * k)}" r="${f1(0.8 * k)}" fill="#ffc4c4"/><circle cx="${f1(x + 5 * k)}" cy="${f1(gy - k)}" r="${f1(2.5 * k)}" fill="#a8141e"/>`;
    if (i % 9 === 5) dots += `<circle cx="${f1(x)}" cy="${f1(gy - 3 * k)}" r="${f1(6 * k)}" fill="#c8922e"/><circle cx="${f1(x - 1.2 * k)}" cy="${f1(gy - 4.4 * k)}" r="${f1(4.3 * k)}" fill="#e8bc54"/><circle cx="${f1(x - 2.4 * k)}" cy="${f1(gy - 5.6 * k)}" r="${f1(1.5 * k)}" fill="#fff3c8"/>`;
  }
  out.push(`<rect x="0" y="${f1(y + 4)}" width="${W}" height="${f1(7 * k)}" fill="#1a0a04" opacity=".35"/><path d="${dark}" stroke="#17442a" stroke-width="${f1(2.6 * k)}" stroke-linecap="round" fill="none"/><path d="${green}" stroke="#2f7a44" stroke-width="${f1(2.3 * k)}" stroke-linecap="round" fill="none"/>${dots}`);
  setAttr(els.room, 'viewBox', `0 0 ${W} ${H}`);
  els.room.innerHTML = out.join('');
}

// --- drawing the globe --------------------------------------------------------------------------------------
// In units where the globe's radius is 100, so these paints never change.
let paint = null;
function paints() {
  if (paint) return paint;
  const radial = (x, y, r0, r1, stops, x1 = x, y1 = y) => { const g = ctx.createRadialGradient(x, y, r0, x1, y1, r1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  const linear = (x0, y0, x1, y1, stops) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => g.addColorStop(o, c)); return g; };
  return (paint = {
    ocean: radial(-34, -40, 6, 150, [[0, '#8fbfcb'], [0.45, '#4f8ea3'], [0.8, '#2c6480'], [1, '#1c465f']]),
    shade: radial(-36, -44, 4, 148, [[0, 'rgba(255,250,230,.34)'], [0.28, 'rgba(255,250,230,.06)'], [0.55, 'rgba(20,12,20,0)'], [0.82, 'rgba(20,12,24,.2)'], [1, 'rgba(14,8,18,.55)']]),
    ring: linear(-90, -90, 90, 90, [[0, '#fbe8ac'], [0.22, '#d8a948'], [0.42, '#8a6220'], [0.55, '#c9973a'], [0.7, '#f3d98a'], [0.86, '#a87a2a'], [1, '#6a4814']]),
    brass: linear(-9, 0, 9, 0, [[0, '#8a6220'], [0.3, '#fbe8ac'], [0.6, '#c9973a'], [1, '#6a4814']]),
    wood: linear(-46, 0, 46, 0, [[0, '#2e1608'], [0.18, '#6e4022'], [0.38, '#a86c3c'], [0.62, '#7a4826'], [1, '#2a1306']]),
    stem: linear(-13, 0, 13, 0, [[0, '#2e1608'], [0.32, '#b0743f'], [0.62, '#7a4826'], [1, '#2a1306']]),
    glow: radial(0, 0, 0, 30, [[0, 'rgba(255,220,130,.85)'], [0.4, 'rgba(255,205,100,.35)'], [1, 'rgba(255,200,90,0)']]),
  });
}

// The foot: a turned stem on a round base, and the brass saddle the ring sits in.
function drawFoot(p) {
  ctx.fillStyle = 'rgba(16,6,2,.5)';
  ctx.beginPath(); ctx.ellipse(5, 139, 58, 7.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = p.wood;
  ctx.beginPath(); ctx.moveTo(-44, 133); ctx.bezierCurveTo(-46, 142, 46, 142, 44, 133); ctx.bezierCurveTo(40, 128, 22, 129, 15, 125); ctx.lineTo(-15, 125); ctx.bezierCurveTo(-22, 129, -40, 128, -44, 133); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,160,.5)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-42.5, 133.5); ctx.bezierCurveTo(-38, 138, 38, 138, 42.5, 133.5); ctx.stroke();
  ctx.fillStyle = p.stem;
  ctx.beginPath(); ctx.moveTo(-13, 127); ctx.bezierCurveTo(-13, 123, -6, 123, -6, 120.5); ctx.bezierCurveTo(-11, 119, -11, 115, -7, 113.5); ctx.lineTo(7, 113.5); ctx.bezierCurveTo(11, 115, 11, 119, 6, 120.5); ctx.bezierCurveTo(6, 123, 13, 123, 13, 127); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(30,12,4,.6)'; ctx.lineWidth = 0.7;
  ctx.beginPath(); ctx.moveTo(-6, 120.5); ctx.lineTo(6, 120.5); ctx.moveTo(-12.6, 126); ctx.quadraticCurveTo(0, 129, 12.6, 126); ctx.stroke();
  ctx.fillStyle = p.brass;
  ctx.beginPath(); ctx.moveTo(-9, 106); ctx.quadraticCurveTo(0, 109.5, 9, 106); ctx.lineTo(7.4, 114.4); ctx.quadraticCurveTo(0, 116.4, -7.4, 114.4); ctx.closePath(); ctx.fill();
}

// The brass ring round it, with its degrees cut in, and the pins it turns on.
function drawRing(p) {
  ctx.fillStyle = p.ring;
  ctx.beginPath(); ctx.arc(0, 0, 110, 0, 7); ctx.arc(0, 0, 103.6, 7, 0, true); ctx.fill('evenodd');
  ctx.strokeStyle = 'rgba(70,44,8,.75)'; ctx.lineWidth = 0.5;
  ctx.beginPath(); ctx.arc(0, 0, 110, 0, 7); ctx.moveTo(103.6, 0); ctx.arc(0, 0, 103.6, 0, 7);
  for (let i = 0; i < 72; i++) {
    const a = i * 5 * RAD, r1 = i % 6 ? (i % 2 ? 105.6 : 106.6) : 108.6;
    ctx.moveTo(Math.cos(a) * 104, Math.sin(a) * 104); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,206,.85)'; ctx.lineWidth = 0.8;
  ctx.beginPath(); ctx.arc(0, 0, 109, 3.5, 4.9); ctx.stroke();
  ctx.fillStyle = p.brass;
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.rect(-1.7, s > 0 ? 98.6 : -104.4, 3.4, 5.8); ctx.fill(); }
  ctx.beginPath(); ctx.rect(-3.4, -113.4, 6.8, 4); ctx.arc(0, -116.4, 4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,224,.9)';
  ctx.beginPath(); ctx.arc(-1.2, -117.6, 1.1, 0, 7); ctx.fill();
}

let stamp = 0;
function place(a) {                          // an edge's points this frame, on a unit disc
  if (a.at === stamp) return;
  a.at = stamp;
  const { v, p } = a, [r0, r1] = cam.r, [u0, u1, u2] = cam.u, [f0, f1x, f2] = cam.f;
  for (let i = 0; i < v.length; i += 3) {
    p[i] = v[i] * r0 + v[i + 1] * r1;
    p[i + 1] = -(v[i] * u0 + v[i + 1] * u1 + v[i + 2] * u2);
    p[i + 2] = v[i] * f0 + v[i + 1] * f1x + v[i + 2] * f2;
  }
}
const inSight = a => dot(a.c, cam.f) > a.s;

// Adds a shape's outline to the path. What is round the back is drawn in to the globe's edge.
function outline(poly) {
  for (const ring of poly.rings) {
    let first = true;
    for (const i of ring) {
      const a = map.arcs[i < 0 ? ~i : i], { p, n } = a;
      place(a);
      for (let k = 0; k < n; k++) {
        const o = (i < 0 ? n - 1 - k : k) * 3;
        let x = p[o] * 100, y = p[o + 1] * 100;
        if (p[o + 2] < 0) { const m = 100 / (Math.hypot(x, y) || 1); x *= m; y *= m; }
        if (first) { ctx.moveTo(x, y); first = false; } else ctx.lineTo(x, y);
      }
    }
    ctx.closePath();
  }
}
// Adds an edge's line, where it's on our side.
function line(a) {
  place(a);
  const { p, n, cut } = a;
  let pen = false;
  for (let k = 0; k < n; k++) {
    const o = k * 3;
    if (p[o + 2] <= 0) { pen = false; continue; }
    if (pen && !cut[k]) ctx.lineTo(p[o] * 100, p[o + 1] * 100); else ctx.moveTo(p[o] * 100, p[o + 1] * 100);
    pen = true;
  }
}

function drawGrid() {
  ctx.beginPath();
  const run = (n, at) => {
    let pen = false;
    for (let i = 0; i <= n; i++) {
      const v = at(i / n);
      if (dot(v, cam.f) <= 0) { pen = false; continue; }
      const x = dot(v, cam.r) * 100, y = -dot(v, cam.u) * 100;
      if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      pen = true;
    }
  };
  for (let lat = -60; lat <= 60; lat += 20) run(90, t => vec(t * 360 - 180, lat));
  for (let lon = -180; lon < 180; lon += 20) run(40, t => vec(lon, t * 160 - 80));
  ctx.stroke();
}

function draw() {
  dirty = false;
  drawn = { lon: view.lon, lat: view.lat };
  stamp++;
  aim();
  const p = paints(), R = radius(), px = 100 / R;                 // px: a screen pixel in the globe's units
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, els.canvas.width, els.canvas.height);
  const k = (R / 100) * dpr;
  ctx.setTransform(k, 0, 0, k, geo.cx * dpr, geo.cy * dpr);
  ctx.lineJoin = ctx.lineCap = 'round';
  if (geo.cy + R * 1.05 < H) drawFoot(p);
  ctx.fillStyle = 'rgba(24,12,8,.6)';
  ctx.beginPath(); ctx.arc(0, 0, 104.5, 0, 7); ctx.fill();
  ctx.fillStyle = p.ocean;
  ctx.beginPath(); ctx.arc(0, 0, 100, 0, 7); ctx.fill();
  ctx.save();
  ctx.clip();                                                    // (coasts at the very edge would spill over it)
  if (map) {
    const polys = map.polys.filter(inSight), lines = map.arcs.filter(a => a.line && inSight(a));
    // A pale wash of shallow water round the coasts, as on an old map.
    const coasts = () => { ctx.beginPath(); lines.forEach(a => { if (a.line === 'coast') line(a); }); };
    ctx.strokeStyle = 'rgba(206,232,226,.3)'; ctx.lineWidth = 7 * px * Math.sqrt(view.zoom);
    coasts(); ctx.stroke();
    ctx.beginPath();
    polys.forEach(outline);
    ctx.fillStyle = '#ecdfb6'; ctx.fill('evenodd');
    for (const c of COUNTRIES) {
      const mine = map.picks[c.id].filter(inSight);
      if (!mine.length) continue;
      ctx.beginPath();
      mine.forEach(outline);
      ctx.fillStyle = TINT[c.tint][c === cur || c.id === hover ? 1 : 0];
      ctx.fill('evenodd');
    }
    ctx.strokeStyle = 'rgba(88,58,26,.5)'; ctx.lineWidth = 0.9 * px;
    ctx.beginPath(); lines.forEach(a => { if (a.line === 'border') line(a); }); ctx.stroke();
    ctx.strokeStyle = '#6b4a26'; ctx.lineWidth = 1.1 * px;
    coasts(); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255,240,196,.2)'; ctx.lineWidth = 0.8 * px;
  drawGrid();
  if (map && cur) {
    ctx.beginPath();
    for (const poly of map.picks[cur.id]) for (const ring of poly.rings) for (const i of ring) line(map.arcs[i < 0 ? ~i : i]);
    ctx.strokeStyle = 'rgba(70,24,8,.75)'; ctx.lineWidth = 5 * px; ctx.stroke();
    ctx.strokeStyle = '#fff2c0'; ctx.lineWidth = 2.4 * px; ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = p.shade;
  ctx.beginPath(); ctx.arc(0, 0, 100, 0, 7); ctx.fill();
  if (geo.r * view.zoom * 1.1 < Math.hypot(W, H)) drawRing(p);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawPole();
  drawTrail();
  drawPins();
  if (santa?.phase === 'flying') { const at = project(vec(santa.lon, santa.lat)); if (at.z > 0) drawSleigh(at.x, at.y, p); }
}

// --- the ornaments, the pole and the sleigh --------------------------------------------------------------------
const pinR = () => clamp(geo.r * 0.03 * Math.sqrt(view.zoom), 6.5, 11);
const sprites = new Map();
function ball(kind, r) {
  const key = `${kind} ${r.toFixed(1)} ${dpr}`;
  let c = sprites.get(key);
  if (c) return c;
  if (sprites.size > 60) sprites.clear();
  c = document.createElement('canvas');
  c.width = c.height = Math.ceil(r * 4 * dpr);
  const g = c.getContext('2d'), [hi, mid, lo] = BALLS[kind];
  g.scale(dpr, dpr);
  g.translate(r * 2, r * 2);
  g.fillStyle = 'rgba(20,8,4,.35)';
  g.beginPath(); g.ellipse(r * 0.22, r * 0.34, r * 1.02, r, 0, 0, 7); g.fill();
  g.fillStyle = '#c9973a'; g.strokeStyle = '#6a4814'; g.lineWidth = r * 0.1;
  g.beginPath(); g.rect(-r * 0.32, -r * 1.24, r * 0.64, r * 0.4); g.fill(); g.stroke();
  g.lineWidth = r * 0.14; g.strokeStyle = '#e8c46a';
  g.beginPath(); g.arc(0, -r * 1.36, r * 0.2, 0, 7); g.stroke();
  const shine = g.createRadialGradient(-r * 0.36, -r * 0.4, r * 0.06, -r * 0.1, -r * 0.1, r * 1.12);
  shine.addColorStop(0, '#fff'); shine.addColorStop(0.16, hi); shine.addColorStop(0.55, mid); shine.addColorStop(1, lo);
  g.fillStyle = shine;
  g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
  g.strokeStyle = 'rgba(40,10,6,.7)'; g.lineWidth = 0.8;
  g.stroke();
  sprites.set(key, c);
  return c;
}

// Where each country's ornament is now: [{ c, x, y, z, r }], the ones in sight, nearest last.
function pins() {
  const r = pinR();
  return COUNTRIES.map(c => ({ c, ...project(c.v ??= vec(c.lon, c.lat)), r: c === cur ? r * 1.35 * pop : c.id === hover ? r * 1.2 : r }))
    .filter(q => q.z > 0.12).sort((a, b) => (a.c === cur) - (b.c === cur) || a.z - b.z);
}

function drawPins() {
  const list = pins();
  for (const q of list) {
    const s = q.r * 4, sprite = ball(BALL[q.c.tint], Math.round(q.r * 2) / 2 || 0.5);
    ctx.globalAlpha = clamp((q.z - 0.12) / 0.16, 0, 1);
    if (q.c === cur) { ctx.fillStyle = 'rgba(255,236,170,.5)'; ctx.beginPath(); ctx.arc(q.x, q.y, q.r * 1.55, 0, 7); ctx.fill(); }
    ctx.drawImage(sprite, q.x - s / 2, q.y - s / 2, s, s);
  }
  // Their names: the chosen one's, the one pointed at, and all that fit once it's zoomed in.
  const size = W < 720 ? 12.5 : 14, taken = list.map(q => [q.x - q.r, q.y - q.r * 1.5, q.x + q.r, q.y + q.r]);
  ctx.font = `600 ${size}px Georgia, serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  for (const q of [...list].reverse()) {
    if (q.c !== cur && q.c.id !== hover && view.zoom < LABEL_ZOOM) continue;
    const w = (q.c.w ??= {})[size] ??= ctx.measureText(q.c.place).width;
    const low = q.y + q.r + size * 0.8, high = q.y - q.r * 1.7 - size * 0.6, side = w / 2 + 5 + q.r, slip = w / 2 - q.r;
    const spots = [[q.x, low], [q.x, high], [q.x + side, q.y], [q.x - side, q.y], [q.x + slip, low], [q.x - slip, low], [q.x + slip, high], [q.x - slip, high]];
    for (const [x, y] of spots) {
      const box = [x - w / 2 - 2, y - size * 0.6, x + w / 2 + 2, y + size * 0.6];
      // (Never cut off by the edge of what's clear, but for the chosen one's.)
      if (q.c !== cur && (box[0] < clear.x || box[1] < clear.y || box[2] > clear.x + clear.w || box[3] > clear.y + clear.h)) continue;
      if (taken.some(t => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1])) continue;
      // (Nor nearer another ornament than its own: it would seem to name that one.)
      const own = Math.hypot(x - q.x, y - q.y);
      if (list.some(o => o !== q && Math.hypot(x - o.x, y - o.y) < own)) continue;
      taken.push(box);
      ctx.globalAlpha = clamp((q.z - 0.12) / 0.16, 0, 1);
      ctx.strokeStyle = 'rgba(255,248,222,.92)'; ctx.lineWidth = 3.6; ctx.strokeText(q.c.place, x, y);
      ctx.fillStyle = q.c === cur ? '#8a1218' : '#2e1608'; ctx.fillText(q.c.place, x, y);
      break;
    }
  }
  ctx.globalAlpha = 1;
}

// A candy-striped pole at the top of the world, with Santa's sleigh by it when he's home.
function drawPole() {
  const at = project([0, 0, 1]);
  if (at.z < 0.03) return;
  const h = clamp(radius() * 0.085, 13, 30), w = h * 0.2, s = Math.sin(view.lat * RAD), y1 = at.y - h * Math.max(0.35, Math.cos(view.lat * RAD) + 0.15);
  const snow = ctx.createRadialGradient(at.x - h * 0.2, at.y - h * 0.2 * s, h * 0.05, at.x, at.y, h * 0.66);
  snow.addColorStop(0, '#fff'); snow.addColorStop(0.6, '#eef5fb'); snow.addColorStop(1, '#b4cbdc');
  ctx.fillStyle = snow;
  ctx.beginPath(); ctx.ellipse(at.x, at.y, h * 0.62, h * 0.62 * Math.max(0.3, s), 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(90,120,150,.35)';
  ctx.beginPath(); ctx.ellipse(at.x + w * 0.8, at.y + 1, h * 0.3, h * 0.11, 0, 0, 7); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.rect(at.x - w / 2, y1, w, at.y - y1); ctx.fillStyle = '#fff'; ctx.fill(); ctx.clip();
  ctx.strokeStyle = '#c1272d'; ctx.lineWidth = w * 0.5;
  ctx.beginPath();
  for (let y = at.y + w; y > y1 - w; y -= w * 1.05) { ctx.moveTo(at.x - w, y); ctx.lineTo(at.x + w, y - w * 1.1); }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(70,20,16,.7)'; ctx.lineWidth = 0.7; ctx.strokeRect(at.x - w / 2, y1, w, at.y - y1);
  ctx.drawImage(ball('gold', 4), at.x - 8, y1 - 10, 16, 16);
  if (santa && santa.phase !== 'flying') drawSleigh(at.x + h * 1.5, at.y - h * 0.1, null, 0.7);
}

// Santa's sleigh, drawn heading west (the way he goes), about 56 px long.
function drawSleigh(x, y, p, k = 1) {
  const s = k * clamp(radius() / 260, 0.72, 1.15);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (p) { ctx.fillStyle = p.glow; ctx.beginPath(); ctx.arc(0, 0, 30, 0, 7); ctx.fill(); }
  ctx.lineCap = ctx.lineJoin = 'round';
  const path = (d, fill, stroke, w = 1) => { const q = new Path2D(d); if (fill) { ctx.fillStyle = fill; ctx.fill(q); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.stroke(q); } };
  path('M-22 -5L2 -3', null, '#7a5216', 0.9);
  for (const [dx, dy, nose] of [[-14, -1.6, 0], [-27, -3.4, 1]]) {
    ctx.save();
    ctx.translate(dx, dy);
    path('M-4 2L-7.500 5.500L-9.500 4.500M-2.500 2.500L-5 7L-7 6.800M4 2L7.500 4.800L9.500 3.600M3 2.400L5.500 6.600L8 6.400', null, '#5a3418', 1.3);
    path('M-5.200 -1.200Q0 -3 5 -1.400Q6.600 .4 5 2.600Q0 4 -4.600 2.600Q-6 .6 -5.200 -1.200Z', '#96602f', '#4a2810', 0.5);
    path('M-4.600 1L-7.600 -4.600L-11 -4Q-12 -5.200 -10.400 -6.200L-7.400 -7.200Q-5.400 -6 -3 -1.600Z', '#a06a36', '#4a2810', 0.5);
    path('M-7.400 -7L-7.800 -11M-7.600 -9L-9.600 -10.400M-6.600 -6.800L-5 -10.600M-5.600 -9L-3.800 -9.600', null, '#6e4a22', 0.9);
    path('M5.400 -.6L7 -2', null, '#f3e4c8', 1.4);
    ctx.fillStyle = nose ? '#ff3a2a' : '#2a1408'; ctx.beginPath(); ctx.arc(-11.300, -4.700, nose ? 1.300 : 0.7, 0, 7); ctx.fill();
    ctx.restore();
  }
  // The sack, Santa, then the sleigh in front of them.
  path('M12 -5Q10 -14 17 -15.500Q24 -14 22.500 -4Z', '#8a5a2e', '#4a2810', 0.7);
  path('M15 -15.300L19 -15.600M16 -15L17 -17.400L18.600 -15.300', null, '#e8c46a', 1);
  path('M3.500 -4Q3 -11.500 7.500 -12Q12 -11.500 12 -4Z', '#c1272d', '#6a0e14', 0.6);
  path('M4 -8.600L-1 -6.200', null, '#c1272d', 2.6);
  ctx.fillStyle = '#f2c4a0'; ctx.beginPath(); ctx.arc(6.800, -13.500, 2.700, 0, 7); ctx.fill();
  path('M4.200 -12.800Q4.600 -8 7.600 -8.400Q10.400 -9 9.600 -13Q7 -11.200 4.200 -12.800Z', '#fff');
  path('M3.800 -14.800Q6 -20 10.500 -18.200L13 -15.200L9.800 -14.600Z', '#d3222c', '#6a0e14', 0.4);
  path('M3.600 -14.700L10 -14.500', null, '#fff', 1.7);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(13.200, -14.800, 1.400, 0, 7); ctx.fill();
  path('M-1.500 -5.500Q-3 -8 -.5 -8.500Q1.500 -8 1.500 -5L22 -5Q26 -9 25.500 -11.500Q28.500 -7 24.500 1.500Q23 4.500 19 4.500L4 4.500Q-1 3.500 -1.500 -5.500Z', '#b81f28', '#5e0a10', 0.8);
  path('M1.600 -3.600L22.600 -3.600', null, '#f0cc6a', 1.1);
  path('M3 2Q12 -3 21 2', null, '#f0cc6a', 0.8);
  path('M5 4.500L4 8M18.500 4.500L19.500 8M-5 5Q-6 8 -2 8L23 8Q27 8 27 5', null, '#e0b040', 1.3);
  ctx.restore();
}

function drawTrail() {
  if (trail.length < 2) return;
  ctx.beginPath();
  let pen = false;
  for (const v of trail) {
    const q = project(v);
    if (q.z <= 0) { pen = false; continue; }
    if (pen) ctx.lineTo(q.x, q.y); else ctx.moveTo(q.x, q.y);
    pen = true;
  }
  ctx.strokeStyle = 'rgba(80,40,8,.5)'; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.setLineDash([1, 6]);
  ctx.strokeStyle = '#ffe89a'; ctx.lineWidth = 3; ctx.stroke();
  ctx.setLineDash([]);
}

// --- what moves --------------------------------------------------------------------------------------------
function startFly(to, { place: at = standing(), seconds } = {}) {
  const away = angleBetween(view, to);
  spinning = false;
  vel = { lon: 0, lat: 0 };
  fly = {
    t: 0, sec: reducedMotion || still ? 0.01 : seconds ?? clamp(0.55 + away / 110, 0.6, 1.6),
    from: { ...view, ...geo }, to: { ...to, ...at }, turn: turnBetween(view.lon, to.lon),
    dip: 0.3 * clamp((away - 25) / 60, 0, 1),           // it draws back on a long trip
  };
}

function update(t, dt) {
  if (!isOpen) return;
  // Santa.
  const wasFlying = santa?.phase === 'flying', wasPractice = flight.on;
  if (flight.on || t - santaAtT > (santa?.phase === 'flying' ? 0.5 : 2)) readSanta();
  if (wasPractice && !flight.on) {
    follow = false;
    trail = [];
    showHint('And that’s the whole night: every present delivered!', 4);
    play('jingle');
    syncSanta();
  } else if (wasFlying !== (santa.phase === 'flying')) syncSanta();
  // Turning.
  if (fly) {
    const f = fly;
    f.t += dt;
    const q = Math.min(1, f.t / f.sec), e = ease.inOut(q);
    view.lon = f.from.lon + f.turn * e;
    view.lat = lerp(f.from.lat, f.to.lat, e);
    view.zoom = lerp(f.from.zoom, f.to.zoom, e) * (1 - f.dip * Math.sin(Math.PI * q));
    for (const k of ['cx', 'cy', 'r']) geo[k] = lerp(f.from[k], f.to[k], e);
    if (q >= 1) { fly = null; syncZoom(); }
    dirty = true;
  } else if (follow && santa.phase === 'flying' && !drag) {
    const to = santaView(), q = Math.min(1, dt * 2.5);
    view.lon += turnBetween(view.lon, to.lon) * q;
    view.lat += (to.lat - view.lat) * q;
  } else if (vel.lon || vel.lat) {
    view.lon += vel.lon * dt;
    view.lat = clamp(view.lat + vel.lat * dt, -MAX_LAT, MAX_LAT);
    const q = Math.exp(-dt * 3.2);
    vel.lon *= q; vel.lat *= q;
    if (Math.hypot(vel.lon, vel.lat) < 0.6) vel = { lon: 0, lat: 0 };
  } else if (spinning && !drag) view.lon += SPIN * dt;
  if (Math.abs(view.lon - drawn.lon) + Math.abs(view.lat - drawn.lat) >= STEP / view.zoom) dirty = true;
  if (dirty) draw();
}

// Where the globe turns to when it follows him.
const santaView = () => ({ lon: santa.lon, lat: clamp(santa.lat * 0.7, -40, 55) });

function readSanta() {
  santa = santaNow();
  santaAtT = time.t;
  if (santa.phase === 'flying') {
    const v = vec(santa.lon, santa.lat), last = trail[trail.length - 1];
    if (!last || dot(v, last) < 0.99965) { trail.push(v); dirty = true; }        // a step of 1.5 degrees
    if (trail.length > 70) trail.shift();
    if (flight.on) dirty = true;
  } else if (trail.length) { trail = []; dirty = true; }
  const text = `${flight.on ? 'Practice flight: ' : ''}${santa.text}${santa.phase === 'flying' ? ` ${Math.round(santa.delivered * PRESENTS).toLocaleString('en-US')} presents delivered.` : ''}`;
  if (text !== lastStatus) els.status.textContent = lastStatus = text;
}
// The last four hours of his way, when the globe is opened with him already off.
function seedTrail() {
  const now = clockNow().getTime();
  trail = [];
  for (let i = 40; i >= 0; i--) { const s = santaAt(now - i * 6 * 60e3); if (s.phase === 'flying') trail.push(vec(s.lon, s.lat)); }
}

// --- turning it by hand ---------------------------------------------------------------------------------------
let drag = null;                             // { x, y, moved, t, touch, pinch, held }
const fingers = new Map();
const free = () => { fly && Object.assign(geo, standing()); fly = null; spinning = false; vel = { lon: 0, lat: 0 }; dirty = true; };

function turnBy(dx, dy) {
  const k = 1 / (radius() * RAD);
  view.lon -= (dx * k) / Math.max(0.4, Math.cos(view.lat * RAD));
  view.lat = clamp(view.lat + dy * k, -MAX_LAT, MAX_LAT);
  dirty = true;
}
// Turns it so that `place` is under (x, y): tipping it moves both, so a few goes, each much nearer.
function hold(place, x, y) {
  for (let i = 0; i < 4; i++) {
    const now = placeAt(x, y);
    if (!now) return;
    view.lat = clamp(view.lat + place.lat - now.lat, -MAX_LAT, MAX_LAT);
    const then = placeAt(x, y);
    view.lon += turnBetween(then.lon, place.lon);
  }
}
// Zooms so that the place under (x, y) stays there (or `place`, once held by two fingers).
function zoomAt(x, y, zoom, place = placeAt(x, y)) {
  view.zoom = clamp(zoom, 1, MAX_ZOOM);
  if (place) hold(place, x, y);
  dirty = true;
  syncZoom();
}
function zoomBy(k) {
  const to = clamp((fly ? fly.to.zoom : view.zoom) * k, 1, MAX_ZOOM);
  startFly({ lon: fly ? fly.to.lon : view.lon, lat: fly ? fly.to.lat : view.lat, zoom: to }, { seconds: 0.3 });
  syncZoom(to);
}
function syncZoom(z = view.zoom) {
  els.in.disabled = z >= MAX_ZOOM - 0.01;
  els.out.disabled = z <= 1.01;
}

function bindGlobe() {
  const c = els.canvas;
  c.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { c.setPointerCapture(e.pointerId); } catch {}
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    free();
    if (fingers.size === 1) drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false, t: e.timeStamp, touch: e.pointerType !== 'mouse', on: !!placeAt(e.clientX, e.clientY) };
    else if (drag) { drag.moved = true; drag.pinch = pinch(); drag.held = placeAt(drag.pinch.x, drag.pinch.y); }
    c.focus({ preventScroll: true });
  });
  c.addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId);
    if (!f) { if (e.pointerType === 'mouse') point(e.clientX, e.clientY); return; }
    f.x = e.clientX; f.y = e.clientY;
    if (!drag) return;
    if (fingers.size > 1) {
      const p = pinch(), q = drag.pinch ?? p;
      if (!drag.held) turnBy(p.x - q.x, p.y - q.y);
      zoomAt(p.x, p.y, view.zoom * p.d / q.d, drag.held);
      drag.pinch = p;
      if (follow) { follow = false; syncSanta(); }
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < (drag.touch ? 9 : 5)) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = Math.max(0.008, (e.timeStamp - drag.t) / 1000);
    if (!drag.moved) { drag.moved = true; if (follow) { follow = false; syncSanta(); } setHover(null); }
    const was = { lon: view.lon, lat: view.lat };
    turnBy(dx, dy);
    vel = { lon: lerp(vel.lon, (view.lon - was.lon) / dt, 0.5), lat: lerp(vel.lat, (view.lat - was.lat) / dt, 0.5) };
    Object.assign(drag, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  });
  const end = e => {
    if (!fingers.delete(e.pointerId) || !drag) return;
    if (fingers.size) {                       // one finger left of a pinch: it goes on turning
      const f = [...fingers.values()][0];
      Object.assign(drag, { x: f.x, y: f.y, t: e.timeStamp, pinch: null });
      vel = { lon: 0, lat: 0 };
      return;
    }
    const d = drag;
    drag = null;
    if (e.type === 'pointercancel') { vel = { lon: 0, lat: 0 }; return; }
    if (!d.moved) { vel = { lon: 0, lat: 0 }; tap(e.clientX, e.clientY, d.touch); return; }
    // Let go while moving, it runs on a little; held still first, it stays.
    if (e.timeStamp - d.t > 80 || reducedMotion) vel = { lon: 0, lat: 0 };
    vel = { lon: clamp(vel.lon, -240, 240), lat: clamp(vel.lat, -160, 160) };
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
  c.addEventListener('pointerleave', () => { if (!drag) setHover(null); });
  c.addEventListener('wheel', e => {
    e.preventDefault();
    free();
    if (follow) { follow = false; syncSanta(); }
    zoomAt(e.clientX, e.clientY, view.zoom * Math.exp(-clamp(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0022));
  }, { passive: false });
}
function pinch() {
  const [a, b] = [...fingers.values()];
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
}

// What a tap at (x, y) means: { pick: id }, { zoom: [lon, lat] } where ornaments crowd, { land: true }, or null.
function read(x, y, touch = false) {
  aim();
  const near = pins().map(q => ({ q, d: Math.hypot(q.x - x, q.y - y) })).filter(n => n.d < (touch ? FINGER : MOUSE + n.q.r)).sort((a, b) => a.d - b.d);
  if (touch && view.zoom < CROWD_ZOOM && near.length > 1 && near[1].d - near[0].d < FINGER / 2) {
    const mid = near.reduce((m, n) => [m[0] + n.q.c.lon / near.length, m[1] + n.q.c.lat / near.length], [0, 0]);
    return { zoom: mid };
  }
  if (near.length && near[0].d <= near[0].q.r + 2) return { pick: near[0].q.c.id };
  const at = placeAt(x, y);
  if (at && map) {
    const c = COUNTRIES.find(c => map.picks[c.id].some(p => inside(p, at.lon, at.lat)));
    if (c) return { pick: c.id };
  }
  if (near.length) return { pick: near[0].q.c.id };
  return at && map?.polys.some(p => inside(p, at.lon, at.lat)) ? { land: true } : null;
}

function tap(x, y, touch) {
  const what = read(x, y, touch);
  if (!what) return;
  if (what.pick) { choose(what.pick); return; }
  if (what.zoom) {
    play('click');
    if (follow) { follow = false; syncSanta(); }
    startFly({ lon: what.zoom[0], lat: what.zoom[1], zoom: 2.4 });
    showHint('Now tap the one you want', 2.4);
    return;
  }
  showHint('Tap a colored country', 2);
}

function point(x, y) {
  if (busy || listing) return;
  const what = read(x, y);
  setHover(what?.pick ?? null);
}
function setHover(id) {
  if (hover === id) return;
  hover = id;
  els.canvas.style.cursor = id ? 'pointer' : '';
  dirty = true;
}

// --- a country and its card ------------------------------------------------------------------------------------
export function choose(id, { quiet = false } = {}) {
  const c = countryById[id];
  if (!c || !isOpen) return false;
  hideOver();
  if (follow) { follow = false; syncSanta(); }
  cur = c;
  hover = null;
  els.pop.hidden = false;
  els.pop.setAttribute('aria-label', `Christmas in ${c.place}`);
  els.flag.innerHTML = flag(c.id);
  els.title.textContent = c.place;
  els.intro.innerHTML = `<p class="at-hello"><b dir="auto"${/[^\u0000-\u024f\u1e00-\u1eff]/.test(c.hello) ? ' class="upright"' : ''}>${c.hello}</b><span>${c.lang}${c.say ? `. Say “${c.say}”` : ''}</span></p>
    <dl><div><dt>The big day</dt><dd>${c.when}</dd></div><div><dt>Presents from</dt><dd>${c.gifts}</dd></div></dl>`;
  const words = list => pane => { pane.innerHTML = `<div class="at-words">${list.map(p => `<p>${p}</p>`).join('')}</div>`; };
  const dish = c.dish && dishById[c.dish];
  els.tabs.innerHTML = '';
  tabset = null;
  const want = tab, made = tabs(els.tabs, [
    { id: 'customs', label: 'Customs', icon: PIC.customs, build: words(c.customs) },
    { id: 'history', label: 'History', icon: PIC.history, build: words(c.history) },
    { id: 'food', label: 'Food', icon: PIC.food, build: pane => {
      words(c.food)(pane);
      if (!dish) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'at-recipe';
      b.innerHTML = `<span class="ico" aria-hidden="true">${PIC.recipe}</span><span class="lbl">See the recipe: ${dish.card}</span>`;
      b.addEventListener('click', () => { play('click'); seeRecipe(); });
      pane.appendChild(b);
    } },
  ], { onShow: to => { if (tabset) tab = to; } });
  tabset = made;
  made.show(want);
  fitPop();
  startFly({ lon: c.lon, lat: clamp(c.lat, -MAX_LAT, MAX_LAT), zoom: c.z });
  syncZoom(c.z);
  placeControls();
  els.hint.classList.remove('show');
  if (!quiet) play('place');
  if (reducedMotion || still) pop = 1;
  else tween(0.5, q => { pop = Math.max(0.05, q); dirty = true; }, { ease: ease.outBack, every: 'frame', done: () => { pop = 1; } });
  els.pop.focus({ preventScroll: true });
  return true;
}

function unchoose() {
  if (!cur) return false;
  cur = null;
  els.pop.hidden = true;
  moved = false;
  startFly({ lon: view.lon, lat: view.lat, zoom: Math.min(view.zoom, 1.6) });
  syncZoom(fly.to.zoom);
  placeControls();
  els.canvas.focus({ preventScroll: true });
  return true;
}

// Sizes the card so that its longest tab fits with no scrolling, in smaller type if it must,
// and puts it beside the globe (or below it, on an upright screen) unless it has been moved.
function fitPop() {
  const tall = root.classList.contains('tall'), short = root.classList.contains('short'), p = els.pop;
  const w = tall ? Math.min(limits.r - limits.l, 560) : short ? Math.min(W * 0.52, 450) : clamp(W * 0.35, 330, 440);
  const room = tall ? (H - top) * 0.62 : H - top - 10;
  p.style.width = `${Math.round(w)}px`;
  p.classList.remove('compact', 'tiny', 'least');
  for (const level of ['', 'compact', 'tiny', 'least']) {
    if (level) p.classList.add(level);
    if (p.offsetHeight <= (tall && level !== 'least' ? (H - top) * 0.56 : room)) break;
  }
  if (moved) { const b = p.getBoundingClientRect(); placePanel({ x: b.left, y: b.top }, p); return; }
  const h = p.offsetHeight;
  placePanel(tall ? { x: (limits.l + limits.r - w) / 2, y: H - h - 8 } : { x: limits.r - w, y: top + Math.max(2, (H - top - 8 - h) * 0.45) }, p);
}

// --- the list of countries ----------------------------------------------------------------------------------------
function showList() {
  listing = true;
  const all = [...COUNTRIES].sort((a, b) => a.place.localeCompare(b.place));
  els.over.innerHTML = `<div class="at-card" role="dialog" aria-label="Countries" tabindex="-1"><div class="at-cardhead"><h2>Where would you like to go?</h2><button type="button" class="at-x" aria-label="Close" title="Close">${ICONS.close}</button></div>
    <div class="at-tiles">${all.map(c => `<button type="button" class="at-tile" data-id="${c.id}" aria-pressed="${c === cur}">${flag(c.id)}<span>${c.place}</span></button>`).join('')}</div></div>`;
  els.over.hidden = false;
  els.hint.classList.remove('show');
  els.over.querySelector('.at-x').addEventListener('click', () => { play('click'); hideOver(); els.list.focus({ preventScroll: true }); });
  els.over.querySelectorAll('.at-tile').forEach(b => b.addEventListener('click', () => choose(b.dataset.id)));
  (els.over.querySelector('[aria-pressed="true"]') || els.over.querySelector('.at-tile')).focus({ preventScroll: true });
}
function hideOver() {
  listing = false;
  els.over.hidden = true;
  els.over.innerHTML = '';
}

// --- Santa -----------------------------------------------------------------------------------------------------
// The button by what he's doing: a practice flight, ending it, or following him on the night.
function syncSanta() {
  const real = !flight.on && santa.phase === 'flying';
  const [label, title, picture] = flight.on ? ['End flight', 'End the practice flight', PIC.stop]
    : real ? [follow ? 'Following' : 'Follow Santa', follow ? 'Stop following Santa' : 'Follow Santa', PIC.santa]
    : ['Santa’s flight', 'Watch Santa’s practice flight', PIC.santa];
  els.santa.querySelector('.ico').innerHTML = picture;
  els.santa.querySelector('.lbl').textContent = label;
  els.santa.title = title;
  els.santa.setAttribute('aria-label', title);
  if (real) els.santa.setAttribute('aria-pressed', String(follow)); else els.santa.removeAttribute('aria-pressed');
  layoutTop();
}
// (The bar's height can change with its words.)
function layoutTop() {
  const was = top;
  if (Math.round(els.top.getBoundingClientRect().bottom + 6) !== was) layout();
}

function pressSanta() {
  if (flight.on) {
    endPractice();
    follow = false;
    trail = [];
    readSanta();
    startFly({ lon: view.lon, lat: HOME.lat, zoom: 1 });
  } else if (santa.phase === 'flying') {
    follow = !follow;
    if (follow) { unchoose(); startFly({ ...santaView(), zoom: 1 }); }
  } else {
    unchoose();
    startPractice();
    follow = true;
    trail = [];
    readSanta();
    startFly({ ...santaView(), lon: view.lon, zoom: 1 });
    play('jingle');
    showHint('Santa’s practice flight: the whole night in half a minute', 3.5);
  }
  syncZoom(fly?.to.zoom);
  syncSanta();
  dirty = true;
}

// --- keys --------------------------------------------------------------------------------------------------
function onKeyDown(e) {
  if (!isOpen || busy || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') {
    play('click');
    if (listing) { hideOver(); els.list.focus({ preventScroll: true }); } else if (cur) unchoose(); else close();
    e.preventDefault();
    return;
  }
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (listing) {
    if (!step) return;
    const list = [...els.over.querySelectorAll('.at-tile')], i = list.indexOf(document.activeElement), y0 = list[0].getBoundingClientRect().top;
    const cols = list.filter(n => Math.abs(n.getBoundingClientRect().top - y0) < 4).length;
    (i < 0 ? list[0] : list[i + step[0] + step[1] * cols])?.focus({ preventScroll: true });
    e.preventDefault();
    return;
  }
  if (e.key === '+' || e.key === '=') { zoomBy(1.6); e.preventDefault(); return; }
  if (e.key === '-' || e.key === '_') { zoomBy(1 / 1.6); e.preventDefault(); return; }
  if (!step) return;
  if (follow) { follow = false; syncSanta(); }
  const from = fly ? fly.to : view, by = 18 / view.zoom;
  startFly({ lon: from.lon + step[0] * by, lat: clamp(from.lat - step[1] * by, -MAX_LAT, MAX_LAT), zoom: from.zoom }, { seconds: 0.25 });
  e.preventDefault();
}

export const atlasApi = {
  open, close, choose, unchoose, showList, santa: pressSanta, seeRecipe, read, project: (lon, lat) => { aim(); return project(vec(lon, lat)); }, placeAt,
  ready: () => (load(), mapWait), pins: () => { aim(); return pins(); }, clearPart, els: () => els, view, geo,
  look(lon, lat, zoom = view.zoom) { free(); follow = false; Object.assign(view, { lon, lat, zoom: clamp(zoom, 1, MAX_ZOOM) }); syncZoom(); draw(); },
  tab: id => tabset?.show(id),
  inside: (id, lon, lat) => map.picks[id].some(p => inside(p, lon, lat)),
  get isOpen() { return isOpen; }, get busy() { return busy; }, get cur() { return cur?.id ?? null; }, get currentTab() { return tab; }, get listing() { return listing; },
  get santaIs() { return santa; }, get following() { return follow; }, get flying() { return !!fly; }, get spinning() { return spinning; }, get draws() { return stamp; }, get map() { return map; },
};
