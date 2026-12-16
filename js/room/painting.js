// The winter painting in its gilt frame, between the fireplace and the
// grandfather clock. Tap it and it comes to life: snow falls inside the
// frame, smoke curls from the cottage chimney and its window flickers, the
// stars twinkle and the pines sway, a skater circles the frozen pond, a
// horse-drawn sleigh jingles along the road and a shooting star crosses the
// sky; tap again while it is alive for another star. Now and then, while
// you are looking, it stirs on its own for a few seconds.

import { el, g, f1, rr, makeRng, noise1, chance } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wallMatrix } from '../core/pano.js';
import { onFrame, still, reducedMotion, time } from '../core/loop.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { nearView } from '../core/camera.js';
import { openCloseup, toast } from '../core/ui.js';
import { addGlow } from '../core/lighting.js';
import { part } from './room.js';

const W = 'A', U = -196, HT = 188;   // on wall A, centre at height 188 cm
const art = makeRng(1843);
const ar = (a, b) => a + art() * (b - a);
const flick = noise1(23);

let P, canvas, parts = {}, flakes = [], puffs = [], wakes = 0, stars = 0;
const life = { on: false, t0: 0, end: 0, level: 0, skater: false, sleigh: null, shots: [] };
let nextSpell = rr(40, 80);

// The road the sleigh follows across the picture (cm, canvas space).
const roadY = x => 12.4 - 1.3 * Math.sin((x + 25) / 50 * Math.PI * 1.6) - x * 0.03;

export function init() {
  P = wallPoint(W, U, HT, 2);
  defs();
  drawFrame();
  drawCanvas();
  addGlow({ x: P.x, y: P.y, r: 36 * P.k, color: '#ffe2a0', power: () => life.level * 0.45 });
  onFrame(update, 45);
}

function defs() {
  S.defs.insertAdjacentHTML('beforeend', `
    <linearGradient id="p-sky" x1="0" y1="-17" x2="0" y2="4" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#121a42"/><stop offset=".55" stop-color="#26346a"/><stop offset="1" stop-color="#55679c"/></linearGradient>
    <radialGradient id="p-halo"><stop offset="0" stop-color="#f6f2da" stop-opacity=".55"/><stop offset=".35" stop-color="#c8d4ff" stop-opacity=".18"/><stop offset="1" stop-color="#a0b4ff" stop-opacity="0"/></radialGradient>
    <linearGradient id="p-snow" x1="0" y1="0" x2="0" y2="17" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#eef2fb"/><stop offset="1" stop-color="#bcc8e4"/></linearGradient>
    <radialGradient id="p-warm"><stop offset="0" stop-color="#ffd27a" stop-opacity=".7"/><stop offset="1" stop-color="#ffb050" stop-opacity="0"/></radialGradient>
    <linearGradient id="p-varnish" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".1"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".8" stop-color="#ffe8b0" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient>
    <linearGradient id="p-streak" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fffbe6"/></linearGradient>
    <clipPath id="p-clip"><rect x="-25" y="-17" width="50" height="34"/></clipPath>`);
}

// The gilt frame (static): a moulded outer edge, a sight edge and corner rosettes,
// and a little brass picture lamp above.
function drawFrame() {
  const root = part('trim', P.x);
  let corners = '';
  for (const [x, y] of [[-27.5, -19.5], [27.5, -19.5], [-27.5, 19.5], [27.5, 19.5]]) {
    corners += `<circle cx="${x}" cy="${y}" r="2.2" fill="url(#gilt)"/><circle cx="${x}" cy="${y}" r="1" fill="#a87a28"/><circle cx="${x - 0.4}" cy="${y - 0.4}" r=".4" fill="#fff2c0"/>`;
  }
  g(root, { transform: wallMatrix(W, U, HT, 2) }, `
    <rect x="-31" y="-23" width="62" height="46" fill="#000" opacity=".18" transform="translate(1 1.4)"/>
    <rect x="-30" y="-22" width="60" height="44" fill="url(#gilt)"/>
    <rect x="-30" y="-22" width="60" height="44" fill="none" stroke="#7a5418" stroke-width=".6"/>
    <rect x="-28.4" y="-20.4" width="56.8" height="40.8" fill="none" stroke="#fff0b8" stroke-width=".5" opacity=".7"/>
    <rect x="-26.6" y="-18.6" width="53.2" height="37.2" fill="#8a6420"/>
    <rect x="-26.6" y="-18.6" width="53.2" height="37.2" fill="none" stroke="#f6d77c" stroke-width=".6"/>
    <path d="M-30 -22L-26.6 -18.6M30 -22L26.6 -18.6M-30 22L-26.6 18.6M30 22L26.6 18.6" stroke="#7a5418" stroke-width=".4"/>
    ${corners}
    <rect x="-25" y="-17" width="50" height="34" fill="#26346a"/>
    <path d="M-1 -22.2v-2.4q0 -1.6 1.6 -1.8" fill="none" stroke="#a87a28" stroke-width=".9" stroke-linecap="round"/>
    <rect x="-2" y="-22.9" width="4" height="1.2" rx=".4" fill="url(#brass)"/>
    <path d="M-8.4 -27.2h16.8l-1.4 1.8h-14z" fill="url(#brass)"/>
    <path d="M-7 -25.4h14" stroke="#fff4c8" stroke-width=".5" opacity=".9"/>
    <circle cx="-8.4" cy="-26.4" r=".7" fill="#c9963a"/><circle cx="8.4" cy="-26.4" r=".7" fill="#c9963a"/>`);
}

function pine(x, y, h) {
  const w = h * 0.5;
  let s = `<rect x="${f1(x - 0.3)}" y="${f1(y - 1)}" width=".6" height="1.2" fill="#3a2a22"/>`;
  for (let i = 0; i < 3; i++) {
    const top = y - h + i * h * 0.24, bot = y - 0.6 - (2 - i) * h * 0.22, hw = w * (0.45 + i * 0.28) / 1.2;
    s += `<path d="M${f1(x)} ${f1(top)}L${f1(x + hw)} ${f1(bot)}H${f1(x - hw)}Z" fill="#1f3f34"/>`;
    s += `<path d="M${f1(x)} ${f1(top)}L${f1(x + hw)} ${f1(bot)}H${f1(x)}Z" fill="#163026"/>`;
    s += `<path d="M${f1(x - hw * 0.9)} ${f1(bot - 0.1)}q${f1(hw * 0.5)} -.6 ${f1(hw * 0.9)} -.2q${f1(hw * 0.5)} .4 ${f1(hw * 0.9)} .2" fill="none" stroke="#eef3fd" stroke-width=".5" stroke-linecap="round"/>`;
  }
  return s + `<path d="M${f1(x - 0.5)} ${f1(y - h + 1.2)}l.5 -1.2l.5 1.2z" fill="#eef3fd"/>`;
}

function drawCanvas() {
  const root = part('windows', P.x);
  canvas = g(root, { transform: wallMatrix(W, U, HT, 2) });
  const c = g(canvas, { 'clip-path': 'url(#p-clip)' });
  // Sky, stars and the moon.
  let starDots = ['', '', ''];
  for (let i = 0; i < 26; i++) {
    const x = ar(-24, 24), y = ar(-16.5, -3);
    if (Math.hypot(x - 13, y + 10) < 4.5) continue;
    starDots[i % 3] += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(ar(0.15, 0.35) * 10) / 10}"/>`;
  }
  c.innerHTML = `
    <rect x="-25" y="-17" width="50" height="34" fill="url(#p-sky)"/>
    <path d="M-24 -14.5q6 -.8 12 .2M-18 -11q8 -1 16 .2M2 -15q7 -.6 14 .4M-22 -7q10 -1.4 20 0M6 -6q8 -.8 17 .3" stroke="#fff" stroke-width=".7" opacity=".05" fill="none" stroke-linecap="round"/>
    <g class="stars" fill="#fff8e0">${starDots.map((d, i) => `<g class="s${i}">${d}</g>`).join('')}</g>
    <circle cx="13" cy="-10" r="9" fill="url(#p-halo)" class="halo"/>
    <circle cx="13" cy="-10" r="3" fill="#f6f2dc"/><circle cx="12" cy="-10.8" r=".7" fill="#ddd6b8" opacity=".7"/><circle cx="14" cy="-9" r=".5" fill="#ddd6b8" opacity=".7"/>
    <g class="shots"></g>
    <path d="M-25 0C-18 -4 -10 -2 -4 -3.6C2 -5.2 8 -2 14 -3.2C19 -4.2 23 -2.2 25 -2.8V17H-25Z" fill="#aebbdc"/>
    <path d="M-25 0C-18 -4 -10 -2 -4 -3.6C2 -5.2 8 -2 14 -3.2C19 -4.2 23 -2.2 25 -2.8" fill="none" stroke="#dde5f6" stroke-width=".5"/>
    <path d="${Array.from({ length: 30 }, (_, i) => { const x = -24 + i * 1.65 + ar(-0.3, 0.3), y = -2.6 + Math.sin(i * 0.8) * 1.2 + ar(-0.4, 0.4), h = ar(0.9, 1.8); return `M${f1(x)} ${f1(y)}l.4 ${f1(h)}h-.8z`; }).join('')}" fill="#3a4a6a" opacity=".55"/>
    <path d="M-25 4C-15 1 -6 3.6 2 2.4C10 1.2 18 3 25 2V17H-25Z" fill="url(#p-snow)"/>
    <path d="M-25 4C-15 1 -6 3.6 2 2.4C10 1.2 18 3 25 2" fill="none" stroke="#fff" stroke-width=".45" opacity=".8"/>
    <path d="M-20 7q4 -.6 8 0M6 5.6q5 -.5 9 .3M-10 15q6 -.8 12 0M8 15.2q6 -.6 12 .2" stroke="#fff" stroke-width=".5" opacity=".35" fill="none" stroke-linecap="round"/>
    <ellipse cx="12.5" cy="9.6" rx="8.6" ry="2.3" fill="#9fb3da"/>
    <ellipse cx="12.5" cy="9.6" rx="8.6" ry="2.3" fill="none" stroke="#eef3fd" stroke-width=".5"/>
    <path d="M7 9q3 -.6 6 -.2M12 10.6q3 -.3 5.6 .2" stroke="#e4ecfb" stroke-width=".35" opacity=".7" fill="none"/>
    <ellipse cx="-5.4" cy="8.4" rx="5" ry="1.2" fill="url(#p-warm)" class="spill"/>
    <g class="pines"></g>
    <g class="cottage" transform="translate(-4 7)">
      <path d="M4 -5.4l3.4 -1v5.8l-3.4 .6z" fill="#5a2a24"/>
      <path d="M4.6 -5.4L0 -9.4l3 -.9l4.4 3.9z" fill="#d6deef"/>
      <rect x="-4" y="-5.4" width="8" height="5.4" fill="#7a3a32"/>
      <path d="M-4 -5.4h8v.6h-8z" fill="#000" opacity=".2"/>
      <path d="M-5 -5.2L0 -9.4L5 -5.2" fill="none" stroke="#f2f6fd" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M-4.4 -5.4L0 -9L4.4 -5.4Z" fill="#7a3a32"/>
      <rect x="1.6" y="-11.2" width="1.2" height="3" fill="#5a3a32"/><rect x="1.4" y="-11.6" width="1.6" height=".6" rx=".3" fill="#f2f6fd"/>
      <rect class="win" x="-3" y="-4" width="2.2" height="1.9" fill="#ffd27a"/>
      <path d="M-1.9 -4v1.9M-3 -3.05h2.2" stroke="#6a3a22" stroke-width=".25"/>
      <rect x=".6" y="-3.6" width="1.6" height="3.6" fill="#3a1a14"/>
      <circle cx="1.4" cy="-4.4" r=".6" fill="none" stroke="#2f6a3a" stroke-width=".35"/>
      <rect class="win" x="-1.2" y="-8" width="1.2" height="1.2" fill="#ffd27a" opacity=".9"/>
    </g>
    <g class="smoke"></g>
    <path d="M-25 13.6C-14 11.2 -6 12.8 2 11.2C10 9.6 18 12.2 25 10.6L25 12.8C18 14.2 10 11.8 2 13.4C-6 15 -14 13.4 -25 15.8Z" fill="#d5dcee"/>
    <path d="M-25 14.3C-14 11.9 -6 13.5 2 11.9C10 10.3 18 12.9 25 11.3M-25 15.1C-14 12.7 -6 14.3 2 12.7C10 11.1 18 13.7 25 12.1" fill="none" stroke="#b4bfda" stroke-width=".25"/>
    <path d="M-23 12.6v-2M-18 12v-2M-13 11.8v-2M-8 12.1v-2" stroke="#4a3426" stroke-width=".4"/>
    <path d="M-23 11.2L-8 10.7" stroke="#4a3426" stroke-width=".3"/>
    <path d="M-23 10.5L-8 10" stroke="#eef3fd" stroke-width=".25" opacity=".8"/>
    <g class="skater" opacity="0">
      <path class="sk-legs" d="M-.3 0l-.3 -1.4M.3 0l.3 -1.4" stroke="#2a2a34" stroke-width=".35" stroke-linecap="round"/>
      <path d="M-.7 -1.3L-.5 -3h1L.7 -1.3Z" fill="#c1272d"/>
      <path d="M-.5 -2.6l-1.3 .6M.5 -2.6l1.3 .6" stroke="#c1272d" stroke-width=".3" stroke-linecap="round"/>
      <path d="M-.4 -3h.8" stroke="#f4efe2" stroke-width=".35"/><path class="sk-scarf" d="M.3 -3q.9 .1 1.4 .6" stroke="#f4efe2" stroke-width=".3" fill="none"/>
      <circle cx="0" cy="-3.6" r=".5" fill="#f0c8a0"/><path d="M-.5 -3.8a.5 .5 0 0 1 1 0z" fill="#2f5fa8"/>
    </g>
    <g class="sleigh" opacity="0">
      <path class="legs" d="M3.4 -.9l-.4 .9M3.9 -.9l.3 .9M5.5 -.9l-.5 .9M6 -.9l.4 .9" stroke="#3a2418" stroke-width=".3" stroke-linecap="round"/>
      <ellipse cx="4.7" cy="-1.3" rx="1.5" ry=".7" fill="#4a2e1e"/>
      <path d="M5.9 -1.6l.9 -1.4l.9 .2l-.4 .5l-.8 .9z" fill="#4a2e1e"/><path d="M6.7 -3l.2 -.5" stroke="#4a2e1e" stroke-width=".25"/>
      <path d="M3.2 -1.5l.4 .2" stroke="#2a1a10" stroke-width=".4"/>
      <path d="M1.6 -1.1L3.6 -1.4" stroke="#c9a060" stroke-width=".2"/>
      <circle cx="4.4" cy="-1.9" r=".25" fill="#f0c040"/>
      <path d="M-2.4 0h3.6q.8 0 1 -.8" stroke="#e0b040" stroke-width=".25" fill="none"/>
      <path d="M-2.2 -.4h3l.5 -1.6h-.8l-.4 .6h-1.6l-.6 -1.2z" fill="#c1272d"/>
      <circle cx="-.9" cy="-2.6" r=".5" fill="#f0c8a0"/><path d="M-1.6 -2.1h1.4v-.4h-1.4z" fill="#2f3a5a"/><path d="M-1.4 -3l.5 -.9l.5 .9z" fill="#2f7a46"/>
      <circle class="lamp" cx="1.6" cy="-2.3" r="1.2" fill="url(#p-warm)"/><circle cx="1.6" cy="-2.3" r=".25" fill="#fff0c0"/>
    </g>
    <g class="snow" fill="#fff" opacity="0"></g>
    <rect x="-25" y="-17" width="50" height="34" fill="url(#p-varnish)"/>`;
  const q = s => c.querySelector(s);
  parts = { stars: [0, 1, 2].map(i => q(`.s${i}`)), halo: q('.halo'), shots: q('.shots'), pines: q('.pines'), smoke: q('.smoke'), skater: q('.skater'), skLegs: q('.sk-legs'),
    sleigh: q('.sleigh'), sleighLegs: q('.sleigh .legs'), lamp: q('.sleigh .lamp'), snow: q('.snow'), wins: [...c.querySelectorAll('.win')], spill: q('.spill') };
  parts.pineNodes = [];
  for (const [x, y, h] of [[-23.4, 4, 7], [-21, 6.6, 11], [-17.4, 5, 8.4], [-14, 6.8, 9.6], [20.6, 5.2, 9], [23.2, 4.2, 6.4]]) {
    parts.pineNodes.push({ node: g(parts.pines, {}, pine(x, y, h)), x, y, ph: ar(0, 6) });
  }
  for (let i = 0; i < 4; i++) puffs.push(el('circle', { cx: 2, cy: -4, r: 0.8, fill: '#c9d2ea', opacity: 0 }, parts.smoke));
  for (let i = 0; i < 40; i++) {
    flakes.push({ node: el('circle', { r: f1(ar(0.18, 0.42) * 100) / 100, cx: 0, cy: 0 }, parts.snow), x: ar(-25, 25), y: ar(-17, 17), v: ar(2.2, 4.2), ph: ar(0, 6) });
  }
  hit(canvas, { label: 'The painting: bring it to life', size: 30, tap: tapPainting });
}

// --- coming to life ------------------------------------------------------------------------------
const closeup = {
  id: 'painting',
  rect: () => {
    // ui.js moves it to the copy nearest the camera.
    const a = wallPoint(W, U - 32, HT + 25, 2), b = wallPoint(W, U + 32, HT - 25, 2);
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
  },
  pad: 0.1,
};

function tapPainting() {
  if (S.focus !== closeup) {
    openCloseup(closeup);
    wake('tap');
    play('magic', { x: P.x, y: P.y });
    emit('sparkle', P.x, P.y, 18, { spread: 70 * P.k, jitter: 26 * P.k });
    if (wakes === 1) toast('The painting has come to life! Tap it again for a shooting star.', 3.2);
  } else if (life.on) {
    shootingStar(time.t);
    play('sleigh', { x: P.x, y: P.y, gain: 0.5 });
    life.end = Math.max(life.end, time.t + 5);
  } else {
    wake('tap');
    play('magic', { x: P.x, y: P.y });
  }
}

export function wake(kind = 'tap') {
  const t = time.t;
  if (!life.on) { life.on = true; life.t0 = t; life.level = 0; }
  wakes++;
  if (kind === 'tap') {
    life.end = Math.max(life.end, t + 14);
    life.skater = true;
    startSleigh(t + 1.2);
    shootingStar(t + 3);
    shootingStar(t + 9.5);
  } else {
    life.end = Math.max(life.end, t + 8);
    if (chance(0.5)) life.skater = true; else startSleigh(t + 0.6);
  }
}

function startSleigh(at) {
  if (life.sleigh) return;
  life.sleigh = { t0: at, dur: 8, rang: false };
}

function shootingStar(at) {
  const node = g(parts.shots, { opacity: 0 });
  node.innerHTML = `<path d="M-7 -1.8L0 0" stroke="url(#p-streak)" stroke-width=".45" stroke-linecap="round"/><circle r=".45" fill="#fffbe6"/><circle r="1.4" fill="url(#p-halo)"/>`;
  const x0 = rr(-22, -4), y0 = rr(-16, -12);
  life.shots.push({ node, t0: at, dur: 1.1, x0, y0, x1: x0 + rr(12, 18), y1: y0 + rr(4, 7) });
  stars++;
}

function sleep() {
  life.on = false;
  life.level = 0;
  life.skater = false;
  life.sleigh = null;
  for (const s of life.shots) s.node.remove();
  life.shots.length = 0;
  draw(time.t, true);
  nextSpell = rr(50, 100);
}

function update(t, dt) {
  if (still) return;
  if (!life.on) {
    nextSpell -= dt;
    if (nextSpell <= 0) {
      // Only while someone is looking at it, and not while something else is up close.
      if (S.mode === 'room' && !S.focus && nearView(P.x, -60)) wake('spell');
      else nextSpell = rr(6, 12);
    }
    return;
  }
  if (t >= life.end) { sleep(); return; }
  const fadeIn = Math.min(1, (t - life.t0) / 1.2), fadeOut = Math.min(1, (life.end - t) / 1.4);
  life.level = Math.max(0, Math.min(fadeIn, fadeOut));
  // Snow keeps falling while it is alive, seen or not; drawing waits.
  const fall = reducedMotion ? 0.4 : 1;
  for (const f of flakes) {
    f.y += f.v * dt * fall;
    f.x += Math.sin(t * 1.3 + f.ph) * 0.6 * dt;
    if (f.y > 17.5) { f.y = -17.5; f.x = ar(-25, 25); }
  }
  if (life.sleigh && !life.sleigh.rang && t >= life.sleigh.t0) {
    life.sleigh.rang = true;
    play('sleigh', { x: P.x, y: P.y, gain: 0.35 });
  }
  if (life.sleigh && t > life.sleigh.t0 + life.sleigh.dur) life.sleigh = null;
  if (nearView(P.x, 120)) draw(t, false);
}

function draw(t, reset) {
  const L = reset ? 0 : life.level;
  parts.snow.setAttribute('opacity', (L * 0.9).toFixed(2));
  if (L > 0) for (const f of flakes) { f.node.setAttribute('cx', f1(f.x * 10) / 10); f.node.setAttribute('cy', f1(f.y * 10) / 10); }
  // Stars twinkle out of step; the moon's halo breathes.
  parts.stars.forEach((s, i) => s.setAttribute('opacity', (1 - L * 0.55 * (0.5 + 0.5 * Math.sin(t * (2.3 + i) + i * 2))).toFixed(2)));
  parts.halo.setAttribute('opacity', (1 + L * 0.25 * Math.sin(t * 1.7)).toFixed(2));
  // The cottage window flickers with firelight.
  const fl = L ? 0.8 + 0.2 * flick(t * 6) : 1;
  for (const w of parts.wins) w.setAttribute('opacity', fl.toFixed(2));
  parts.spill.setAttribute('opacity', (0.7 + L * 0.3 * flick(t * 5 + 3)).toFixed(2));
  // Chimney smoke curls up and fades.
  puffs.forEach((p, i) => {
    const ph = (t * 0.28 + i / puffs.length) % 1;
    p.setAttribute('cx', f1((-1.8 + Math.sin(ph * 4 + i) * 1.1 * ph) * 10) / 10);
    p.setAttribute('cy', f1((-4.9 - ph * 9) * 10) / 10);
    p.setAttribute('r', f1((0.6 + ph * 1.5) * 10) / 10);
    p.setAttribute('opacity', (L * (1 - ph) * 0.55).toFixed(2));
  });
  // Pines sway a little in the wind.
  for (const p of parts.pineNodes) {
    const a = reducedMotion ? 0 : L * Math.sin(t * 1.4 + p.ph) * 2.2;
    p.node.setAttribute('transform', a ? `rotate(${a.toFixed(2)} ${p.x} ${p.y})` : '');
  }
  // The skater circles the pond, front-on, leaning into the turn.
  const sk = life.skater ? L : 0;
  parts.skater.setAttribute('opacity', sk.toFixed(2));
  if (sk) {
    const th = (t - life.t0) * 1.1;
    const x = 12.5 + 6.4 * Math.cos(th), y = 9.9 + 1.2 * Math.sin(th);
    const s = 0.9 + 0.12 * Math.sin(th);
    parts.skater.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(2)}) rotate(${(-Math.sin(th) * 12).toFixed(1)} 0 0)`);
    parts.skLegs.setAttribute('transform', `rotate(${(Math.sin(t * 5) * 14).toFixed(0)} 0 -1.4)`);
  }
  // The sleigh trots along the road, left to right.
  const sl = life.sleigh;
  if (sl && t >= sl.t0) {
    const q = (t - sl.t0) / sl.dur;
    const x = -31 + 64 * q, y = roadY(x) + 0.2;
    const fade = Math.min(1, q * 8, (1 - q) * 8);
    parts.sleigh.setAttribute('opacity', (L * fade).toFixed(2));
    parts.sleigh.setAttribute('transform', `translate(${x.toFixed(2)} ${(y - Math.abs(Math.sin(t * 9)) * 0.15).toFixed(2)})`);
    parts.sleighLegs.setAttribute('transform', `translate(0 0) skewX(${(Math.sin(t * 12) * 25).toFixed(0)})`);
    parts.lamp.setAttribute('opacity', (0.7 + 0.3 * flick(t * 7)).toFixed(2));
  } else parts.sleigh.setAttribute('opacity', '0');
  // Shooting stars.
  for (let i = life.shots.length - 1; i >= 0; i--) {
    const s = life.shots[i];
    if (t < s.t0) continue;
    const q = (t - s.t0) / s.dur;
    if (q >= 1) { s.node.remove(); life.shots.splice(i, 1); continue; }
    const x = s.x0 + (s.x1 - s.x0) * q, y = s.y0 + (s.y1 - s.y0) * q;
    const ang = Math.atan2(s.y1 - s.y0, s.x1 - s.x0) * 57.3;
    s.node.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${ang.toFixed(1)}) scale(${(0.6 + q).toFixed(2)} 1)`);
    s.node.setAttribute('opacity', Math.min(1, q * 6, (1 - q) * 4).toFixed(2));
  }
}

export const paintingApi = {
  wake, life, closeup, tap: tapPainting,
  get wakes() { return wakes; }, get stars() { return stars; },
  flakes, P: () => P,
};
