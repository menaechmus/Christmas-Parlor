// The Christmas tree in the corner: tiers of boughs, gold bead garland,
// string lights (tap the star to change how they shine), and ornaments that
// sway, spin and ring. Tap the tree to decorate it: drag ornaments from the
// tray onto it, move them about, or drag them off.

import { el, g, f1, makeRng, lerp } from '../core/util.js';
import { S } from '../core/scene.js';
import { at, wrapNear } from '../core/pano.js';
import { onFrame, tween, still, reducedMotion, time, every } from '../core/loop.js';
import { hit } from '../core/input.js';
import { roomCam, nearView } from '../core/camera.js';
import { store, save } from '../core/store.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { addLight, addGlow } from '../core/lighting.js';
import { openCloseup, choiceRow, button, toast, tabs, relabel } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { part } from './room.js';
import { addBulb, MODES, MODE_NAMES, SCHEMES, lightsPower } from './lights.js';
import { CONE, BOW } from './decor.js';

export const TREE_X = 750;
const base = at(TREE_X, 372);
const k = base.k;
// Tiers from the bottom: [bottom, top, half width] in cm (up is negative).
// The lowest boughs are lifted well clear of the skirt, so the presents sit beneath them.
const TIERS = [[-38, -110, 92], [-66, -132, 80], [-95, -156, 68], [-123, -179, 55], [-153, -203, 42], [-181, -225, 29], [-206, -246, 16]];

export function insideTree(x, y) {
  return TIERS.some(([bot, top, hw]) => y <= bot + 3 && y >= top + 6 && Math.abs(x) < hw * ((y - top) / (bot - top)) * 0.9);
}

const COLORS = ['#c1272d', '#e0b040', '#d8dde6', '#2f6fb0', '#2f8a4a', '#8a3aa8'];
export const KINDS = ['ball', 'glass', 'bell', 'star', 'cane', 'icicle', 'cone', 'flake', 'bird', 'carousel'];
let uid = 0;

// Ornament art in cm, hung from its hook at 0,0.
export function ornamentArt(kind, color) {
  const cap = `<path d="M0 0v1.6" stroke="#b8a060" stroke-width=".3"/><rect x="-1" y="1.3" width="2" height="1.5" rx=".3" fill="url(#brass)"/>`;
  switch (kind) {
    case 'glass': {
      const id = `gl${uid++}`;
      return `${cap}<clipPath id="${id}"><circle cy="6.8" r="4.2"/></clipPath><circle cy="6.8" r="4.2" fill="${color}"/>
        <g clip-path="url(#${id})"><g class="spin">${[0, 1, 2, 3, 4, 5].map(i => `<rect x="${-12 + i * 4}" y="2" width="1.8" height="10" fill="#fff" opacity=".55"/>`).join('')}</g></g>
        <circle cy="6.8" r="4.2" fill="url(#ballShine)"/>`;
    }
    case 'bell':
      return `<g class="swing"><path d="M0 0v2" stroke="#b8a060" stroke-width=".3"/>
        <path d="M-3.6 9C-3.6 4.4 -2.6 2.4 0 2.4C2.6 2.4 3.6 4.4 3.6 9L4.5 10.2H-4.5Z" fill="url(#brass)"/>
        <circle cy="10.6" r="1" fill="#9a6b1f"/><path d="M-2 4.5q2 -1 4 0" stroke="#fff6c8" stroke-width=".5" fill="none" opacity=".7"/>
        <g transform="translate(0 2.2) scale(.28)">${BOW(1)}</g></g>`;
    case 'star':
      return `<path d="M0 0v1.5" stroke="#b8a060" stroke-width=".3"/><path d="M0 1.6L1.2 4.6L4.4 4.8L1.9 6.8L2.8 10L0 8.2L-2.8 10L-1.9 6.8L-4.4 4.8L-1.2 4.6Z" fill="url(#brass)" stroke="#9a6b1f" stroke-width=".25"/>`;
    case 'cane':
      return `<path d="M1.6 13V4.6C1.6 1.8 -2.6 1.8 -2.6 4.4" stroke="#fff" stroke-width="1.7" fill="none" stroke-linecap="round"/>
        <path d="M1.6 13V4.6C1.6 1.8 -2.6 1.8 -2.6 4.4" stroke="#d42a33" stroke-width="1.7" fill="none" stroke-dasharray="1 1.1" stroke-linecap="butt"/>`;
    case 'icicle':
      return `${cap}<path d="M-1.6 2.6h3.2L.2 15.5Z" fill="#d6ecff" opacity=".9"/><path d="M-1 3l1.1 10" stroke="#fff" stroke-width=".5" opacity=".8"/>`;
    case 'cone':
      return `<path d="M0 0v2" stroke="#b8a060" stroke-width=".3"/><g transform="translate(0 6) scale(1.15)">${CONE}</g>`;
    case 'flake':
      return `<path d="M0 0v2" stroke="#b8a060" stroke-width=".3"/><g transform="translate(0 6.5)" stroke="#f4f8ff" stroke-width=".7" stroke-linecap="round">
        ${[0, 60, 120].map(a => `<path d="M0 -4.4V4.4M-1.3 -3.2L0 -2L1.3 -3.2M-1.3 3.2L0 2L1.3 3.2" transform="rotate(${a})"/>`).join('')}</g>`;
    case 'bird':
      return `<g class="bob"><path d="M-5 1.5C-3 -1 2 -1.5 4 0.5L7.5 -.6L5.4 1.8C4 4 -2 4.2 -5 1.5Z" fill="#c8202a"/>
        <path d="M-5 1.5L-9 -.2L-8.4 2.4Z" fill="#a51820"/><circle cx="3.4" cy="-.4" r="2.3" fill="#d42a33"/>
        <path d="M2 -2.2L3.4 -4.6L4.4 -2Z" fill="#d42a33"/><path d="M3 -.6l3 .2l-2.2 1.4z" fill="#2a1a14"/>
        <path d="M5.3 -.4L7 0L5.3 .8Z" fill="#f2a33a"/><path d="M-3 1q3 1.6 6 0" stroke="#8a1018" stroke-width=".5" fill="none"/></g>`;
    case 'carousel':
      return `<path d="M0 0v2" stroke="#b8a060" stroke-width=".3"/><path d="M-5 5.5C-5 3 -2.5 1.8 0 1.8C2.5 1.8 5 3 5 5.5Z" fill="#c1272d"/>
        <path d="M-3.3 5.5L-2.2 2.2M0 5.5V1.8M3.3 5.5L2.2 2.2" stroke="#fff" stroke-width=".7"/>
        <rect x="-5.3" y="5.3" width="10.6" height=".9" fill="url(#brass)"/><path d="M0 6v6" stroke="url(#brass)" stroke-width=".5"/>
        <g class="ride">${[0, 1, 2].map(i => `<g class="horse" data-i="${i}"><path d="M0 6.2v2.4" stroke="#d9b25a" stroke-width=".3"/><path d="M-1.4 9.2h2.4l.6-1 .2 1.2-.6.4v1.5h-.5v-1.3h-1.6v1.3h-.5v-1.5z" fill="#fff"/></g>`).join('')}</g>
        <ellipse cy="12.2" rx="5.3" ry="1" fill="url(#brass)"/>`;
    default:
      return `${cap}<circle cy="6.8" r="4.2" fill="${color}"/>${(uid++ % 3 === 0) ? `<path d="M-4.1 6.2q4.1 1.6 8.2 0v1.2q-4.1 1.6 -8.2 0z" fill="#fff6d0" opacity=".55"/>` : ''}<circle cy="6.8" r="4.2" fill="url(#ballShine)"/>`;
  }
}

function defaults() {
  const r = makeRng(1224);
  const list = [];
  const specials = { 2: 'glass', 5: 'bell', 9: 'bird', 13: 'carousel', 16: 'glass', 20: 'bell', 23: 'bird' };
  const plain = ['ball', 'ball', 'star', 'ball', 'cane', 'ball', 'icicle', 'cone', 'ball', 'flake', 'ball', 'star'];
  let i = 0;
  TIERS.forEach(([bot, top, hw], t) => {
    const count = [7, 6, 5, 4, 3, 2, 1][t];
    for (let j = 0; j < count; j++, i++) {
      const x = lerp(-0.72, 0.72, (j + 0.5) / count) * hw + (r() - 0.5) * 5;
      const y = bot - 6 - (j % 2) * 12 - r() * 4;
      list.push({ kind: specials[i] || plain[i % plain.length], color: COLORS[(i * 5) % COLORS.length], x: f1(x), y: f1(y) });
    }
  });
  return list;
}

const ornaments = [];
let treeRoot, ornLayer;

export function init() {
  const root = part('back', TREE_X);
  treeRoot = g(root, { transform: `translate(${f1(base.x)} ${f1(base.y)}) scale(${k.toFixed(4)})` });
  drawTree(treeRoot);
  ornLayer = g(treeRoot);
  for (const o of store.ornaments ?? defaults()) addOrnament(o, false);
  drawStar(treeRoot);
  addLight({ x: base.x, y: base.y - 120 * k, r: 420, power: () => lightsPower() * 0.75 });
  onFrame(animate, 30);
}

function drawTree(root) {
  root.insertAdjacentHTML('beforeend', `<ellipse cx="0" cy="3" rx="112" ry="16" fill="url(#shadow)"/>`);
  // All the still parts (stand, trunk, skirt, boughs) are drawn once into an
  // image, so the twinkling lights never make the browser redraw every needle.
  const { svg, box } = foliageSvg();
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  const image = el('image', { x: box.x, y: box.y, width: box.w, height: box.h, href: url, 'pointer-events': 'none', preserveAspectRatio: 'none' }, root);
  rasterize(url, box, image);
  const foliage = el('path', { d: TIERS.map(tierPath).join(''), fill: '#000', opacity: 0, class: 'foliage' }, root);
  hit(foliage, { label: 'Christmas tree: decorate it', tap: () => openCloseup(closeup), closeup, size: 60 });

  // Gold bead garland, then the light strings, swagged across each tier.
  let beads = '';
  TIERS.forEach(([bot, top, hw], t) => {
    if (t > 5) return;
    const y = top + (bot - top) * 0.55, w = hw * ((y - top) / (bot - top)) * 0.86;
    beads += `M${f1(-w)} ${f1(y - 4)}Q0 ${f1(y + 10)} ${f1(w)} ${f1(y - 8)}`;
  });
  el('path', { d: beads, fill: 'none', stroke: '#f1cf6a', 'stroke-width': 1.4, 'stroke-dasharray': '0.1 2.2', 'stroke-linecap': 'round' }, root);
  const lights = g(root);
  let wire = '';
  let idx = 0;
  TIERS.forEach(([bot, top, hw], t) => {
    for (const f of t < 5 ? [0.3, 0.8] : [0.6]) {
      const y = top + (bot - top) * f, w = hw * ((y - top) / (bot - top)) * 0.88;
      const pts = [];
      const n = Math.max(3, Math.round((2 * w) / 9));
      for (let i = 0; i <= n; i++) {
        const s = i / n;
        pts.push([lerp(-w, w, s), y + 7 * 4 * s * (1 - s) + (f > 0.5 ? -3 : 2) * (s - 0.5)]);
      }
      wire += 'M' + pts.map(([x, y2]) => `${f1(x)} ${f1(y2)}`).join('L');
      for (const [x, y2] of pts.slice(1, -1)) {
        const b = g(lights, { transform: `translate(${f1(x)} ${f1(y2 + 1.2)})` });
        el('ellipse', { rx: 1.1, ry: 1.7, fill: '#3a352e' }, b);
        const lit = el('ellipse', { rx: 1.1, ry: 1.7, fill: '#ffd43b' }, b);
        el('ellipse', { rx: 1.1, ry: 1.7, fill: 'url(#bulbGlass)' }, b);
        addBulb(lit, base.x + x * k, base.y + (y2 + 1.2) * k, 10 * k, idx++);
      }
    }
  });
  el('path', { d: wire, fill: 'none', stroke: '#173d24', 'stroke-width': 0.4 }, lights);
}


function tierPath([bot, top, hw]) {
  const n = Math.max(3, Math.round(hw / 10));
  let edge = '';
  for (let i = n - 1; i >= 0; i--) {
    const x = -hw + (2 * hw * i) / n, px = -hw + (2 * hw * (i + 1)) / n;
    edge += `Q${f1((x + px) / 2)} ${f1(bot + 7)} ${f1(x)} ${f1(bot)}`;
  }
  return `M0 ${f1(top)}C${f1(hw * 0.22)} ${f1(top + (bot - top) * 0.25)} ${f1(hw * 0.62)} ${f1(top + (bot - top) * 0.72)} ${f1(hw)} ${f1(bot)}` +
    `${edge}C${f1(-hw * 0.62)} ${f1(top + (bot - top) * 0.72)} ${f1(-hw * 0.22)} ${f1(top + (bot - top) * 0.25)} 0 ${f1(top)}Z`;
}

// The stand, trunk, skirt and every bough, as a standalone SVG in cm.
function foliageSvg() {
  const r = makeRng(77);
  const box = { x: -118, y: -266, w: 236, h: 284 };
  const C = (a, b, t) => mixHex(a, b, Math.max(0, Math.min(1, t)));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.x} ${box.y} ${box.w} ${box.h}" width="${box.w * 4}" height="${box.h * 4}">
  <defs>
    <radialGradient id="tb" cx=".45" cy=".75" r=".75"><stop offset="0" stop-color="#1c4a29"/><stop offset=".7" stop-color="#0f2c19"/><stop offset="1" stop-color="#0a2012"/></radialGradient>
    <linearGradient id="bark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2a1a10"/><stop offset=".35" stop-color="#6e4a2e"/><stop offset=".6" stop-color="#55361f"/><stop offset="1" stop-color="#22150c"/></linearGradient>
    <radialGradient id="sh"><stop offset="0" stop-color="#020a05" stop-opacity=".55"/><stop offset="1" stop-color="#020a05" stop-opacity="0"/></radialGradient>
    <linearGradient id="side" x1="-110" y1="0" x2="110" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd896" stop-opacity=".1"/><stop offset=".35" stop-color="#ffd896" stop-opacity="0"/>
      <stop offset=".62" stop-color="#000814" stop-opacity="0"/><stop offset="1" stop-color="#000814" stop-opacity=".42"/></linearGradient>
    <linearGradient id="velv" x1="0" y1="0" x2="1" y2="0" spreadMethod="repeat" gradientTransform="scale(.08 1)"><stop offset="0" stop-color="#7a1018"/><stop offset=".5" stop-color="#b8222e"/><stop offset="1" stop-color="#7a1018"/></linearGradient>
    <linearGradient id="iron2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a0e12"/><stop offset=".4" stop-color="#9a2a30"/><stop offset="1" stop-color="#2a0a0d"/></linearGradient>
  </defs>`;
  // The stand (a red cast-iron bowl on curled feet) and the trunk.
  s += `<path d="M-22 -1c-3 4 -8 5 -12 4M22 -1c3 4 8 5 12 4M0 1v7" stroke="#5a1418" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M-18 -10C-18 -1 18 -1 18 -10Z" fill="url(#iron2)"/><ellipse cx="0" cy="-10" rx="18" ry="3.5" fill="#b8323a"/><ellipse cx="0" cy="-10" rx="15" ry="2.6" fill="#1f2a3a"/>`;
  s += `<rect x="-7.5" y="-60" width="15" height="51" fill="url(#bark)"/>`;
  let cracks = '', light = '';
  for (let i = 0; i < 9; i++) {
    const x = -6 + i * 1.5 + (r() - 0.5);
    let d = `M${f1(x)} -60`;
    for (let y = -55; y <= -10; y += 5) d += `L${f1(x + (r() - 0.5) * 1.6)} ${y}`;
    if (i % 2) cracks += d; else light += d;
  }
  s += `<path d="${cracks}" stroke="#1a0f08" stroke-width=".7" fill="none"/><path d="${light}" stroke="#9a744e" stroke-width=".35" fill="none" opacity=".7"/>
    <ellipse cx="2" cy="-34" rx="2.2" ry="3" fill="#2a1a10"/><ellipse cx="2" cy="-34" rx="1.2" ry="1.8" fill="#6e4a2e"/>`;
  // The skirt: red velvet in folds with a fur trim.
  const skirt = 'M-96 -6C-88 -18 -46 -22 0 -22C46 -22 88 -18 96 -6C88 6 46 10 0 10C-46 10 -88 6 -96 -6Z';
  s += `<path d="${skirt}" fill="url(#velv)"/><path d="${skirt}" fill="url(#sh)" opacity=".5"/>`;
  let fur = '';
  for (let i = 0; i <= 64; i++) {
    const a = Math.PI * (i / 64);
    const x = -96 * Math.cos(a), y = -6 + 16 * Math.sin(a);
    fur += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(2.4 + r() * 1.4)}" fill="${r() < 0.5 ? '#fbf8f2' : '#e9e3d8'}"/>`;
  }
  s += fur;

  // Boughs, tier by tier from the bottom: a dark heart that shows through
  // the gaps, then rows of drooping fronds, the lower rows first.
  TIERS.forEach((tier, t) => {
    const [bot, top, hw] = tier;
    s += `<path d="${tierPath(tier)}" fill="url(#tb)" transform="translate(0 ${f1(top * 0.06)}) scale(.94)"/>`;
    // Scatter fronds over the cone's front; draw the farthest first so the
    // ones nearest you (low and in the middle) end up on top.
    const count = Math.round((hw * (bot - top)) / 62);
    const fronds = [];
    for (let i = 0; i < count; i++) {
      const fy = Math.sqrt(r());                      // more fronds where the cone is wide
      const y = top + 4 + (bot - top - 2) * fy;
      const rho = hw * ((y - top) / (bot - top));
      const x = (r() * 2 - 1) * rho * 0.98;
      const u = rho > 0 ? x / rho : 0;
      fronds.push({ x, y, u, depth: Math.sqrt(Math.max(0, rho * rho - x * x)), rho });
    }
    fronds.sort((a, b) => a.depth - b.depth);
    for (const { x, y, u, depth, rho } of fronds) {
      const front = rho > 0 ? depth / hw : 0;
      const L = (9 + 13 * ((y - top) / (bot - top))) * (0.55 + 0.45 * Math.abs(u) + 0.15) * (0.75 + r() * 0.5);
      const w = L * 0.5;
      const ang = (Math.atan2(u * 1.5, 0.85) * 180) / Math.PI + (r() - 0.5) * 30;
      const b = 0.1 + 0.62 * front - u * 0.2 + (r() - 0.5) * 0.16;
      const body = C('#0c2716', '#2b6a37', b);
      const dark = C('#0a2213', '#1f5c2f', b);
      const lite = C('#2a6a36', '#8fd07f', b);
      let nd = '', nl = '';
      for (let q = 0.06; q < 0.97; q += 0.065) {
        const yy = q * L, ln = w * (1.05 - q * 0.6) * (0.8 + r() * 0.4);
        nd += `M0 ${f1(yy)}l${f1(-ln)} ${f1(ln * 0.42)}M0 ${f1(yy)}l${f1(ln)} ${f1(ln * 0.42)}`;
        const y2 = yy + L * 0.03, l2 = ln * 0.72;
        nl += `M0 ${f1(y2)}l${f1(-l2)} ${f1(l2 * 0.3)}M0 ${f1(y2)}l${f1(l2)} ${f1(l2 * 0.3)}`;
      }
      s += `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(ang)})">` +
        `<path d="M0 0C${f1(w * 0.8)} ${f1(L * 0.28)} ${f1(w * 0.5)} ${f1(L * 0.82)} 0 ${f1(L)}C${f1(-w * 0.5)} ${f1(L * 0.82)} ${f1(-w * 0.8)} ${f1(L * 0.28)} 0 0Z" fill="${body}" opacity=".9"/>` +
        `<path d="${nd}" stroke="${dark}" stroke-width=".62" stroke-linecap="round"/>` +
        `<path d="${nl}" stroke="${lite}" stroke-width=".42" stroke-linecap="round"/>` +
        `<path d="M0 0Q.6 ${f1(L * 0.5)} 0 ${f1(L * 0.97)}" stroke="#4e3c22" stroke-width=".55" fill="none" opacity=".7"/></g>`;
    }
    // The tier above casts a soft shadow onto this one.
    const above = TIERS[t + 1];
    if (above) s += `<ellipse cx="0" cy="${f1(above[0] + 3)}" rx="${f1(above[2] * 0.98)}" ry="9" fill="url(#sh)"/>`;
  });
  return { svg: s + '</svg>', box };
}

// Swaps the vector boughs for a bitmap of them, which is far quicker to draw
// each frame as the room turns. Five pixels per cm stays sharp up close.
async function rasterize(url, box, image) {
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(box.w * 5);
    c.height = Math.round(box.h * 5);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(resolve => c.toBlob(resolve, 'image/png'));
    if (blob) image.setAttribute('href', URL.createObjectURL(blob));
  } catch {
    // The vector boughs stay; they only cost a little speed.
  }
}

function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const ch = sh => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t);
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}

function drawStar(root) {
  const star = g(root, { transform: 'translate(0 -254)' });
  star.innerHTML = `
    <path d="M0 -12L3.2 -4L11.6 -3.8L5 1.6L7.4 10L0 5.2L-7.4 10L-5 1.6L-11.6 -3.8L-3.2 -4Z" fill="url(#gilt)" stroke="#a87a20" stroke-width=".6"/>
    <path d="M0 -12L3.2 -4L11.6 -3.8L5 1.6L0 0Z" fill="#fff6c8" opacity=".35"/>`;
  hit(star, {
    label: 'Star: change the lights',
    size: 30,
    tap: () => {
      const i = (MODES.indexOf(store.lightMode) + 1) % MODES.length;
      store.lightMode = MODES[i];
      save();
      play('jingle', { x: base.x, y: base.y - 254 * k });
      emit('sparkle', base.x, base.y - 254 * k, 10, { spread: 120 });
      toast(`Lights: ${MODE_NAMES[store.lightMode]}`, 1.8);
      tween(0.6, p => star.setAttribute('transform', `translate(0 -254) rotate(${(p * 72).toFixed(1)}) scale(${(1 + Math.sin(p * Math.PI) * 0.25).toFixed(3)})`));
    },
  });
  addGlow({ x: base.x, y: base.y - 254 * k, r: 34 * k, color: '#ffe08a', power: () => 0.5 + 0.2 * lightsPower() });
}

// --- ornaments --------------------------------------------------------------------------------
function ornamentScreen(o) {
  return { x: wrapNear(base.x, roomCam.cx) + o.x * k, y: base.y + o.y * k };
}
const toLocal = pt => ({ x: (pt.x - wrapNear(base.x, roomCam.cx)) / k, y: (pt.y - base.y) / k });

function addOrnament(o, persist = true) {
  const node = g(ornLayer, { transform: `translate(${o.x} ${o.y})`, class: 'ornament' });
  if (!['bird', 'cane', 'icicle'].includes(o.kind)) el('ellipse', { cx: 2.4, cy: 10.5, rx: 5.5, ry: 6, fill: '#020a05', opacity: 0.32 }, node);
  const inner = g(g(node, { transform: 'scale(1.3)' }));
  inner.innerHTML = ornamentArt(o.kind, o.color);
  const item = { ...o, node, inner, seed: Math.random() * 10, swing: 0, spin: inner.querySelector('.spin'), part: inner.querySelector('.swing, .bob, .ride') };
  ornaments.push(item);
  let grab = null;
  hit(node, {
    label: `${o.kind === 'ball' ? 'Glass ball' : o.kind[0].toUpperCase() + o.kind.slice(1)} ornament`,
    size: 14,
    closeup,
    tap: () => {
      item.swing = 1;
      play(o.kind === 'bell' ? 'jingle' : 'clink', ornamentScreen(item));
      const p = ornamentScreen(item);
      emit('sparkle', p.x, p.y + 6 * k, 4, { spread: 40 });
    },
    drag: {
      start: pt => {
        if (S.focus?.id !== 'tree') return false;
        const l = toLocal(pt);
        grab = { dx: item.x - l.x, dy: item.y - l.y };
        node.parentNode.appendChild(node);
        document.body.classList.add('dragging');
        return true;
      },
      move: pt => {
        const l = toLocal(pt);
        item.x = l.x + grab.dx; item.y = l.y + grab.dy;
        node.setAttribute('transform', `translate(${f1(item.x)} ${f1(item.y)})`);
      },
      end: () => {
        document.body.classList.remove('dragging');
        if (insideTree(item.x, item.y)) {
          play('place', ornamentScreen(item));
        } else {
          const p = ornamentScreen(item);
          emit('sparkle', p.x, p.y, 8, { spread: 80 });
          play('pop', p);
          removeOrnament(item);
        }
        persistAll();
      },
    },
  });
  if (persist) persistAll();
  return item;
}

function removeOrnament(item) {
  item.node.remove();
  ornaments.splice(ornaments.indexOf(item), 1);
}

function persistAll() {
  store.ornaments = ornaments.map(o => ({ kind: o.kind, color: o.color, x: f1(o.x), y: f1(o.y) }));
  save();
}

function resetTo(list) {
  for (const o of [...ornaments]) removeOrnament(o);
  for (const o of list) addOrnament(o, false);
}

function animate(t, dt) {
  if (still) t = 2;
  // Half rate is plenty for a gentle sway, and only when the tree is in view.
  if (!nearView(base.x, 260) || (!every(2) && !ornaments.some(o => o.swing > 0))) return;
  for (const o of ornaments) {
    o.swing = Math.max(0, o.swing - dt * 1.2);
    const amp = reducedMotion ? 0.3 : 1;
    const sway = (Math.sin(t * 1.2 + o.seed) * 2 + Math.sin(t * 7 + o.seed) * 22 * o.swing * o.swing) * amp;
    o.inner.setAttribute('transform', `rotate(${sway.toFixed(2)})`);
    if (o.spin) o.spin.setAttribute('transform', `translate(${(((t * 3 + o.seed) % 4) * amp).toFixed(2)} 0)`);
    if (o.part) {
      if (o.kind === 'bell') o.part.setAttribute('transform', `rotate(${(Math.sin(t * 2.4 + o.seed) * 9 * amp).toFixed(2)})`);
      else if (o.kind === 'bird') o.part.setAttribute('transform', `translate(0 ${(-Math.abs(Math.sin(t * 2 + o.seed)) * 1.2 * amp).toFixed(2)})`);
      else if (o.kind === 'carousel') {
        o.part.querySelectorAll('.horse').forEach((h, i) => {
          const a = t * 1.6 + (i * Math.PI * 2) / 3;
          h.setAttribute('transform', `translate(${(Math.sin(a) * 3.6).toFixed(2)} ${(Math.sin(a * 2) * 0.5).toFixed(2)}) scale(${(Math.cos(a) >= 0 ? 1 : -1) * (0.75 + 0.25 * Math.abs(Math.cos(a)))} 1)`);
          h.setAttribute('opacity', Math.cos(a) > -0.2 ? '1' : '0.45');
        });
      }
    }
  }
}

// --- decorating close-up --------------------------------------------------------------------------
const PALETTE = [
  ['ball', '#c1272d'], ['ball', '#e0b040'], ['ball', '#2f6fb0'], ['ball', '#d8dde6'], ['ball', '#2f8a4a'], ['ball', '#8a3aa8'],
  ['glass', '#c1272d'], ['glass', '#2f6fb0'], ['bell', '#e0b040'], ['star', '#e0b040'], ['cane', '#fff'], ['icicle', '#fff'],
  ['cone', '#6b4226'], ['flake', '#fff'], ['bird', '#c1272d'], ['carousel', '#c1272d'],
];

// Pictures for the lights: a little string of four bulbs, lit by the mode
// (bright or dim, with a twinkle, a chase arrow or a fade), or in each colour scheme.
function bulbString(colors, levels, extra = '') {
  let out = '<path d="M2 7Q8 11 14 7T26 7T38 7T46 7" fill="none" stroke="#2f5a3a" stroke-width="1.2"/>';
  levels.forEach((v, i) => {
    const x = 6 + i * 11.4, y = 8.6 + (i % 2 ? -1 : 1) * 0.8, c = v > 0.05 ? colors[i % colors.length] : '#6a7080';
    if (v > 0.5) out += `<circle cx="${x}" cy="${y + 7}" r="7" fill="${c}" opacity="${(0.3 * v).toFixed(2)}"/>`;
    out += `<rect x="${x - 1.6}" y="${y - 1}" width="3.2" height="2.6" rx=".6" fill="#2f5a3a"/>`;
    out += `<path d="M${x} ${y + 1.4}c-3.2 1.2 -3.4 6.6 0 8.6c3.4 -2 3.2 -7.4 0 -8.6z" fill="${c}" opacity="${Math.max(0.35, v).toFixed(2)}"/>`;
  });
  return icon('0 0 48 26', out + extra);
}
const MULTI = SCHEMES.multi;
const MODE_ICON = {
  twinkle: bulbString(MULTI, [1, 0.4, 1, 0.55], '<path d="M41 18l1 2.4l2.4 1l-2.4 1l-1 2.4l-1 -2.4l-2.4 -1l2.4 -1z" fill="#fff"/>'),
  chase: bulbString(MULTI, [1, 1, 0.3, 0.3], '<path d="M30 23h12M39 20.6l3 2.4l-3 2.4" stroke="#e8c46a" stroke-width="1.4" fill="none" stroke-linecap="round"/>'),
  fade: bulbString(MULTI, [1, 0.75, 0.5, 0.25]),
  steady: bulbString(MULTI, [1, 1, 1, 1]),
  off: bulbString(MULTI, [0, 0, 0, 0]),
};
const ornamentIcon = (kind, color) => icon('-8 -1 16 17', `<defs><radialGradient id="ballShine-t${kind}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>${ornamentArt(kind, color).replace(/url\(#ballShine\)/g, `url(#ballShine-t${kind})`)}`);

const closeup = {
  id: 'tree',
  title: 'Decorate the tree',
  rect: () => ({ x: base.x - 250, y: base.y - 262 * k, w: 500, h: 280 * k }),
  pad: 0.02,
  panel(box) {
    tabs(box, [
      { id: 'ornaments', label: 'Ornaments', icon: ornamentIcon('ball', '#c1272d'), build: ornamentsPane },
      { id: 'lights', label: 'Lights', icon: ICON.bulb, build: pane => {
        choiceRow(pane, 'Lights', MODES.map(m => ({ id: m, label: MODE_NAMES[m], icon: MODE_ICON[m] })), store.lightMode, id => { store.lightMode = id; save(); play('click'); });
        choiceRow(pane, 'Colours', [['multi', 'Many colours'], ['warm', 'Warm white'], ['blue', 'Icy blue']].map(([id, label]) => ({ id, label, icon: bulbString(SCHEMES[id], [1, 1, 1, 1]) })), store.lightColors, id => { store.lightColors = id; save(); play('click'); });
      } },
    ]);
  },
};

function ornamentsPane(box) {
  box.insertAdjacentHTML('beforeend', '<p>Drag an ornament onto the tree. Drag one off the tree to take it away.</p>');
  const pal = document.createElement('div');
  pal.className = 'palette';
  for (const [kind, color] of PALETTE) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item';
    b.setAttribute('aria-label', `Add a ${kind === 'ball' ? 'glass ball' : kind} ornament`);
    b.innerHTML = `<svg viewBox="-8 -1 16 17"><defs><radialGradient id="ballShine-p" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>${ornamentArt(kind, color).replace(/url\(#ballShine\)/g, 'url(#ballShine-p)')}</svg>`;
    paletteDrag(b, kind, color);
    pal.appendChild(b);
  }
  box.appendChild(pal);
  const tools = document.createElement('div');
  tools.className = 'tools';
  box.appendChild(tools);
  let armed = null;
  const confirmTwice = (b, label, sure, action) => {
    b.addEventListener('click', () => {
      if (armed === b) { action(); armed = null; relabel(b, label); return; }
      if (armed) relabel(armed, armed.dataset.label);
      armed = b; b.dataset.label = label; relabel(b, sure);
    });
  };
  const reset = button(tools, 'Start again', () => {}, 'warn', ICON.again);
  confirmTwice(reset, 'Start again', 'Tap again to reset', () => { resetTo(defaults()); store.ornaments = null; save(); play('sparkle'); });
  const clear = button(tools, 'Take all off', () => {}, 'warn', ICON.clear);
  confirmTwice(clear, 'Take all off', 'Tap again to clear', () => { resetTo([]); persistAll(); play('pop'); });
}

// Dragging an ornament from the tray onto the tree. A plain tap puts it in
// a free spot instead.
function paletteDrag(button, kind, color) {
  let ghost = null, start = null;
  const toRoom = e => roomCam.toLogical(e.clientX, e.clientY);
  button.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { button.setPointerCapture(e.pointerId); } catch {}
    start = { x: e.clientX, y: e.clientY };
  });
  button.addEventListener('pointermove', e => {
    if (!start) return;
    if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
      ghost = g(S.layers.drag);
      g(ghost, { transform: `scale(${(k * 1.15).toFixed(3)})` }, ornamentArt(kind, color));
      document.body.classList.add('dragging');
    }
    if (ghost) {
      const p = toRoom(e);
      ghost.setAttribute('transform', `translate(${f1(p.x)} ${f1(p.y - 40)})`);
    }
  });
  const finish = e => {
    if (!start) return;
    const was = ghost;
    start = null;
    document.body.classList.remove('dragging');
    if (!was) { placeSomewhere(kind, color); return; }
    was.remove();
    ghost = null;
    const p = toRoom(e);
    const l = toLocal({ x: p.x, y: p.y - 40 });
    if (insideTree(l.x, l.y)) {
      addOrnament({ kind, color, x: f1(l.x), y: f1(l.y) });
      play('place', { x: p.x, y: p.y });
      emit('sparkle', p.x, p.y - 30, 5, { spread: 40 });
    } else {
      play('pop');
    }
  };
  button.addEventListener('pointerup', finish);
  button.addEventListener('pointercancel', () => { ghost?.remove(); ghost = null; start = null; document.body.classList.remove('dragging'); });
}

function placeSomewhere(kind, color) {
  const r = Math.random;
  for (let tries = 0; tries < 60; tries++) {
    const [bot, top, hw] = TIERS[Math.floor(r() * TIERS.length)];
    const y = lerp(top + 10, bot - 2, r()), x = (r() * 2 - 1) * hw * ((y - top) / (bot - top)) * 0.8;
    if (!insideTree(x, y)) continue;
    if (ornaments.some(o => Math.hypot(o.x - x, o.y - y) < 9)) continue;
    const item = addOrnament({ kind, color, x: f1(x), y: f1(y) });
    const p = ornamentScreen(item);
    play('place', p);
    emit('sparkle', p.x, p.y + 6 * k, 6, { spread: 50 });
    return;
  }
  toast('The tree is full! Drag one off first.');
}

export const treeApi = { closeup, ornaments, insideTree, base };
