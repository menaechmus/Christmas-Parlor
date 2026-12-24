// The skating pond past the sledding hill, fed by a little inlet from the
// creek, with cattails, a bench and a lantern by the pine. Two skaters glide
// slowly round it. Now and then one does a star jump, and once in a while
// one wobbles, slips and sits down hard on the ice, then gets up and skates
// on. They are drawn facing you and turn by looking and leaning the way they
// go (never by flipping round), and skate backwards along the far side as
// skaters do. Tap one (outdoors, or on window C's glass from inside) for a
// jump. Seen through window C, above the teddy bears' chair, and from the yard.

import { el, g, f1, rr, clamp, makeRng, smoothPath } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, still, reducedMotion, time } from '../core/loop.js';
import { nearView, yardCam } from '../core/camera.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { creekEdges } from './world.js';
import { doYardAction } from './outside.js';

export const POND = { x: 2510, y: 592, rx: 150, ry: 24 };
const art = makeRng(2604);
const ar = (a, b) => a + art() * (b - a);

export const skaters = [];

// The two skaters' looks (the pond game, skate.js, dresses its skaters the same).
export const LOOKS = {
  red: { coat: '#c1272d', coatDark: '#8a1a1e', trim: '#f4efe2', tights: '#2a2a34', boots: '#f4f4f0', skin: '#f3cfa8',
    hat: 'bobble', hatColor: '#f4efe2', hatBand: '#c1272d', scarf: ['#2f7a46', '#f4efe2'], hair: '#6a3a1e' },
  blue: { coat: '#2f5fa8', coatDark: '#1f3f78', trim: '#f0c040', tights: '#3a2a3a', boots: '#2a2a30', skin: '#d9a57a',
    hat: 'muffs', hatColor: '#c1272d', hatBand: '#c1272d', scarf: ['#f0c040', '#f0c040'], hair: '#2a1a14' },
};
let folk, trickCount = { jump: 0, fall: 0 };

export function init() {
  if (!S.world.yard) return;
  defs();
  drawPond(S.world.yard);
  drawShore(S.world.snowman);
  folk = g(S.world.sled);
  makeSkater({ ...LOOKS.red, name: 'red', scale: 1.5, path: { cx: POND.x - 6, cy: POND.y, rx: 108, ry: 15, w: 0.34, phase: 0.6 } });
  makeSkater({ ...LOOKS.blue, name: 'blue', scale: 1.25, path: { cx: POND.x + 18, cy: POND.y + 1, rx: 70, ry: 10, w: -0.4, phase: 2.6 } });
  // From inside, a tap on window C's glass near a skater counts too.
  (S.glassTaps ||= []).push((win, pt) => {
    if (win.id !== 'C' || !pt) return;
    const s = skaters.find(k => Math.hypot(pt.x - k.x, pt.y - (k.y - 18 * k.scale)) < 40);
    if (s) jump(s);
  });
  onFrame(update, 42);
}

function defs() {
  S.worldSvg.querySelector('defs').insertAdjacentHTML('beforeend', `
    <linearGradient id="pond-ice" x1="0" y1="${POND.y - POND.ry}" x2="0" y2="${POND.y + POND.ry}" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#7488bb"/><stop offset=".45" stop-color="#9db2dc"/><stop offset="1" stop-color="#c2d1ee"/></linearGradient>
    <linearGradient id="pond-inlet" x1="0" y1="496" x2="0" y2="578" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1c2a52"/><stop offset=".4" stop-color="#34497e"/><stop offset=".75" stop-color="#7f95c6"/><stop offset="1" stop-color="#9db2dc"/></linearGradient>`);
}

// The shoreline: an oval with a little wander to it.
function shore(grow = 0) {
  const pts = [];
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2;
    const k = 1 + Math.sin(a * 3 + 1.2) * 0.05 + Math.sin(a * 5) * 0.03;
    pts.push([POND.x + Math.cos(a) * (POND.rx + grow) * k, POND.y + Math.sin(a) * (POND.ry + grow * 0.3) * k]);
  }
  return smoothPath(pts, true);
}

function drawPond(layer) {
  const { top, bot } = creekEdges;
  // The inlet: open dark water at the creek, icing over as it comes down to the pond.
  const ix = 2662;
  const L = [[ix - 9, bot(ix - 9) - 3], [ix - 14, 520], [ix - 30, 546], [ix - 52, 568], [ix - 66, 578]];
  const Rt = [[ix + 9, bot(ix + 9) - 3], [ix + 8, 522], [ix - 2, 548], [ix - 18, 570], [ix - 26, 586]];
  const inlet = smoothPath(L) + 'L' + smoothPath(Rt.slice().reverse()).slice(1) + 'Z';
  let ripples = '';
  for (let i = 0; i < 6; i++) ripples += `M${f1(ix - 6 + ar(-3, 3))} ${f1(506 + i * 4)}h${f1(ar(4, 8))}`;
  // Skate tracks on the ice: loops and a figure eight.
  let tracks = '';
  for (let i = 0; i < 5; i++) {
    const cx = POND.x + ar(-70, 70), cy = POND.y + ar(-6, 6), rx = ar(30, 80), ry = ar(5, 11);
    tracks += `M${f1(cx - rx)} ${f1(cy)}a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(2 * rx)} 0a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-2 * rx)} 0`;
  }
  tracks += `M${POND.x - 40} ${POND.y + 4}c10 -10 30 -10 40 0s30 10 40 0s-30 -10 -40 0s-30 10 -40 0`;
  let glints = '';
  for (let i = 0; i < 9; i++) glints += `M${f1(POND.x + ar(-120, 110))} ${f1(POND.y + ar(-12, 14))}h${f1(ar(10, 34))}`;
  layer.insertAdjacentHTML('beforeend', `
    <path d="${inlet}" fill="url(#pond-inlet)"/>
    <path d="${ripples}" stroke="#5a74ad" stroke-width="1.2" opacity=".7" stroke-linecap="round"/>
    <path d="${smoothPath(L)}" fill="none" stroke="#eef3fd" stroke-width="3" stroke-linecap="round"/>
    <path d="${smoothPath(Rt)}" fill="none" stroke="#d6def2" stroke-width="2.4" stroke-linecap="round"/>
    <path d="${shore(7)}" fill="#e6ecf8"/>
    <path class="pond-ice" d="${shore()}" fill="url(#pond-ice)"/>
    <path d="${shore()}" fill="none" stroke="#5c70a4" stroke-width="3" opacity=".35" stroke-dasharray="0 ${f1(POND.rx * 1.6)} ${f1(POND.rx * 3.4)}"/>
    <path d="${tracks}" fill="none" stroke="#eef4ff" stroke-width=".8" opacity=".35"/>
    <path d="${glints}" stroke="#f4f8ff" stroke-width="1.6" opacity=".45" stroke-linecap="round"/>
    <ellipse cx="${POND.x - 30}" cy="${POND.y - 4}" rx="60" ry="5" fill="#fff" opacity=".12"/>
    <path d="${shore(2)}" fill="none" stroke="#f4f7fe" stroke-width="3.4" opacity=".9"/>
    ${cattails(POND.x - POND.rx - 4, POND.y - 6, 5, 0.9)}`);
  // Out in the yard, a tap on the ice goes skating (skate.js). The skaters, drawn over it, still jump.
  hit(layer.querySelector('.pond-ice'), { label: 'Pond: go skating', size: 120, tap: () => { if (S.mode === 'outside') doYardAction('skate'); } });
}

// Cattails poking up through the snow.
function cattails(x, y, n, s = 1) {
  let out = '';
  for (let i = 0; i < n; i++) {
    const cx = x + ar(-10, 10), h = ar(18, 30) * s, lean = ar(-4, 4);
    out += `<path d="M${f1(cx)} ${f1(y)}q${f1(lean * 0.4)} ${f1(-h * 0.5)} ${f1(lean)} ${f1(-h)}" stroke="#6a5a3a" stroke-width="1.1" fill="none"/>`;
    out += `<rect x="${f1(cx + lean - 1.6)}" y="${f1(y - h - 3)}" width="3.2" height="8" rx="1.6" fill="#5a3a22"/>`;
    out += `<path d="M${f1(cx + lean - 1.6)} ${f1(y - h - 2.4)}h3.2" stroke="#f4f7fe" stroke-width="1.4" stroke-linecap="round"/>`;
    out += `<path d="M${f1(cx)} ${f1(y)}q${f1(-3 - lean * 0.2)} ${f1(-h * 0.4)} ${f1(-5)} ${f1(-h * 0.55)}" stroke="#7a7048" stroke-width=".8" fill="none"/>`;
  }
  return out;
}

// The near shore, in front of the skaters: a bench with a lantern, and more cattails.
function drawShore(layer) {
  const bx = 2398, by = 632;
  const front = g(layer, { class: 'pond-shore' });
  front.innerHTML = `${benchMarkup(bx, by)}
    ${cattails(POND.x + POND.rx - 20, POND.y + POND.ry + 10, 6, 1)}
    ${cattails(POND.x - 70, POND.y + POND.ry + 14, 3, 0.8)}`;
}

// The bench with its lantern, standing at bx, by (also by the pond in skate.js).
export function benchMarkup(bx, by) {
  return `
    <ellipse cx="${bx + 4}" cy="${by + 1}" rx="26" ry="4" fill="#8e9ac0" opacity=".45"/>
    <path d="M${bx - 18} ${by}v-11M${bx + 18} ${by}v-11M${bx - 15} ${by - 4}v-4M${bx + 15} ${by - 4}v-4" stroke="#3a2a22" stroke-width="2.2"/>
    <rect x="${bx - 21}" y="${by - 13}" width="42" height="3.4" rx="1" fill="#6a4a30"/>
    <rect x="${bx - 21}" y="${by - 24}" width="42" height="3" rx="1" fill="#6a4a30"/><rect x="${bx - 21}" y="${by - 19}" width="42" height="3" rx="1" fill="#5a3e28"/>
    <path d="M${bx - 18} ${by - 13}v-11M${bx + 18} ${by - 13}v-11" stroke="#3a2a22" stroke-width="2"/>
    <path d="M${bx - 21} ${by - 14}q21 -3.4 42 0" stroke="#f4f7fe" stroke-width="2.6" fill="none" stroke-linecap="round"/>
    <path d="M${bx - 21} ${by - 25}q21 -2.4 42 0" stroke="#f4f7fe" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M${bx + 30} ${by + 2}v-40" stroke="#1a1d26" stroke-width="2.2"/>
    <path d="M${bx + 30} ${by - 38}h7v3" stroke="#1a1d26" stroke-width="1.4" fill="none"/>
    <rect x="${bx + 34.4}" y="${by - 35}" width="5.2" height="7" rx="1" fill="#ffd98a" stroke="#1a1d26" stroke-width=".8"/>
    <circle cx="${bx + 37}" cy="${by - 31}" r="26" fill="url(#w-lamp)" opacity=".6"/>
    <ellipse cx="${bx + 34}" cy="${by + 2}" rx="30" ry="6" fill="url(#w-pool)"/>`;
}

// --- skaters ----------------------------------------------------------------------------------
// Front-on, feet on the ice at 0,0, about 24 tall before scaling. The face,
// the bobble and the scarf's ends slide with `turn` (-1 left .. 1 right).
function skaterSvg(o) {
  const hat = o.hat === 'bobble'
    ? `<path d="M-3.9 -22.6q0 -4.6 3.9 -4.6t3.9 4.6z" fill="${o.hatColor}"/><path d="M-2.6 -25.4q2.6 -1.4 5.2 0M-3.4 -24q3.4 -1.4 6.8 0" stroke="${o.hatBand}" stroke-width=".7" fill="none"/>
       <rect x="-4.2" y="-23.2" width="8.4" height="1.6" rx=".8" fill="${o.hatBand}"/><g class="bob"><circle cx="0" cy="-27.8" r="1.5" fill="${o.hatColor}"/></g>`
    : `<path d="M-3.6 -22.4q-.4 -4.2 3.6 -4.4q4 .2 3.6 4.4q-1 -2.6 -3.6 -2.6t-3.6 2.6z" fill="${o.hair}"/>
       <path d="M-4 -21.6q0 -6.4 4 -6.4t4 6.4" fill="none" stroke="#3a3a44" stroke-width=".8"/><circle cx="-3.9" cy="-21.4" r="1.6" fill="${o.hatColor}"/><circle cx="3.9" cy="-21.4" r="1.6" fill="${o.hatColor}"/>`;
  return `
    <ellipse class="shadow" cx="0" cy=".4" rx="7" ry="1.3" fill="#3c4c80" opacity=".22"/>
    <g class="legL"><path d="M-1.6 -9.6L-2 -1.6" stroke="${o.tights}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M-3.4 -2.6h2.8v1.8h-3.2z" fill="${o.boots}"/><path d="M-4.4 .1h4.6" stroke="#c9d2e2" stroke-width=".6" stroke-linecap="round"/></g>
    <g class="legR"><path d="M1.6 -9.6L2 -1.6" stroke="${o.tights}" stroke-width="2.3" stroke-linecap="round"/>
      <path d="M.6 -2.6h2.8l.4 1.8h-3.2z" fill="${o.boots}"/><path d="M-.2 .1h4.6" stroke="#c9d2e2" stroke-width=".6" stroke-linecap="round"/></g>
    <g class="armL"><path d="M-3.2 -17.4Q-6.4 -15.4 -8.4 -12.6" stroke="${o.coatDark}" stroke-width="1.9" fill="none" stroke-linecap="round"/><circle cx="-8.6" cy="-12.2" r="1.1" fill="${o.scarf[0]}"/></g>
    <g class="armR"><path d="M3.2 -17.4Q6.4 -15.4 8.4 -12.6" stroke="${o.coatDark}" stroke-width="1.9" fill="none" stroke-linecap="round"/><circle cx="8.6" cy="-12.2" r="1.1" fill="${o.scarf[0]}"/></g>
    <path d="M-3.4 -18.6Q0 -19.6 3.4 -18.6L5.4 -9Q0 -7.6 -5.4 -9Z" fill="${o.coat}"/>
    <path d="M1.6 -18.8L5.4 -9Q4 -8.5 2.6 -8.3Z" fill="#000" opacity=".14"/>
    <path d="M-5.4 -9Q0 -7.6 5.4 -9" stroke="${o.trim}" stroke-width="1.2" fill="none"/>
    <path d="M0 -18v8.8" stroke="${o.coatDark}" stroke-width=".4" opacity=".6"/>
    <circle cx="0" cy="-15.6" r=".45" fill="${o.trim}"/><circle cx="0" cy="-13" r=".45" fill="${o.trim}"/>
    <g class="sitLegs" display="none">
      <path d="M-2.2 -9.6L-6.6 -6.4M2.2 -9.6L6.6 -6.4" stroke="${o.tights}" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M-9.2 -7.2l3 -1.6l1.2 2.4l-3 1.4z" fill="${o.boots}" stroke="#6a7088" stroke-width=".3"/><path d="M-9.8 -5.4l3.6 -1.8" stroke="#c9d2e2" stroke-width=".6" stroke-linecap="round"/>
      <path d="M9.2 -7.2l-3 -1.6l-1.2 2.4l3 1.4z" fill="${o.boots}" stroke="#6a7088" stroke-width=".3"/><path d="M9.8 -5.4l-3.6 -1.8" stroke="#c9d2e2" stroke-width=".6" stroke-linecap="round"/>
    </g>
    <g class="scarfTail"><path d="M-.6 -18.4q-.6 3 -.2 5.2l1.8 .2q-.2 -2.6 .4 -5.4z" fill="${o.scarf[0]}"/><path d="M-.6 -16.2h1.8" stroke="${o.scarf[1]}" stroke-width=".7"/></g>
    <rect x="-3" y="-19.6" width="6" height="1.8" rx=".9" fill="${o.scarf[0]}"/><path d="M-1.6 -19.6v1.8M1.2 -19.6v1.8" stroke="${o.scarf[1]}" stroke-width=".6"/>
    <g class="head">
      <circle cx="0" cy="-22.4" r="3.6" fill="${o.skin}"/>
      <g class="face">
        <circle cx="-1.25" cy="-22.6" r=".42" fill="#222"/><circle cx="1.25" cy="-22.6" r=".42" fill="#222"/>
        <circle cx="-2" cy="-21.3" r=".7" fill="#e88a8a" opacity=".45"/><circle cx="2" cy="-21.3" r=".7" fill="#e88a8a" opacity=".45"/>
        <path class="mouth" d="M-.7 -20.6q.7 .6 1.4 0" stroke="#8a3a3a" stroke-width=".35" fill="none"/>
        <ellipse class="oh" cx="0" cy="-20.4" rx=".45" ry=".65" fill="#7a2a2a" display="none"/>
        <circle cx="0" cy="-21.6" r=".35" fill="#d08a6a"/>
      </g>
      ${hat}
    </g>`;
}

function makeSkater(o) {
  const node = g(folk);
  node.innerHTML = skaterSvg(o);
  const q = c => node.querySelector(c);
  const k = {
    ...o, node, x: o.path.cx + o.path.rx * Math.cos(o.path.phase), y: o.path.cy + o.path.ry * Math.sin(o.path.phase), turn: 0, phi: o.path.phase, state: 'skate', t0: 0, go: 1, stroke: 0,
    nextJump: rr(10, 28), nextFall: rr(30, 60), last: {},
    parts: { legL: q('.legL'), legR: q('.legR'), armL: q('.armL'), armR: q('.armR'), head: q('.head'), face: q('.face'), bob: q('.bob'), tail: q('.scarfTail'), shadow: q('.shadow'), mouth: q('.mouth'), oh: q('.oh'), sitLegs: q('.sitLegs') },
  };
  hit(node, { label: 'Ice skater: tap for a jump', size: 34, tap: () => jump(k) });
  skaters.push(k);
  place(k, 0);
  return k;
}

// --- tricks -------------------------------------------------------------------------------------
export function jump(k) {
  if (typeof k === 'number') k = skaters[k];
  if (!k || k.state !== 'skate') return false;
  k.state = 'jump'; k.t0 = time.t; k.landed = false;
  trickCount.jump++;
  return true;
}

export function fall(k) {
  if (typeof k === 'number') k = skaters[k];
  if (!k || k.state !== 'skate') return false;
  k.state = 'fall'; k.t0 = time.t; k.thumped = false;
  trickCount.fall++;
  return true;
}

// Hit by a snowball: down they go, at once or as they land from a jump. False if they are down already.
export function knockDown(k) {
  if (k.state === 'jump') { k.trip = true; return true; }
  return fall(k);
}

// --- life ---------------------------------------------------------------------------------------
function visible() {
  if (S.scene) return false;
  if (S.mode === 'outside') return yardCam.x < POND.x + POND.rx + 40 && yardCam.x + yardCam.w > POND.x - POND.rx - 40;
  return nearView(POND.x, 140);
}

function update(t, dt) {
  if (still) return;
  const seen = visible();
  for (const k of skaters) step(k, t, dt, seen);
  // The nearer skater draws in front.
  if (seen && skaters.length === 2) {
    const [a, b] = skaters;
    const front = a.y > b.y ? a : b;
    if (folk.lastChild !== front.node) folk.appendChild(front.node);
  }
}

function step(k, t, dt, seen) {
  // Tricks now and then, unless the visitor would rather things kept still.
  if (k.state === 'skate' && !reducedMotion) {
    k.nextJump -= dt; k.nextFall -= dt;
    if (k.nextJump <= 0) { k.nextJump = rr(15, 35); jump(k); }
    else if (k.nextFall <= 0) { k.nextFall = rr(35, 70); fall(k); }
  }
  const e = t - k.t0;
  if (k.state === 'jump' && e > 1.3) {
    k.state = 'skate';
    if (k.trip) { k.trip = false; fall(k); }
  }
  if (k.state === 'fall') {
    k.go = e < 0.8 ? 1 : e < 1.2 ? Math.max(0, 1 - (e - 0.8) / 0.4) * 0.6 : e < 3.3 ? 0 : Math.min(1, (e - 3.3) / 1.4);
    if (e > 4.7) { k.state = 'skate'; k.go = 1; }
  }
  const p = k.path;
  k.phi += p.w * dt * k.go * (reducedMotion ? 0.7 : 1);
  k.x = p.cx + p.rx * Math.cos(k.phi);
  k.y = p.cy + p.ry * Math.sin(k.phi);
  // Which way they are heading across the view: -1 left .. 1 right.
  const want = clamp(-Math.sin(k.phi) * Math.sign(p.w) * 1.3, -1, 1);
  k.turn += (want - k.turn) * Math.min(1, dt * 2.5);
  k.stroke += dt * k.go * 3.9;
  if (seen) place(k, t);
}

function setT(k, key, node, value) {
  if (!node || k.last[key] === value) return;
  k.last[key] = value;
  node.setAttribute('transform', value);
}

function place(k, t) {
  const P = k.parts, e = t - k.t0;
  const s = k.scale * (1 + 0.05 * Math.sin(k.phi) * Math.sign(k.path.ry));
  let lift = 0, drop = 0, lean = -Math.cos(k.phi) * 5 * Math.sign(k.path.w) * k.go;
  // Skating: one leg pushes out to the side and back, then the other.
  const sw = Math.sin(k.stroke), push = Math.max(0, sw), push2 = Math.max(0, -sw);
  let legL = -push * 22, legR = push2 * 22, legLy = -push * 1.2, legRy = -push2 * 1.2, legScale = 1;
  let armL = 8 + Math.sin(k.stroke * 0.5) * 6, armR = -8 - Math.sin(k.stroke * 0.5 + 1) * 6;
  let mouthOpen = false;
  if (k.state === 'jump') {
    if (e < 0.3) { const q = e / 0.3; drop = 1.6 * q; legScale = 1 - 0.14 * q; armL = 8 - 20 * q; armR = -8 + 20 * q; legL = legR = 0; legLy = legRy = 0; }
    else if (e < 0.9) {
      const q = (e - 0.3) / 0.6;
      lift = Math.sin(q * Math.PI) * 14;
      const open = Math.sin(Math.min(1, q * 1.6) * Math.PI / 2) * (1 - Math.max(0, q - 0.7) / 0.3);
      legL = -30 * open; legR = 30 * open; legLy = legRy = 0;
      armL = 8 + 112 * open; armR = -8 - 112 * open;
      mouthOpen = true;
    } else {
      const q = (e - 0.9) / 0.4;
      if (!k.landed) {
        k.landed = true;
        play('skate', { x: k.x, y: k.y }, { gain: 0.6 });
        emit('flake', k.x, k.y - 2, 10, { space: 'world', spread: 40, vy: -30 });
      }
      drop = 1.4 * (1 - q); legScale = 1 - 0.12 * (1 - q); legL = legR = 0; legLy = legRy = 0;
      armL = 8 + 40 * (1 - q); armR = -8 - 40 * (1 - q);
    }
  } else if (k.state === 'fall') {
    if (e < 0.8) {
      // Wobbling, arms going round like windmills.
      lean = Math.sin(e * 16) * 10;
      armL = 90 + Math.sin(e * 15) * 70; armR = -90 - Math.sin(e * 15 + 1.2) * 70;
      mouthOpen = true;
    } else if (e < 1.1) {
      const q = (e - 0.8) / 0.3;
      drop = 9 * q * q; legL = -82 * q; legR = 82 * q; legLy = legRy = 0; legScale = 1 - 0.22 * q;
      armL = 140 * (1 - q) + 40; armR = -140 * (1 - q) - 40; lean = -6 * q;
      mouthOpen = true;
    } else if (e < 3.3) {
      // Sitting on the ice, legs out, hands back, a shake of the head.
      if (!k.thumped) {
        k.thumped = true;
        play('thump', { x: k.x, y: k.y }, { gain: 0.6 });
        emit('puff', k.x, k.y - 2, 12, { space: 'world', spread: 50, vy: -40 });
      }
      const rise = e > 2.4 ? (e - 2.4) / 0.9 : 0;
      drop = 9 * (1 - rise); legL = -82 * (1 - rise); legR = 82 * (1 - rise); legLy = legRy = 0; legScale = 1 - 0.22 * (1 - rise);
      armL = 40 + 10 * rise; armR = -40 - 10 * rise; lean = -6 * (1 - rise);
      k.turn = rise ? k.turn : Math.sin(e * 5) * 0.8;
    } else {
      // Up again, brushing off.
      const q = Math.min(1, (e - 3.3) / 0.6);
      armL = 30 - Math.abs(Math.sin(e * 18)) * 40 * (1 - q) + 8 * q; armR = -30 + Math.abs(Math.sin(e * 18 + 1)) * 40 * (1 - q) - 8 * q;
      legL = legR = 0; legLy = legRy = 0;
    }
  }
  if (reducedMotion) { legL = legR = 0; legLy = legRy = 0; }
  const wy = k.y - lift + drop * s;
  setT(k, 'root', k.node, `translate(${f1(k.x)} ${f1(wy)}) scale(${s.toFixed(3)}) rotate(${f1(lean)} 0 -10)`);
  setT(k, 'legL', P.legL, `translate(0 ${f1(legLy)}) rotate(${f1(legL)} -1.6 -9.6) translate(0 ${f1(9.6 * (legScale - 1))}) scale(1 ${legScale.toFixed(2)})`);
  setT(k, 'legR', P.legR, `translate(0 ${f1(legRy)}) rotate(${f1(legR)} 1.6 -9.6) translate(0 ${f1(9.6 * (legScale - 1))}) scale(1 ${legScale.toFixed(2)})`);
  setT(k, 'armL', P.armL, `rotate(${f1(armL)} -3.2 -17.4)`);
  setT(k, 'armR', P.armR, `rotate(${f1(armR)} 3.2 -17.4)`);
  const tn = k.turn;
  setT(k, 'head', P.head, `translate(${f1(tn * 0.5)} 0)`);
  setT(k, 'face', P.face, `translate(${f1(tn * 1.5)} 0)`);
  if (P.bob) setT(k, 'bob', P.bob, `translate(${f1(-tn * 1.4)} ${f1(Math.abs(Math.sin(k.stroke)) * 0.4)})`);
  // The scarf's end streams out behind, the other way from where they go.
  setT(k, 'tail', P.tail, `rotate(${f1(-tn * 50 * k.go)} 0 -18.4)`);
  // The shadow stays on the ice, whether they are in the air or sitting down.
  setT(k, 'shadow', P.shadow, `translate(0 ${f1(lift / s - drop)}) scale(${(1 - lift / 40).toFixed(2)} 1)`);
  // Sat on the ice, the legs come out towards us, in front of the coat.
  const sitting = k.state === 'fall' && e >= 0.95 && e < 2.75;
  if (k.last.sit !== sitting) {
    k.last.sit = sitting;
    P.sitLegs.setAttribute('display', sitting ? 'inline' : 'none');
    P.legL.setAttribute('display', sitting ? 'none' : 'inline');
    P.legR.setAttribute('display', sitting ? 'none' : 'inline');
  }
  if (k.last.oh !== mouthOpen) {
    k.last.oh = mouthOpen;
    P.mouth.setAttribute('display', mouthOpen ? 'none' : 'inline');
    P.oh.setAttribute('display', mouthOpen ? 'inline' : 'none');
  }
}

export const pondApi = { skaters, jump, fall, POND, get tricks() { return trickCount; } };
