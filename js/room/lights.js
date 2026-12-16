// Every little string light in the room (tree, garlands, wreaths) twinkles
// together by the mode chosen at the tree's star: twinkle, chase, slow fade,
// steady or off; and in one of three colour schemes.

import { onFrame, still, reducedMotion } from '../core/loop.js';
import { addGlow } from '../core/lighting.js';
import { store } from '../core/store.js';
import { noise1 } from '../core/util.js';
import { nearView } from '../core/camera.js';

export const MODES = ['twinkle', 'chase', 'fade', 'steady', 'off'];
export const MODE_NAMES = { twinkle: 'Twinkle', chase: 'Chase', fade: 'Slow fade', steady: 'Steady', off: 'Off' };
export const SCHEMES = {
  multi: ['#ff4b4b', '#ffd43b', '#4dabff', '#5ce67a', '#ff8a3d', '#d16bff'],
  warm: ['#ffe2a0', '#ffd88a', '#fff0c8'],
  blue: ['#9fd8ff', '#6fb6ff', '#d6f0ff'],
};

const bulbs = [];
const n = noise1(31);
let scheme = null;

// node: the lit part (its opacity is set); x, y: room position for the glow;
// r: glow radius (room units); index: its place along the string.
export function addBulb(node, x, y, r, index) {
  const b = { node, x, y, r, index, seed: (index * 7.31) % 97, level: 1 };
  bulbs.push(b);
  addGlow({ x, y, r, get color() { return b.color; }, power: () => b.level * 0.55 });
  return b;
}

function recolor() {
  scheme = store.lightColors;
  const colors = SCHEMES[scheme] || SCHEMES.multi;
  for (const b of bulbs) {
    b.color = colors[b.index % colors.length];
    b.node.setAttribute('fill', b.color);
  }
}

// The brightness of a bulb now, 0..1.
export function level(b, t) {
  switch (store.lightMode) {
    case 'off': return 0;
    case 'steady': return 1;
    case 'chase': return ((b.index - t * 6) % 4 + 4) % 4 < 1.6 ? 1 : 0.2;
    case 'fade': {
      const colors = (SCHEMES[store.lightColors] || SCHEMES.multi).length;
      return 0.2 + 0.8 * (0.5 + 0.5 * Math.sin(t * 1.2 - (b.index % colors) * (Math.PI * 2 / colors)));
    }
    default: {
      const v = 0.6 + 0.4 * n(t * 1.6 + b.seed * 3);
      return v > 0.95 ? 1 : Math.max(0.25, v);
    }
  }
}

export function lightsPower() {
  return { off: 0, steady: 1, chase: 0.55, fade: 0.6, twinkle: 0.75 }[store.lightMode] ?? 0.7;
}

export function initLights() {
  let last = '';
  onFrame(t => {
    if (scheme !== store.lightColors) recolor();
    if (still) t = 4;
    if (reducedMotion && store.lightMode !== 'off') t = Math.floor(t / 2) * 2;
    const key = store.lightMode + scheme;
    for (const b of bulbs) {
      if (!nearView(b.x, 120) && key === last) continue;   // off screen
      // Quantised, so each bulb changes (and is redrawn) only a few times a second.
      const v = Math.round(level(b, t) * 6) / 6;
      if (v !== b.level || key !== last) {
        b.level = v;
        b.node.setAttribute('opacity', v.toFixed(2));
      }
    }
    last = key;
  }, 60);
}
