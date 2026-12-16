// Nutcracker soldiers: two tall ones beside the bookcase and two little ones
// on the mantel. They blink and glance about, now and then salute or march
// in place, march in time whenever the music box plays, and crack a nut
// when tapped.

import { g, f1, rr, pick } from '../core/util.js';
import { wallPoint, wallMatrix, at } from '../core/pano.js';
import { onFrame, still, reducedMotion, time } from '../core/loop.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { songBeat } from '../core/music.js';
import { nearView } from '../core/camera.js';
import { part } from './room.js';
import { MANTEL } from './fireplace.js';

const COATS = [['#c1272d', '#1f3f8a'], ['#1f5a3a', '#c1272d'], ['#2a4a9a', '#e8e0cf'], ['#7a1a5a', '#1f3f8a']];
const all = [];

// Drawn in cm, 96 tall, feet on the origin.
function art(coat, trousers, drummer) {
  return `
  <ellipse cx="0" cy="1" rx="20" ry="3.5" fill="#000" opacity=".2"/>
  <rect x="-15" y="-7" width="30" height="7" rx="1" fill="#2a5a3a"/><rect x="-15" y="-7" width="30" height="1.6" fill="#e0b040"/>
  <g class="legL"><rect x="-8" y="-38" width="7" height="22" fill="${trousers}"/><rect x="-8.6" y="-19" width="8.2" height="13" rx="1.2" fill="#141418"/><rect x="-8.6" y="-19" width="8.2" height="1.4" fill="#3a3a44"/></g>
  <g class="legR"><rect x="1" y="-38" width="7" height="22" fill="${trousers}"/><rect x=".4" y="-19" width="8.2" height="13" rx="1.2" fill="#141418"/><rect x=".4" y="-19" width="8.2" height="1.4" fill="#3a3a44"/></g>
  <g class="body">
    <path d="M-11 -64H11L12 -38H-12Z" fill="${coat}"/>
    <path d="M-11 -64H11L12 -38H-12Z" fill="url(#ncShade)"/>
    <rect x="-12.4" y="-43" width="24.8" height="4" fill="#f4efe2"/><rect x="-2.6" y="-43.4" width="5.2" height="4.8" rx=".6" fill="url(#brass)"/>
    <path d="M-10 -63L10 -45" stroke="#f4efe2" stroke-width="2.6"/>
    <g fill="url(#brass)"><circle cx="0" cy="-58" r="1.2"/><circle cx="0" cy="-53" r="1.2"/><circle cx="0" cy="-48" r="1.2"/></g>
    <path d="M-12 -64h-3.4c0 2.2 1.6 3.4 3.4 3.4zM12 -64h3.4c0 2.2 -1.6 3.4 -3.4 3.4z" fill="#e0b040"/>
    <g class="armL"><rect x="-15.5" y="-63" width="5" height="19" rx="2.4" fill="${coat}"/><rect x="-15.5" y="-47" width="5" height="2.4" fill="#e0b040"/><circle cx="-13" cy="-42.5" r="2.6" fill="#fbf8f2"/></g>
    <g class="armR"><rect x="10.5" y="-63" width="5" height="19" rx="2.4" fill="${coat}"/><rect x="10.5" y="-47" width="5" height="2.4" fill="#e0b040"/><circle cx="13" cy="-42.5" r="2.6" fill="#fbf8f2"/>
      ${drummer ? '' : '<path d="M13 -44V-66" stroke="#d8dde6" stroke-width="1.4"/><path d="M10.5 -44.6h5" stroke="#e0b040" stroke-width="1.4"/>'}</g>
    ${drummer ? `<g class="drum"><ellipse cx="0" cy="-36" rx="9" ry="2.6" fill="#f4efe2"/><path d="M-9 -36v8c0 3.4 18 3.4 18 0v-8" fill="#c1272d"/><path d="M-9 -34l4.5 6l4.5 -6l4.5 6l4.5 -6" stroke="#e0b040" stroke-width=".8" fill="none"/><ellipse cx="0" cy="-36" rx="9" ry="2.6" fill="none" stroke="#e0b040" stroke-width=".8"/></g>` : ''}
    <g class="head">
      <rect x="-9" y="-79" width="18" height="15" rx="2" fill="#f6d2b0"/>
      <path d="M-10 -79c-2 4 -2 10 0 15h3v-15zM10 -79c2 4 2 10 0 15h-3v-15z" fill="#f4f1ea"/>
      <g class="eyes"><ellipse cx="-3.6" cy="-74" rx="2.2" ry="2" fill="#fff"/><ellipse cx="3.6" cy="-74" rx="2.2" ry="2" fill="#fff"/>
        <g class="pupils"><circle cx="-3.6" cy="-74" r="1.2" fill="#1a2a5a"/><circle cx="3.6" cy="-74" r="1.2" fill="#1a2a5a"/></g>
        <g class="lids" opacity="0"><rect x="-6" y="-76.2" width="4.8" height="4.4" fill="#f6d2b0"/><rect x="1.2" y="-76.2" width="4.8" height="4.4" fill="#f6d2b0"/></g></g>
      <path d="M-6 -77.4l4 -.8M6 -77.4l-4 -.8" stroke="#3a2a1a" stroke-width=".8"/>
      <circle cx="-5.6" cy="-70.6" r="1.6" fill="#f08a8a" opacity=".6"/><circle cx="5.6" cy="-70.6" r="1.6" fill="#f08a8a" opacity=".6"/>
      <path d="M0 -73.4l-1 3h2z" fill="#e8b48e"/>
      <rect x="-4" y="-69.4" width="8" height="3.4" fill="#5a1a1a"/>
      <g class="jaw"><rect x="-4.2" y="-67" width="8.4" height="3.2" fill="#f6d2b0"/><path d="M-8 -66c2 6 14 6 16 0v2c-2 7 -14 7 -16 0z" fill="#f4f1ea"/>
        <rect x="-3.4" y="-67" width="6.8" height="1" fill="#fff"/></g>
      <path d="M-6 -69.6c2 -2.4 4.4 -1.4 6 -.4c1.6 -1 4 -2 6 .4c-2 1 -4 .6 -6 -.2c-2 .8 -4 1.2 -6 .2z" fill="#f4f1ea"/>
    </g>
    <g class="hat"><path d="M-9.5 -79h19l-1.6 -17h-15.8z" fill="#18181c"/><rect x="-9.6" y="-82" width="19.2" height="2.6" fill="#e0b040"/>
      <path d="M0 -87l2 3h-4z" fill="#e0b040"/><circle cx="0" cy="-91" r="2" fill="url(#brass)"/>
      <path class="plume" d="M6 -95c3 -6 2 -12 -2 -14c3 5 0 10 -3 13z" fill="#c1272d"/></g>
  </g>`;
}

function make(parentPart, transform, scale, coatIdx, drummer, x, y) {
  const holder = g(parentPart, { transform });
  const node = g(holder, { transform: scale !== 1 ? `scale(${scale})` : null });
  const [coat, trousers] = COATS[coatIdx];
  node.innerHTML = art(coat, trousers, drummer);
  const q = sel => node.querySelector(sel);
  const n = {
    node, x, y, legL: q('.legL'), legR: q('.legR'), armL: q('.armL'), armR: q('.armR'), body: q('.body'), jaw: q('.jaw'),
    pupils: q('.pupils'), lids: q('.lids'), plume: q('.plume'), drummer,
    nextBlink: rr(1, 4), nextAct: rr(6, 20), act: null, actT: 0, crack: -1, glance: 0, glanceTo: 0,
  };
  hit(holder, { label: 'Nutcracker: crack a nut', size: scale < 0.5 ? 14 : 40, tap: () => crack(n) });
  all.push(n);
  return n;
}

export function init() {
  const root = part('back', 3000);
  root.insertAdjacentHTML('beforeend', `<defs><linearGradient id="ncShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs>`);
  // The tall pair beside the bookcase on wall C.
  for (const [u, c, drum] of [[-80, 0, false], [80, 1, true]]) {
    const w = wallPoint('C', u, 0, 26);
    const p = at(w.x, Math.hypot(u, 300 - 26));
    make(part('mid', w.x), `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})`, 1, c, drum, p.x, p.y - 60 * p.k);
  }
  // The little pair at the ends of the mantel.
  for (const [u, c] of [[-84, 2], [84, 3]]) {
    const p = wallPoint('A', u, MANTEL.h + 18, MANTEL.depth);
    make(part('back', 0), wallMatrix('A', u, MANTEL.h, MANTEL.depth), 0.24, c, false, p.x, p.y);
  }
  onFrame(update, 45);
}

function crack(n) {
  n.crack = time.t;
  play('crack', { x: n.x, y: n.y });
}

function update(t, dt) {
  if (still) return;
  const beat = songBeat();
  for (const n of all) {
    if (!nearView(n.x, 200)) continue;
    // Blinks and glances.
    n.nextBlink -= dt;
    if (n.nextBlink <= 0) { n.nextBlink = rr(2.5, 6); n.blinkT = 0.14; }
    if (n.blinkT > 0) { n.blinkT -= dt; n.lids.setAttribute('opacity', n.blinkT > 0 ? '1' : '0'); }
    if (Math.random() < dt * 0.25) n.glanceTo = pick([-1.1, 0, 0, 1.1]);
    n.glance += (n.glanceTo - n.glance) * Math.min(1, dt * 8);
    n.pupils.setAttribute('transform', `translate(${n.glance.toFixed(2)} 0)`);
    // A salute or a little march now and then.
    n.nextAct -= dt;
    if (n.nextAct <= 0 && !n.act && !reducedMotion) {
      n.act = pick(n.drummer ? ['drum', 'march'] : ['salute', 'march']);
      n.actT = 0;
      n.nextAct = rr(18, 40);
    }
    let legA = 0, bob = 0, armR = 0, armL = 0;
    if (beat >= 0) {
      const ph = beat * Math.PI;
      legA = Math.sin(ph) * 14; bob = -Math.abs(Math.sin(ph)) * 1.4;
      armL = -Math.sin(ph) * 10;
      if (n.drummer) armR = Math.abs(Math.sin(ph * 2)) * -30;
    } else if (n.act) {
      n.actT += dt;
      const e = n.actT;
      if (n.act === 'march') { legA = Math.sin(e * 7) * 14; bob = -Math.abs(Math.sin(e * 7)) * 1.4; armL = -Math.sin(e * 7) * 10; if (e > 3) n.act = null; }
      else if (n.act === 'salute') { const s = e < 0.4 ? e / 0.4 : e > 1.8 ? Math.max(0, 1 - (e - 1.8) / 0.4) : 1; armR = -150 * s; if (e > 2.2) n.act = null; }
      else if (n.act === 'drum') { armR = Math.abs(Math.sin(e * 14)) * -35; armL = Math.abs(Math.sin(e * 14 + 1.6)) * 30; if (e > 2.4) n.act = null; }
    }
    n.legL.setAttribute('transform', `rotate(${legA.toFixed(1)} -4.5 -38)`);
    n.legR.setAttribute('transform', `rotate(${(-legA).toFixed(1)} 4.5 -38)`);
    n.body.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`);
    n.armR.setAttribute('transform', `rotate(${armR.toFixed(1)} 13 -61)`);
    n.armL.setAttribute('transform', `rotate(${armL.toFixed(1)} -13 -61)`);
    n.plume.setAttribute('transform', `rotate(${(Math.sin(t * 2 + n.x) * 4 + legA * 0.3).toFixed(1)} 2 -95)`);
    // Cracking a nut: the jaw drops, then snaps shut.
    if (n.crack >= 0) {
      const e = t - n.crack;
      const open = e < 0.25 ? e / 0.25 : e < 0.32 ? 1 - (e - 0.25) / 0.07 : 0;
      n.jaw.setAttribute('transform', `translate(0 ${(open * 4).toFixed(2)})`);
      if (e >= 0.32 && !n.cracked) {
        n.cracked = true;
        emit('crumb', n.x, n.y, 10, { spread: 120, vy: -150, color: '#8a5a30' });
      }
      if (e > 0.6) { n.crack = -1; n.cracked = false; }
    }
  }
}
