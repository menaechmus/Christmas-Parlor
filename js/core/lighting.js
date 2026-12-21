// Night lighting for the room, on a canvas over it: a dim blue tint, opened up
// round each light (fire, tree, candles, sconces), then warm glows added on
// top for bulbs and flames. Turning the lamps off deepens the tint so the
// tree and the fire glow.

import { onFrame, time } from './loop.js';
import { S, WINDOWS, DOOR } from './scene.js';
import { view, roomCam } from './camera.js';
import { store } from './store.js';
import { clamp } from './util.js';
import { wrapNear } from './pano.js';
import { dayLight } from '../outside/weather.js';

const RES = 0.5;            // soft light needs few pixels
const lights = [];
const glows = [];
let canvas, ctx;
let dark = 0.3;
const sprites = new Map();

// A light that opens up the dark: x, y, radius (room units), power() 0..1.
export function addLight(light) { lights.push(light); return light; }
export function removeLight(light) { const i = lights.indexOf(light); if (i >= 0) lights.splice(i, 1); }

// A glow added on top: x, y (or xy() for moving ones), r, color '#rrggbb', power() 0..1.
export function addGlow(glow) { glows.push(glow); return glow; }
export function removeGlow(glow) { const i = glows.indexOf(glow); if (i >= 0) glows.splice(i, 1); }

function spriteFor(color) {
  let c = sprites.get(color);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const grad = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (color === 'hole') {
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.5, 'rgba(255,255,255,.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
  } else {
    const n = parseInt(color.slice(1), 16);
    const rgb = `${n >> 16},${(n >> 8) & 255},${n & 255}`;
    grad.addColorStop(0, `rgba(${rgb},.9)`);
    grad.addColorStop(0.3, `rgba(${rgb},.35)`);
    grad.addColorStop(1, `rgba(${rgb},0)`);
  }
  x.fillStyle = grad;
  x.fillRect(0, 0, 64, 64);
  sprites.set(color, c);
  return c;
}

function resize() {
  canvas.width = Math.max(1, Math.round(view.w * RES));
  canvas.height = Math.max(1, Math.round(view.h * RES));
  drawn = '';
}

export function initLighting(el) {
  canvas = el;
  ctx = canvas.getContext('2d');
  resize();
  addEventListener('resize', resize);
  onFrame(draw, 110, { every: 'frame' });
}

export const darkness = () => dark;

// Drawn again when the room's camera moves, or on an animation tick (the
// lights flicker and the tint fades on the ticks); outdoors or behind a
// scene, cleared once.
let drawn = '', since = 0;
function draw(t, dt) {
  since += dt;
  const away = S.mode === 'outside' || S.scene;
  const key = away ? 'away' : `${roomCam.x} ${roomCam.y} ${roomCam.s} ${time.tick} ${S.roomFade}`;
  if (key === drawn) return;
  drawn = key;
  dt = since;
  since = 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (away) return;
  // Brighter by day (daylight.js), a little less under cloud (weather.js), cosier at night.
  const target = (store.lamps ? 0.16 : 0.42) * (1 - 0.75 * dayLight());
  dark += (target - dark) * clamp(dt * 3, 0, 1);
  if (S.roomFade != null) ctx.globalAlpha = S.roomFade;
  ctx.fillStyle = `rgba(18,14,44,${dark.toFixed(3)})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const c = roomCam;
  const k = c.s * RES;
  ctx.setTransform(k, 0, 0, k, -c.x * k, -c.y * k);
  ctx.globalCompositeOperation = 'destination-out';
  // The windows and the door's glass show the night as it is.
  ctx.fillStyle = '#000';
  const cut = o => {
    const off = wrapNear(o.cx, c.cx) - o.cx;
    ctx.beginPath();
    o.pts.forEach((p, i) => (i ? ctx.lineTo(p.x + off, p.y) : ctx.moveTo(p.x + off, p.y)));
    ctx.closePath();
    ctx.fill();
  };
  WINDOWS.forEach(cut);
  cut(S.doorOpen ? DOOR : DOOR.glass);
  const hole = spriteFor('hole');
  for (const light of lights) {
    const p = light.power ? light.power() : 1;
    if (p <= 0.01) continue;
    ctx.globalAlpha = clamp(p, 0, 1);
    const r = light.r;
    const x = wrapNear(light.x, c.cx);
    if (Math.abs(x - c.cx) > c.w / 2 + r) continue;
    ctx.drawImage(hole, x - r, light.y - r, r * 2, r * 2);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const glow of glows) {
    const p = glow.power ? glow.power() : 1;
    if (p <= 0.01) continue;
    const at = glow.xy ? glow.xy() : glow;
    if (!at) continue;
    const r = glow.r;
    const x = wrapNear(at.x, c.cx);
    if (Math.abs(x - c.cx) > c.w / 2 + r) continue;
    ctx.globalAlpha = clamp(p, 0, 1) * (S.roomFade ?? 1);
    ctx.drawImage(spriteFor(glow.color), x - r, at.y - r, r * 2, r * 2);
  }
}
