// A gingerbread house on a round table in corner CD, with its gingerbread
// folk going about their day: one strolls the yard and waves, one goes in
// and out of the front door and waves from a window, one shovels icing snow,
// one strings lights on the roof and now and then sleds down it, and one
// decorates a little gumdrop tree. Tap one and it hops and giggles; knock on
// the door and someone answers.

import { el, g, f1, lerp, setAttr } from '../core/util.js';
import { at } from '../core/pano.js';
import { onFrame, time, still, reducedMotion, after, tween } from '../core/loop.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { part } from './room.js';
import { nearView } from '../core/camera.js';
import { addBulb } from './lights.js';

const X = 3750, D = 352, TABLE_H = 72;
let base, house, door, winL, peeking = '', folk = [];

const PERSON = `
  <g class="legL"><path d="M-.9 -2.4L-1.6 0" stroke="#b5713a" stroke-width="1.5" stroke-linecap="round"/><path d="M-2.1 -.5h1.1" stroke="#fff" stroke-width=".3"/></g>
  <g class="legR"><path d="M.9 -2.4L1.6 0" stroke="#b5713a" stroke-width="1.5" stroke-linecap="round"/><path d="M1 -.5h1.1" stroke="#fff" stroke-width=".3"/></g>
  <path d="M-1.8 -2.2C-2 -4.6 -1.6 -5.6 0 -5.6C1.6 -5.6 2 -4.6 1.8 -2.2Z" fill="#b5713a"/>
  <g class="armL"><path d="M-1.4 -4.8L-3.2 -3.4" stroke="#b5713a" stroke-width="1.3" stroke-linecap="round"/><path d="M-3.4 -3.9l.6 .8" stroke="#fff" stroke-width=".3"/></g>
  <g class="armR"><path d="M1.4 -4.8L3.2 -3.4" stroke="#b5713a" stroke-width="1.3" stroke-linecap="round"/><path d="M3.4 -3.9l-.6 .8" stroke="#fff" stroke-width=".3"/></g>
  <circle cy="-7" r="1.7" fill="#b5713a"/>
  <circle cx="-.6" cy="-7.3" r=".22" fill="#fff"/><circle cx=".6" cy="-7.3" r=".22" fill="#fff"/><path d="M-.6 -6.5q.6 .5 1.2 0" stroke="#fff" stroke-width=".22" fill="none"/>
  <circle cy="-4.6" r=".25" fill="#c1272d"/><circle cy="-3.6" r=".25" fill="#2f8a4a"/>
  <g class="prop"></g>`;

export function init() {
  base = at(X, D, TABLE_H);
  const root = part('mid', X);
  drawTable(root);
  const top = g(root, { transform: `translate(${f1(base.x)} ${f1(base.y)}) scale(${base.k.toFixed(4)})` });
  drawHouse(top);
  makeFolk(top);
  onFrame(update, 40);
}

function drawTable(root) {
  const f = at(X, D);
  const t = g(root, { transform: `translate(${f1(f.x)} ${f1(f.y)}) scale(${f.k.toFixed(4)})` });
  t.innerHTML = `<ellipse cx="0" cy="1" rx="30" ry="5" fill="url(#shadow)"/>
    <path d="M-16 0c4 -2 10 -3 13 -10M16 0c-4 -2 -10 -3 -13 -10M0 1v-10" stroke="#4a2a16" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <rect x="-4" y="-56" width="8" height="48" fill="url(#walnutH)"/>
    <path d="M-40 -${TABLE_H}C-40 -${TABLE_H - 22} 40 -${TABLE_H - 22} 40 -${TABLE_H}Z" fill="#a51c26"/>
    <path d="M-40 -${TABLE_H}c3 4 6 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0s5 4 8 0" fill="none" stroke="#fbf6ea" stroke-width="1.6"/>
    <ellipse cx="0" cy="-${TABLE_H}" rx="40" ry="8" fill="#c1272d"/><ellipse cx="0" cy="-${TABLE_H}" rx="32" ry="6" fill="#fbf6ea" opacity=".95"/>`;
}

function drawHouse(top) {
  top.insertAdjacentHTML('beforeend', `
    <ellipse cx="0" cy="0" rx="30" ry="5.6" fill="#f4f6fb"/><ellipse cx="-6" cy="-.4" rx="10" ry="2" fill="#fff"/>
    <g transform="translate(-24 1)"><path d="M0 -10l3 5h-1.4l2.4 4.4h-8l2.4 -4.4h-1.4z" fill="#2f8a4a"/><circle cx="-1" cy="-4" r=".6" fill="#e63946"/><circle cx="1.2" cy="-6" r=".6" fill="#f4d35e"/><circle cy="-2" r=".6" fill="#4cc9f0"/><rect x="-.5" y="-.6" width="1" height="1.4" fill="#8a5a34"/></g>
    <g class="tree2" transform="translate(23 2)"><path d="M0 -9l2.6 4.4h-1.2l2.2 4h-7.2l2.2 -4h-1.2z" fill="#3a9a52"/><rect x="-.5" y="-.6" width="1" height="1.4" fill="#8a5a34"/><path class="treeStar" d="M0 -11l.5 1h1l-.8 .7.3 1-1-.6-1 .6.3-1-.8-.7h1z" fill="#f4d35e" opacity="0"/></g>
    <g transform="translate(-19 1.4)"><path d="M0 0v-9" stroke="#fff" stroke-width=".9"/><path d="M0 0v-9" stroke="#e63946" stroke-width=".9" stroke-dasharray=".8 .8"/><path d="M0 -9q0 -2 -1.6 -2" stroke="#e63946" stroke-width=".9" fill="none"/><circle cx="-1.6" cy="-10.2" r="1" fill="#ffe08a"/></g>
    <g transform="translate(19 1) rotate(-8)"><path d="M-3 0h6M-2.4 0v-1.4M2.4 0v-1.4" stroke="#c1272d" stroke-width=".7"/><rect x="-3" y="-2.4" width="6" height="1" fill="#8a5a34"/></g>
    <rect x="-15" y="-17" width="30" height="17" fill="#b5713a"/>
    <path d="M-15 -17h30M-15 -.4h30" stroke="#fbf8f0" stroke-width=".9"/>
    <path d="M-15 -14q1.2 1.4 2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0" stroke="#fbf8f0" stroke-width=".5" fill="none"/>
    <g class="winL"><rect x="-11.5" y="-12" width="5.4" height="5" fill="#ffd27a"/><g class="peek"></g><path d="M-8.8 -12v5M-11.5 -9.5h5.4" stroke="#fbf8f0" stroke-width=".5"/><rect x="-11.5" y="-12" width="5.4" height="5" fill="none" stroke="#fbf8f0" stroke-width=".6"/></g>
    <g><rect x="6.1" y="-12" width="5.4" height="5" fill="#ffd27a"/><path d="M8.8 -12v5M6.1 -9.5h5.4" stroke="#fbf8f0" stroke-width=".5"/><rect x="6.1" y="-12" width="5.4" height="5" fill="none" stroke="#fbf8f0" stroke-width=".6"/></g>
    <rect x="-3" y="-9" width="6" height="9" fill="#3a1a0e"/><rect x="-3" y="-9" width="6" height="9" fill="#ffd27a" opacity=".5" class="doorway"/>
    <g class="door"><rect x="-3" y="-9" width="6" height="9" rx=".6" fill="#e63946"/><circle cx="1.6" cy="-4.4" r=".5" fill="#f4d35e"/><path d="M-2 -8h4M-2 -6.6h4" stroke="#fbf8f0" stroke-width=".35"/></g>
    <path d="M-18 -16L0 -31L18 -16Z" fill="#8a4a24"/>
    <path d="M-18.4 -16L0 -31.4L18.4 -16" stroke="#fbf8f0" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M-14 -18.6q1.2 1.4 2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0" stroke="#fbf8f0" stroke-width=".55" fill="none"/>
    <path d="M-9.6 -22.4q1.2 1.4 2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0t2.4 0" stroke="#fbf8f0" stroke-width=".55" fill="none"/>
    <path d="M-5 -26.4q1.2 1.4 2.4 0t2.4 0t2.4 0t2.4 0" stroke="#fbf8f0" stroke-width=".55" fill="none"/>
    <g><circle cx="-6" cy="-25.6" r="1" fill="#e63946"/><circle cx="-1" cy="-29.2" r="1" fill="#2f8a4a"/><circle cx="5" cy="-26.6" r="1" fill="#f4d35e"/><circle cx="-11" cy="-21.4" r="1" fill="#4cc9f0"/><circle cx="11" cy="-21.6" r="1" fill="#b5179e"/></g>
    <rect x="7" y="-29" width="4" height="7" fill="#b5713a"/><rect x="6.6" y="-29.6" width="4.8" height="1.4" fill="#fbf8f0"/>
    <path d="M-16 -15.2l-1.4 6M16 -15.2l1.4 6" stroke="#8a4a24" stroke-width=".8" opacity="0"/>
    <g class="ladder" transform="translate(-17 0)"><path d="M-1.2 0V-17M1.2 0V-17M-1.2 -3h2.4M-1.2 -6h2.4M-1.2 -9h2.4M-1.2 -12h2.4M-1.2 -15h2.4" stroke="#e8c890" stroke-width=".55"/></g>`);
  house = top;
  door = top.querySelector('.door');
  winL = top.querySelector('.peek');
  // Little lights along the eaves; they follow the tree's light mode.
  let i = 400;
  for (let s = 0.08; s < 0.95; s += 0.1) {
    for (const side of [-1, 1]) {
      const x = side * 18 * s, y = -16 - 15 * (1 - s);
      const b = g(top, { transform: `translate(${f1(x)} ${f1(y + 1)})` });
      el('circle', { r: 0.5, fill: '#3a352e' }, b);
      const lit = el('circle', { r: 0.5, fill: '#ffd43b' }, b);
      addBulb(lit, base.x + x * base.k, base.y + (y + 1) * base.k, 2.5 * base.k, i++);
    }
  }
  const knock = g(top);
  knock.innerHTML = '<rect x="-3.2" y="-9.4" width="6.4" height="9.6" fill="#000" opacity="0"/>';
  hit(knock, { label: 'The gingerbread house door: knock', size: 8, closeup, tap: knockDoor });
}

let doorBusy = false;
function knockDoor() {
  if (doorBusy) return;
  doorBusy = true;
  play('knock', base);
  after(0.6, () => {
    tween(0.3, q => door.setAttribute('transform', `translate(-3 0) scale(${(1 - q * 0.8).toFixed(2)} 1) translate(3 0)`));
    // Grandma gingerbread, with her bun, waves from the doorway.
    const gran = g(house, { transform: 'translate(0 0)' });
    gran.innerHTML = PERSON + '<circle cy="-9" r="1" fill="#b5713a"/><path d="M-1.6 -3.6h3.2l.8 3h-4.8z" fill="#fbd0e0"/>';
    const arm = gran.querySelector('.armR');
    play('giggle', base);
    tween(1.8, q => arm.setAttribute('transform', `rotate(${(-110 + Math.sin(q * 18) * 20).toFixed(1)} 1.4 -4.8)`), {
      done: () => {
        gran.remove();
        tween(0.3, q => door.setAttribute('transform', `translate(-3 0) scale(${(0.2 + q * 0.8).toFixed(2)} 1) translate(3 0)`), { done: () => { door.removeAttribute('transform'); doorBusy = false; } });
      },
    });
  });
}

// --- the gingerbread folk -------------------------------------------------------------------------
function makeFolk(top) {
  const routines = [walker, doorGoer, shoveler, roofer, decorator];
  routines.forEach((routine, i) => {
    const node = g(top);
    node.innerHTML = PERSON;
    const q = s => node.querySelector(s);
    const p = { node, armL: q('.armL'), armR: q('.armR'), legL: q('.legL'), legR: q('.legR'), prop: q('.prop'), x: 0, y: 3, dir: 1, hop: -10, routine, t0: i * 1.7, i };
    hit(node, {
      label: 'A gingerbread person',
      size: 6,
      closeup,
      tap: () => { p.hop = time.t; play('giggle', { x: base.x + p.x * base.k, y: base.y }); emit('sparkle', base.x + p.x * base.k, base.y + (p.y - 8) * base.k, 4, { spread: 20 }); },
    });
    folk.push(p);
  });
  folk[2].prop.innerHTML = '<path d="M3 -3.6l2.8 2.6" stroke="#8a5a34" stroke-width=".5"/><path d="M5.4 -1.4l1.6 .4l-.6 1.4l-1.6 -.6z" fill="#c9ccd4"/>';
}

// Each routine sets the person's place and pose for time e (seconds) and returns its loop length.
function walk(p, e, speed = 1) {
  const s = Math.sin(e * 9 * speed) * 28;
  setAttr(p.legL, 'transform', `rotate(${f1(s)} -.9 -2.4)`);
  setAttr(p.legR, 'transform', `rotate(${f1(-s)} .9 -2.4)`);
  setAttr(p.armL, 'transform', `rotate(${f1(-s * 0.6)} -1.4 -4.8)`);
  setAttr(p.armR, 'transform', `rotate(${f1(s * 0.6)} 1.4 -4.8)`);
}
function standStill(p) { for (const n of [p.legL, p.legR, p.armL, p.armR]) n.removeAttribute('transform'); }
function wave(p, e) { standStill(p); setAttr(p.armR, 'transform', `rotate(${f1(-120 + Math.sin(e * 12) * 22)} 1.4 -4.8)`); }
const seg = (e, a, b) => Math.max(0, Math.min(1, (e - a) / (b - a)));

function walker(p, e) {
  const L = 16;
  const m = e % L;
  if (m < 6) { p.x = lerp(-22, 22, m / 6); p.dir = 1; walk(p, m); }
  else if (m < 8) { p.x = 22; wave(p, m); }
  else if (m < 14) { p.x = lerp(22, -22, (m - 8) / 6); p.dir = -1; walk(p, m); }
  else { p.x = -22; wave(p, m); }
  p.y = 4;
}

function doorGoer(p, e) {
  const L = 20, m = e % L;
  p.y = 1.5;
  setAttr(p.node, 'opacity', '1');
  let peek = '';
  if (m < 3) { p.x = lerp(12, 0, m / 3); p.dir = -1; walk(p, m); }
  else if (m < 4) { p.x = 0; standStill(p); const s = seg(m, 3, 4); setAttr(p.node, 'opacity', (1 - s).toFixed(2)); setAttr(door, 'transform', `translate(-3 0) scale(${(1 - Math.sin(s * Math.PI) * 0.8).toFixed(2)} 1) translate(3 0)`); }
  else if (m < 10) {
    setAttr(p.node, 'opacity', '0');
    if (m > 5 && m < 9) peek = `<g transform="translate(-8.8 -6.4)"><circle cy="-2.6" r="1.4" fill="#b5713a"/><circle cx="-.5" cy="-2.8" r=".2" fill="#fff"/><circle cx=".5" cy="-2.8" r=".2" fill="#fff"/>
      <path d="M1 -1.4l1.6 ${f1(-1 - Math.abs(Math.sin(m * 10)) * 1.4)}" stroke="#b5713a" stroke-width=".9" stroke-linecap="round"/></g>`;
  } else if (m < 11) { const s = seg(m, 10, 11); p.x = 0; setAttr(p.node, 'opacity', s.toFixed(2)); setAttr(door, 'transform', `translate(-3 0) scale(${(1 - Math.sin(s * Math.PI) * 0.8).toFixed(2)} 1) translate(3 0)`); standStill(p); }
  else if (m < 14) { door.removeAttribute('transform'); p.x = lerp(0, 12, (m - 11) / 3); p.dir = 1; walk(p, m); }
  else { p.x = 12; standStill(p); }
  // Waving from the window (rebuilt only when it changes).
  if (peek !== peeking) { peeking = peek; winL.innerHTML = peek; }
}

function shoveler(p, e) {
  p.x = -12; p.y = 5; p.dir = -1;
  const s = Math.sin(e * 4);
  standStill(p);
  setAttr(p.armR, 'transform', `rotate(${f1(20 + s * 30)} 1.4 -4.8)`);
  setAttr(p.armL, 'transform', `rotate(${f1(-10 + s * 20)} -1.4 -4.8)`);
  setAttr(p.prop, 'transform', `rotate(${f1(s * 25)} 1.4 -4.8)`);
  if (!still && Math.sin(e * 4) > 0.97 && Math.random() < 0.3) emit('puff', base.x + (p.x - 6) * base.k, base.y + 3 * base.k, 2, { spread: 15, vy: -30, scale: base.k / 6 });
}

function roofer(p, e) {
  // Walks the left slope, sleds down the right, walks round, climbs the ladder.
  const L = 26, m = e % L;
  const slope = s => -16 - 15 * (1 - Math.abs(s) / 18);
  if (m < 6) { p.x = lerp(-15, -3, (Math.sin(m) + 1) / 2); p.y = slope(p.x) + 0.5; p.dir = Math.cos(m) > 0 ? 1 : -1; walk(p, m, 0.6); p.prop.innerHTML = ''; }
  else if (m < 8) { p.x = lerp(-3, 1, seg(m, 6, 8)); p.y = slope(p.x) + 0.5; p.dir = 1; wave(p, m); }
  else if (m < 10) {
    const s = seg(m, 8, 10);
    p.x = lerp(1, 20, s); p.y = s < 0.9 ? slope(p.x) + 0.6 : lerp(slope(18), 3, (s - 0.9) / 0.1); p.dir = 1; standStill(p);
    p.prop.innerHTML = '<path d="M-3 .4h6M-2.4 .4v-1M2.4 .4v-1" stroke="#c1272d" stroke-width=".6"/>';
    setAttr(p.armL, 'transform', 'rotate(-140 -1.4 -4.8)'); setAttr(p.armR, 'transform', 'rotate(140 1.4 -4.8)');
    if (s > 0.92 && !p.landed) { p.landed = true; play('giggle', base); emit('puff', base.x + 22 * base.k, base.y + 2 * base.k, 6, { spread: 30, vy: -40, scale: base.k / 5 }); }
  } else if (m < 18) { p.landed = false; p.prop.innerHTML = ''; const s = seg(m, 10, 18); p.x = lerp(22, -17, s); p.y = 3 + Math.sin(s * Math.PI) * 2; p.dir = -1; walk(p, m); }
  else if (m < 24) { p.x = -17; p.y = lerp(3, -16, seg(m, 18, 24)); p.dir = 1; walk(p, m, 0.5); }
  else { p.x = lerp(-17, -15, seg(m, 24, 26)); p.y = -16 - 15 * (1 - 15 / 18) + 0.5; standStill(p); }
}

function decorator(p, e) {
  const L = 14, m = e % L;
  p.y = 3.5; p.dir = -1;
  const star = house.querySelector('.treeStar');
  if (m < 2) { p.x = 27; standStill(p); setAttr(star, 'opacity', '0'); }
  else if (m < 3.2) { p.x = 26; const h = Math.sin(seg(m, 2, 3.2) * Math.PI); p.y = 3.5 - h * 4; standStill(p); setAttr(p.armR, 'transform', 'rotate(-150 1.4 -4.8)'); if (m > 2.6) setAttr(star, 'opacity', '1'); }
  else if (m < 5) { p.x = lerp(26, 30, seg(m, 3.2, 5)); walk(p, m); p.dir = 1; }
  else if (m < 8) { p.x = 30; p.dir = -1; wave(p, m); }
  else { p.x = 30 - Math.sin(m) * 1; standStill(p); }
}

function update(t) {
  if (still || !nearView(X, 250)) return;
  for (const p of folk) {
    if (!reducedMotion) p.routine(p, t + p.t0);
    const h = t - p.hop;
    const hop = h < 0.7 ? Math.sin((h / 0.7) * Math.PI) * 3 : 0;
    const spin = h < 0.7 ? Math.cos((h / 0.7) * Math.PI * 2) : 1;
    setAttr(p.node, 'transform', `translate(${f1(p.x)} ${f1(p.y - hop)}) scale(${(p.dir * spin).toFixed(2)} 1)`);
  }
}

const closeup = {
  id: 'gingerbread',
  rect: () => ({ x: base.x - 44 * base.k, y: base.y - 40 * base.k, w: 88 * base.k, h: 50 * base.k }),
  pad: 0.03,
};

export const gingerApi = { folk, knockDoor };
