// A candle flame that flickers, glows and lights the room around it.

import { g, noise1 } from '../core/util.js';
import { onFrame, still, reducedMotion } from '../core/loop.js';
import { addGlow, addLight } from '../core/lighting.js';
import { nearView } from '../core/camera.js';

const n = noise1(17);
let seeds = 0;

// x, y: the flame's foot in room units; k: units per cm there.
export function flame(parent, x, y, k, { size = 1, glow = 7, light = 0, lit = true } = {}) {
  const seed = (seeds++ * 13.7) % 100;
  const state = { lit, level: 1, x, y };
  const holder = g(parent, { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(k * size).toFixed(3)})`, 'pointer-events': 'none' });
  const f = g(holder);
  f.innerHTML = `
    <path d="M0 0C-1.3 -.8 -1.6 -2.6 -.9 -4C-.5 -5 0 -6 0 -7.2C.4 -6 1.4 -4.8 1.4 -3.2C1.5 -1.4 1 -.4 0 0Z" fill="#ffae3c"/>
    <path d="M0 -.3C-.8 -1 -.9 -2.2 -.35 -3.3C0 -3.9 .1 -4.5 .1 -5.1C.6 -4.1 .85 -3 .75 -2C.6 -1 .4 -.5 0 -.3Z" fill="#fff3b8"/>
    <ellipse cx="0" cy="-.6" rx=".45" ry=".6" fill="#6a8cff" opacity=".7"/>`;
  onFrame(t => {
    if (!state.lit) { if (state.level) { state.level = 0; f.setAttribute('opacity', '0'); } return; }
    if (!nearView(x, 150)) return;   // off screen: nothing to redraw
    const tt = still ? 3 : t;
    const v = reducedMotion ? 0.95 : 0.85 + 0.15 * n(tt * 9 + seed) + 0.06 * n(tt * 23 + seed);
    state.level = v;
    f.setAttribute('opacity', '1');
    f.setAttribute('transform', `scale(${(0.9 + 0.1 * v).toFixed(3)} ${v.toFixed(3)}) skewX(${(n(tt * 4 + seed) * 6).toFixed(2)})`);
  }, 50);
  addGlow({ x, y: y - 4 * k * size, r: glow * k * size, color: '#ffb050', power: () => state.level * 0.7 });
  if (light) addLight({ x, y: y - 4 * k * size, r: light, power: () => state.level * 0.55 });
  return state;
}

// A plain white taper in a brass holder, drawn in cm with its foot at 0,0.
export const TAPER = (h = 18) => `
  <ellipse cx="0" cy="0" rx="4.5" ry="1.3" fill="url(#brass)"/>
  <path d="M-1.5 -1L1.5 -1L1 -4L-1 -4Z" fill="url(#brass)"/>
  <ellipse cx="0" cy="-4.2" rx="2.6" ry=".9" fill="url(#brass)"/>
  <rect x="-1.1" y="${-4 - h}" width="2.2" height="${h}" fill="#f6f0e2"/>
  <rect x="-1.1" y="${-4 - h}" width=".7" height="${h}" fill="#fffdf6"/>
  <path d="M-1.1 ${-4 - h + 1}q.5 2 0 3.2" stroke="#e8dfc8" stroke-width=".5" fill="none"/>
  <path d="M0 ${-4 - h}v-1" stroke="#222" stroke-width=".3"/>`;
