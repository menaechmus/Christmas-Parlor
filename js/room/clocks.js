// The grandfather clock (in corner DA, facing you) and the cuckoo clock (on
// wall B by the door). Both keep the real time. The grandfather clock ticks,
// its pendulum swinging, and plays the Westminster quarters with the hour
// struck; tap its face to hear it, tap the pendulum to stop or start it. The
// cuckoo calls the hours; tap its little door to call it out, and tap or
// drag its pinecone weights to wind it.

import { g, f1, setAttr } from '../core/util.js';
import { at, wallPoint, wallMatrix, wrapNear } from '../core/pano.js';
import { onFrame, after, tween, still, reducedMotion } from '../core/loop.js';
import { hit, setLabel } from '../core/input.js';
import { roomCam, nearView } from '../core/camera.js';
import { S } from '../core/scene.js';
import { play, playBell } from '../core/sound.js';
import { clockNow, onTimeChange } from '../core/clock.js';
import { toast } from '../core/ui.js';
import { part } from './room.js';

// --- the Westminster chimes ------------------------------------------------------
const NOTE = { 'G#4': 415.3, 'F#4': 370, E4: 329.6, B3: 246.9 };
const CHANGES = [
  ['G#4', 'F#4', 'E4', 'B3'], ['E4', 'G#4', 'F#4', 'B3'], ['E4', 'F#4', 'G#4', 'E4'],
  ['G#4', 'E4', 'F#4', 'B3'], ['B3', 'F#4', 'G#4', 'E4'],
];
const QUARTERS = { 1: [0], 2: [1, 2], 3: [3, 4, 0], 4: [1, 2, 3, 4] };

const GF = { x: -750, d: 392 };
let gf = null, ck = null;

export function init() {
  drawGrandfather();
  drawCuckoo();
  let lastQuarter = quarterOf(clockNow());
  // When the time is set at the bridge clock, no chiming for the quarters jumped over.
  onTimeChange(() => { lastQuarter = quarterOf(clockNow()); });
  onFrame((t, dt) => {
    const now = clockNow();
    const q = quarterOf(now);
    if (q !== lastQuarter) {
      lastQuarter = q;
      const quarter = now.getMinutes() < 15 ? 4 : Math.floor(now.getMinutes() / 15);
      chime(quarter, now.getHours());
      if (quarter === 4) after(1.2, () => cuckoo(now.getHours() % 12 || 12));
    }
    updateGrandfather(t, dt, now);
    updateCuckoo(t, dt, now);
  }, 40);
}

const quarterOf = d => d.getHours() * 4 + Math.floor(d.getMinutes() / 15);

let chiming = false;
export function chime(quarter, hours) {
  if (chiming) return;
  chiming = true;
  const p = gf.face;
  let at0 = 0;
  for (const c of QUARTERS[quarter]) {
    CHANGES[c].forEach((n, i) => after(at0 + i * 0.62, () => playBell(NOTE[n], { x: p.x, y: p.y, gain: 0.9 })));
    at0 += 4 * 0.62 + 0.5;
  }
  if (quarter === 4) {
    const strikes = hours % 12 || 12;
    at0 += 0.8;
    for (let i = 0; i < strikes; i++) after(at0 + i * 1.5, () => playBell(164.8, { x: p.x, y: p.y, gain: 1, length: 3.5, bright: 0.7 }));
    at0 += strikes * 1.5;
  }
  after(at0 + 0.5, () => { chiming = false; });
  gf.ring = at0;
}

// --- grandfather clock ----------------------------------------------------------------
function drawGrandfather() {
  const p = at(GF.x, GF.d);
  const root = part('back', GF.x);
  const node = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  const numerals = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  node.innerHTML = `
    <defs>
      <linearGradient id="mahog" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3e1a10"/><stop offset=".35" stop-color="#7a3a22"/><stop offset=".6" stop-color="#5e2a18"/><stop offset="1" stop-color="#2e130b"/></linearGradient>
      <linearGradient id="gfGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1a0f0a"/><stop offset="1" stop-color="#2e1a10"/></linearGradient>
      <radialGradient id="dialFace" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e9dcc0"/></radialGradient>
    </defs>
    <ellipse cx="0" cy="1" rx="38" ry="6" fill="url(#shadow)"/>
    <path d="M-29 0v-5h-2v-3h62v3h-2v5h-8v-4h-42v4z" fill="#3a170c"/>
    <rect x="-28" y="-44" width="56" height="36" fill="url(#mahog)"/>
    <rect x="-20" y="-38" width="40" height="24" rx="2" fill="none" stroke="#c9952f" stroke-width=".8"/>
    <path d="M-30 -44h60v-4h-60z" fill="#4a1e10"/><path d="M-28 -48h56v-2h-56z" fill="#8a4a2c"/>
    <rect x="-21" y="-150" width="42" height="102" fill="url(#mahog)"/>
    <path d="M-14 -144h28v88c0 3 -3 5 -6 5h-16c-3 0 -6 -2 -6 -5z" fill="url(#gfGlass)"/>
    <g class="weights" fill="url(#brass)">
      <rect x="-9" y="-132" width="5" height="16" rx="1"/><rect x="-2.5" y="-125" width="5" height="16" rx="1"/><rect x="4" y="-136" width="5" height="16" rx="1"/>
    </g>
    <path d="M-6.5 -144v12M0 -144v19M6.5 -144v8" stroke="#c9952f" stroke-width=".4"/>
    <g class="pendulum"><path d="M0 -146V-66" stroke="#c9952f" stroke-width="1"/><circle cx="0" cy="-64" r="7" fill="url(#brass)"/><circle cx="-1.8" cy="-66" r="2.2" fill="#fff6c8" opacity=".5"/></g>
    <path d="M-14 -144h28v88c0 3 -3 5 -6 5h-16c-3 0 -6 -2 -6 -5z" fill="none" stroke="#c9952f" stroke-width="1"/>
    <path d="M-10 -138l8 40M2 -138l8 40" stroke="#fff" stroke-width="1.6" opacity=".1"/>
    <rect x="-24" y="-152" width="48" height="4" fill="#4a1e10"/>
    <rect x="-27" y="-202" width="54" height="50" fill="url(#mahog)"/>
    <rect x="-27" y="-202" width="5" height="50" fill="#8a4a2c"/><rect x="22" y="-202" width="5" height="50" fill="#8a4a2c"/>
    <circle cx="-24.5" cy="-200" r="2" fill="url(#brass)"/><circle cx="24.5" cy="-200" r="2" fill="url(#brass)"/>
    <circle cx="-24.5" cy="-154" r="2" fill="url(#brass)"/><circle cx="24.5" cy="-154" r="2" fill="url(#brass)"/>
    <path d="M-30 -202h60v-4h-60z" fill="#4a1e10"/>
    <path d="M-28 -206c0 -10 10 -16 18 -10c4 3 4 8 0 9M28 -206c0 -10 -10 -16 -18 -10c-4 3 -4 8 0 9" fill="none" stroke="#5e2a18" stroke-width="4" stroke-linecap="round"/>
    <circle cx="0" cy="-212" r="3" fill="url(#brass)"/><path d="M0 -215l-2 -5h4z" fill="url(#brass)"/>
    <circle cx="-27" cy="-209" r="2" fill="url(#brass)"/><circle cx="27" cy="-209" r="2" fill="url(#brass)"/>
    <g class="face">
      <circle cx="0" cy="-177" r="19" fill="url(#brass)"/><circle cx="0" cy="-177" r="16.6" fill="url(#dialFace)"/>
      ${numerals.map((nm, i) => { const a = (i / 12) * Math.PI * 2; return `<text x="${f1(Math.sin(a) * 12.6)}" y="${f1(-177 - Math.cos(a) * 12.6 + 1.3)}" font-size="3.4" text-anchor="middle" font-family="Georgia, serif" fill="#2a1a10">${nm}</text>`; }).join('')}
      <circle cx="0" cy="-170" r="3.2" fill="none" stroke="#8a7a5a" stroke-width=".3"/>
      <path class="sec" d="M0 -170v-2.8" stroke="#8a1a1a" stroke-width=".35"/>
      <path class="hour" d="M0 -177v-8.5" stroke="#1a1410" stroke-width="1.4" stroke-linecap="round"/>
      <path class="min" d="M0 -177v-13" stroke="#1a1410" stroke-width=".9" stroke-linecap="round"/>
      <circle cx="0" cy="-177" r="1.1" fill="url(#brass)"/>
    </g>`;
  const q = s => node.querySelector(s);
  gf = {
    node, p, pend: q('.pendulum'), hour: q('.hour'), min: q('.min'), sec: q('.sec'),
    running: true, amp: reducedMotion ? 3 : 6, lastSide: 0, ring: 0,
    face: { x: p.x, y: p.y - 177 * p.k },
  };
  hit(q('.face'), {
    label: 'Grandfather clock face: hear it chime',
    size: 30,
    tap: () => {
      const now = clockNow();
      toast(`It is ${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`, 2.4);
      chime(4, now.getHours());
    },
  });
  const pendHit = g(node);
  pendHit.innerHTML = '<rect x="-14" y="-144" width="28" height="94" fill="#000" opacity="0"/>';
  hit(pendHit, {
    label: 'Pendulum: stop or start the clock',
    size: 30,
    tap: () => {
      gf.running = !gf.running;
      play('tock', { x: p.x, y: p.y - 100 * p.k });
      setLabel(pendHit, gf.running ? 'Pendulum: stop the clock' : 'Pendulum: start the clock');
      if (gf.running) gf.amp = Math.max(gf.amp, 3);
    },
  });
  node.insertBefore(pendHit, q('.face'));
}

function updateGrandfather(t, dt, now) {
  if (!nearView(gf.p.x, 300)) return;
  const target = gf.running ? (reducedMotion ? 3 : 6) : 0;
  gf.amp += (target - gf.amp) * Math.min(1, dt * (gf.running ? 0.8 : 0.5));
  const phase = still ? 0.3 : t * Math.PI;
  const a = Math.sin(phase) * gf.amp;
  setAttr(gf.pend, 'transform', `rotate(${a.toFixed(2)} 0 -146)`);
  // Tick at each end of the swing, when the clock is in view.
  const side = Math.sign(Math.cos(phase));
  if (side !== gf.lastSide && gf.amp > 1 && S.mode === 'room') {
    gf.lastSide = side;
    const x = wrapNear(gf.p.x, roomCam.cx);
    if (Math.abs(x - roomCam.cx) < roomCam.w * 0.7) play(side > 0 ? 'tick' : 'tock', { x, y: gf.face.y, gain: 0.6 });
  }
  // The hands move once a second (the hour hand once a minute): only then is
  // the face redrawn, not every frame.
  if (gf.running || gf.amp > 0.5) {
    const h = now.getHours() % 12, m = now.getMinutes(), s = now.getSeconds();
    setAttr(gf.hour, 'transform', `rotate(${((h + m / 60) * 30).toFixed(1)} 0 -177)`);
    setAttr(gf.min, 'transform', `rotate(${((m + s / 60) * 6).toFixed(1)} 0 -177)`);
    setAttr(gf.sec, 'transform', `rotate(${(s * 6).toFixed(1)} 0 -170)`);
  }
}

// --- cuckoo clock ---------------------------------------------------------------------------
const CK = { w: 'B', u: 180, h: 190 };
// The pinecone weights' chains, short enough to hang clear of the piano below.
const WMAX = 36;
function drawCuckoo() {
  const pt = wallPoint(CK.w, CK.u, CK.h, 6);
  const root = part('back', pt.x);
  // It stands out from the wall, so it faces you squarely (the wall's own
  // slant near the corner would shear it), just a touch narrower for the angle.
  const cp = wallPoint(CK.w, CK.u, CK.h, 6);
  const node = g(root, { transform: `translate(${f1(cp.x)} ${f1(cp.y)}) scale(${(cp.k * 1.7 * 0.9).toFixed(4)} ${(cp.k * 1.7).toFixed(4)})` });
  node.innerHTML = `
    <defs><linearGradient id="ckWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2212"/><stop offset=".45" stop-color="#6e4426"/><stop offset="1" stop-color="#2e1a0e"/></linearGradient></defs>
    <g class="chains" stroke="#c9952f" stroke-width=".5" stroke-dasharray=".8 .5"></g>
    <g class="weightL"></g><g class="weightR"></g>
    <g class="pend"><path d="M0 14V44" stroke="#c9952f" stroke-width=".6"/><path d="M0 40c4 2 5 6 0 11c-5 -5 -4 -9 0 -11z" fill="#4e7a2e"/><path d="M0 41v9" stroke="#2f5a1a" stroke-width=".4"/></g>
    <rect x="-14" y="-16" width="28" height="30" fill="url(#ckWood)"/>
    <path d="M-14 14h28l-2 3h-24z" fill="#2e1a0e"/>
    <path d="M-23 -13L0 -32L23 -13L20 -11L0 -27L-20 -11Z" fill="#4a2c16"/>
    <path d="M-22 -14q2 3 4 0t4 0t4 0t4 0t4 0t4 0t4 0t4 0t4 0t4 0t4 0" stroke="#7a5230" stroke-width="1.6" fill="none"/>
    <path d="M-8 -30c-4 -2 -6 1 -3 3M8 -30c4 -2 6 1 3 3" stroke="#4e7a2e" stroke-width="1.6" fill="none"/>
    <path d="M-3 -33c1 -3 5 -3 6 0c-2 1 -4 1 -6 0z" fill="#6e4426"/><path d="M3 -33l2 -1" stroke="#6e4426" stroke-width=".8"/>
    <path d="M-12 9c2 -3 5 -3 7 0M5 9c2 -3 5 -3 7 0" stroke="#4e7a2e" stroke-width="1.1" fill="none"/>
    <circle cx="0" cy="3" r="8.4" fill="#e9dcc0" stroke="#c9952f" stroke-width=".8"/>
    ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<circle cx="${f1(Math.sin(a) * 6.6)}" cy="${f1(3 - Math.cos(a) * 6.6)}" r=".55" fill="#2a1a10"/>`; }).join('')}
    <path class="hour" d="M0 3v-4" stroke="#1a1410" stroke-width=".9" stroke-linecap="round"/>
    <path class="min" d="M0 3v-6" stroke="#1a1410" stroke-width=".6" stroke-linecap="round"/>
    <rect x="-4.4" y="-14.4" width="8.8" height="9.6" fill="#1a0f08"/>
    <g class="bird" transform="translate(0 -8) scale(.2)"><ellipse cx="0" cy="0" rx="4.5" ry="3.4" fill="#8a6a4a"/><circle cx="3" cy="-2.5" r="2.4" fill="#9a7a5a"/>
      <circle cx="3.8" cy="-3" r=".6" fill="#111"/><path class="beak" d="M5.2 -2.6l2.4 .2l-2.4 1z" fill="#e0a030"/><path class="wing" d="M-3 -1c2 -3 5 -2 5 1z" fill="#6a4a2a"/><path d="M-4.5 0l-3 -1.6l.6 2.6z" fill="#6a4a2a"/>
      <g class="santaHat"><path d="M.8 -4.2C1.4 -7.4 4.4 -9 7 -8.2C8 -7.8 8.6 -6.6 8.8 -5.4C8 -6.2 7.2 -6.8 6 -6.8C5 -5.6 3 -4.6 .8 -4.2Z" fill="#d42a33"/>
        <path d="M.4 -4.4C2 -5.6 4.4 -5.8 5.6 -4.9" stroke="#fbf8f2" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="8.9" cy="-5.2" r=".9" fill="#fbf8f2"/></g></g>
    <g class="doorL"><rect x="-4.4" y="-14.4" width="4.4" height="9.6" fill="#7a5230" stroke="#3a2212" stroke-width=".3"/></g>
    <g class="doorR"><rect x="0" y="-14.4" width="4.4" height="9.6" fill="#7a5230" stroke="#3a2212" stroke-width=".3"/></g>`;
  const q = s => node.querySelector(s);
  ck = {
    node, pt, pend: q('.pend'), hour: q('.hour'), min: q('.min'), bird: q('.bird'), beak: q('.beak'), wing: q('.wing'),
    doorL: q('.doorL'), doorR: q('.doorR'), chains: q('.chains'), wL: q('.weightL'), wR: q('.weightR'),
    weights: [32, 28], open: 0, calls: 0, busy: false,
  };
  const cone = '<path d="M0 0c3 1 3.6 5 3.2 8c-.3 3 -1.6 5 -3.2 6c-1.6 -1 -2.9 -3 -3.2 -6c-.4 -3 .2 -7 3.2 -8z" fill="#7a5230"/><path d="M-2.6 3h5.2M-3 6h6M-2.8 9h5.6M-2 12h4" stroke="#3a2212" stroke-width=".6"/>';
  ck.wL.innerHTML = cone; ck.wR.innerHTML = cone;
  drawWeights();
  const door = g(node);
  door.innerHTML = '<rect x="-5" y="-15" width="10" height="11" fill="#000" opacity="0"/>';
  hit(door, { label: 'Cuckoo clock: call the cuckoo', size: 16, tap: () => cuckoo(3) });
  for (const [side, el] of [[0, ck.wL], [1, ck.wR]]) {
    let y0 = 0, w0 = 0;
    hit(el, {
      label: 'Pinecone weight: wind the cuckoo clock',
      size: 14,
      tap: () => wind(side, 10),
      drag: {
        start: pt => { y0 = pt.y; w0 = ck.weights[side]; return true; },
        move: pt => { ck.weights[side] = Math.max(16, Math.min(WMAX, w0 + (pt.y - y0) / ck.pt.k * 1.2)); drawWeights(); if (Math.random() < 0.2) play('wind', { ...ck.pt, gain: 0.5 }); },
        end: () => {},
      },
    });
  }
  hit(q('.pend'), { label: 'Cuckoo clock pendulum', size: 12, tap: () => { ck.kick = 1; play('tick', ck.pt); } });
}

function drawWeights() {
  const [l, r] = ck.weights;
  ck.chains.innerHTML = `<path d="M-6 14V${f1(l)}M6 14V${f1(r)}M-3 14V${f1(66 - l)}M3 14V${f1(66 - r)}"/>`;
  setAttr(ck.wL, 'transform', `translate(-6 ${f1(l)})`);
  setAttr(ck.wR, 'transform', `translate(6 ${f1(r)})`);
}

function wind(side, by) {
  ck.weights[side] = Math.max(16, ck.weights[side] - by);
  drawWeights();
  play('wind', ck.pt);
}

export function cuckoo(count) {
  if (ck.busy) return;
  ck.busy = true;
  const x = ck.pt.x, y = ck.pt.y;
  tween(0.3, p => { ck.open = p; drawDoors(); });
  for (let i = 0; i < count; i++) {
    after(0.4 + i * 0.85, () => {
      play('cuckoo', { x, y });
      tween(0.7, p => {
        const out = Math.sin(p * Math.PI);
        ck.bird.setAttribute('transform', `translate(${(out * 1).toFixed(2)} ${(-8 + out * 1.5).toFixed(2)}) scale(${(0.2 + out * 0.22).toFixed(3)})`);
        ck.beak.setAttribute('transform', `rotate(${(Math.sin(p * Math.PI * 4) * 12).toFixed(1)} 5.2 -2.6)`);
        ck.wing.setAttribute('transform', `rotate(${(-Math.abs(Math.sin(p * Math.PI * 6)) * 35).toFixed(1)} 0 -1)`);
      });
    });
  }
  after(0.5 + count * 0.85, () => tween(0.3, p => { ck.open = 1 - p; drawDoors(); }, { done: () => { ck.busy = false; } }));
}

// Each door swings on its outer edge.
function drawDoors() {
  const s = (1 - ck.open * 0.85).toFixed(3);
  setAttr(ck.doorL, 'transform', `translate(-4.4 0) scale(${s} 1) translate(4.4 0)`);
  setAttr(ck.doorR, 'transform', `translate(4.4 0) scale(${s} 1) translate(-4.4 0)`);
}

function updateCuckoo(t, dt, now) {
  if (!nearView(ck.pt.x, 300)) return;
  ck.kick = Math.max(0, (ck.kick || 0) - dt * 0.5);
  const a = still ? 0 : Math.sin(t * Math.PI * 1.6) * (reducedMotion ? 4 : 10) * (1 + ck.kick);
  setAttr(ck.pend, 'transform', `rotate(${a.toFixed(2)} 0 14)`);
  const h = now.getHours() % 12, m = now.getMinutes();
  setAttr(ck.hour, 'transform', `rotate(${((h + m / 60) * 30).toFixed(1)} 0 3)`);
  setAttr(ck.min, 'transform', `rotate(${(m * 6 + now.getSeconds() / 10).toFixed(1)} 0 3)`);
  // The weights creep down as the clock runs.
  if (!still) {
    ck.weights[0] = Math.min(WMAX, ck.weights[0] + dt * 0.02);
    ck.weights[1] = Math.min(WMAX, ck.weights[1] + dt * 0.015);
    if (Math.floor(t) !== Math.floor(t - dt)) drawWeights();
  }
}

export const clocksApi = { chime, cuckoo, gf: () => gf, ck: () => ck };
