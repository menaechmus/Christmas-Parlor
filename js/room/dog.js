// A golden dog asleep on a plaid cushion on the hearth. It breathes, its ear
// twitches, its tail thumps, it dreams (paws twitching, a muffled woof) and
// snores. Every minute or two it wakes: lifts its head and yawns, stands,
// stretches (a play bow, then a back stretch), shakes, sniffs and paws at its
// cushion, and lies down again with a sigh. Tap it and it wakes and wags; tap again to pet it.

import { g, f1, rr, pick } from '../core/util.js';
import { S } from '../core/scene.js';
import { floorXZ } from '../core/pano.js';
import { onFrame, time, still, reducedMotion } from '../core/loop.js';
import { hit, setLabel } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { nearView } from '../core/camera.js';
import { part } from './room.js';

const FUR = '#d9a35a', DARK = '#b5803e', LIGHT = '#f0c888';
let dog;

export function init() {
  const bed = S.dogBed || { X: 58, Z: 268, h: 6 };
  const p = floorXZ(bed.X, bed.Z, bed.h);
  const root = part('mid', 0);
  const node = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  node.innerHTML = `
    <defs><radialGradient id="dogFur" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="${LIGHT}"/><stop offset=".6" stop-color="${FUR}"/><stop offset="1" stop-color="${DARK}"/></radialGradient></defs>
    <ellipse cx="0" cy="1" rx="36" ry="6" fill="#000" opacity=".22"/>`;
  const curled = g(node, { class: 'curled' });
  curled.innerHTML = `
    <g class="breathe">
      <path d="M-28 0C-32 -14 -18 -27 2 -27C20 -27 33 -16 32 -2C24 2 -18 2 -28 0Z" fill="url(#dogFur)"/>
      <ellipse cx="17" cy="-9" rx="12" ry="9" fill="${FUR}"/><path d="M8 -12c5 -4 13 -4 17 1" stroke="${LIGHT}" stroke-width="1.2" fill="none" opacity=".7"/>
      <path d="M-10 -22c6 -3 14 -3 20 0M-4 -16c4 -2 9 -2 13 0M14 -20c3 1 6 3 8 6" stroke="${DARK}" stroke-width=".9" fill="none" opacity=".6"/>
      <path class="tail" d="M30 -4C36 2 26 6 6 5C-8 4 -20 3 -26 1C-14 6 14 9 26 6C32 4 34 0 30 -4Z" fill="${FUR}"/>
    </g>
    <g class="paws"><ellipse cx="-31" cy="-1.6" rx="6" ry="2.6" fill="${LIGHT}"/><ellipse cx="-24" cy="-.8" rx="5" ry="2.2" fill="${FUR}"/></g>
    <g class="head">
      <ellipse cx="-24" cy="-10" rx="10" ry="8" fill="url(#dogFur)"/>
      <path d="M-30 -8C-36 -9 -40 -7 -40 -4C-40 -1 -35 0 -30 -1Z" fill="${LIGHT}"/>
      <ellipse cx="-39.4" cy="-5.4" rx="1.8" ry="1.4" fill="#2a1a12"/>
      <path class="eyeShut" d="M-29 -12q2 1.4 4 0" stroke="#3a2412" stroke-width=".7" fill="none"/>
      <circle class="eyeOpen" cx="-27.5" cy="-12" r="1.3" fill="#2a1a12" opacity="0"/>
      <path class="mouth" d="M-37 -2q3 3 7 0q-3 -.6 -7 0z" fill="#8a2a2a" opacity="0"/>
      <path class="ear" d="M-20 -16C-15 -16 -13 -10 -15 -4C-18 -4 -21 -10 -20 -16Z" fill="${DARK}"/>
    </g>`;
  const stand = g(node, { class: 'stand', opacity: 0 });
  stand.innerHTML = `
    <g class="whole">
      <g class="bFar"><path d="M14 -26L12 -12L15 0H19L18 -13L20 -24Z" fill="${DARK}"/></g>
      <g class="fFar"><path d="M-14 -24L-14 0H-10L-10 -24Z" fill="${DARK}"/></g>
      <g class="torso">
        <path class="tail" d="M26 -42C36 -48 40 -58 36 -66C34 -58 30 -52 24 -48Z" fill="${FUR}"/>
        <ellipse cx="3" cy="-37" rx="27" ry="12" fill="url(#dogFur)"/>
        <ellipse cx="-17" cy="-35" rx="11" ry="12" fill="${LIGHT}"/>
        <path d="M-6 -46c8 -2 18 -2 26 2" stroke="${DARK}" stroke-width="1" fill="none" opacity=".5"/>
        <g class="neckHead">
          <path d="M-22 -40C-28 -46 -30 -52 -28 -58L-20 -54C-19 -50 -17 -46 -14 -44Z" fill="${FUR}"/>
          <ellipse cx="-29" cy="-58" rx="9" ry="8" fill="url(#dogFur)"/>
          <path d="M-34 -57C-40 -58 -43 -56 -43 -53C-43 -50 -38 -49 -33 -50Z" fill="${LIGHT}"/>
          <ellipse cx="-42.4" cy="-54.4" rx="1.8" ry="1.4" fill="#2a1a12"/>
          <circle cx="-31" cy="-60.5" r="1.3" fill="#2a1a12"/><circle cx="-31.4" cy="-61" r=".4" fill="#fff"/>
          <path class="mouthS" d="M-41 -50q4 4 9 0q-4 -.6 -9 0z" fill="#8a2a2a" opacity="0"/>
          <path class="tongue" d="M-37 -49q1 4 3 4q1 -2 0 -4z" fill="#e06a7a" opacity="0"/>
          <path class="earS" d="M-25 -64C-20 -64 -18 -58 -20 -52C-23 -52 -26 -58 -25 -64Z" fill="${DARK}"/>
          <path d="M-36 -48q4 2 8 0" stroke="#c1272d" stroke-width="2" fill="none"/><circle cx="-32" cy="-46.6" r="1.1" fill="#e0b040"/>
        </g>
      </g>
      <g class="bNear"><path d="M12 -28C22 -30 26 -23 24 -17L21 -9L24 0H18L16 -10L14 -18Z" fill="${FUR}"/><ellipse cx="21" cy="-.6" rx="4" ry="1.6" fill="${LIGHT}"/></g>
      <g class="fNear"><path d="M-22 -26L-21 0H-15L-16 -26Z" fill="${FUR}"/><ellipse cx="-18.6" cy="-.6" rx="4" ry="1.6" fill="${LIGHT}"/></g>
    </g>`;
  const q = s => node.querySelector(s);
  dog = {
    node, p, curled, stand, whole: q('.whole'), torso: q('.torso'),
    breathe: q('.breathe'), head: q('.head'), ear: q('.ear'), tail: q('.curled .tail'), paws: q('.paws'),
    eyeShut: q('.eyeShut'), eyeOpen: q('.eyeOpen'), mouth: q('.mouth'),
    sTail: q('.stand .tail'), neckHead: q('.neckHead'), mouthS: q('.mouthS'), tongue: q('.tongue'),
    fNear: q('.fNear'), fFar: q('.fFar'), bNear: q('.bNear'), bFar: q('.bFar'),
    state: 'sleep', t0: 0, nextWake: rr(40, 80), nextSnore: rr(3, 7), nextTwitch: rr(6, 14), petted: 0, look: -10,
  };
  hit(node, { label: 'The dog, asleep by the fire', size: 40, tap: tapDog });
  onFrame(update, 40);
}

function tapDog() {
  const d = dog;
  if (d.state === 'sleep') { begin('greet'); play('woof', d.p, { gain: 0.6 }); return; }
  if (d.state === 'greet' || d.state === 'pet') {
    begin('pet');
    play('yip', d.p);
    emit('heart', d.p.x - 30 * d.p.k, d.p.y - 60 * d.p.k, 4, { spread: 40 });
    return;
  }
  emit('heart', d.p.x - 30 * d.p.k, d.p.y - 60 * d.p.k, 2, { spread: 30 });
}

function begin(state) {
  dog.state = state;
  dog.t0 = time.t;
  setLabel(dog.node, state === 'sleep' ? 'The dog, asleep by the fire' : 'The dog: pet it');
}

// The cat's yarn rolled near: lift the head to watch.
export function dogLook() { if (dog?.state === 'sleep') dog.look = time.t; }

const ease = x => x * x * (3 - 2 * x);
const seg = (e, a, b) => Math.max(0, Math.min(1, (e - a) / (b - a)));

function show(standing) {
  dog.curled.setAttribute('opacity', standing ? '0' : '1');
  dog.stand.setAttribute('opacity', standing ? '1' : '0');
}

// The dog always faces the fire: it never flips round, which would show it is flat.
function pose({ head = 0, bow = 0, back = 0, shake = 0, wag = 0, mouth = 0, paw = 0, shift = 0 } = {}) {
  const d = dog;
  d.whole.setAttribute('transform', `translate(${shift.toFixed(2)} 0)${shake ? ` skewX(${(shake * 8).toFixed(1)})` : ''}`);
  // A play bow lowers the chest and stretches the front legs out; a back
  // stretch pushes the hind legs back. The torso sits 8 cm lower than it is
  // drawn, on shorter legs.
  d.torso.setAttribute('transform', `translate(0 8) rotate(${(-bow * 16 + back * 7).toFixed(1)} 16 -34) translate(0 ${(bow * 4).toFixed(1)})`);
  d.fNear.setAttribute('transform', `rotate(${(bow * 62 + paw * 30).toFixed(1)} -19 -26) translate(0 ${(bow * 5 - paw * 2).toFixed(1)})`);
  d.fFar.setAttribute('transform', `rotate(${(bow * 58).toFixed(1)} -12 -24) translate(0 ${(bow * 5).toFixed(1)})`);
  d.bNear.setAttribute('transform', `rotate(${(-back * 40).toFixed(1)} 18 -26)`);
  d.bFar.setAttribute('transform', `rotate(${(-back * 36).toFixed(1)} 16 -26)`);
  d.neckHead.setAttribute('transform', `rotate(${(head + shake * 10).toFixed(1)} -20 -44)`);
  d.sTail.setAttribute('transform', `rotate(${(wag * 26).toFixed(1)} 25 -45)`);
  d.mouthS.setAttribute('opacity', mouth.toFixed(2));
  d.tongue.setAttribute('opacity', (mouth > 0.5 ? 1 : 0).toFixed(0));
}

function update(t, dt) {
  const d = dog;
  if (still) return;
  if (!nearView(d.p.x, 300) && d.state === 'sleep') { d.nextWake -= dt; return; }
  const e = t - d.t0;
  if (d.state === 'sleep') {
    show(false);
    const br = Math.sin(t * 1.6);
    d.breathe.setAttribute('transform', `translate(0 ${(-br * 0.4).toFixed(2)}) scale(1 ${(1 + br * 0.025).toFixed(4)})`);
    // Lifts its head to watch if something rolls by.
    const look = t - d.look < 2.5 ? Math.sin(Math.min(1, (t - d.look) / 0.4) * Math.PI / 2) : 0;
    d.head.setAttribute('transform', `rotate(${(-22 * look + br * 0.6).toFixed(2)} -16 -14)`);
    d.eyeShut.setAttribute('opacity', look > 0.3 ? '0' : '1');
    d.eyeOpen.setAttribute('opacity', look > 0.3 ? '1' : '0');
    d.nextSnore -= dt;
    if (d.nextSnore <= 0 && !reducedMotion) {
      d.nextSnore = rr(5, 9);
      play('snore', d.p, { gain: 0.5 });
      emit('z', d.p.x - 30 * d.p.k, d.p.y - 22 * d.p.k, 1, { vy: -20, vx: 8, spread: 4, scale: d.p.k / 3 });
    }
    d.nextTwitch -= dt;
    if (d.nextTwitch <= 0) {
      d.nextTwitch = rr(5, 12);
      d.twitch = { kind: pick(['ear', 'tail', 'paws', 'paws']), at: t };
      if (d.twitch.kind === 'tail') play('thump', d.p, { gain: 0.4 });
      if (d.twitch.kind === 'paws' && Math.random() < 0.5) play('woof', d.p, { gain: 0.15 });
    }
    const tw = d.twitch && t - d.twitch.at < 1 ? Math.sin((t - d.twitch.at) * 30) * (1 - (t - d.twitch.at)) : 0;
    d.ear.setAttribute('transform', d.twitch?.kind === 'ear' ? `rotate(${(tw * 14).toFixed(1)} -19 -15)` : '');
    d.tail.setAttribute('transform', d.twitch?.kind === 'tail' ? `rotate(${(tw * 5).toFixed(1)} 26 4)` : '');
    d.paws.setAttribute('transform', d.twitch?.kind === 'paws' ? `translate(${(tw * 1.5).toFixed(2)} 0)` : '');
    d.nextWake -= dt;
    if (d.nextWake <= 0 && !reducedMotion) { d.nextWake = rr(60, 120); begin('wake'); }
    return;
  }
  if (d.state === 'wake') {
    // 0-1.6 head up and yawn; 1.6-2 up; 2-3.6 play bow; 3.6-4.8 back stretch;
    // 4.8-5.8 shake; 5.8-7.2 sniff and paw at the cushion; then lie down.
    if (e < 1.6) {
      show(false);
      const up = ease(seg(e, 0, 0.5));
      d.head.setAttribute('transform', `rotate(${(-30 * up).toFixed(1)} -16 -14)`);
      d.eyeShut.setAttribute('opacity', e > 0.4 && e < 1.4 ? '1' : '0');
      d.eyeOpen.setAttribute('opacity', e > 0.4 && e < 1.4 ? '0' : '1');
      d.mouth.setAttribute('opacity', (Math.sin(seg(e, 0.4, 1.4) * Math.PI)).toFixed(2));
      if (!d.yawned && e > 0.4) { d.yawned = true; play('yawn', d.p); }
      return;
    }
    show(true);
    const bow = Math.sin(seg(e, 2, 3.6) * Math.PI);
    const back = Math.sin(seg(e, 3.6, 4.8) * Math.PI);
    const shake = e > 4.8 && e < 5.8 ? Math.sin(e * 40) * (1 - seg(e, 4.8, 5.8)) : 0;
    const sniff = e > 5.8 ? Math.sin(seg(e, 5.8, 7.2) * Math.PI) : 0;
    const paw = e > 6.1 && e < 6.9 ? Math.max(0, Math.sin((e - 6.1) * 16)) : 0;
    if (shake && !d.shook) { d.shook = true; emit('puff', d.p.x, d.p.y - 34 * d.p.k, 8, { spread: 60, scale: d.p.k / 3, color: '#f0c888' }); }
    pose({
      head: bow * 18 - back * 10 - sniff * (32 + Math.sin(e * 14) * 4), bow, back, shake, paw,
      shift: sniff * Math.sin(e * 5) * 1.4, wag: Math.sin(t * 9) * 0.5,
    });
    d.stand.setAttribute('transform', `translate(0 ${(e < 2 ? (1 - seg(e, 1.6, 2)) * 6 : 0).toFixed(1)})`);
    if (e > 7.2) {
      play('sigh', d.p);
      d.yawned = d.shook = false;
      begin('sleep');
    }
    return;
  }
  if (d.state === 'greet' || d.state === 'pet') {
    show(true);
    const wagSpeed = d.state === 'pet' ? 18 : 12;
    pose({ head: -12 + Math.sin(t * 2) * 4, wag: Math.sin(t * wagSpeed), mouth: d.state === 'pet' ? 1 : 0.6 });
    d.stand.setAttribute('transform', `translate(0 ${(d.state === 'pet' ? -Math.abs(Math.sin(e * 8)) * 2 * Math.max(0, 1 - e) : 0).toFixed(1)})`);
    if (e > (d.state === 'pet' ? 5 : 6)) { play('sigh', d.p); begin('sleep'); }
  }
}

export const dogApi = { get state() { return dog.state; }, wake: () => begin('wake'), tap: tapDog };
