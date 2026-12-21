// Particles: sparks, smoke, steam, confetti, crumbs, sparkles, music notes
// and puffs of snow. Each lives in the room or in the outdoor world and is
// drawn only when that place is on screen.

import { onFrame } from './loop.js';
import { S } from './scene.js';
import { view, roomCam, worldView } from './camera.js';
import { rand, rr, pick, TAU } from './util.js';
import { P } from './pano.js';

const parts = [];
const LIMIT = 900;
let canvas, ctx, dpr = 1;

const CONFETTI = ['#e63946', '#f4d35e', '#2a9d8f', '#4cc9f0', '#f77f00', '#b5179e', '#ffffff'];

const TYPES = {
  spark:    { life: [0.6, 1.4], size: [1.2, 2.6], grav: -40, drag: 1.2, add: true },
  ember:    { life: [1.0, 2.2], size: [1.5, 3], grav: -25, drag: 0.8, add: true },
  smoke:    { life: [2.5, 4], size: [8, 14], grav: -22, drag: 0.6, grow: 10 },
  steam:    { life: [1.2, 2.2], size: [5, 9], grav: -28, drag: 1.5, grow: 9 },
  confetti: { life: [2.5, 4], size: [4, 7], grav: 160, drag: 2.2 },
  crumb:    { life: [1.2, 2], size: [1.5, 3.2], grav: 600, drag: 0.2 },
  sparkle:  { life: [0.6, 1.2], size: [4, 9], grav: 0, drag: 2, add: true },
  note:     { life: [2.2, 3], size: [11, 15], grav: -24, drag: 0.5 },
  puff:     { life: [0.6, 1.2], size: [4, 9], grav: 60, drag: 2.5, grow: 6 },
  flake:    { life: [1.5, 2.5], size: [1.5, 3], grav: 40, drag: 1.5 },
  heart:    { life: [1.4, 2], size: [7, 10], grav: -30, drag: 1 },
  z:        { life: [2, 2.8], size: [10, 16], grav: -18, drag: 0.6 },
};

// emit(type, x, y, n, { space: 'room' | 'world', vx, vy, spread, color, floor })
export function emit(type, x, y, n = 1, o = {}) {
  const def = TYPES[type];
  for (let i = 0; i < n && parts.length < LIMIT; i++) {
    const spread = o.spread ?? 40;
    const a = rand() * TAU;
    const sp = rand() * spread;
    parts.push({
      type, def, x: x + (o.jitter ? rr(-o.jitter, o.jitter) : 0), y: y + (o.jitterY ? rr(-o.jitterY, o.jitterY) : 0),
      vx: (o.vx ?? 0) + Math.cos(a) * sp, vy: (o.vy ?? 0) + Math.sin(a) * sp,
      life: 0, max: rr(...def.life) * (o.lifeScale ?? 1), size: rr(...def.size) * (o.scale ?? 1),
      color: o.color ?? (type === 'confetti' ? pick(CONFETTI) : null),
      rot: rand() * TAU, vr: rr(-8, 8), space: o.space ?? 'room', floor: o.floor ?? null,
      glyph: type === 'note' ? pick(['♪', '♫', '♩']) : null,
    });
  }
}

export const particleCount = () => parts.length;

function resize() {
  dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
}

export function initFx(el) {
  canvas = el;
  ctx = canvas.getContext('2d');
  resize();
  addEventListener('resize', resize);
  onFrame(update, 40, { every: 'frame' });
  onFrame(draw, 130, { every: 'frame' });
}

function update(t, dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    p.life += dt;
    if (p.life >= p.max) { parts.splice(i, 1); continue; }
    const d = Math.exp(-p.def.drag * dt);
    p.vx *= d; p.vy = p.vy * d + p.def.grav * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.rot += p.vr * dt;
    if (p.floor != null && p.y > p.floor) {
      p.y = p.floor;
      p.vy *= -0.3; p.vx *= 0.6;
    }
    if (p.def.grow) p.size += p.def.grow * dt;
    if (p.type === 'spark' || p.type === 'ember') p.vx += Math.sin(t * 7 + p.rot * 3) * 30 * dt;
  }
}

let blank = false;   // nothing drawn since the last clear
function draw() {
  if (!parts.length && blank) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  blank = !parts.length;
  if (blank) return;
  const space = S.mode === 'outside' ? 'world' : 'room';
  const cam = space === 'room' ? { x: roomCam.x, y: roomCam.y, s: roomCam.s } : worldView();
  const k = cam.s * dpr;
  ctx.setTransform(k, 0, 0, k, -cam.x * k, -cam.y * k);
  const ccx = cam.x + view.w / cam.s / 2;
  for (const p of parts) {
    if (p.space !== space) continue;
    if (space === 'room') {
      const off = P * Math.round((ccx - p.x) / P);
      if (off) { p.x += off; }
    }
    const f = p.life / p.max;
    const fade = f < 0.1 ? f / 0.1 : 1 - Math.max(0, (f - 0.6) / 0.4);
    ctx.globalCompositeOperation = p.def.add ? 'lighter' : 'source-over';
    switch (p.type) {
      case 'spark':
      case 'ember': {
        ctx.globalAlpha = fade;
        ctx.fillStyle = f < 0.4 ? '#ffe9a8' : f < 0.7 ? '#ffaa3c' : '#e2541c';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1 - f * 0.5), 0, TAU); ctx.fill();
        break;
      }
      case 'smoke':
        ctx.globalAlpha = fade * 0.22;
        ctx.fillStyle = '#4a4248';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
        break;
      case 'steam':
        ctx.globalAlpha = fade * 0.3;
        ctx.fillStyle = '#f4f6ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
        break;
      case 'confetti':
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.scale(1, Math.cos(p.rot * 2));
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
        break;
      case 'crumb':
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color || '#b07a3a';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
        break;
      case 'sparkle': {
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color || '#fff6c8';
        const s = p.size * (0.6 + 0.4 * Math.sin(f * 9));
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot * 0.2);
        ctx.beginPath();
        ctx.moveTo(0, -s); ctx.lineTo(s * 0.22, -s * 0.22); ctx.lineTo(s, 0); ctx.lineTo(s * 0.22, s * 0.22);
        ctx.lineTo(0, s); ctx.lineTo(-s * 0.22, s * 0.22); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.22, -s * 0.22);
        ctx.fill(); ctx.restore();
        break;
      }
      case 'note':
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color || '#ffe3a0';
        ctx.font = `${p.size}px Georgia, serif`;
        ctx.fillText(p.glyph, p.x + Math.sin(p.life * 3 + p.rot) * 6, p.y);
        break;
      case 'puff':
      case 'flake':
        ctx.globalAlpha = fade * 0.85;
        ctx.fillStyle = '#f4f8ff';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill();
        break;
      case 'z':
        ctx.globalAlpha = fade * 0.8;
        ctx.fillStyle = '#e8eefc';
        ctx.font = `italic bold ${p.size}px Georgia, serif`;
        ctx.fillText('z', p.x + Math.sin(p.life * 2 + p.rot) * 8, p.y);
        break;
      case 'heart': {
        ctx.globalAlpha = fade;
        ctx.fillStyle = p.color || '#ff5a7a';
        const s = p.size / 10;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(s, s);
        ctx.beginPath(); ctx.moveTo(0, 3);
        ctx.bezierCurveTo(-8, -3, -4, -9, 0, -5); ctx.bezierCurveTo(4, -9, 8, -3, 0, 3);
        ctx.fill(); ctx.restore();
        break;
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}
