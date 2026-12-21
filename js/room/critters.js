// Visitors at the windows: now and then a squirrel climbs up onto an outer
// sill, a blue jay or a cardinal lands, or a mouse peeps over the edge. They
// look about, nibble, tap the glass, then go. Tap the glass and whoever is
// there startles and is off.

import { g, f1, rr, pick, params, lerp, setAttr } from '../core/util.js';
import { wallPoint } from '../core/pano.js';
import { onFrame, time, still } from '../core/loop.js';
import { hit } from '../core/input.js';
import { nearView } from '../core/camera.js';
import { play } from '../core/sound.js';
import { WINDOWS, S } from '../core/scene.js';
import { weather } from '../outside/snow.js';

const ART = {
  squirrel: `<g class="tail"><path d="M-6 -3C-14 -4 -16 -14 -11 -20C-8 -24 -2 -23 -2 -19C-6 -18 -8 -13 -6 -8Z" fill="#8a8a92"/><path d="M-9 -8c-3 -4 -3 -9 0 -12" stroke="#b8b8c0" stroke-width="1" fill="none"/></g>
    <ellipse cx="0" cy="-5" rx="5.4" ry="4.4" fill="#9a9aa2"/><ellipse cx="1.4" cy="-4" rx="2.6" ry="3" fill="#e6e2da"/>
    <g class="head"><circle cx="4" cy="-10" r="3.4" fill="#9a9aa2"/><path d="M2.6 -13l.6 -2.6l1.6 2.2z" fill="#8a8a92"/><circle cx="5" cy="-10.6" r=".7" fill="#111"/><circle cx="7.2" cy="-9.4" r=".5" fill="#333"/>
      <g class="nut" opacity="0"><ellipse cx="6.6" cy="-7.4" rx="1.4" ry="1.7" fill="#8a5a30"/><path d="M5.2 -8.6h2.8" stroke="#5a3418" stroke-width=".6"/></g></g>
    <path d="M2 -2l1 2M-2 -1l-1 1" stroke="#7a7a82" stroke-width="1.2" stroke-linecap="round"/>`,
  jay: `<g class="tail"><path d="M-5 -4L-14 -1L-13 -4L-6 -6Z" fill="#2f5fa8"/><path d="M-13 -2.6l2 -.4M-11 -2.2l2 -.4" stroke="#fff" stroke-width=".4"/></g>
    <ellipse cx="0" cy="-5" rx="5" ry="3.6" fill="#4a7ac0"/><ellipse cx="1" cy="-3.6" rx="3" ry="2.2" fill="#e8eef6"/>
    <g class="wing"><path d="M-3 -6C-1 -8 3 -8 3 -5C1 -4 -2 -4 -3 -6Z" fill="#2f5fa8"/><path d="M-2 -5.6h4M-1.6 -6.6h3.4" stroke="#1a1a2a" stroke-width=".3"/></g>
    <g class="head"><circle cx="4" cy="-8.6" r="2.8" fill="#4a7ac0"/><path d="M2.4 -10.6L1 -13.6L4 -11.2Z" fill="#4a7ac0"/><path d="M2.4 -7.4c1 1.6 3 1.6 4 0" stroke="#1a1a2a" stroke-width=".6" fill="none"/>
      <circle cx="4.8" cy="-9.2" r=".6" fill="#111"/><path class="beak" d="M6.6 -9l2.4 .6l-2.4 .6z" fill="#222"/></g>
    <path d="M0 -1.6l-.4 1.6M2 -1.6l.4 1.6" stroke="#333" stroke-width=".5"/>`,
  cardinal: `<g class="tail"><path d="M-4 -4L-12 -2L-11 -5L-5 -6Z" fill="#a51820"/></g>
    <ellipse cx="0" cy="-4.8" rx="4.6" ry="3.6" fill="#d42a33"/>
    <g class="wing"><path d="M-3 -5.6C-1 -7.6 2.4 -7.6 2.6 -4.8C.6 -4 -2 -4 -3 -5.6Z" fill="#b51f2a"/></g>
    <g class="head"><circle cx="3.6" cy="-8.4" r="2.7" fill="#d42a33"/><path d="M2 -10.2L1.6 -13.6L4.4 -10.8Z" fill="#d42a33"/>
      <path d="M3.2 -8.4l3 -.6l-.6 2.2z" fill="#1a1010"/><circle cx="4.4" cy="-9.2" r=".55" fill="#111"/><path class="beak" d="M5.8 -8.4l1.8 .4l-1.6 1z" fill="#f2a33a"/></g>
    <path d="M0 -1.4l-.4 1.4M2 -1.4l.4 1.4" stroke="#7a4a2a" stroke-width=".5"/>`,
  mouse: `<g class="tail"><path d="M-3.6 -1.2C-8 -1 -10 -3 -10 -5" stroke="#b08a8a" stroke-width=".6" fill="none"/></g>
    <ellipse cx="0" cy="-2.4" rx="3.6" ry="2.4" fill="#8a7a6e"/>
    <g class="head"><path d="M2 -4.2C4 -4.8 6 -3.6 6.6 -2.4L2.6 -1.4Z" fill="#8a7a6e"/><circle cx="2.4" cy="-5" r="1.4" fill="#a08a7e"/><circle cx="2.4" cy="-5" r=".8" fill="#e8b0b0"/>
      <circle cx="4.4" cy="-3.6" r=".45" fill="#111"/><circle cx="6.6" cy="-2.4" r=".4" fill="#e88a9a"/><path d="M6.4 -2.6l2 -.6M6.4 -2.4l2 .4" stroke="#fff" stroke-width=".2"/></g>`,
};
const SOUND = { squirrel: 'chatter', jay: 'jay', cardinal: 'cardinal', mouse: 'squeak' };
const SIZE = { squirrel: 1.4, jay: 1.25, cardinal: 1.15, mouse: 1 };

let visit = null, next = 6;
const forced = params.get('critter');

export function init() {
  for (const win of WINDOWS) {
    hit(win.glass, { label: 'Window: tap the glass', size: 60, tap: pt => { tapGlass(win); for (const fn of S.glassTaps || []) fn(win, pt); } });
  }
  if (forced) next = 1;
  onFrame(update, 40);
}

function tapGlass(win) {
  play('glass', { x: win.cx, y: win.box.y + win.box.h * 0.7 });
  if (visit && visit.win === win && visit.phase !== 'leave') {
    visit.startled = true;
    leave();
  }
}

function start() {
  // A window that is on screen, if there is one: visits are for watching.
  const seen = WINDOWS.filter(w => nearView(w.cx, -40));
  const win = pick(seen.length ? seen : WINDOWS);
  const kind = forced && ART[forced] ? forced : pick(['squirrel', 'jay', 'cardinal', 'mouse', 'cardinal', 'squirrel']);
  const node = g(win.critters);
  const inner = g(node);
  inner.innerHTML = ART[kind];
  const q = s => inner.querySelector(s);
  const u = lerp(win.u1 + 18, win.u2 - 18, Math.random());
  visit = { win, kind, node, inner, head: q('.head'), tail: q('.tail'), wing: q('.wing'), beak: q('.beak'), nut: q('.nut'),
    u, dir: Math.random() < 0.5 ? 1 : -1, t0: time.t, phase: 'enter', stay: rr(6, 10), startled: false };
  play(SOUND[kind], spot(), { gain: 0.6 });
}

function spot(du = 0, dh = 0) {
  const v = visit;
  return wallPoint(v.win.wall, v.u + du, v.win.h1 + 3 + weather.sill * 0.32 + dh, -10);
}

function leave() {
  if (!visit || visit.phase === 'leave') return;
  visit.phase = 'leave';
  visit.tl = time.t;
  play(SOUND[visit.kind], spot(), { gain: visit.startled ? 0.9 : 0.5 });
}

function update(t, dt) {
  if (!visit) {
    next -= dt;
    if (next <= 0 && !still) start();
    return;
  }
  const v = visit;
  const e = t - v.t0;
  const s = SIZE[v.kind];
  let du = 0, dh = 0, flip = v.dir, headA = 0, tailA = 0, wingS = 1, alpha = 1;
  const bird = v.kind === 'jay' || v.kind === 'cardinal';
  if (v.phase === 'enter') {
    const q = Math.min(1, e / 1);
    if (v.kind === 'squirrel' || v.kind === 'mouse') dh = -(1 - q) * 14;           // up from below the sill
    else if (v.kind === 'jay') { dh = (1 - q) * 30; du = -v.dir * (1 - q) * 20; wingS = Math.sin(e * 40); }  // flies in
    else { du = -v.dir * (1 - q) * 26; dh = Math.abs(Math.sin(q * Math.PI * 3)) * 3 * (1 - q); }          // hops in
    if (q >= 1) { v.phase = 'stay'; v.ts = t; }
  } else if (v.phase === 'stay') {
    const m = t - v.ts;
    headA = Math.sin(m * 1.7) * 14 + (Math.sin(m * 0.6) > 0.7 ? -20 : 0);
    tailA = Math.sin(m * 6) * 6;
    if (v.kind === 'squirrel') { v.nut && setAttr(v.nut, 'opacity', m > 2 && m < 6 ? '1' : '0'); dh = Math.abs(Math.sin(m * 1.3)) < 0.1 ? 1 : 0; }
    if (bird && Math.sin(m * 2.3) > 0.92) { headA = 30; if (!v.pecked) { v.pecked = true; play('glass', spot(), { gain: 0.5 }); } } else v.pecked = false;
    if (v.kind === 'mouse') { headA = Math.sin(m * 9) * 4; du = Math.sin(m * 0.8) * 4; }
    if (Math.random() < dt * 0.15) play(SOUND[v.kind], spot(), { gain: 0.4 });
    if (m > v.stay) leave();
  } else {
    const m = t - v.tl;
    const q = Math.min(1, m / (v.startled ? 0.45 : 0.9));
    if (v.kind === 'squirrel' || v.kind === 'mouse') { du = v.dir * q * 30; dh = -q * 14; }
    else { dh = q * 40; du = v.dir * q * 40; wingS = Math.sin(m * 40); }
    alpha = 1 - q;
    if (q >= 1) { v.node.remove(); visit = null; next = forced ? 3 : rr(20, 55); return; }
  }
  const p = spot(du, dh);
  setAttr(v.node, 'transform', `translate(${f1(p.x)} ${f1(p.y)}) scale(${(p.k * s * flip).toFixed(3)} ${(p.k * s).toFixed(3)})`);
  setAttr(v.node, 'opacity', alpha.toFixed(2));
  v.head && setAttr(v.head, 'transform', `rotate(${f1(headA)} 3 -8)`);
  v.tail && setAttr(v.tail, 'transform', `rotate(${f1(tailA)} -4 -4)`);
  if (v.wing) setAttr(v.wing, 'transform', `translate(0 -5.6) scale(1 ${wingS.toFixed(2)}) translate(0 5.6)`);
}

export const critterApi = { get visit() { return visit; }, start: () => { if (!visit) start(); }, leave };
