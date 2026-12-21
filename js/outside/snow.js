// Falling snow, drawn on a canvas between the outdoor world and the room, so
// it only shows outdoors. How hard it snows follows the weather (weather.js):
// it comes with the clouds and tapers off as they go, with gusts of wind;
// snow builds up on the sills while it falls and melts away when it's clear.

import { noise1, clamp, params, makeRng } from '../core/util.js';
import { onFrame, still, reducedMotion } from '../core/loop.js';
import { S, WINDOWS, DOOR } from '../core/scene.js';
import { view, worldView } from '../core/camera.js';
import { wallPoint, wrapNear } from '../core/pano.js';
import { wx } from './weather.js';

const MAX = 720;
const flakes = [];
const r = makeRng(77);
let canvas, ctx, sprite, dpr = 1;
const gust = noise1(9);
const forced = params.has('snow') ? clamp(Number(params.get('snow')), 0, 1) : null;

export const weather = { intensity: 0.4, wind: 10, sill: 3 };

// Snowfall from 0 to 1, as the weather has it (or as &snow= forces it).
function intensityAt() {
  if (forced !== null) return forced;
  return clamp(wx.snow, 0, 1) * (reducedMotion ? 0.4 : 1);
}

function makeSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(240,246,255,.85)');
  grad.addColorStop(1, 'rgba(230,240,255,0)');
  x.fillStyle = grad;
  x.fillRect(0, 0, 32, 32);
  return c;
}

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
}

function spawn(f, w, top) {
  f.z = 0.25 + r() * 0.75;
  f.x = w.x + r() * (view.w / w.s + 200) - 100;
  f.y = top ? w.y - 20 - r() * 60 : w.y + r() * (view.h / w.s);
  f.phase = r() * 6.28;
}

export function initSnow(el) {
  canvas = el;
  ctx = canvas.getContext('2d');
  sprite = makeSprite();
  resize();
  addEventListener('resize', resize);
  const w = worldView();
  for (let i = 0; i < MAX; i++) {
    const f = {};
    spawn(f, w, false);
    flakes.push(f);
  }
  onFrame(update, 30, { every: 'frame' });
  onFrame(draw, 120, { every: 'frame' });
}

let lastView = null;
let sillTimer = 0;
function update(t, dt) {
  weather.intensity = intensityAt();
  weather.wind = 8 + 26 * gust(t / 14) + 18 * Math.max(0, gust(t / 3 + 50) - 0.4);
  const w = worldView();
  // A big jump of the view (going outside) scatters the flakes afresh.
  if (lastView && (Math.abs(w.s - lastView.s) / w.s > 0.3 || Math.abs(w.x - lastView.x) > view.w / w.s)) {
    for (const f of flakes) spawn(f, w, false);
  }
  lastView = w;
  if (still) return;
  const bottom = w.y + view.h / w.s + 20;
  const left = w.x - 120, right = w.x + view.w / w.s + 120;
  for (const f of flakes) {
    f.y += (18 + 46 * f.z) * dt;
    f.x += (weather.wind * (0.5 + f.z) + Math.sin(t * 1.3 + f.phase) * 10 * f.z) * dt;
    if (f.y > bottom) spawn(f, w, true);
    if (f.x > right) f.x -= right - left;
    else if (f.x < left) f.x += right - left;
  }
  // Snow gathers on the window sills while it falls.
  sillTimer += dt;
  if (sillTimer > 0.5) {
    weather.sill = clamp(weather.sill + (weather.intensity - 0.25) * sillTimer * 0.05, 2, 13);
    sillTimer = 0;
    drawSills();
  }
}

let drawnSill = -1;
function drawSills() {
  if (Math.abs(drawnSill - weather.sill) < 0.15) return;
  drawnSill = weather.sill;
  // In cm: up to about 4 cm of snow, heaped a little in the middle.
  const h = weather.sill * 0.32;
  for (const win of S.windows.length ? S.windows : WINDOWS) {
    if (!win.snow) continue;
    const pts = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const bump = Math.sin(t * Math.PI) ** 0.6 * (1 + 0.15 * Math.sin(t * 17));
      pts.push(wallPoint(win.wall, win.u1 - 2 + (win.u2 - win.u1 + 4) * t, win.h1 + 3 + h * bump, -10));
    }
    const base = [wallPoint(win.wall, win.u2 + 2, win.h1 + 3, -10), wallPoint(win.wall, win.u1 - 2, win.h1 + 3, -10)];
    win.snow.setAttribute('d', 'M' + [...pts, ...base].map(p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L') + 'Z');
  }
}

// Indoors the snow shows only through the windows and the door (the room is
// drawn over it): the screen boxes of those in view, or null outdoors.
function openings(w) {
  if (S.mode === 'outside') return null;
  const boxes = [];
  for (const o of [...WINDOWS, S.doorOpen ? DOOR : DOOR.glass]) {
    const x = (wrapNear(o.cx, w.x + view.w / w.s / 2) - o.cx + o.box.x - w.x) * w.s;
    const box = [x - 10, (o.box.y - w.y) * w.s - 10, x + o.box.w * w.s + 10, (o.box.y + o.box.h - w.y) * w.s + 10];
    if (box[2] > 0 && box[0] < view.w && box[3] > 0 && box[1] < view.h) boxes.push(box);
  }
  return boxes;
}

let blank = false;   // nothing drawn since the last clear
function draw() {
  const w = worldView();
  const count = Math.round(MAX * weather.intensity);
  // Nothing to draw behind a scene, with no opening in view, or when it isn't snowing.
  const boxes = S.scene || !count ? [] : openings(w);
  if (boxes && !boxes.length && blank) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  blank = !!boxes && !boxes.length;
  if (blank) return;
  for (let i = 0; i < count; i++) {
    const f = flakes[i];
    const sx = (f.x - w.x) * w.s, sy = (f.y - w.y) * w.s;
    if (sx < -10 || sy < -10 || sx > view.w + 10 || sy > view.h + 10) continue;
    if (boxes && !boxes.some(b => sx > b[0] && sx < b[2] && sy > b[1] && sy < b[3])) continue;
    const size = (1.2 + 3.2 * f.z) * Math.max(0.7, w.s);
    ctx.globalAlpha = 0.35 + 0.6 * f.z;
    ctx.drawImage(sprite, sx - size, sy - size, size * 2, size * 2);
  }
  ctx.globalAlpha = 1;
}
