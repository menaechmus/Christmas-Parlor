// Santa's sleigh and reindeer, small in the distance, flying across the
// night sky every so often with sleigh bells, sometimes right across the
// moon. Rudolph leads with his nose aglow; eight reindeer gallop in pairs;
// a trail of sparkles follows. Seen through the windows and from the yard.
// Tap him (outdoors, or on the window glass as he passes) and he waves.

import { el, g, f1, rr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, still, reducedMotion, time } from '../core/loop.js';
import { nearView, yardCam } from '../core/camera.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast } from '../core/ui.js';
import { MOON } from './world.js';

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
  const COATS = [['#7a4e2c', '#c49a6a', '#5c3a22', '#9a7450'], ['#8a5a34', '#d0a874', '#64402a', '#a07a54']];
  for (let i = 0; i < PAIRS; i++) {
    const [c1, b1, c2, b2] = COATS[i % 2];
    const pair = g(root);
    pair.innerHTML = `<g transform="translate(3.2 -3.4) scale(.9)">${reindeer(c2, b2)}</g><g>${reindeer(c1, b1)}</g>`;
    team.push({ node: pair, at: LEAD + GAP * i, legs: [...pair.querySelectorAll('.lf')], hind: [...pair.querySelectorAll('.lh')], phase: i * 0.9 });
  }
  const rudolph = g(root);
  rudolph.innerHTML = reindeer('#94603a', '#d8b07c', { rudolph: true });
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

export const santaApi = { fly, flight, pathY, greet, get flights() { return flights; }, get greets() { return greets; } };
