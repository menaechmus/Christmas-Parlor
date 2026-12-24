// The buffet on wall D, laid for Christmas: a plate of cookies (tap to
// nibble), a roast goose (tap to carve), cranberry sauce (it wobbles), a plum
// pudding (tap to set it alight), a layer cake (tap to cut a slice), candles,
// and tea: the kettle on its warmer whistles when it's hot; drag it over a
// cup to pour, and tap a full cup to sip (a slurp; the last sip, a long one).
// The recipe book at the back (or the buffet's front) opens the Christmas
// table, a scene of its own (feast.js).

import { el, g, f1, noise1 } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wallMatrix, flatTop, wrapNear } from '../core/pano.js';
import { onFrame, tween, after, still, time } from '../core/loop.js';
import { hit, setLabel } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { addGlow } from '../core/lighting.js';
import { toast } from '../core/ui.js';
import { part } from './room.js';
import { flame, TAPER } from './flame.js';
import { floorPoinsettia } from './decor.js';
import { open as openFeast } from './feast.js';

const W = 'D', TOP = 90, ON = 26;
const spot = u => wallPoint(W, u, TOP, ON);
const n = noise1(91);
let root;

export function init() {
  root = part('back', 4500);
  drawBuffet();
  const fp = wallPoint(W, -124, 0, 30);
  floorPoinsettia(fp.x, Math.hypot(124, 270), { seed: 31, size: 1.1 });
  recipeBook(-9);
  cookies(-28);
  goose(10);
  cranberry(42);
  pudding(60);
  cake(84);
  for (const u of [-44, 72]) candle(u);
  tea();
}

// Food is drawn a little larger than life so it reads from across the room.
const FOOD = 1.3;
const place = (u, art = '', depth = ON) => {
  const p = wallPoint(W, u, TOP, depth);
  p.k *= FOOD;
  const node = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  if (art) node.innerHTML = art;
  return { node, p };
};

function drawBuffet() {
  // The top meets the flat front below it exactly (see pano.flatTop).
  const top = flatTop(W, 0, TOP, 52, -104, 104, -106, 106);
  el('path', { d: top.d, fill: '#6e4428' }, root);
  // A lace runner along the top, hanging over each end.
  // The lace runner lies across the middle of the top.
  const onTop = (u, t) => { const b = wallPoint(W, u, TOP, 0), f = top.front(u); return `${f1(b.x + (f.x - b.x) * t)} ${f1(b.y + (f.y - b.y) * t)}`; };
  const runPts = [];
  for (let u = -98; u <= 98; u += 7) runPts.push(onTop(u, 0.35));
  for (let u = 98; u >= -98; u -= 7) runPts.push(onTop(u, 0.73));
  el('path', { d: 'M' + runPts.join('L') + 'Z', fill: '#f7f1e3' }, root);
  const front = g(root, { transform: wallMatrix(W, 0, TOP, 52) });
  front.innerHTML = `
    <defs><linearGradient id="buffetWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4a2a18"/><stop offset=".5" stop-color="#7a4a2c"/><stop offset="1" stop-color="#43261a"/></linearGradient></defs>
    <rect x="-106" y="0" width="212" height="5" fill="#8a5a36"/><rect x="-106" y="0" width="212" height="1.2" fill="#b07c4e"/>
    <rect x="-102" y="5" width="204" height="62" fill="url(#buffetWood)"/>
    ${[-100, -34, 32].map(x => `<rect x="${x}" y="8" width="64" height="14" fill="#5e3a22" stroke="#3a2212" stroke-width=".8"/><circle cx="${x + 32}" cy="15" r="1.4" fill="url(#brass)"/>`).join('')}
    ${[-100, -34, 32].map(x => `<rect x="${x}" y="25" width="64" height="39" fill="#5e3a22" stroke="#3a2212" stroke-width=".8"/><rect x="${x + 6}" y="30" width="52" height="29" fill="none" stroke="#8a5a36" stroke-width=".6"/><circle cx="${x + (x < 0 ? 58 : 6)}" cy="44" r="1.4" fill="url(#brass)"/>`).join('')}
    <path d="M-100 67v20M100 67v20M-96 67v18M96 67v18" stroke="#3a2212" stroke-width="3.4" stroke-linecap="round"/>
    <path d="M-102 67h204" stroke="#3a2212" stroke-width="2"/>
    <path d="M-98 0v8l3 5l3 -5l3 5l3 -5v-8M92 0v8l3 5l3 -5v-8" fill="#f7f1e3" stroke="#e2d6bc" stroke-width=".3"/>`;
  hit(front, { label: 'The buffet: sit down to the Christmas table', size: 60, closeup, tap: () => openFeast() });
}

// --- the recipe book ------------------------------------------------------------------------------
// Open on a wooden stand behind the food: a picture of a pudding on one page,
// its recipe on the other, and a red ribbon to mark the place.
function recipeBook(u) {
  const { node } = place(u, `
    <defs><linearGradient id="bookLeft" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a4a20" stop-opacity=".16"/><stop offset=".25" stop-color="#6a4a20" stop-opacity="0"/><stop offset=".6" stop-color="#6a4a20" stop-opacity=".02"/><stop offset="1" stop-color="#6a4a20" stop-opacity=".5"/></linearGradient><linearGradient id="bookRight" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6a4a20" stop-opacity=".45"/><stop offset=".3" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#6a4a20" stop-opacity=".14"/></linearGradient></defs>
    <ellipse cx="0" cy="0" rx="17" ry="2.4" fill="#2a1206" opacity=".35"/>
    <path d="M-15 -1L-9 -17M15 -1L9 -17" stroke="#4a2a18" stroke-width="1.8" stroke-linecap="round"/><path d="M-16 -2.6H16V.4H-16Z" fill="#8a5a36"/><path d="M-16 -2.6H16V-1.6H-16Z" fill="#b98652"/><path d="M-16 .4H16" stroke="#4a2a18" stroke-width=".5"/>
    <path d="M-17.4 -4L-16 -26Q-8 -28.4 0 -25.4Q8 -28.4 16 -26L17.4 -4Q8 -6 0 -2.8Q-8 -6 -17.4 -4Z" fill="#8e1f28"/><path d="M-17.4 -4L-16 -26" stroke="#c9505a" stroke-width=".5"/>
    <path d="M-16.4 -4.8L-15.2 -25.4Q-7 -27.6 0 -24.6V-3.8Q-8 -6.8 -16.4 -4.8Z" fill="#fbf4e2"/><path d="M16.4 -4.8L15.2 -25.4Q7 -27.6 0 -24.6V-3.8Q8 -6.8 16.4 -4.8Z" fill="#f3e8cd"/>
    <path d="M-16.4 -4.8L-15.2 -25.4Q-7 -27.6 0 -24.6V-3.8Q-8 -6.8 -16.4 -4.8Z" fill="url(#bookLeft)"/><path d="M16.4 -4.8L15.2 -25.4Q7 -27.6 0 -24.6V-3.8Q8 -6.8 16.4 -4.8Z" fill="url(#bookRight)"/>
    <g transform="translate(-8.8 -12)"><ellipse cx="0" cy="3" rx="5.6" ry="1.5" fill="#dfe6f0" stroke="#2f5fa8" stroke-width=".35"/><path d="M-3.8 2.8C-4.4 -3.4 4.4 -3.4 3.8 2.8Q0 4.2 -3.8 2.8Z" fill="#4e2412"/><path d="M-3.2 -.4C-2.6 -3.4 2.6 -3.4 3.2 -.4Q2.4 1.4 1.4 0Q.4 2 -.8 .2Q-2 1.6 -3.2 -.4Z" fill="#fffaf0"/><path d="M0 -2.6q-2.4 -1.8 -3 .2q1.800 .8 3 -.2q1.200 1 3 .2q-.6 -2 -3 -.2z" fill="#2f7a3e"/><circle cy="-2.700" r=".7" fill="#d3222c"/></g>
    <path d="M-13.4 -21.400Q-8.600 -22.600 -4.200 -21.400" stroke="#a01e26" stroke-width="1" fill="none"/>
    <path d="M4.400 -22.400Q8.400 -23.600 12.600 -22.400" stroke="#a01e26" stroke-width="1" fill="none"/><path d="M4.400 -19.600q4.600 -1 9.200 -.2M4.400 -17.200q4.600 -1 9.400 -.2M4.400 -14.800q3.600 -.8 7 -.3M4.600 -12.400q4.600 -1 9.400 -.2M4.600 -10q4.600 -1 9.600 -.2M4.600 -7.600q3.400 -.8 6.400 -.3" stroke="#8a6a4a" stroke-width=".55" fill="none"/>
    <path d="M.6 -25.200Q1.800 -14 1 -3.600L2.400 1.800L.6 .8L-.8 2.200L-.6 -3.800Q.2 -14 -.4 -25.200Z" fill="#c1272d"/>`, 12);
  hit(node, { label: 'The recipe book: Christmas dishes from twelve countries', size: 26, closeup, tap: () => openFeast() });
}

// --- cookies ----------------------------------------------------------------------------------
const COOKIES = [
  { x: -6, y: -2.6, art: '<path d="M0 -4.6a1.8 1.8 0 1 1 0 3.6l3 .4l.4 1.4l-2.4 .2l1.4 3.6l-1.4 .6l-1 -2.6l-1 2.6l-1.4 -.6l1.4 -3.6l-2.4 -.2l.4 -1.4l3 -.4a1.8 1.8 0 0 1 0 -3.6" fill="#b5713a"/><path d="M-.6 -3.2h.1M.6 -3.2h.1M-.5 -2.3q.5 .4 1 0M0 0v.1M0 1.2v.1" stroke="#fff" stroke-width=".35" stroke-linecap="round"/>' },
  { x: 0, y: -1.6, art: '<circle r="3.8" fill="#e8c890"/><circle r="3.1" fill="#f6efe2"/><g fill="#c1272d"><circle cx="-1" cy="-1" r=".35"/><circle cx="1.2" cy=".4" r=".35"/></g><g fill="#2f8a4a"><circle cx=".3" cy="-1.6" r=".35"/><circle cx="-1.4" cy="1" r=".35"/></g>' },
  { x: 6, y: -2.4, art: '<path d="M0 -4l1.2 2.6l2.8 .3l-2.1 1.9l.6 2.8l-2.5 -1.4l-2.5 1.4l.6 -2.8l-2.1 -1.9l2.8 -.3z" fill="#e0b040"/><path d="M0 -2.4l.6 1.4l1.4 .1l-1.1 1l.3 1.4l-1.2 -.7l-1.2 .7l.3 -1.4l-1.1 -1l1.4 -.1z" fill="#fff" opacity=".6"/>' },
  { x: -3.4, y: -5.2, art: '<circle r="3.6" fill="#c08850"/><g fill="#3a2010"><circle cx="-1.2" cy="-1" r=".5"/><circle cx="1" cy="-.3" r=".5"/><circle cx="-.2" cy="1.3" r=".5"/><circle cx="1.6" cy="1.4" r=".4"/></g>' },
  { x: 3.6, y: -5.4, art: '<circle r="3.6" fill="#e8c890"/><path d="M-2.4 -1.2h4.8M-2.8 .4h5.6M-2.4 2h4.8" stroke="#c1272d" stroke-width=".6"/>' },
  { x: 0, y: -8, art: '<path d="M0 -4.6a1.8 1.8 0 1 1 0 3.6l3 .4l.4 1.4l-2.4 .2l1.4 3.6l-1.4 .6l-1 -2.6l-1 2.6l-1.4 -.6l1.4 -3.6l-2.4 -.2l.4 -1.4l3 -.4a1.8 1.8 0 0 1 0 -3.6" fill="#a8663a"/><circle cx="0" cy="-.2" r=".4" fill="#c1272d"/><circle cx="0" cy="1.2" r=".4" fill="#2f8a4a"/>' },
];
function cookies(u) {
  const { node, p } = place(u, `<ellipse cx="0" cy="0" rx="13" ry="3.6" fill="#e8eef6"/><ellipse cx="0" cy="-.4" rx="11" ry="2.8" fill="#fff"/><ellipse cx="0" cy="0" rx="13" ry="3.6" fill="none" stroke="#2f5fa8" stroke-width=".6"/>`);
  const items = COOKIES.map((c, i) => {
    const id = `bite${i}`;
    const holder = g(node, { transform: `translate(${c.x} ${c.y})` });
    holder.innerHTML = `<mask id="${id}"><rect x="-6" y="-6" width="12" height="12" fill="#fff"/><g class="b" fill="#000"></g></mask><g mask="url(#${id})">${c.art}</g>`;
    return { holder, bites: holder.querySelector('.b'), n: 0, c };
  });
  const angles = [[2.8, -1.6], [-2.6, -2.2], [0.4, -3.6]];
  hit(node, {
    label: 'A plate of Christmas cookies: take a bite',
    size: 16,
    closeup,
    tap: () => {
      const left = items.filter(it => it.n < 3);
      if (!left.length) return;
      const it = left[left.length - 1];
      const [bx, by] = angles[it.n];
      el('circle', { cx: bx, cy: by, r: 1.9 }, it.bites);
      it.n++;
      play('crunch', p);
      emit('crumb', p.x + it.c.x * p.k, p.y + it.c.y * p.k, 6, { spread: 50, vy: -60, color: '#b07a3a', floor: p.y + 2 * p.k });
      if (it.n >= 3) it.holder.setAttribute('opacity', '0');
      if (items.every(x => x.n >= 3)) {
        toast('All gone! Here come some more…', 2);
        after(1.6, () => {
          items.forEach(x => { x.n = 0; x.bites.innerHTML = ''; x.holder.setAttribute('opacity', '1'); });
          emit('sparkle', p.x, p.y - 4 * p.k, 10, { spread: 70 });
          play('sparkle', p);
        });
      }
    },
  });
}

// --- the goose ------------------------------------------------------------------------------------
function goose(u) {
  const { node, p } = place(u, `
    <ellipse cx="0" cy="0" rx="26" ry="6" fill="#d8dde6"/><ellipse cx="0" cy="-.4" rx="23" ry="4.8" fill="#f4f6fa"/>
    <ellipse cx="0" cy="0" rx="26" ry="6" fill="none" stroke="#c9a65e" stroke-width=".7"/>
    <g fill="#3f8a3a"><ellipse cx="-17" cy="-1" rx="4" ry="1.6"/><ellipse cx="17" cy="-1.4" rx="4" ry="1.6"/><ellipse cx="-12" cy="2" rx="3" ry="1.2"/><ellipse cx="13" cy="2" rx="3" ry="1.2"/></g>
    <g fill="#f39c1a"><circle cx="-19" cy="-.6" r="2"/><circle cx="19" cy="-.8" r="2"/></g><g fill="#c4161c"><circle cx="-14" cy="2" r=".8"/><circle cx="15" cy="1.8" r=".8"/><circle cx="-10" cy="-2.6" r=".8"/></g>
    <g class="slices"></g>`);
  const bird = g(node);
  bird.innerHTML = `
    <path d="M-13 -1C-15 -7 -10 -13 0 -13C10 -13 15 -7 13 -1C10 1 -10 1 -13 -1Z" fill="#b5651d"/>
    <path d="M-11 -4C-10 -10 -4 -12 2 -12C-4 -10 -8 -7 -9 -3Z" fill="#e0a050" opacity=".7"/>
    <path d="M12 -5c3 -1 6 0 7 2c-1 2 -4 2 -6 1z" fill="#a8581a"/><path d="M-12 -5c-3 -1 -6 0 -7 2c1 2 4 2 6 1z" fill="#a8581a"/>
    <path d="M18.5 -3.4l2.6 -.8v2.4z" fill="#fbf6ea"/><path d="M-18.5 -3.4l-2.6 -.8v2.4z" fill="#fbf6ea"/>
    <path d="M-6 -9q6 -3 12 0" stroke="#7a3a10" stroke-width=".5" fill="none" opacity=".6"/>`;
  const slices = node.querySelector('.slices');
  let carved = 0;
  hit(node, {
    label: 'Roast goose: carve a slice',
    size: 30,
    closeup,
    tap: () => {
      if (carved >= 5) return;
      carved++;
      play('slice', p);
      bird.setAttribute('transform', `scale(${(1 - carved * 0.09).toFixed(2)} ${(1 - carved * 0.06).toFixed(2)})`);
      const side = carved % 2 ? 1 : -1;
      el('path', { d: `M${side * (9 + carved * 2)} -1.2q2.4 -2 4.6 0q-2.2 1.2 -4.6 0z`, fill: '#e8b88a', stroke: '#b5651d', 'stroke-width': 0.4 }, slices);
      if (carved >= 5) {
        toast('All carved! Another goose is on its way.', 2.2);
        after(2.4, () => { carved = 0; slices.innerHTML = ''; bird.removeAttribute('transform'); emit('sparkle', p.x, p.y - 8 * p.k, 10, { spread: 80 }); });
      }
    },
  });
}

// --- cranberry sauce ----------------------------------------------------------------------------------
function cranberry(u) {
  const { node, p } = place(u, `<path d="M-2 0h4l-.6 -3h-2.8z" fill="#cfe2f2" opacity=".8"/><ellipse cx="0" cy="-3.4" rx="8" ry="2" fill="#dbe8f4" opacity=".85"/>`);
  const jelly = g(node);
  jelly.innerHTML = `<path d="M-5.4 -4V-10.6C-5.4 -12 5.4 -12 5.4 -10.6V-4C5.4 -2.6 -5.4 -2.6 -5.4 -4Z" fill="#9a0f2a"/>
    <path d="M-3.6 -4.2V-11M-1.2 -3.8V-11.4M1.2 -3.8V-11.4M3.6 -4.2V-11" stroke="#7a0820" stroke-width=".5"/>
    <ellipse cx="0" cy="-10.8" rx="5.4" ry="1.4" fill="#c4163a"/><path d="M-4 -9V-6" stroke="#ff7a8a" stroke-width=".8" opacity=".6"/>`;
  let wob = -10;
  hit(node, { label: 'Cranberry sauce: give it a wobble', size: 14, closeup, tap: () => { wob = time.t; play('wobble', p); } });
  onFrame(t => {
    const e = t - wob;
    if (e > 3) return;
    const a = Math.exp(-e * 2) * Math.sin(e * 18) * 9;
    jelly.setAttribute('transform', `skewX(${a.toFixed(2)}) scale(${(1 + Math.exp(-e * 2) * Math.sin(e * 18 + 1) * 0.05).toFixed(3)} 1)`);
  }, 45);
}

// --- plum pudding ------------------------------------------------------------------------------------
function pudding(u) {
  const { node, p } = place(u, `
    <ellipse cx="0" cy="0" rx="9" ry="2.2" fill="#e8eef6"/><ellipse cx="0" cy="-.3" rx="7.6" ry="1.6" fill="#fff"/>
    <path d="M-6.4 -1C-6.4 -9 6.4 -9 6.4 -1Z" fill="#4a2414"/><g fill="#2a1008"><circle cx="-3" cy="-3" r=".5"/><circle cx="2" cy="-4" r=".5"/><circle cx="3.6" cy="-2" r=".5"/><circle cx="-1" cy="-5.4" r=".5"/></g>
    <path d="M-4.6 -6.2C-3 -7.8 3 -7.8 4.6 -6.2L4 -5l-.6 1.4l-.8 -1l-1 1.6l-.8 -1.4l-1 1.2l-.8 -1.4l-1 1l-.6 -1.2z" fill="#fbf6e6"/>
    <path d="M0 -7.6l-2.6 -1.4l1.2 1.4l-1.6 .6l2.4 .4zM0 -7.6l2.6 -1.4l-1.2 1.4l1.6 .6l-2.4 .4z" fill="#2f6a2a"/>
    <g fill="#c4161c"><circle cx="-.6" cy="-8" r=".6"/><circle cx=".6" cy="-8.2" r=".6"/><circle cx="0" cy="-7.4" r=".6"/></g>`);
  const flames = g(node, { opacity: 0 });
  const paths = [0, 1, 2].map(() => el('path', { fill: '#6a8cff', opacity: 0.7 }, flames));
  const inner = el('path', { fill: '#ffd27a', opacity: 0.6 }, flames);
  let lit = -10;
  addGlow({ x: p.x, y: p.y - 8 * p.k, r: 50, color: '#7a9aff', power: () => (time.t - lit < 3.2 ? 0.6 : 0) });
  hit(node, { label: 'Christmas pudding: set it alight', size: 14, closeup, tap: () => { lit = time.t; play('whoomp', p); } });
  onFrame(t => {
    const e = t - lit;
    if (e > 3.4) { if (flames.getAttribute('opacity') !== '0') flames.setAttribute('opacity', '0'); return; }
    flames.setAttribute('opacity', (e < 0.2 ? e / 0.2 : e > 2.8 ? Math.max(0, (3.4 - e) / 0.6) : 1).toFixed(2));
    const tt = still ? 1 : t;
    paths.forEach((path, j) => {
      let d = 'M-6 -2';
      for (let i = 0; i < 5; i++) {
        const x = -6 + (12 * (i + 0.5)) / 5, h = 7 + 6 * (0.5 + 0.5 * n(tt * 4 + i * 1.7 + j * 3));
        d += `Q${f1(x - 1.2)} -5 ${f1(x)} ${f1(-6 - h)}Q${f1(x + 1.2)} -5 ${f1(-6 + (12 * (i + 1)) / 5)} -3`;
      }
      path.setAttribute('d', d + 'Z');
      path.setAttribute('transform', `translate(${(j - 1) * 0.6} 0) scale(${1 - j * 0.15} 1)`);
    });
    inner.setAttribute('d', `M-3 -4Q0 ${f1(-12 - 3 * n(tt * 5))} 3 -4Z`);
  }, 45);
}

// --- the cake ---------------------------------------------------------------------------------------------
function cake(u) {
  const { node, p } = place(u, `
    <path d="M-3 0h6l-1 -6h-4z" fill="#e8eef6"/><ellipse cx="0" cy="-6.4" rx="13" ry="2.6" fill="#f4f6fa" stroke="#d8dde6" stroke-width=".4"/>`);
  node.insertAdjacentHTML('beforeend', '<clipPath id="cakeClip"><rect x="-11" y="-26" width="22" height="22"/></clipPath>');
  const clipRect = node.querySelector('#cakeClip rect');
  const whole = g(node, { 'clip-path': 'url(#cakeClip)' });
  whole.innerHTML = `
    <path d="M-10 -7V-19C-10 -21.4 10 -21.4 10 -19V-7C10 -4.8 -10 -4.8 -10 -7Z" fill="#fbf6ea"/>
    <path d="M-10 -19C-10 -16.8 10 -16.8 10 -19" fill="none" stroke="#efe4cc" stroke-width=".6"/>
    <ellipse cx="0" cy="-19.2" rx="10" ry="2.3" fill="#fffdf6"/>
    <path d="M-10 -18.6q1.2 2.4 2.5 0t2.5 0t2.5 0t2.5 0t2.5 0t2.5 0t2.5 0t2.5 0" fill="none" stroke="#fff" stroke-width="1.2"/>
    <g fill="#c4161c"><circle cx="-4" cy="-20" r="1"/><circle cx="0" cy="-20.6" r="1"/><circle cx="4" cy="-20" r="1"/><circle cx="-1.6" cy="-19" r="1"/><circle cx="2" cy="-19.2" r="1"/></g>
    <path d="M-1 -21l-2.4 -1.4l1 1.4l-1.4.6l2.6.2zM1 -21l2.4 -1.4l-1 1.4l1.4.6l-2.6.2z" fill="#2f6a2a"/>`;
  const cut = g(node);
  let slices = 0;
  const drawCut = () => {
    if (!slices) { cut.innerHTML = ''; clipRect.setAttribute('width', '22'); return; }
    const w = Math.min(20, slices * 3.4);
    const x0 = 10 - w;
    // The cut face shows the layers inside.
    cut.innerHTML = `<path d="M${x0} -19.6V-6.6H10.4V-19.6Z" fill="#fbf6ea"/>
      <rect x="${x0}" y="-19" width="${w}" height="3.2" fill="#f6e6c4"/><rect x="${x0}" y="-15.8" width="${w}" height="1.4" fill="#c4163a"/>
      <rect x="${x0}" y="-14.4" width="${w}" height="3.4" fill="#f0d8a8"/><rect x="${x0}" y="-11" width="${w}" height="1.2" fill="#fff"/>
      <rect x="${x0}" y="-9.8" width="${w}" height="3" fill="#f0d8a8"/>
      <path d="M${x0} -19.6v13" stroke="#e6d2a8" stroke-width=".5"/>`;
    clipRect.setAttribute('width', (x0 + 11).toFixed(2));
  };
  hit(node, {
    label: 'Christmas cake: cut a slice',
    size: 22,
    closeup,
    tap: () => {
      if (slices >= 6) return;
      slices++;
      play('slice', p);
      drawCut();
      emit('crumb', p.x + 6 * p.k, p.y - 12 * p.k, 4, { spread: 30, color: '#f0d8a8', floor: p.y });
      if (slices >= 6) {
        whole.setAttribute('opacity', '0');
        cut.innerHTML = '';
        toast('The cake is all gone! Another one is coming out of the oven…', 2.4);
        after(2.6, () => { slices = 0; whole.setAttribute('opacity', '1'); drawCut(); emit('sparkle', p.x, p.y - 12 * p.k, 10, { spread: 60 }); });
      }
    },
  });
}

function candle(u) {
  const { node } = place(u, TAPER(18), ON - 6);
  // The taper is drawn FOOD-scaled by place(), so its wick top is 23 * FOOD cm up.
  const tip = wallPoint(W, u, TOP + 23 * FOOD, ON - 6);
  const f = flame(root, tip.x, tip.y, tip.k, { size: 0.9 * FOOD, glow: 8 / FOOD, light: 140 });
  hit(node, { label: 'Candle: blow it out or light it', size: 10, closeup, tap: () => { f.lit = !f.lit; if (!f.lit) emit('smoke', tip.x, tip.y, 4, { vy: -18, spread: 8 }); play(f.lit ? 'pop' : 'sigh', tip); } });
}

// --- tea --------------------------------------------------------------------------------------------------
const CUPS = [-68, -54];
const cups = [];
let kettle, kettleNode, kettleArt, heat = 0.6, whistled = false, pouring = null, pourTimer = 0, stream;

function tea() {
  // The warmer: a brass stand with a little spirit flame under it.
  const warm = place(-88, `<path d="M-6 0l1 -6h10l1 6z" fill="url(#brass)" opacity=".9"/><path d="M-7 -6h14" stroke="#9a6b1f" stroke-width="1"/><ellipse cx="0" cy="-1.4" rx="2" ry=".8" fill="#5a5a6a"/>`);
  const fl = wallPoint(W, -88, TOP + 2, ON);
  flame(root, fl.x, fl.y, fl.k, { size: 0.5, glow: 5 });
  for (const u of CUPS) cups.push(teacup(u));
  const home = wallPoint(W, -88, TOP + 6, ON);
  home.k *= FOOD;
  kettleNode = g(root);
  kettleArt = g(kettleNode);
  kettleArt.innerHTML = `
    <defs><radialGradient id="copper" cx=".35" cy=".35" r=".8"><stop offset="0" stop-color="#f7c49a"/><stop offset=".45" stop-color="#c46a3a"/><stop offset="1" stop-color="#6a2a10"/></radialGradient></defs>
    <path d="M-8 0C-10 -4 -9 -11 -4 -12H4C9 -11 10 -4 8 0Z" fill="url(#copper)"/>
    <path d="M7 -6C10 -7 12 -9 14 -12L15.4 -11.2C13.6 -8 11 -4.6 8 -3.4Z" fill="#a8502a"/>
    <path d="M-5 -12C-5 -18 5 -18 5 -12" fill="none" stroke="#2a1a10" stroke-width="1.4"/>
    <ellipse cx="0" cy="-12.4" rx="4" ry="1.2" fill="#a8502a"/><circle cx="0" cy="-13.6" r="1.2" fill="#2a1a10"/>
    <path d="M-6 -9q2 -2 5 -1" stroke="#fff" stroke-width=".8" fill="none" opacity=".5"/>`;
  kettle = { home, x: home.x, y: home.y, k: home.k, angle: 0, held: false };
  stream = el('path', { fill: 'none', stroke: '#8a4a1e', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0 }, S.layers.drag);
  drawKettle();
  let grab = null;
  hit(kettleNode, {
    label: 'Tea kettle: drag it over a cup to pour',
    size: 20,
    closeup,
    tap: () => { play('clink', kettle); toast('Drag the kettle over a cup to pour the tea.', 2.4); },
    drag: {
      start: pt => { kettle.held = true; grab = { dx: wrapNear(kettle.x, pt.x) - pt.x, dy: kettle.y - pt.y }; document.body.classList.add('dragging'); return true; },
      move: pt => { kettle.x = pt.x + grab.dx; kettle.y = Math.min(home.y, pt.y + grab.dy); },
      end: () => {
        kettle.held = false;
        document.body.classList.remove('dragging');
        stopPour();
        const from = { x: kettle.x, y: kettle.y, a: kettle.angle };
        tween(0.4, q => { kettle.x = from.x + (wrapNear(home.x, from.x) - from.x) * q; kettle.y = from.y + (home.y - from.y) * q; kettle.angle = from.a * (1 - q); drawKettle(); }, { done: () => { kettle.x = home.x; play('clink', home); } });
      },
    },
  });
  onFrame(teaUpdate, 45);
}

function drawKettle() {
  kettleNode.setAttribute('transform', `translate(${f1(kettle.x)} ${f1(kettle.y)}) scale(${kettle.k.toFixed(4)}) rotate(${kettle.angle.toFixed(1)} 6 -6)`);
}

function teacup(u) {
  const { node, p } = place(u, `
    <ellipse cx="0" cy="0" rx="6.4" ry="1.6" fill="#e8eef6"/><ellipse cx="0" cy="-.3" rx="5" ry="1.1" fill="#fff"/>
    <path d="M-4 -6C-4 -1.4 -2.4 -.6 0 -.6C2.4 -.6 4 -1.4 4 -6Z" fill="#fbfbfd"/>
    <path d="M4 -5c2 -.4 2.6 1.6 .4 2.6" stroke="#fbfbfd" stroke-width=".9" fill="none"/>
    <path d="M-4 -5.2C-2 -4.4 2 -4.4 4 -5.2" stroke="#2f5fa8" stroke-width=".5" fill="none"/><path d="M-3.2 -2.6h6.4" stroke="#e0b040" stroke-width=".35"/>
    <ellipse cx="0" cy="-6" rx="4" ry="1" fill="#e8eef6"/>`);
  const tea = el('ellipse', { cx: 0, cy: -2, rx: 3.6, ry: 0.8, fill: '#8a4a1e', opacity: 0 }, node);
  const cup = { node, p, u, tea, level: 0, steamAt: 0 };
  hit(node, {
    label: 'Teacup',
    size: 10,
    closeup,
    tap: () => {
      if (cup.level <= 0.05) { toast('This cup is empty. Pour some tea from the kettle!', 2.2); return; }
      cup.level = Math.max(0, cup.level - 0.34);
      // A slurp; a long one, rattling at the bottom, when that empties it.
      play(cup.level <= 0.05 ? 'slurp' : 'sip', p);
      drawCup(cup);
    },
  });
  return cup;
}

function drawCup(cup) {
  cup.tea.setAttribute('opacity', cup.level > 0.02 ? '1' : '0');
  cup.tea.setAttribute('cy', (-1.4 - cup.level * 4.4).toFixed(2));
  cup.tea.setAttribute('rx', (2.6 + cup.level * 1.3).toFixed(2));
  setLabel(cup.node, cup.level > 0.05 ? 'Cup of tea: take a sip' : 'Empty teacup');
}

function stopPour() {
  pouring = null;
  stream.setAttribute('opacity', '0');
}

function teaUpdate(t, dt) {
  // The kettle heats on its warmer and whistles once it's hot.
  if (!kettle.held && Math.abs(kettle.x - kettle.home.x) < 1) {
    heat = Math.min(1, heat + dt * 0.02);
    if (heat >= 1 && !whistled) {
      whistled = true;
      play('kettle', kettle.home);
      after(30, () => { whistled = false; heat = 0.7; });
    }
  } else heat = Math.max(0.4, heat - dt * 0.01);
  if (!still && heat > 0.8 && Math.random() < dt * (heat > 0.98 ? 12 : 2)) {
    const sp = { x: kettle.x + 15 * kettle.k, y: kettle.y - 12 * kettle.k };
    emit('steam', sp.x, sp.y, 1, { vy: -30, spread: 10, scale: kettle.k / 3 });
  }
  // Pouring: the spout over a cup tips the kettle and fills it.
  if (kettle.held) {
    const spoutX = kettle.x + 15 * kettle.k;
    let target = null;
    for (const c of cups) {
      const cx = wrapNear(c.p.x, spoutX);
      if (Math.abs(spoutX - cx) < 8 * c.p.k && kettle.y < c.p.y - 8 * c.p.k) target = { c, cx };
    }
    kettle.angle += ((target ? 38 : 0) - kettle.angle) * Math.min(1, dt * 8);
    drawKettle();
    if (target && kettle.angle > 25) {
      const { c, cx } = target;
      const rad = (kettle.angle * Math.PI) / 180;
      // The spout tip after the tilt (rotated round 6,-6 in kettle units).
      const lx = 15 - 6, ly = -11.6 + 6;
      const sx = kettle.x + (6 + lx * Math.cos(rad) - ly * Math.sin(rad)) * kettle.k;
      const sy = kettle.y + (-6 + lx * Math.sin(rad) + ly * Math.cos(rad)) * kettle.k;
      const ty = c.p.y - (1.4 + c.level * 4.4) * c.p.k;
      stream.setAttribute('d', `M${f1(sx)} ${f1(sy)}Q${f1((sx + cx) / 2 + 4)} ${f1(sy + 4)} ${f1(cx)} ${f1(ty)}`);
      stream.setAttribute('stroke-width', (0.9 * c.p.k).toFixed(2));
      stream.setAttribute('opacity', c.level < 1 ? '0.9' : '0');
      if (c.level < 1) {
        c.level = Math.min(1, c.level + dt * 0.4);
        drawCup(c);
        pourTimer -= dt;
        if (pourTimer <= 0) { pourTimer = 1.3; play('pour', c.p); }
        if (c.level >= 1) { toast('Full to the brim!', 1.6); play('clink', c.p); }
      }
      pouring = c;
    } else if (pouring) stopPour();
  }
  // Steam from full cups.
  if (!still) for (const c of cups) {
    if (c.level > 0.5 && Math.random() < dt * 1.5) emit('steam', c.p.x, c.p.y - 6 * c.p.k, 1, { vy: -20, spread: 6, scale: c.p.k / 4 });
  }
}

const closeup = {
  id: 'buffet',
  rect: () => {
    const a = wallPoint(W, -112, 132, 26), b = wallPoint(W, 112, 70, 52);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  },
  pad: 0.03,
};

export const tableApi = { cups, kettle: () => kettle, closeup };
