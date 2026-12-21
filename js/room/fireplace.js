// The fireplace in the middle of wall A: a white mantel with green tiles and
// an iron arch, a brick firebox with logs on a grate and a living fire. Drag
// a log from the basket (or tap the basket) and the fire grows, crackles and
// lights the room; it burns down over a few minutes. Tap the poker to stir
// up sparks. Above: a wreath; along the mantel: garland and candles.

import { el, g, f1, noise1, clamp, mix, chance, rr, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wallMatrix, flatTop, floorXZ, wrapNear } from '../core/pano.js';
import { onFrame, tween, still, reducedMotion, time } from '../core/loop.js';
import { hit } from '../core/input.js';
import { roomCam } from '../core/camera.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { addLight, addGlow } from '../core/lighting.js';
import { openCloseup, button } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { part } from './room.js';
import { garland, swagPoints, wallWreath, floorPoinsettia } from './decor.js';
import { flame, TAPER } from './flame.js';

const W = 'A';
// The anchor for flat art: u = 0, h = 60 (local y = 60 - h, in cm).
const toRoom = (lx, ly, depth = 0) => wallPoint(W, lx, 60 - ly, depth);
export const MANTEL = { wall: W, h: 126, depth: 11, u1: -92, u2: 92 };

export const fire = { level: 0.55, logs: [] };
const SLOTS = [[-17, 42, -7], [15, 43, 6], [-1, 37, 2], [-8, 32, -4], [9, 31, 5]];
const n = noise1(77);
let flames = [], emberBed, glowDisc, logLayer, poker, basket;
let center;

export function init() {
  const root = part('back', 0);
  const art = g(root, { transform: wallMatrix(W, 0, 60, 0) });
  drawSurround(art);
  drawFirebox(art);
  drawHearth(root);
  drawMantelTop(root);
  center = toRoom(0, 30, 2);

  // Start with a cosy fire of three logs.
  for (let i = 0; i < 3; i++) addLog(0.15 + i * 0.12, true);

  drawBasket();
  drawPoker();
  floorPoinsettia(floorXZ(-118, 290).x, floorXZ(-118, 290).d, { seed: 11 });
  floorPoinsettia(floorXZ(118, 290).x, floorXZ(118, 290).d, { seed: 12 });

  addLight({ x: center.x, y: center.y, get r() { return 260 + 420 * fire.level; }, power: () => 0.45 + 0.5 * fire.level * flick(time.t) });
  addGlow({ x: center.x, y: center.y + 10, get r() { return 90 + 120 * fire.level; }, color: '#ff8a30', power: () => fire.level * 0.6 * flick(time.t) });
  onFrame(update, 30);
}

const flick = t => (still ? 0.9 : 0.82 + 0.18 * n(t * 3.3));

function drawSurround(root) {
  root.insertAdjacentHTML('beforeend', `
    <defs><radialGradient id="fireGlow" cx=".5" cy=".85" r=".8"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".95"/><stop offset=".4" stop-color="#ff7a20" stop-opacity=".5"/><stop offset="1" stop-color="#7a1a00" stop-opacity="0"/></radialGradient>
      <linearGradient id="fbDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".85"/><stop offset=".6" stop-color="#000" stop-opacity=".35"/><stop offset="1" stop-color="#000" stop-opacity=".1"/></linearGradient></defs>
    <rect x="-84" y="-60" width="168" height="120" fill="#000" opacity=".12" transform="translate(2 2)"/>
    <rect x="-82" y="-58" width="164" height="118" fill="url(#trim)"/>
    <rect x="-82" y="-58" width="16" height="118" fill="url(#trimH)"/>
    <rect x="66" y="-58" width="16" height="118" fill="url(#trimH)"/>
    <rect x="-84" y="50" width="20" height="10" fill="#e6decb"/><rect x="64" y="50" width="20" height="10" fill="#e6decb"/>
    <rect x="-84" y="-44" width="20" height="4" fill="#fffbf2"/><rect x="64" y="-44" width="20" height="4" fill="#fffbf2"/>
    <rect x="-66" y="-58" width="132" height="16" fill="#f8f3e8"/>
    <path d="M-20 -50h40v8h-40z" fill="#efe8d8"/><path d="M-14 -46c4 -4 8 -4 14 0c6 -4 10 -4 14 0" stroke="#d9cfb9" stroke-width="1.2" fill="none"/>
    <circle cx="0" cy="-46" r="2" fill="#c1272d"/><circle cx="-2.4" cy="-45" r="1.6" fill="#c1272d"/><circle cx="2.4" cy="-45" r="1.6" fill="#c1272d"/>
    <rect x="-66" y="-42" width="132" height="98" fill="url(#tiles)"/>
    <rect x="-66" y="-42" width="132" height="98" fill="none" stroke="#183a2e" stroke-width="1"/>
    <path d="M-52 56V-6C-52 -26 -30 -32 0 -32C30 -32 52 -26 52 -6V56Z" fill="url(#iron)"/>
    <path d="M-52 56V-6C-52 -26 -30 -32 0 -32C30 -32 52 -26 52 -6V56" fill="none" stroke="#5a5a62" stroke-width="1.2"/>
    <path d="M-10 -30q10 -6 20 0" stroke="#6a6a72" stroke-width="1.5" fill="none"/>`);
}

function drawFirebox(root) {
  const box = g(root);
  const arch = 'M-40 52V0C-40 -14 -22 -22 0 -22C22 -22 40 -14 40 0V52Z';
  el('path', { d: arch, fill: 'url(#bricks)' }, box);
  el('path', { d: arch, fill: 'url(#fbDark)' }, box);
  glowDisc = el('ellipse', { cx: 0, cy: 34, rx: 46, ry: 34, fill: 'url(#fireGlow)' }, box);
  emberBed = el('ellipse', { cx: 0, cy: 46, rx: 30, ry: 4, fill: '#ff6a1a' }, box);
  logLayer = g(box);
  const flameLayer = g(box);
  flames = [
    el('path', { fill: '#e2401a', opacity: 0.92 }, flameLayer),
    el('path', { fill: '#ff8f1f' }, flameLayer),
    el('path', { fill: '#ffd166' }, flameLayer),
    el('path', { fill: '#fff4c4', opacity: 0.9 }, flameLayer),
  ];
  // The grate in front of the logs.
  box.insertAdjacentHTML('beforeend', `
    <path d="M-30 48h60M-28 44v7M-16 44v7M-4 44v7M8 44v7M20 44v7M30 44v7" stroke="#1a191c" stroke-width="2.2" stroke-linecap="round"/>
    <path d="M-34 52l4 -10M34 52l-4 -10" stroke="#1a191c" stroke-width="3" stroke-linecap="round"/>
    <circle cx="-34" cy="41" r="2.4" fill="url(#brass)"/><circle cx="34" cy="41" r="2.4" fill="url(#brass)"/>`);
  hit(box, { label: 'The fire: poke it', size: 40, closeup, tap: () => poke() });
}

function drawHearth(root) {
  // A raised slab of slate on the floor in front, 55 cm deep.
  const c = (X, Z, h) => floorXZ(X, Z, h);
  const pts = [c(-96, 300, 4), c(96, 300, 4), c(96, 244, 4), c(-96, 244, 4)];
  const front = [c(-96, 244, 4), c(96, 244, 4), c(96, 244, 0), c(-96, 244, 0)];
  const d = ps => 'M' + ps.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L') + 'Z';
  el('path', { d: d(pts), fill: '#4a4f58' }, root);
  el('path', { d: d(pts), fill: 'none', stroke: '#2a2e35', 'stroke-width': 1.2 }, root);
  el('path', { d: d(front), fill: '#2f333a' }, root);
  // Slate joints.
  let joints = '';
  for (const X of [-48, 0, 48]) { const a = c(X, 300, 4), b = c(X, 244, 4); joints += `M${f1(a.x)} ${f1(a.y)}L${f1(b.x)} ${f1(b.y)}`; }
  const m1 = c(-96, 272, 4), m2 = c(96, 272, 4);
  joints += `M${f1(m1.x)} ${f1(m1.y)}L${f1(m2.x)} ${f1(m2.y)}`;
  el('path', { d: joints, stroke: '#3a3e46', 'stroke-width': 1 }, root);
  // The dog's plaid cushion on the right of the hearth.
  const cushion = [];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    cushion.push(c(58 + Math.cos(a) * 36, 268 + Math.sin(a) * 20, 6));
  }
  el('path', { d: d(cushion), fill: 'url(#plaid)' }, root);
  el('path', { d: d(cushion), fill: 'none', stroke: '#6e1520', 'stroke-width': 3 }, root);
  S.dogBed = { X: 58, Z: 268, h: 6 };
}

function drawMantelTop(root) {
  // The shelf, seen a little from above, then the garland along its edge.
  const { h, u1, u2 } = MANTEL;
  el('path', { d: flatTop(W, 0, h, 22, u1 - 2, u2 + 2, u1 - 4, u2 + 4).d, fill: '#fbf7ee' }, root);
  const front = g(root, { transform: wallMatrix(W, 0, h, 22) });
  front.innerHTML = `<rect x="${u1 - 4}" y="0" width="${u2 - u1 + 8}" height="7" fill="url(#trim)"/>
    <rect x="${u1 - 4}" y="7" width="${u2 - u1 + 8}" height="2" fill="#cfc6b2"/>
    <rect x="${u1}" y="9" width="${u2 - u1}" height="3" fill="#e6decb"/>`;
  // Two candles.
  for (const u of [-34, 34]) {
    const p = wallPoint(W, u, h, 12);
    g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(3)})` }, TAPER(16));
    const tip = wallPoint(W, u, h + 21, 12);
    flame(root, tip.x, tip.y, tip.k, { size: 0.9, glow: 8, light: 120 });
  }
  // Garland along the front edge, hanging down at the ends.
  const gpts = [];
  for (let u = u1 - 8; u <= u2 + 8; u += 8) gpts.push(wallPoint(W, u, h - 1 - Math.sin(((u - u1) / (u2 - u1)) * Math.PI * 4) * 1.5, 24));
  const ends = side => [wallPoint(W, side * (u2 + 8), h - 1, 24), wallPoint(W, side * (u2 + 10), h - 14, 24), wallPoint(W, side * (u2 + 9), h - 28, 23)];
  garland(root, gpts, { thick: 7 });
  garland(root, ends(-1), { thick: 6, balls: false });
  garland(root, ends(1), { thick: 6, balls: false });
  // The big wreath above.
  wallWreath(root, W, 0, 182, 28, { seed: 3 });
}

// --- logs ---------------------------------------------------------------------------------
const LOG = (len = 30) => `<g class="log">
  <rect x="${-len / 2}" y="-3.6" width="${len}" height="7.2" rx="3.6" class="bark"/>
  <path d="M${-len / 2 + 4} -1h${len * 0.6}M${-len / 2 + 7} 1.6h${len * 0.5}" stroke="#2a1a10" stroke-width=".6" opacity=".5"/>
  <ellipse cx="${len / 2 - 1}" cy="0" rx="2.4" ry="3.5" fill="#d9b07a"/><ellipse cx="${len / 2 - 1}" cy="0" rx="1.3" ry="2" fill="none" stroke="#a8743f" stroke-width=".5"/>
  <path d="M${-len / 2 + 6} 2.6h${len * 0.55}" stroke="#ff7a1a" stroke-width="1" opacity="0" class="cracks"/></g>`;

function addLog(char = 0, quiet = false) {
  if (fire.logs.length >= SLOTS.length) {
    const oldest = fire.logs.shift();
    oldest.node.remove();
  }
  const slot = SLOTS[fire.logs.length];
  const node = g(logLayer, { transform: `translate(${slot[0]} ${slot[1]}) rotate(${slot[2]})` }, LOG(30 - fire.logs.length * 2));
  const log = { node, char, bark: node.querySelector('.bark'), cracks: node.querySelector('.cracks') };
  fire.logs.push(log);
  paintLog(log);
  if (!quiet) {
    fire.level = clamp(fire.level + 0.25, 0, 1);
    play('thunk', center);
    play('flare', { ...center, delay: 0.1 });
    emit('spark', center.x, center.y, 30, { vy: -120, spread: 90, jitter: 40 });
    emit('ember', center.x, center.y, 12, { vy: -60, spread: 50, jitter: 30 });
  }
}

function paintLog(log) {
  setAttr(log.bark, 'fill', mix('#6b4226', '#1c1412', clamp(log.char, 0, 1)));
  setAttr(log.cracks, 'opacity', (clamp(log.char * 1.6 - 0.2, 0, 1) * (0.5 + 0.5 * fire.level)).toFixed(2));
}

function drawBasket() {
  const p = floorXZ(-165, 268);
  const root = part('mid', p.x);
  basket = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(3)})` });
  basket.innerHTML = `
    <ellipse cx="0" cy="1" rx="26" ry="5" fill="url(#shadow)"/>
    <g transform="translate(-6 -25) rotate(-8)">${LOG(34).replace('class="bark"', 'class="bark" fill="#6b4226"')}</g>
    <g transform="translate(8 -27) rotate(10)">${LOG(32).replace('class="bark"', 'class="bark" fill="#5e3a22"')}</g>
    <g transform="translate(0 -32) rotate(-2)">${LOG(30).replace('class="bark"', 'class="bark" fill="#74482a"')}</g>
    <path d="M-22 -24L22 -24L18 0L-18 0Z" fill="#a87a44"/>
    <path d="M-21 -18h42M-20 -12h40M-19 -6h38" stroke="#7a5228" stroke-width="1.4"/>
    <path d="M-16 -24v24M-8 -24v24M0 -24v24M8 -24v24M16 -24v24" stroke="#c49a5e" stroke-width="1" opacity=".7"/>
    <path d="M-22 -24L22 -24" stroke="#7a5228" stroke-width="2.4"/>
    <path d="M-18 -24C-18 -44 18 -44 18 -24" fill="none" stroke="#7a5228" stroke-width="2.2"/>`;
  let ghost = null;
  hit(basket, {
    label: 'Log basket: put a log on the fire',
    size: 40,
    closeup,
    tap: () => tossLog(),
    drag: {
      start: () => {
        ghost = g(S.layers.drag);
        g(ghost, { transform: `scale(${(p.k * 1.1).toFixed(3)})` }, LOG(30).replace('class="bark"', 'class="bark" fill="#6b4226"'));
        document.body.classList.add('dragging');
        return true;
      },
      move: pt => ghost.setAttribute('transform', `translate(${f1(pt.x)} ${f1(pt.y)}) rotate(-10)`),
      end: pt => {
        document.body.classList.remove('dragging');
        ghost.remove();
        ghost = null;
        const cx = wrapNear(center.x, pt.x);
        if (Math.abs(pt.x - cx) < 60 * center.k && Math.abs(pt.y - center.y) < 45 * center.k) addLog();
        else play('thunk', { x: pt.x, y: pt.y, gain: 0.4 });
      },
    },
  });
}

// A tap on the basket throws a log in.
function tossLog() {
  const from = floorXZ(-165, 268, 30);
  const fx = wrapNear(from.x, roomCam.cx), cx = wrapNear(center.x, roomCam.cx);
  const ghost = g(S.layers.drag);
  g(ghost, { transform: `scale(${(from.k * 1.05).toFixed(3)})` }, LOG(30).replace('class="bark"', 'class="bark" fill="#6b4226"'));
  play('throw', center);
  tween(0.55, q => {
    const x = fx + (cx - fx) * q, y = from.y + (center.y - from.y) * q - Math.sin(q * Math.PI) * 90;
    ghost.setAttribute('transform', `translate(${f1(x)} ${f1(y)}) rotate(${f1(-20 + q * 380)})`);
  }, { done: () => { ghost.remove(); addLog(); } });
}

function drawPoker() {
  const p = floorXZ(-112, 284);
  const root = part('mid', p.x);
  const stand = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(3)})` });
  stand.innerHTML = `<ellipse cx="0" cy="0" rx="8" ry="2" fill="url(#iron)"/><path d="M0 0V-58" stroke="#2a292d" stroke-width="1.6"/>
    <path d="M-6 -56h12" stroke="#2a292d" stroke-width="1.4"/><circle cx="0" cy="-60" r="2" fill="url(#brass)"/>
    <path d="M-5 -54V-6M5 -54V-8" stroke="#3a393d" stroke-width="1.1"/>
    <path d="M-5 -6l-2 6h4zM5 -8c-2 2 -2 6 0 8c2 -2 2 -6 0 -8z" fill="#3a393d"/>`;
  poker = g(stand);
  poker.innerHTML = `<path d="M-1 -56V-2l3 -4" stroke="#1f1e22" stroke-width="1.4" fill="none"/><circle cx="-1" cy="-57" r="1.8" fill="url(#brass)"/>`;
  hit(stand, { label: 'Poker: stir the fire', size: 30, closeup, tap: () => poke(true) });
}

export function poke(withPoker = false) {
  play('poke', center);
  emit('spark', center.x, center.y, 40, { vy: -160, spread: 110, jitter: 50 });
  emit('ember', center.x, center.y + 10, 10, { vy: -50, spread: 40, jitter: 30 });
  fire.level = clamp(fire.level + 0.06, 0, 1);
  if (withPoker && poker) tween(0.6, q => poker.setAttribute('transform', `rotate(${(Math.sin(q * Math.PI) * 25).toFixed(1)} 0 -2) translate(${(Math.sin(q * Math.PI) * 6).toFixed(1)} 0)`));
}

// --- the living fire ----------------------------------------------------------------------------
function flamePath(t, layer, level) {
  const tongues = 7 - layer;
  const w = 34 - layer * 6;
  const y0 = 47;
  const hmax = (14 + 52 * level) * (1 - layer * 0.18);
  let d = `M${-w} ${y0}`;
  for (let j = 0; j < tongues; j++) {
    const s = (j + 0.5) / tongues;
    const bell = 0.45 + 0.55 * Math.sin(Math.PI * s);
    const flick = 0.55 + 0.45 * n(t * (2.6 + layer * 0.5) + j * 1.7 + layer * 5.3);
    const tipX = -w + 2 * w * s + n(t * 1.8 + j * 3.1) * 4;
    const tipY = y0 - hmax * bell * flick;
    const vx = -w + (2 * w * (j + 1)) / tongues;
    const vy = y0 - hmax * 0.18 * bell;
    const lx = -w + (2 * w * j) / tongues;
    d += `Q${f1(lx + (tipX - lx) * 0.7)} ${f1(y0 - hmax * 0.3 * bell)} ${f1(tipX)} ${f1(tipY)}`;
    d += `Q${f1(tipX + (vx - tipX) * 0.35)} ${f1(y0 - hmax * 0.32 * bell)} ${f1(vx)} ${f1(j === tongues - 1 ? y0 : vy)}`;
  }
  return d + 'Z';
}

let crackleTimer = 0, sparkTimer = 0;
function update(t, dt) {
  // Logs char as they burn; the fire follows the fuel it has.
  const fuel = fire.logs.reduce((s, l) => s + (1 - l.char), 0);
  const target = clamp(0.08 + fuel * 0.28, 0.08, 1);
  fire.level += (target - fire.level) * clamp(dt * 0.25, 0, 1);
  // Animate (and char the logs' look) only when the fireplace is near the view.
  const near = S.mode === 'room' && !S.scene && Math.abs(wrapNear(center.x, roomCam.cx) - roomCam.cx) < roomCam.w;
  for (const log of [...fire.logs]) {
    log.char += dt / 240 * (0.4 + fire.level);
    if (log.char >= 1.15) {
      log.node.remove();
      fire.logs.splice(fire.logs.indexOf(log), 1);
      fire.logs.forEach((l, i) => l.node.setAttribute('transform', `translate(${SLOTS[i][0]} ${SLOTS[i][1]}) rotate(${SLOTS[i][2]})`));
    } else if (near) paintLog(log);
  }
  if (!near) return;
  const tt = still ? 5 : t;
  const level = reducedMotion ? fire.level * 0.8 : fire.level;
  flames.forEach((f, i) => f.setAttribute('d', flamePath(tt, i, level)));
  const fl = flick(tt);
  setAttr(glowDisc, 'opacity', (0.3 + 0.7 * fire.level * fl).toFixed(3));
  setAttr(emberBed, 'opacity', (0.5 + 0.5 * fl).toFixed(3));
  if (still || reducedMotion) return;
  sparkTimer -= dt;
  if (sparkTimer <= 0) {
    sparkTimer = rr(0.15, 0.6) / (0.3 + fire.level);
    emit('spark', center.x + rr(-20, 20), center.y - 10, 1 + Math.round(fire.level * 2), { vy: -90, spread: 30 });
  }
  crackleTimer -= dt;
  if (crackleTimer <= 0) {
    crackleTimer = rr(0.08, 0.5) / (0.25 + fire.level);
    if (chance(0.7)) play('crackle', { ...center, gain: 0.4 + fire.level * 0.6 });
  }
  if (fire.level < 0.25 && chance(dt * 0.8)) emit('smoke', center.x + rr(-10, 10), center.y - 20, 1, { vy: -20, spread: 8 });
}

const closeup = {
  id: 'fireplace',
  title: 'The fire',
  rect: () => {
    const a = wallPoint(W, -200, 215), b = floorXZ(0, 244);
    return { x: a.x, y: a.y, w: 2 * (0 - a.x) + 20, h: b.y - a.y + 20 };
  },
  panel(box) {
    box.insertAdjacentHTML('beforeend', '<p>Drag a log from the basket into the fire, or use the buttons.</p>');
    const tools = document.createElement('div');
    tools.className = 'tools';
    box.appendChild(tools);
    button(tools, 'Put on a log', () => tossLog(), '', ICON.log);
    button(tools, 'Poke the fire', () => poke(true), '', ICON.poker);
  },
};
export const fireApi = { fire, addLog, poke, closeup, center: () => center };
