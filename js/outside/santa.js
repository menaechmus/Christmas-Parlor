// Santa's sleigh and reindeer, small in the distance, flying across the
// night sky every so often with sleigh bells, sometimes right across the
// moon. Rudolph leads with his nose aglow; eight reindeer gallop in pairs;
// a trail of sparkles follows. Seen through the windows and from the yard.
// Tap him (outdoors, or on the window glass as he passes) and he waves. Hit
// him with a snowball (snowballs.js) and he waves and drops a present, which
// comes down into the yard on a parachute: tap it to open it.

import { el, g, f1, rr, clamp, lerp, pick, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, tween, still, reducedMotion, time } from '../core/loop.js';
import { nearView, yardCam } from '../core/camera.js';
import { offsetOf } from '../core/pano.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast } from '../core/ui.js';
import { MOON } from './world.js';
import { men } from './snowman.js';

const K = 0.7;          // design units to world units: the team is about 85 long
const PAIRS = 4;
const LEAD = 31;        // sleigh to the first pair, design units
const GAP = 19;         // between pairs

let root, trailG, sleigh, waveArm, reins, team = [], dots = [];
const trail = [];
export const flight = { on: false, dir: -1, x: 0, from: 0, to: 0, speed: 95, phase: 0, nextBell: 0, outside: false, waveT: -99, trailT: 0 };
let next = rr(25, 50), flights = 0, greets = 0;

// --- drawing ---------------------------------------------------------------------------------
// A reindeer facing left, body centred on 0,0, hooves about 7 below.
function reindeer(coat, belly, { rudolph = false } = {}) {
  return `
    <g class="lh"><path d="M5 1.5l1.4 5.4l1.3 .6M3.6 1.8l-.4 5.6l1.2 .5" stroke="${coat}" stroke-width="1.3" stroke-linecap="round" fill="none"/></g>
    <g class="lf"><path d="M-4.6 1.6l-1.8 5.2l-1.2 .4M-3.4 1.8l.2 5.5l-1 .5" stroke="${coat}" stroke-width="1.3" stroke-linecap="round" fill="none"/></g>
    <path d="M6.6 -1.4q2.2 -.6 2.2 1.2q-1.4 .2 -2.2 -.2z" fill="#f4ead8"/>
    <ellipse cx="0" cy="0" rx="7" ry="3.5" fill="${coat}"/>
    <ellipse cx=".4" cy="1.5" rx="5" ry="1.6" fill="${belly}"/>
    <path d="M-4.2 -1.8q-2.4 -2.6 -3.4 -6.4l3 -.2q.6 2.6 2.4 4.6z" fill="${coat}"/>
    <ellipse cx="-8.6" cy="-8" rx="2.9" ry="1.8" transform="rotate(-14 -8.6 -8)" fill="${coat}"/>
    <path d="M-10.8 -8.4q-2 .2 -2.4 1.2q.8 .8 2.6 .1z" fill="${belly}"/>
    <path d="M-6.9 -9.2l1.4 -1.4l.3 1.6z" fill="${coat}"/>
    <circle cx="-9.2" cy="-8.6" r=".45" fill="#1a1010"/>
    <path d="M-8.4 -9.6l.6 -3.8l-1.6 -1.8M-7.9 -12.1l1.8 -1.3M-8.4 -11l-1.6 -.4M-7.4 -9.8l2 -3l.4 -2M-5.9 -11.6l1.6 -.4" stroke="#d9c09a" stroke-width=".75" stroke-linecap="round" fill="none"/>
    <path d="M-3.2 -2.8q1.2 3 .4 6" stroke="#b5202a" stroke-width="1.3" fill="none"/>
    <circle cx="-2.6" cy="2.6" r=".9" fill="#f0c040"/>
    <path d="M-3.4 -2.6q3.4 -1 7.4 -.4" stroke="#b5202a" stroke-width=".9" fill="none"/>
    ${rudolph ? `<circle class="glow" cx="-13.1" cy="-7.4" r="5" fill="url(#s-nose)"/><circle cx="-13.1" cy="-7.4" r="1.15" fill="#ff3a2a"/><circle cx="-13.4" cy="-7.7" r=".35" fill="#fff" opacity=".8"/>` : ''}`;
}

// The sleigh with Santa and his sack, facing left, runners' bottom at 0,0.
const SLEIGH = `
  <path d="M15 0H-9q-6 0 -6.4 -4.6q-.2 -3 2.8 -3.2" fill="none" stroke="#e0b040" stroke-width="1.4" stroke-linecap="round"/>
  <path d="M-4 0v-3M9 0v-3" stroke="#c09030" stroke-width="1.2"/>
  <path d="M17 -9.5q1.8 -4.5 -1 -8.5q-2 -1.4 -2.6 .8l-1.4 5.2H6.5l-2 -3q-2 -3.2 -6.4 -3.4l1 6q1 4 5.4 4H14q2.4 0 3 -1.1z" fill="#c1272d"/>
  <path d="M-1 -13.2l1 5.4q.8 3.4 4.4 3.6H14" fill="none" stroke="#e0b040" stroke-width=".9"/>
  <path d="M16.4 -17.4q-1.4 -.6 -2 1.6" fill="none" stroke="#e0b040" stroke-width=".9"/>
  <path d="M2 -6q3 1.5 6 0" fill="none" stroke="#f0d070" stroke-width=".6"/>
  <g transform="translate(11.6 -13.5)">
    <ellipse cx="0" cy="0" rx="4.6" ry="5" fill="#8a5a30"/>
    <path d="M-2.6 -4.2q2.6 -2 5.2 0" stroke="#5a3418" stroke-width=".8" fill="none"/>
    <rect x="-3.4" y="-7.4" width="3" height="3" fill="#2f7a46"/><rect x=".2" y="-8.6" width="3" height="3.4" fill="#4a90d0"/>
    <path d="M-1.9 -7.4v3M1.7 -8.6v3.4" stroke="#f0c040" stroke-width=".5"/>
    <path d="M-1.6 -5.8l1.6 -2.6l1.6 2.6" fill="#e04848"/>
  </g>
  <ellipse cx="4.2" cy="-13.8" rx="4.4" ry="5.4" fill="#c1272d"/>
  <path d="M.2 -12.8h8" stroke="#2a1a14" stroke-width="1.2"/><rect x="3.4" y="-13.5" width="1.6" height="1.4" fill="#f0c040"/>
  <path d="M.2 -10.4q4 1.2 8 0" stroke="#f4f4f0" stroke-width="1.2" fill="none"/>
  <path class="reinarm" d="M1.6 -15.6q-3 1.4 -6.8 1.8" stroke="#c1272d" stroke-width="1.6" stroke-linecap="round" fill="none"/>
  <circle cx="-5.4" cy="-13.8" r=".9" fill="#2a1a14"/>
  <g class="wave"><path d="M6.2 -16.6q1.6 -3 1.4 -6.2" stroke="#c1272d" stroke-width="1.6" stroke-linecap="round" fill="none"/><circle cx="7.6" cy="-23.2" r="1" fill="#2a1a14"/></g>
  <circle cx="3.4" cy="-20.6" r="2.6" fill="#f3cfa8"/>
  <path d="M.8 -20.4q.6 4.6 2.8 4.4q2.4 -.2 2.6 -4.2q-1.4 1 -2.6 .8q-1.4 -.2 -2.8 -1z" fill="#f8f8f4"/>
  <circle cx="2.2" cy="-21.2" r=".35" fill="#222"/><circle cx="2.4" cy="-19.8" r=".5" fill="#e8a090"/>
  <path d="M.9 -22.2q2.4 -4.4 6.6 -2.4q1.6 1.2 2.6 3.6q-2.4 -1.6 -4 -1.2z" fill="#c1272d"/>
  <path d="M.7 -22.4q3 -1 5.6 .3" stroke="#f8f8f4" stroke-width="1.3" stroke-linecap="round" fill="none"/>
  <circle cx="10.4" cy="-20.4" r="1.3" fill="#f8f8f4"/>`;

const COATS = [['#7a4e2c', '#c49a6a', '#5c3a22', '#9a7450'], ['#8a5a34', '#d0a874', '#64402a', '#a07a54']];
const pairArt = i => {
  const [c1, b1, c2, b2] = COATS[i % 2];
  return `<g transform="translate(3.2 -3.4) scale(.9)">${reindeer(c2, b2)}</g><g>${reindeer(c1, b1)}</g>`;
};
const RUDOLPH = ['#94603a', '#d8b07c', { rudolph: true }];

// The sleigh and its team flying left, as a still picture: `pairs` of reindeer
// and Rudolph, in design units with the sleigh's runners at 0,0 (greeting.js).
export function teamArt(pairs) {
  const at = i => [-(LEAD + GAP * i), -9 - (i % 2) * 1.2];
  const team = Array.from({ length: pairs + 1 }, (_, i) => {
    const art = (i < pairs ? pairArt(i) : reindeer(...RUDOLPH))
      .replaceAll('<g class="lh">', `<g transform="rotate(${i % 2 ? 20 : -24} 4.4 1.6)">`)
      .replaceAll('<g class="lf">', `<g transform="rotate(${i % 2 ? -14 : 30} -4 1.6)">`);
    return `<g transform="translate(${at(i)})">${art}</g>`;
  });
  const reins = `M-5.4 -13.8${team.map((_, i) => `L${at(i)[0] + 1} ${at(i)[1] - 1.5}`).join('')}`;
  return `<path d="${reins}" fill="none" stroke="#b98a55" stroke-width=".6"/>${team.join('')}${SLEIGH.replace('<g class="wave">', '<g display="none">')}`;
}

export function init() {
  const layer = S.world.santa;
  if (!layer) return;
  layer.ownerSVGElement.querySelector('defs').insertAdjacentHTML('beforeend', `
    <radialGradient id="s-nose"><stop offset="0" stop-color="#ff5040" stop-opacity=".9"/><stop offset=".4" stop-color="#ff3020" stop-opacity=".35"/><stop offset="1" stop-color="#ff2010" stop-opacity="0"/></radialGradient>
    <radialGradient id="s-glint"><stop offset="0" stop-color="#fffbe0"/><stop offset=".45" stop-color="#ffe27a" stop-opacity=".8"/><stop offset="1" stop-color="#ffd040" stop-opacity="0"/></radialGradient>`);
  root = g(layer, { display: 'none' });
  trailG = g(root, { 'pointer-events': 'none' });
  for (let i = 0; i < 14; i++) dots.push(g(trailG, {}, `<circle r="3" fill="url(#s-glint)"/>`));
  reins = el('path', { fill: 'none', stroke: '#7a5030', 'stroke-width': 0.5 }, root);
  // The team, from the sleigh outwards, each pair a darker far one and a near one.
  for (let i = 0; i < PAIRS; i++) {
    const pair = g(root);
    pair.innerHTML = pairArt(i);
    team.push({ node: pair, at: LEAD + GAP * i, legs: [...pair.querySelectorAll('.lf')], hind: [...pair.querySelectorAll('.lh')], phase: i * 0.9 });
  }
  const rudolph = g(root);
  rudolph.innerHTML = reindeer(...RUDOLPH);
  team.push({ node: rudolph, at: LEAD + GAP * PAIRS, legs: [...rudolph.querySelectorAll('.lf')], hind: [...rudolph.querySelectorAll('.lh')], phase: 3.9, glow: rudolph.querySelector('.glow') });
  sleigh = g(root);
  sleigh.innerHTML = SLEIGH;
  waveArm = sleigh.querySelector('.wave');
  waveArm.setAttribute('display', 'none');
  hit(root, { label: "Santa's sleigh: wave to Santa", size: 50, tap: greet });
  // From inside, a tap on the window glass near him counts too.
  (S.glassTaps ||= []).push((win, pt) => {
    if (!flight.on || !pt) return;
    const cx = flight.x + flight.dir * K * 40, cy = pathY(flight.x) - 10;
    if (Math.hypot(pt.x - cx, pt.y - cy) < 110) greet();
  });
  onFrame(update, 35);
  onFrame(presentFalls, 36);
}

// --- flying --------------------------------------------------------------------------------------
// Through the windows he passes just under their heads and across the
// moon; outside he flies higher, dipping to cross the moon.
function pathY(x) {
  const m = (x - MOON.x);
  if (!flight.outside) return 304 + 13 * Math.exp(-((m / 120) ** 2)) + 3 * Math.sin(x / 90);
  return 248 + 12 * Math.sin(m / 190) + 66 * Math.exp(-((m / 150) ** 2));
}

const windowsInView = () => nearView(459, 160) || nearView(1041, 160);

export function fly(dir = Math.random() < 0.5 ? -1 : 1) {
  flight.outside = S.mode === 'outside';
  let a, b;
  if (flight.outside) { a = yardCam.x - 250; b = yardCam.x + yardCam.w + 250; flight.speed = 115; }
  else { a = 200; b = 1350; flight.speed = 95; }
  if (reducedMotion) flight.speed *= 0.7;
  flight.dir = dir;
  flight.from = dir < 0 ? b : a;
  flight.to = dir < 0 ? a : b;
  flight.x = flight.from;
  flight.on = true;
  flight.nextBell = 3.2;   // the sleigh bells take over as the fly-by swell fades
  flight.waveT = -99;
  trail.length = 0;
  root.setAttribute('display', 'inline');
  flights++;
  play('flyby', { x: (a + b) / 2, y: 300, gain: flight.outside ? 0.8 : 0.5 });
}

function land() {
  flight.on = false;
  root.setAttribute('display', 'none');
  next = rr(90, 180);
}

function greet() {
  if (!flight.on) return;
  greets++;
  flight.waveT = time.t;
  const x = flight.x, y = pathY(x) - 12;
  play('sleigh', { x, y, gain: 1 });
  toast('Ho ho ho! Merry Christmas!', 2.6);
  if (S.mode === 'outside') emit('sparkle', x, y, 16, { space: 'world', spread: 70 });
}

function update(t, dt) {
  if (!flight.on) {
    if (still || !root) return;
    next -= dt;
    if (next <= 0) {
      if (S.mode === 'room' && !windowsInView()) next = 8;   // wait for someone to be looking
      else fly();
    }
    return;
  }
  flight.x += flight.dir * flight.speed * dt;
  flight.phase += dt * (reducedMotion ? 5 : 15);
  flight.nextBell -= dt;
  const y0 = pathY(flight.x);
  if (flight.nextBell <= 0) {
    // Windows of bells, each overlapping the last, so the jingle never stops.
    flight.nextBell = 2;
    play('sleigh', { x: flight.x, y: y0, gain: flight.outside ? 0.8 : 0.5 });
  }
  flight.trailT -= dt;
  if (flight.trailT <= 0) {
    flight.trailT = 0.05;
    trail.unshift([flight.x - flight.dir * 4, y0 - 5]);
    if (trail.length > dots.length) trail.length = dots.length;
    if (S.mode === 'outside' && Math.random() < 0.35) emit('sparkle', flight.x - flight.dir * 6, y0 - 4, 1, { space: 'world', spread: 8, scale: 0.6 });
  }
  if ((flight.dir < 0 && flight.x <= flight.to) || (flight.dir > 0 && flight.x >= flight.to)) { land(); return; }
  // Drawing: only when it can be seen.
  if (S.mode === 'room' ? !windowsInView() : false) return;
  const sx = flight.dir < 0 ? K : -K;
  const slope = x => (pathY(x + 3) - pathY(x - 3)) / 6;
  const placeAt = (node, x, y, extra = '') => node.setAttribute('transform',
    `translate(${f1(x)} ${f1(y)}) rotate(${(Math.atan(slope(x)) * 57.3).toFixed(1)}) scale(${sx} ${K})${extra}`);
  const waving = t - flight.waveT < 2.4;
  // Sleigh: a gentle sway.
  const sway = reducedMotion ? 0 : Math.sin(flight.phase * 0.3) * 1.2;
  placeAt(sleigh, flight.x, y0 + sway);
  waveArm.setAttribute('display', waving ? 'inline' : 'none');
  if (waving) waveArm.setAttribute('transform', `rotate(${f1(Math.sin((t - flight.waveT) * 12) * 28)} 6.2 -16.6)`);
  let rein = `M${f1(flight.x - flight.dir * K * -5.4)} ${f1(y0 + sway - 13.8 * K)}`;
  for (const r of team) {
    const x = flight.x + flight.dir * K * r.at;
    const ph = flight.phase + r.phase;
    const bob = reducedMotion ? 0 : -Math.abs(Math.sin(ph * 0.5)) * 1.6;
    const y = pathY(x) - 9 * K + bob;
    placeAt(r.node, x, y);
    const a = reducedMotion ? 10 : Math.sin(ph) * 34;
    for (const l of r.legs) l.setAttribute('transform', `rotate(${a.toFixed(0)} -4 1.6)`);
    for (const l of r.hind) l.setAttribute('transform', `rotate(${(-a).toFixed(0)} 4.4 1.6)`);
    if (r.glow) r.glow.setAttribute('opacity', (0.75 + 0.25 * Math.sin(t * 6) + (waving ? 0.3 : 0)).toFixed(2));
    rein += `L${f1(x - flight.dir * K * -1)} ${f1(y - 1.5 * K)}`;
  }
  reins.setAttribute('d', rein);
  // The sparkle trail, twinkling as it fades.
  dots.forEach((d, i) => {
    const p = trail[i];
    if (!p) { d.setAttribute('opacity', '0'); return; }
    const life = 1 - i / dots.length;
    const r = (0.5 + life * 0.9) * (0.8 + 0.4 * Math.sin(t * 20 + i * 1.7)) * (waving ? 1.5 : 1);
    d.setAttribute('transform', `translate(${f1(p[0])} ${f1(p[1] + i * 0.6)}) scale(${r.toFixed(2)})`);
    d.setAttribute('opacity', (life * 0.85).toFixed(2));
  });
}

// --- hit by a snowball -----------------------------------------------------------------------------
// Where he is now (null when he isn't flying), and whether (x, y) is on the
// sleigh or the team, `slack` units over.
export const santaSpot = () => (flight.on ? { x: flight.x, y: pathY(flight.x) } : null);
export function santaAt(x, y, slack = 0) {
  if (!flight.on) return null;
  const cx = flight.x + flight.dir * K * 44, cy = pathY(cx) - 9;
  return ((x - cx) / (52 + slack)) ** 2 + ((y - cy) / (12 + slack)) ** 2 <= 1 ? 'santa' : null;
}
// He'll be along within `s` seconds.
export const santaSoon = s => { next = Math.min(next, s); };

// What can be in a present: what it is called, and its picture (its foot at 0,0).
const GIFTS = [
  ['A teddy bear!', '<circle cx="-6.4" cy="-25" r="3.6" fill="#9a6838"/><circle cx="6.4" cy="-25" r="3.6" fill="#9a6838"/><circle cx="-6.4" cy="-25" r="1.8" fill="#d8b080"/><circle cx="6.4" cy="-25" r="1.8" fill="#d8b080"/><ellipse cx="-6" cy="-2.6" rx="4.4" ry="3" fill="#8a5a2e"/><ellipse cx="6" cy="-2.6" rx="4.4" ry="3" fill="#8a5a2e"/><ellipse cx="0" cy="-8" rx="8" ry="8" fill="#a8743e"/><ellipse cx="0" cy="-7" rx="4.8" ry="5.4" fill="#d8b080"/><path d="M-7 -11l-5 4M7 -11l5 4" stroke="#a8743e" stroke-width="4" stroke-linecap="round"/><circle cx="0" cy="-19.4" r="8" fill="#a8743e"/><ellipse cx="0" cy="-17" rx="3.8" ry="3" fill="#e4c498"/><circle cx="-3.2" cy="-21" r="1" fill="#1e1410"/><circle cx="3.2" cy="-21" r="1" fill="#1e1410"/><ellipse cx="0" cy="-18.4" rx="1.4" ry="1" fill="#1e1410"/><path d="M-5 -12.4q5 2.6 10 0l-1 -2.4q-4 1.6 -8 0z" fill="#c1272d"/>'],
  ['A candy cane!', '<path d="M4 0V-20A5.5 5.5 0 0 0 -7 -20V-17" fill="none" stroke="#fbf6ee" stroke-width="5.6" stroke-linecap="round"/><path d="M4 0V-20A5.5 5.5 0 0 0 -7 -20V-17" fill="none" stroke="#d42a33" stroke-width="5.6" stroke-dasharray="3 4.4"/><path d="M2.6 0V-20" stroke="#fff" stroke-width="1" opacity=".6"/><path d="M4 -8l-7 -4v8zM4 -8l7 -4v8z" fill="#2f7a46"/><circle cx="4" cy="-8" r="1.8" fill="#1f5a32"/>'],
  ['A little red train!', '<rect x="-15" y="-8" width="27" height="5" rx="1" fill="#8a1a22"/><rect x="-14" y="-19" width="11" height="12" rx="1" fill="#c1272d"/><rect x="-11.4" y="-16.4" width="6" height="5" fill="#cfe2f4"/><rect x="-16" y="-21" width="15" height="2.8" rx="1.2" fill="#2f7a46"/><rect x="-4" y="-14" width="14" height="8" rx="3.6" fill="#d8343c"/><path d="M-1 -13h9" stroke="#f08a8a" stroke-width="1.2" stroke-linecap="round"/><path d="M4 -14v-5h-1.6l-1 -2.6h7.2l-1 2.6h-1.4v5z" fill="#e0b040"/><path d="M12 -5l5 4h-5z" fill="#e0b040"/><g fill="#24242c" stroke="#e0b040" stroke-width="1"><circle cx="-10" cy="-3" r="3.4"/><circle cx="-1" cy="-3" r="3.4"/><circle cx="8" cy="-3" r="3.4"/></g>'],
  ['A gingerbread man!', '<path d="M-5 -19H5L12 -16Q14 -13.6 12 -11.6L5.6 -13V-9L10 -2Q10.4 0 8 0L2.4 -5H-2.4L-8 0Q-10.4 0 -10 -2L-5.6 -9V-13L-12 -11.6Q-14 -13.6 -12 -16Z" fill="#b5652e" stroke="#7a3f1a" stroke-width=".8"/><circle cx="0" cy="-24" r="6" fill="#b5652e" stroke="#7a3f1a" stroke-width=".8"/><path d="M-2.4 -21.6q2.4 2 4.8 0M9.4 -16.4l.8 1.8l1 -1.6M-9.4 -16.4l-.8 1.8l-1 -1.6M6.4 -3l1.4 1l1 -1.6M-6.4 -3l-1.4 1l-1 -1.6" stroke="#fbf6ea" stroke-width=".9" fill="none" stroke-linecap="round"/><circle cx="-2" cy="-25" r=".9" fill="#fbf6ea"/><circle cx="2" cy="-25" r=".9" fill="#fbf6ea"/><circle cx="0" cy="-15.6" r="1.2" fill="#d42a33"/><circle cx="0" cy="-11.6" r="1.2" fill="#2f9a4a"/>'],
];
const WRAPS = [['#c1272d', '#8e1620', '#f0c850'], ['#2f7a46', '#1f5a32', '#f4efe2'], ['#2f5fa8', '#1f3f78', '#f4efe2']];
let present = null;      // the one coming down, or lying in the snow: { node, x, y, k, t0, from, to, landed, open }

// A ribboned box (its foot at 0,0) hung from a striped parachute.
function presentArt([c, dark, ribbon]) {
  return `<g class="chute">
      <path d="M-26 -52L-4 -23M-13 -55L-2 -23M13 -55L2 -23M26 -52L4 -23" stroke="#d8dce8" stroke-width=".8" fill="none"/>
      <path d="M-28 -50C-28 -82 28 -82 28 -50Q21 -55 14 -50Q7 -55 0 -50Q-7 -55 -14 -50Q-21 -55 -28 -50Z" fill="#f6f1e6"/>
      <path d="M-28 -50C-28 -68 -18 -73 -6 -74Q-14 -64 -14 -50Q-21 -55 -28 -50ZM0 -50Q-1 -64 0 -74Q9 -73 11 -66Q14 -59 14 -50Q7 -55 0 -50Z" fill="#c1272d"/>
      <path d="M28 -50C28 -68 18 -73 6 -74Q18 -66 20 -53Q24 -53 28 -50Z" fill="#7a1a24" opacity=".18"/>
      <path d="M-20 -62q6 -9 16 -10" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".5"/>
    </g>
    <ellipse class="shade" cx="1" cy="1" rx="17" ry="3.6" fill="#8e9ac0" opacity="0"/>
    <g class="box"><rect x="-13" y="-18" width="26" height="18" rx="1" fill="${c}"/><rect x="5" y="-18" width="8" height="18" fill="${dark}" opacity=".45"/><rect x="-3" y="-18" width="6" height="18" fill="${ribbon}"/>
      <path d="M-9 -12.6h2M-9 -6h2M8 -9h2M7 -3.4h2" stroke="${ribbon}" stroke-width="1.2" stroke-linecap="round" opacity=".7"/></g>
    <g class="lid"><rect x="-14.6" y="-23" width="29.2" height="6" rx="1.2" fill="${c}"/><rect x="-14.6" y="-18.6" width="29.2" height="1.6" fill="${dark}" opacity=".6"/><rect x="-3" y="-23" width="6" height="6" fill="${ribbon}"/>
      <path d="M0 -23C-5 -31 -12 -30 -10.6 -25.6C-9.6 -22.6 -4 -22.4 0 -23ZM0 -23C5 -31 12 -30 10.6 -25.6C9.6 -22.6 4 -22.4 0 -23Z" fill="${ribbon}" stroke="${dark}" stroke-width=".5"/><circle cx="0" cy="-23.4" r="2" fill="${ribbon}" stroke="${dark}" stroke-width=".5"/></g>`;
}

// Waves, and drops a present: far off and small at first, it comes down
// towards you, into the near part of the yard. One at a time.
export function giveAway() {
  greet();
  if (present || !flight.on) return;
  const x = flight.x, y = pathY(x) - 4;
  const node = g(S.world.play, { class: 'present' }, presentArt(pick(WRAPS)));
  present = { node, x, y, k: 0.2, t0: time.t, from: { x, y }, to: landingFor(x), landed: 0, open: false };
  hit(node, { label: 'A present from Santa: open it', size: 34, tap: openPresent });
  placePresent(0, 0);
}

// Where it lands: near x, on the snow at the front of the yard, where it can
// be seen: clear of the buttons, and with nothing standing in front of it.
function landingFor(x) {
  const s = yardCam.s, half = 24, high = 40, spots = [];
  const covers = ['yardbar', 'findpill'].map(id => document.getElementById(id)?.getBoundingClientRect()).filter(b => b?.width);
  const stand = [...(S.pines || []).map(p => ({ x: p.x, y: p.y, w: p.h * 0.28 })), ...(S.scenery || []).map(p => ({ x: p.x, y: p.y, w: p.crown ? 10 : p.w / 2 })), ...men.map(m => ({ x: m.x, y: m.y, w: 34 }))];
  for (const y of [684, 668, 656]) {
    for (let k = 0.08; k <= 0.92; k += 0.03) {
      const at = { x: yardCam.x + yardCam.w * k, y }, p = yardCam.toScreen(at.x, y);
      if (covers.some(b => p.x + half * s > b.left && p.x - half * s < b.right && p.y > b.top - 4 && p.y - high * s < b.bottom)) continue;
      if (!stand.some(o => o.y > y && Math.abs(o.x - at.x) < o.w + half)) spots.push(at);
    }
    if (spots.length) return spots.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
  }
  return { x: clamp(x, yardCam.x + yardCam.w * 0.2, yardCam.x + yardCam.w * 0.8), y: yardCam.y + yardCam.h - 150 / s };
}

function placePresent(sway, t) {
  const p = present;
  p.node.setAttribute('transform', `translate(${f1(p.x - offsetOf(S.world.play))} ${f1(p.y)}) rotate(${f1(sway)} 0 ${f1(-60 * p.k)}) scale(${p.k.toFixed(3)})`);
}

const FALL = 7;           // seconds
function presentFalls(t) {
  const p = present;
  if (!p || p.open) return;
  if (!p.landed) {
    const q = Math.min(1, (t - p.t0) / FALL), sway = reducedMotion ? 0 : Math.sin((t - p.t0) * 2) * 9 * (1 - q * 0.6);
    p.x = lerp(p.from.x, p.to.x, q) + sway * 1.6;
    p.y = lerp(p.from.y, p.to.y, q ** 1.25);
    p.k = lerp(0.2, 1.15, q);
    placePresent(sway, t);
    if (q < 1) return;
    p.landed = t;
    play('thud', p, { gain: 0.6 });
    emit('puff', p.x, p.y, 16, { space: 'world', spread: 70, vy: -40 });
    setAttr(p.node.querySelector('.shade'), 'opacity', '.6');
    // The parachute settles beside it and is gone.
    const chute = p.node.querySelector('.chute');
    tween(0.9, u => { chute.setAttribute('transform', `translate(${f1(20 * u)} 0) scale(1 ${(1 - 0.9 * u).toFixed(3)})`); setAttr(chute, 'opacity', (1 - Math.max(0, u - 0.6) * 2.5).toFixed(2)); }, { done: () => chute.remove() });
    toast('A present from Santa! Tap it to open it.', 3);
  } else if (t - p.landed > 60) {           // nobody wanted it: the snow covers it
    const n = p.node;
    present = null;
    tween(1.5, u => setAttr(n, 'opacity', (1 - u).toFixed(2)), { done: () => n.remove() });
  } else if (!reducedMotion) {              // it gives a little hop now and then
    const e = (t - p.landed) % 4, hop = e < 0.5 && t - p.landed > 3 ? Math.sin(e / 0.5 * Math.PI) : 0;
    p.y = p.to.y - 6 * hop;
    if (hop !== p.hop) { p.hop = hop; placePresent(0, t); }
  }
}

// The present, for snowballs: is it at (x, y), and where is it now?
export const presentSpot = () => (present && !present.open ? { x: present.x, y: present.y - 12 * present.k, base: 900 } : null);     // (drawn in front of everything)
export function presentAt(x, y, slack = 0) {
  const p = presentSpot();
  return p && Math.abs(x - p.x) < 15 * present.k + slack && Math.abs(y - p.y) < 14 * present.k + slack ? 'present' : null;
}

// Off comes the lid, and up comes what is in it.
export function openPresent() {
  const p = present;
  if (!p || p.open) return;
  p.open = true;
  const [words, art] = pick(GIFTS);
  p.node.querySelector('.chute')?.remove();
  const lid = p.node.querySelector('.lid'), toy = g(null, { class: 'gift' }, art);
  p.node.insertBefore(toy, p.node.querySelector('.box'));      // it comes up out of the box
  play('rip', p); play('pop', p, { delay: 0.15 }); play('tada', p, { gain: 0.6, delay: 0.25 });
  emit('sparkle', p.x, p.y - 20, 26, { space: 'world', spread: 120, vy: -60 });
  emit('confetti', p.x, p.y - 20, 30, { space: 'world', spread: 130, vy: -140 });
  toast(`${words} Thank you, Santa!`, 3);
  const y0 = p.y, y1 = p.to.y;
  tween(1.1, q => {
    lid.setAttribute('transform', `translate(${f1(30 * q)} ${f1(-Math.sin(Math.min(1, q * 1.2) * Math.PI) * 34 + 17 * q)}) rotate(${f1(150 * Math.min(1, q * 1.2))} 0 -20)`);
    p.y = lerp(y0, y1, Math.min(1, q * 2));
    placePresent(0, 0);
    toy.setAttribute('transform', `translate(0 ${f1(-22 * (1 - (1 - q) ** 3))}) scale(${(0.7 + 0.5 * q).toFixed(3)})`);
  });
  tween(6, q => setAttr(p.node, 'opacity', (1 - Math.max(0, q - 0.8) * 5).toFixed(2)), { done: () => { p.node.remove(); if (present === p) present = null; } });
}

export const santaApi = { fly, flight, pathY, greet, giveAway, openPresent, presentSpot, get present() { return present; }, get flights() { return flights; }, get greets() { return greets; } };
