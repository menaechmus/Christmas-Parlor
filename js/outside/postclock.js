// A little lighted street clock by the stone bridge: a fluted cast-iron post
// with a holly sprig and a red bow, and a round, glowing dial under a cap of
// snow that keeps the real time (to the second). Tap it to hear it chime.
// It shows at the lower left of window R from inside.

import { el, g, f1 } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, still, time, tween } from '../core/loop.js';
import { nearView, yardCam } from '../core/camera.js';
import { hit } from '../core/input.js';
import { playBell } from '../core/sound.js';
import { toast } from '../core/ui.js';
import { clockNow } from '../core/clock.js';

export const POSTCLOCK = { x: 950, y: 598, face: -78, r: 10.5 };
let hands = {}, glow, lastSec = -1, chimes = 0;

export function init() {
  const layer = S.world.snowman;
  if (!layer) return;
  const { x, y, face: fy, r } = POSTCLOCK;
  layer.ownerSVGElement.querySelector('defs').insertAdjacentHTML('beforeend', `
    <radialGradient id="pc-dial" cx=".45" cy=".4" r=".65"><stop offset="0" stop-color="#fffbe8"/><stop offset=".7" stop-color="#fbe9b8"/><stop offset="1" stop-color="#e8c880"/></radialGradient>
    <linearGradient id="pc-iron" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#14261f"/><stop offset=".35" stop-color="#2e5244"/><stop offset=".55" stop-color="#234236"/><stop offset="1" stop-color="#0e1c16"/></linearGradient>
    <linearGradient id="pc-gilt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4d77a"/><stop offset=".5" stop-color="#c9963a"/><stop offset="1" stop-color="#8a6020"/></linearGradient>`);
  const root = g(layer, { transform: `translate(${x} ${y})` });
  layer.prepend(root);   // behind the snowmen, in front of the sledders
  let ticks = '';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
    const r1 = r - 1.1, r2 = r1 - (big ? (i % 15 === 0 ? 2.1 : 1.5) : 0.6);
    const P = rad => `${(Math.sin(a) * rad).toFixed(2)} ${(fy - Math.cos(a) * rad).toFixed(2)}`;
    ticks += `M${P(r1)}L${P(r2)}`;
  }
  // A cap of snow over the top of the ring, lumpy above and dripping below.
  const R = r + 2.2;
  const cap = [];
  for (let d = -64; d <= 64; d += 8) {
    const a = d * Math.PI / 180, rad = R + 1.4 + (Math.abs(d) < 40 ? 0.8 : 0) + Math.sin(d * 0.7) * 0.4;
    cap.push(`${(Math.sin(a) * rad).toFixed(2)} ${(fy - Math.cos(a) * rad).toFixed(2)}`);
  }
  for (let d = 64; d >= -64; d -= 8) {
    const a = d * Math.PI / 180, rad = R - 0.9 - (Math.abs(d) % 24 === 8 ? 1 : 0);
    cap.push(`${(Math.sin(a) * rad).toFixed(2)} ${(fy - Math.cos(a) * rad).toFixed(2)}`);
  }
  const snowCap = `M${cap.join('L')}Z`;
  root.innerHTML = `
    <ellipse cx="2" cy="1" rx="16" ry="3.4" fill="#8e9ac0" opacity=".5"/>
    <ellipse cx="0" cy="0" rx="34" ry="8" fill="url(#w-pool)" opacity=".8"/>
    <path d="M-8 0h16l-1 -4h-14z" fill="url(#pc-iron)"/>
    <path d="M-6.4 -4h12.8l-1.4 -4.6h-10z" fill="url(#pc-iron)"/>
    <path d="M-7.6 -4.1q7.6 -1.6 15.2 0" stroke="#eef3fd" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M-2.6 -8.6l-.5 -50h6.2l-.5 50z" fill="url(#pc-iron)"/>
    <path d="M-1.4 -9.5l-.3 -48M0 -9.5v-48M1.4 -9.5l.3 -48" stroke="#4a7462" stroke-width=".45" opacity=".8"/>
    <path d="M-4 -58.6h8l-.8 -2.6h-6.4z" fill="url(#pc-iron)"/>
    <rect x="-3.4" y="-63" width="6.8" height="2.4" rx=".8" fill="url(#pc-gilt)"/>
    <path d="M-2 -63q-1 -3 2 -4.6q3 1.6 2 4.6z" fill="url(#pc-iron)"/>
    <g transform="translate(0 -44)">
      <path d="M0 0c-3 -1 -5.4 .4 -6 2.6c1.4 -.6 2.4 -.2 2.8 1c.6 -1.4 2 -1.6 3.2 -.8c-.4 -1.4 -.4 -2 0 -2.8z" fill="#1f5a2e"/>
      <path d="M0 0c3 -1 5.4 .4 6 2.6c-1.4 -.6 -2.4 -.2 -2.8 1c-.6 -1.4 -2 -1.6 -3.2 -.8c.4 -1.4 .4 -2 0 -2.8z" fill="#2a6e3a"/>
      <circle cx="-.9" cy=".6" r=".9" fill="#c4161c"/><circle cx=".8" cy=".3" r=".9" fill="#c4161c"/><circle cx="0" cy="1.6" r=".9" fill="#a81218"/>
      <path d="M-.6 2.4c-1.4 2.6 -2 4.6 -3.2 6.2l1.4 -.4l.6 1.4c1 -2 1.8 -4.4 2.2 -7z" fill="#b51f2a"/>
      <path d="M.6 2.4c1.4 2.6 2 4.6 3.2 6.2l-1.4 -.4l-.6 1.4c-1 -2 -1.8 -4.4 -2.2 -7z" fill="#c1272d"/>
    </g>
    <circle class="pc-glow" cx="0" cy="${fy}" r="34" fill="url(#w-lamp)" opacity=".55"/>
    <circle cx="0" cy="${fy}" r="${r + 2.2}" fill="url(#pc-iron)"/>
    <circle cx="0" cy="${fy}" r="${r + 0.9}" fill="url(#pc-gilt)"/>
    <circle cx="0" cy="${fy}" r="${r}" fill="url(#pc-dial)"/>
    <path d="${ticks}" stroke="#3a2a1a" stroke-width=".45" stroke-linecap="round"/>
    <circle cx="0" cy="${fy}" r="${r * 0.42}" fill="none" stroke="#c9a060" stroke-width=".35" opacity=".7"/>
    <g class="pc-h"><path d="M-.75 1.4L0 -5.8L.75 1.4Z" fill="#2a1a10"/></g>
    <g class="pc-m"><path d="M-.5 1.8L0 -8.4L.5 1.8Z" fill="#2a1a10"/></g>
    <g class="pc-s"><path d="M0 2.4V-8.8" stroke="#b51f2a" stroke-width=".3"/><circle cy="2.4" r=".6" fill="#b51f2a"/></g>
    <circle cx="0" cy="${fy}" r=".9" fill="url(#pc-gilt)"/>
    <path d="M-7 ${fy - 7}a8.6 8.6 0 0 1 7.6 -3.4" stroke="#fff" stroke-width="1" fill="none" opacity=".55" stroke-linecap="round"/>
    <path d="${snowCap}" fill="#f4f8ff" stroke="#dfe7f8" stroke-width=".3" stroke-linejoin="round"/>
    <path d="M-5 ${fy - r - 2}q5 -5 10 0z" fill="url(#pc-iron)"/>
    <path d="M-2 ${fy - r - 5.6}q2 -3.4 4 0z" fill="url(#pc-gilt)"/>
    <path d="M0 ${fy - r - 6}v-3.2" stroke="url(#pc-gilt)" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="0" cy="${fy - r - 9.8}" r="1.1" fill="url(#pc-gilt)"/>
    <path d="M-5.2 ${fy - r - 2.2}q5.2 -2.6 10.4 0" stroke="#f4f8ff" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  hands = { h: root.querySelector('.pc-h'), m: root.querySelector('.pc-m'), s: root.querySelector('.pc-s') };
  glow = root.querySelector('.pc-glow');
  hit(root, { label: 'The bridge clock: what time is it?', size: 30, tap: chime });
  setHands(clockNow());
  onFrame(update, 45);
}

function setHands(now) {
  const { face: fy } = POSTCLOCK;
  const s = now.getSeconds(), m = now.getMinutes() + s / 60, h = (now.getHours() % 12) + m / 60;
  hands.h.setAttribute('transform', `translate(0 ${fy}) rotate(${(h * 30).toFixed(1)})`);
  hands.m.setAttribute('transform', `translate(0 ${fy}) rotate(${(m * 6).toFixed(1)})`);
  hands.s.setAttribute('transform', `translate(0 ${fy}) rotate(${s * 6})`);
}

function visible() {
  if (S.mode === 'outside') return yardCam.x < POSTCLOCK.x + 40 && yardCam.x + yardCam.w > POSTCLOCK.x - 40;
  return nearView(1041, 160);
}

function update(t) {
  if (!visible()) return;
  const now = clockNow();
  const sec = now.getSeconds();
  if (sec !== lastSec || still) {
    lastSec = sec;
    setHands(now);
  }
  // The gas behind the dial breathes a little.
  if (time.frame % 4 === 0) glow.setAttribute('opacity', (0.5 + 0.06 * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 7.3)).toFixed(3));
}

function chime() {
  const { x, y, face } = POSTCLOCK;
  chimes++;
  [1319, 1047, 784].forEach((p, i) => playBell(p, { x, y: y + face, gain: 0.5, delay: i * 0.42, length: 1.6 }));
  const now = clockNow();
  const text = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  toast(`The bridge clock says ${text}.`, 2.6);
  tween(0.5, q => glow.setAttribute('opacity', (0.55 + 0.4 * Math.sin(q * Math.PI)).toFixed(3)));
}

export const postclockApi = {
  hands: () => hands,
  angles: () => Object.fromEntries(Object.entries(hands).map(([k, n]) => [k, Number((n.getAttribute('transform') || '').match(/rotate\(([-\d.]+)/)?.[1] ?? NaN)])),
  chime, get chimes() { return chimes; },
};
