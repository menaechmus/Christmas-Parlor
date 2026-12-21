// A toy train that runs all the way round the room on the shelf under the
// crown moulding: locomotive, tender, a flatcar of presents, a gondola with a
// gingerbread passenger, and a caboose. It always keeps going: tap it for a
// toot and a burst of speed; hold it down to make it race.

import { g, f1, clamp } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wrapNear } from '../core/pano.js';
import { onFrame, still, reducedMotion } from '../core/loop.js';
import { hit } from '../core/input.js';
import { roomCam } from '../core/camera.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { addGlow } from '../core/lighting.js';
import { H } from './room.js';

const RAIL_H = H.shelf + 6.5, DEPTH = 6;
const LOOP = 2400;                 // cm round the room
const WALLS = ['A', 'B', 'C', 'D'];

export const train = { s: 1650, speed: 30, target: 30, boost: 0 };
const cars = [];
let group, chuffAt = 0;

const wheel = (x, r) => `<g class="wheel" data-x="${x}" data-r="${r}" transform="translate(${x} ${-r})"><circle r="${r}" fill="#1a1a1e"/><circle r="${r * 0.72}" fill="#c1272d"/>
  <path d="M${-r * 0.7} 0H${r * 0.7}M0 ${-r * 0.7}V${r * 0.7}" stroke="#1a1a1e" stroke-width="${r * 0.18}"/><circle r="${r * 0.2}" fill="#e0b040"/></g>`;

const CARS = [
  { len: 16, art: () => `
    <rect x="1" y="-14" width="14" height="10.5" rx="1" fill="#a51c26"/><path d="M0 -15h16v2h-16z" fill="#2a2a30"/>
    <path d="M2.5 -12h4v3h-4zM9.5 -12h4v3h-4z" fill="#ffd27a"/><path d="M5 -15v-3h6v3z" fill="#a51c26"/><path d="M4.4 -18.4h7.2v1h-7.2z" fill="#2a2a30"/>
    <path d="M0 -4h16" stroke="#2a2a30" stroke-width="1.2"/>${wheel(3.6, 2.2)}${wheel(12.4, 2.2)}
    <circle cx="0.6" cy="-8" r=".9" fill="#ff3a2a" class="lamp"/>` },
  { len: 16, art: () => `
    <path d="M1 -4h14l-1 -6h-12z" fill="#2f6a3c"/><path d="M1 -10h14" stroke="#e0b040" stroke-width=".6"/>
    <g class="rider"><rect x="6" y="-15" width="4.6" height="6" rx="2" fill="#b5713a"/><circle cx="8.3" cy="-16.6" r="2.4" fill="#b5713a"/>
    <circle cx="7.5" cy="-17" r=".35" fill="#fff"/><circle cx="9.1" cy="-17" r=".35" fill="#fff"/><path d="M7.4 -15.8q.9 .7 1.8 0" stroke="#fff" stroke-width=".3" fill="none"/>
    <path class="wave" d="M10.4 -13.5l2.6 -3" stroke="#b5713a" stroke-width="1.3" stroke-linecap="round"/></g>
    <path d="M0 -4h16" stroke="#2a2a30" stroke-width="1.2"/>${wheel(3.6, 2.2)}${wheel(12.4, 2.2)}` },
  { len: 18, art: () => `
    <rect x="0.5" y="-5" width="17" height="1.6" fill="#7a4a2c"/>
    <rect x="2" y="-11" width="6" height="6" fill="#c1272d"/><path d="M5 -11v6M2 -8h6" stroke="#f1cf6a" stroke-width=".8"/>
    <rect x="9" y="-9.6" width="7" height="4.6" fill="#2f7a46"/><path d="M12.5 -9.6v4.6M9 -7.3h7" stroke="#e8edf5" stroke-width=".7"/>
    <rect x="4.5" y="-15" width="4.4" height="4" fill="#e0b040"/><path d="M6.7 -15v4" stroke="#c1272d" stroke-width=".7"/>
    <path d="M5.5 -15.6c1 -1.2 2.4 -1.2 1.2 .6M7.7 -15.6c-1 -1.2 -2.4 -1.2 -1.2 .6" stroke="#c1272d" stroke-width=".5" fill="none"/>
    ${wheel(3.6, 2.2)}${wheel(14.4, 2.2)}` },
  { len: 14, art: () => `
    <path d="M1 -3.6h12v-7.4h-12z" fill="#1f1f24"/><path d="M1 -11h12" stroke="#e0b040" stroke-width=".6"/>
    <path d="M2 -11c1 -2 2.5 -2 3.5 -.6c1 -1.6 2.6 -1.4 3.4 0c.8 -1.2 2.2 -1 3 .6z" fill="#2a2a2a"/>
    ${wheel(3.4, 2.2)}${wheel(10.6, 2.2)}` },
  { len: 26, art: () => `
    <path d="M0 -3.4h7v-13h-7z" fill="#a51c26"/><path d="M-0.6 -17h8.2v-1.6h-8.2z" fill="#2a2a30"/>
    <rect x="1.4" y="-15" width="4.2" height="4" fill="#ffd27a"/>
    <rect x="6.5" y="-12.5" width="16.5" height="8.5" rx="4.2" fill="#1f3a2e"/>
    <path d="M10 -12.5v8.5M15 -12.5v8.5M20 -12.5v8.5" stroke="#e0b040" stroke-width=".7"/>
    <path d="M13 -12.5v-2.4c0 -1.4 3 -1.4 3 0v2.4z" fill="#e0b040"/>
    <path d="M19 -12.5v-4h3v4z" fill="#2a2a30"/><path d="M18.2 -16.6h4.6l-.6 -1.6h-3.4z" fill="#2a2a30"/>
    <circle cx="23.6" cy="-9.5" r="1.6" fill="#fff4c4" class="headlamp"/><circle cx="23.6" cy="-9.5" r="1.6" fill="none" stroke="#e0b040" stroke-width=".5"/>
    <path d="M23 -3.4l3.6 0l-3 -3.4z" fill="#c1272d"/>
    <path d="M5 -4h17" stroke="#2a2a30" stroke-width="1.2"/>
    ${wheel(9, 3)}${wheel(15.5, 3)}${wheel(21.5, 1.8)}${wheel(3, 1.8)}
    <path class="rod" d="M9 -3h6.5" stroke="#c9ccd4" stroke-width=".8" stroke-linecap="round"/>` },
];

// A point on the track at distance s (cm round the room).
function trackPoint(s) {
  const t = ((s % LOOP) + LOOP) % LOOP;
  const w = WALLS[Math.floor(t / 600)];
  return wallPoint(w, (t % 600) - 300, RAIL_H, DEPTH);
}

export function init() {
  group = g(S.layers.train, { class: 'train' });
  let offset = 0;
  // The caboose is last on the list's front, so lay them out from the back.
  for (const c of CARS) {
    const node = g(group);
    node.innerHTML = c.art();
    cars.push({ ...c, node, back: offset, wheels: [...node.querySelectorAll('.wheel')], rider: node.querySelector('.wave'), rod: node.querySelector('.rod') });
    offset += c.len + 2;
  }
  train.length = offset;
  hit(group, {
    label: 'Toy train: give it a toot',
    size: 20,
    // It never stops: a tap is a toot and a little burst of speed.
    tap: () => {
      const loco = trackPoint(train.s + train.length);
      play('whistle', loco);
      emit('steam', loco.x, loco.y - 16 * loco.k, 8, { vy: -40, spread: 30 });
      train.boost = Math.max(train.boost, 2.5);
    },
    hold: () => {
      train.target = 30;
      train.boost = 5;
      const loco = trackPoint(train.s + train.length);
      play('whistle', loco);
    },
  });
  addGlow({ xy: () => headlamp(), r: 30, color: '#fff0b0', power: () => 0.5 });
  if (reducedMotion) train.target = train.speed = 12;   // slow, but still going
  onFrame(update, 35);
}

let lampAt = null;
const headlamp = () => lampAt;

function update(t, dt) {
  const want = train.boost > 0 ? 75 : train.target;
  train.boost = Math.max(0, train.boost - dt);
  train.speed += (want - train.speed) * clamp(dt * (want > train.speed ? 0.8 : 1.2), 0, 1);
  if (!still) train.s = (train.s + train.speed * dt) % LOOP;
  const cx = roomCam.cx;
  // It runs on outdoors and behind a scene, but is drawn only in the room.
  const drawing = S.mode === 'room' && !S.scene;
  for (const c of cars) {
    const sb = train.s + c.back, sf = sb + c.len;
    const b = trackPoint(sb), f = trackPoint(sf), m = trackPoint(sb + c.len / 2);
    let fx = f.x;
    if (Math.abs(fx - b.x) > 3000) fx += b.x > fx ? 6000 : -6000;   // across corner DA
    const off = wrapNear(b.x, cx) - b.x;
    c.off = off;
    if (!drawing || Math.abs(b.x + off - cx) > roomCam.w / 2 + 200) continue;
    const ax = (fx - b.x) / c.len, ay = (f.y - b.y) / c.len;
    c.node.setAttribute('transform', `matrix(${ax.toFixed(4)} ${ay.toFixed(4)} 0 ${m.k.toFixed(4)} ${(b.x + off).toFixed(2)} ${b.y.toFixed(2)})`);
    c.off = off;
    for (const w of c.wheels) {
      const r = Number(w.dataset.r), x = Number(w.dataset.x);
      w.setAttribute('transform', `translate(${x} ${-r}) rotate(${((train.s / r) * 57.3 % 360).toFixed(1)})`);
    }
    if (c.rod) c.rod.setAttribute('transform', `translate(${(Math.cos(train.s / 3) * 1.2).toFixed(2)} ${(Math.sin(train.s / 3) * 1.2).toFixed(2)})`);
    if (c.rider) c.rider.setAttribute('transform', `rotate(${(Math.sin(t * 6) * 25).toFixed(1)} 10.4 -13.5)`);
  }
  // The locomotive leads: steam from its stack, and its chuff when in view.
  const loco = cars[cars.length - 1];
  const ls = train.s + loco.back;
  const stack = trackPoint(ls + 20.5), lamp = trackPoint(ls + 23.6);
  const lo = loco.off;
  lampAt = { x: lamp.x + lo, y: lamp.y - 9.5 * lamp.k };
  const inView = Math.abs(stack.x + lo - cx) < roomCam.w / 2 + 100 && S.mode === 'room';
  if (train.speed > 2 && inView && !still) {
    chuffAt -= dt * train.speed / 30;
    if (chuffAt <= 0) {
      chuffAt = 0.42;
      play('chuff', { x: stack.x + lo, y: stack.y, gain: 0.6 });
      emit('steam', stack.x + lo, stack.y - 18 * stack.k, 1, { vy: -25, spread: 12, scale: stack.k / 2.6 });
    }
  }
}

export const trainApi = { train, trackPoint };
