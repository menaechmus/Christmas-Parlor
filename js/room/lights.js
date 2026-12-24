// Every little string light in the room (tree, garlands, wreaths) twinkles
// together by the mode chosen at the tree's star: twinkle, chase, slow fade,
// steady or off; and in one of three colour schemes. The house's lights
// outside can follow them, or have a mode and colours of their own.

import { onFrame, still, reducedMotion } from '../core/loop.js';
import { addGlow } from '../core/lighting.js';
import { store } from '../core/store.js';
import { noise1 } from '../core/util.js';
import { nearView } from '../core/camera.js';
import { icon } from '../core/icons.js';

export const MODES = ['twinkle', 'chase', 'fade', 'steady', 'off'];
export const MODE_NAMES = { twinkle: 'Twinkle', chase: 'Chase', fade: 'Slow fade', steady: 'Steady', off: 'Off' };
export const SCHEMES = {
  multi: ['#ff4b4b', '#ffd43b', '#4dabff', '#5ce67a', '#ff8a3d', '#d16bff'],
  warm: ['#ffe2a0', '#ffd88a', '#fff0c8'],
  blue: ['#9fd8ff', '#6fb6ff', '#d6f0ff'],
  // For the house outside only (outside/decorate.js).
  redgreen: ['#ff4b4b', '#5ce67a'],
  candy: ['#ff4b4b', '#fff4ee'],
};

// Pictures for the trays that change them (tree.js, outside/decorate.js): a little string of four bulbs, lit by the mode
// (bright or dim, with a twinkle, a chase arrow or a fade), or in each colour scheme.
export function bulbString(colors, levels, extra = '') {
  let out = '<path d="M2 7Q8 11 14 7T26 7T38 7T46 7" fill="none" stroke="#2f5a3a" stroke-width="1.2"/>';
  levels.forEach((v, i) => {
    const x = 6 + i * 11.4, y = 8.6 + (i % 2 ? -1 : 1) * 0.8, c = v > 0.05 ? colors[i % colors.length] : '#6a7080';
    if (v > 0.5) out += `<circle cx="${x}" cy="${y + 7}" r="7" fill="${c}" opacity="${(0.3 * v).toFixed(2)}"/>`;
    out += `<rect x="${x - 1.6}" y="${y - 1}" width="3.2" height="2.6" rx=".6" fill="#2f5a3a"/>`;
    out += `<path d="M${x} ${y + 1.4}c-3.2 1.2 -3.4 6.6 0 8.6c3.4 -2 3.2 -7.4 0 -8.6z" fill="${c}" opacity="${Math.max(0.35, v).toFixed(2)}"/>`;
  });
  return icon('0 0 48 26', out + extra);
}
export const MODE_ICON = {
  twinkle: bulbString(SCHEMES.multi, [1, 0.4, 1, 0.55], '<path d="M41 18l1 2.4l2.4 1l-2.4 1l-1 2.4l-1 -2.4l-2.4 -1l2.4 -1z" fill="#fff"/>'),
  chase: bulbString(SCHEMES.multi, [1, 1, 0.3, 0.3], '<path d="M30 23h12M39 20.6l3 2.4l-3 2.4" stroke="#e8c46a" stroke-width="1.4" fill="none" stroke-linecap="round"/>'),
  fade: bulbString(SCHEMES.multi, [1, 0.75, 0.5, 0.25]),
  steady: bulbString(SCHEMES.multi, [1, 1, 1, 1]),
  off: bulbString(SCHEMES.multi, [0, 0, 0, 0]),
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

// The brightness of a bulb now, 0..1: by the tree's mode and colours, unless given others.
export function level(b, t, mode = store.lightMode, scheme = store.lightColors) {
  switch (mode) {
    case 'off': return 0;
    case 'steady': return 1;
    case 'chase': return ((b.index - t * 6) % 4 + 4) % 4 < 1.6 ? 1 : 0.2;
    case 'fade': {
      const colors = (SCHEMES[scheme] || SCHEMES.multi).length;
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
