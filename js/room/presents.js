// Presents under the tree. A tap shakes one (it rattles); another opens it:
// the bow undoes, the lid flies off, confetti, and a surprise. When every
// present is open, Santa wraps them all up again.

import { g, f1 } from '../core/util.js';
import { at } from '../core/pano.js';
import { onFrame, tween, after, still, time } from '../core/loop.js';
import { hit, setLabel } from '../core/input.js';
import { store, save } from '../core/store.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast } from '../core/ui.js';
import { ease } from '../core/util.js';
import { part } from './room.js';
import { nearView } from '../core/camera.js';
import { BOW } from './decor.js';
import { treeApi } from './tree.js';

const SURPRISES = ['jack', 'puppy', 'globe', 'teddy', 'top', 'confetti'];
const NAMES = { jack: 'a jack-in-the-box', puppy: 'a puppy', globe: 'a snow globe', teddy: 'a teddy bear', top: 'a spinning top', confetti: 'a burst of confetti' };

// x (panorama), d (distance), w, h, depth in cm, paper, ribbon, pattern
// Set out in front of the tree, clear of its lowest branches.
const BOXES = [
  { x: 616, d: 314, w: 36, h: 26, dep: 32, paper: '#c1272d', ribbon: '#f1cf6a', pat: 'dots' },
  { x: 692, d: 292, w: 48, h: 32, dep: 38, paper: '#2f7a46', ribbon: '#d42a33', pat: 'stripes' },
  { x: 786, d: 288, w: 44, h: 24, dep: 36, paper: '#2f5fa8', ribbon: '#e8edf5', pat: 'stars' },
  { x: 868, d: 296, w: 34, h: 38, dep: 30, paper: '#e0b040', ribbon: '#c1272d', pat: 'plain' },
  { x: 742, d: 316, w: 30, h: 22, dep: 26, paper: '#f4efe4', ribbon: '#c1272d', pat: 'stripes' },
  { x: 914, d: 312, w: 32, h: 26, dep: 28, paper: '#8a3aa8', ribbon: '#f1cf6a', pat: 'dots' },
];
const presents = [];

function defs(root) {
  root.insertAdjacentHTML('beforeend', `<defs>
    <pattern id="pat-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.1" fill="#fff" opacity=".75"/></pattern>
    <pattern id="pat-stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="2.2" height="6" fill="#fff" opacity=".6"/></pattern>
    <pattern id="pat-stars" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M4 1.4l.8 1.8 2 .2-1.5 1.3.5 2-1.8-1.1-1.8 1.1.5-2L1.2 3.4l2-.2z" fill="#f4f6fb" opacity=".85"/></pattern>
  </defs>`);
}

export function init() {
  const root = part('back', 750);
  defs(root);
  // Back row first so the front row overlaps it.
  const order = BOXES.map((b, i) => [b, i]).sort((a, b) => b[0].d - a[0].d);
  for (const [b, i] of order) presents[i] = build(root, b, i);
  for (const i of store.presents) if (presents[i]) open(presents[i], true);
  onFrame(update, 35);
}

function build(root, b, i) {
  const p = at(b.x, b.d);
  const node = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  const { w, h, dep } = b;
  const td = dep * 0.38;  // how much of the top we see
  const box = g(node);
  box.innerHTML = `
    <ellipse cx="0" cy="1" rx="${w * 0.7}" ry="5" fill="url(#shadow)"/>
    <rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="${b.paper}"/>
    ${b.pat !== 'plain' ? `<rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="url(#pat-${b.pat})"/>` : ''}
    <rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="#000" opacity=".12"/>
    <rect x="-2.5" y="${-h}" width="5" height="${h}" fill="${b.ribbon}"/>
    <rect x="-2.5" y="${-h}" width="1.3" height="${h}" fill="#fff" opacity=".3"/>`;
  const inside = g(node);  // tissue paper and the surprise, shown when open
  inside.setAttribute('opacity', '0');
  inside.innerHTML = `<path d="M${-w / 2 + 2} ${-h}l4 -6l4 5l4 -7l4 6l4 -5l4 6l4 -6l4 5V${-h}Z" fill="#fde8ef" transform="translate(0 0)"/>
    <path d="M${-w / 2 + 6} ${-h}l3 -5l5 4l4 -6l3 6" fill="#fff" opacity=".8"/>`;
  const lid = g(node);
  lid.innerHTML = `
    <path d="M${-w / 2 - 1.5} ${-h + 4}V${-h}L${-w / 2 + td * 0.6} ${-h - td}H${w / 2 - td * 0.6}L${w / 2 + 1.5} ${-h}V${-h + 4}Z" fill="${b.paper}"/>
    ${b.pat !== 'plain' ? `<path d="M${-w / 2 - 1.5} ${-h + 4}V${-h}L${-w / 2 + td * 0.6} ${-h - td}H${w / 2 - td * 0.6}L${w / 2 + 1.5} ${-h}V${-h + 4}Z" fill="url(#pat-${b.pat})"/>` : ''}
    <path d="M${-w / 2 + td * 0.6} ${-h - td}H${w / 2 - td * 0.6}L${w / 2 + 1.5} ${-h}H${-w / 2 - 1.5}Z" fill="#fff" opacity=".18"/>
    <rect x="${-w / 2 - 1.5}" y="${-h}" width="${w + 3}" height="4" fill="#000" opacity=".12"/>
    <path d="M-2.5 ${-h + 4}V${-h}L-1.6 ${-h - td}H1.6L2.5 ${-h}V${-h + 4}Z" fill="${b.ribbon}"/>
    <path d="M${-w / 2 + td * 0.3} ${-h - td / 2 - 1}H${w / 2 - td * 0.3}V${-h - td / 2 + 1.6}H${-w / 2 + td * 0.3}Z" fill="${b.ribbon}"/>`;
  const bow = g(lid, { transform: `translate(0 ${-h - td / 2})` });
  bow.innerHTML = `<g transform="scale(${(w / 40).toFixed(2)})">${BOW(0.75).replace(/#d42a33/g, b.ribbon).replace(/#a51c24/g, b.ribbon).replace(/#9e1b22/g, b.ribbon)}</g>`;
  const item = { b, i, p, node, box, lid, bow, inside, state: 'wrapped', shake: 0, kind: null, thing: null, t0: 0 };
  hit(node, {
    label: 'A wrapped present',
    size: 30,
    closeup: treeApi.closeup,
    tap: () => tapPresent(item),
  });
  return item;
}

function tapPresent(item) {
  const x = item.p.x, y = item.p.y - item.b.h * item.p.k;
  if (item.state === 'wrapped') {
    item.state = 'shaken';
    item.shake = 1;
    play('rattle', { x, y });
    toast('Something inside! Tap again to open it.', 2.2);
  } else if (item.state === 'shaken') {
    open(item);
  } else if (item.state === 'open') {
    poke(item);
  }
}

function open(item, quiet = false) {
  const { b, p } = item;
  item.state = 'open';
  item.kind = SURPRISES[(item.i + (store.presentRound || 0)) % SURPRISES.length];
  setLabel(item.node, `An open present: ${NAMES[item.kind]}`);
  item.inside.setAttribute('opacity', '1');
  const x = p.x, y = p.y - b.h * p.k;
  if (quiet) {
    item.lid.setAttribute('transform', `translate(${b.w * 0.9} ${b.h - 2}) rotate(14)`);
    item.bow.setAttribute('opacity', '0');
    makeThing(item, true);
    return;
  }
  play('rip', { x, y });
  tween(0.3, q => item.bow.setAttribute('transform', `translate(0 ${-b.h - b.dep * 0.19}) scale(${(1 - q).toFixed(3)})`), { done: () => item.bow.setAttribute('opacity', '0') });
  after(0.25, () => {
    play('pop', { x, y });
    const side = b.x < 750 ? -1 : 1;
    tween(0.8, q => {
      const up = Math.sin(q * Math.PI) * 26;
      item.lid.setAttribute('transform', `translate(${(side * b.w * 0.9 * q).toFixed(1)} ${(-up + (b.h - 2) * q).toFixed(1)}) rotate(${(side * 374 * q).toFixed(1)})`);
    }, { ease: ease.out });
    emit('confetti', x, y - 10, item.kind === 'confetti' ? 90 : 36, { vy: -260, spread: 200 });
    play('tada', { x, y, delay: 0.15 });
    after(0.35, () => makeThing(item, false));
  });
  if (!store.presents.includes(item.i)) store.presents.push(item.i);
  save();
  if (store.presents.length >= presents.length) {
    after(8, rewrapAll);
  }
}

// What each surprise looks like, drawn in the box's cm coordinates.
function makeThing(item, settled) {
  const { b } = item;
  const top = -b.h;
  const th = g(item.inside);
  item.thing = th;
  item.t0 = time.t;
  item.anim = 0;
  const x = item.p.x, y = item.p.y - b.h * item.p.k;
  switch (item.kind) {
    case 'jack':
      th.innerHTML = `<path class="spring" d="M0 0l-4 -3l8 -3l-8 -3l8 -3l-8 -3l8 -3l-4 -2" stroke="#c9ccd4" stroke-width="1.2" fill="none"/>
        <g class="head"><circle cy="-26" r="7" fill="#f6d2b0"/><circle cx="-2.4" cy="-27" r="1" fill="#222"/><circle cx="2.4" cy="-27" r="1" fill="#222"/>
        <circle cy="-24.6" r="1.6" fill="#e5383b"/><path d="M-3 -22.4q3 2 6 0" stroke="#a51c24" stroke-width=".8" fill="none"/>
        <path d="M-7 -30l7 -12l7 12z" fill="#2f6fb0"/><circle cy="-42.5" r="1.8" fill="#f1cf6a"/><path d="M-8 -20q8 5 16 0l-1 3q-7 3 -14 0z" fill="#f1cf6a"/></g>`;
      th.setAttribute('transform', `translate(0 ${top})`);
      if (!settled) play('boing', { x, y });
      item.anim = 1;
      break;
    case 'puppy':
      th.innerHTML = `<g class="pup"><ellipse cy="-6" rx="9" ry="7.5" fill="#d9a066"/><ellipse cy="-2.5" rx="5" ry="3.6" fill="#f3d7b0"/>
        <circle cx="-3.2" cy="-8" r="1.3" fill="#222"/><circle cx="3.2" cy="-8" r="1.3" fill="#222"/><ellipse cy="-4" rx="1.6" ry="1.1" fill="#222"/>
        <path d="M-1.4 -1.4q1.4 2.2 2.8 0" stroke="#a5584a" stroke-width=".7" fill="#e86a7a"/>
        <path class="ear" d="M-8 -11c-4 0 -5 6 -3 10c2 0 3 -4 3 -10z" fill="#8a5a34"/><path class="ear" d="M8 -11c4 0 5 6 3 10c-2 0 -3 -4 -3 -10z" fill="#8a5a34"/>
        <path d="M-9 0h18" stroke="#c1272d" stroke-width="1.6"/><circle cy="1" r="1.2" fill="#f1cf6a"/></g>`;
      th.setAttribute('transform', `translate(0 ${top + 2})`);
      if (!settled) play('yip', { x, y, delay: 0.3 });
      item.anim = 1;
      break;
    case 'globe':
      th.innerHTML = `<g class="globe"><path d="M-8 0h16l-2 -5h-12z" fill="#6b4226"/><circle cy="-13" r="10" fill="#bfe0ff" opacity=".55"/>
        <path d="M-6 -6l3 -6l3 6zM1 -6l2.5 -5l2.5 5z" fill="#2f6a3c"/><path d="M-9 -6h18" stroke="#fff" stroke-width="2"/>
        <g class="flakes" fill="#fff">${Array.from({ length: 10 }, (_, i) => `<circle r=".6" data-i="${i}"/>`).join('')}</g>
        <circle cx="-3" cy="-17" r="3" fill="#fff" opacity=".35"/></g>`;
      th.setAttribute('transform', `translate(0 ${top})`);
      item.anim = 1;
      break;
    case 'teddy':
      th.innerHTML = `<g class="bear"><ellipse cy="-6" rx="8" ry="8" fill="#a8743f"/><circle cy="-17" r="7" fill="#b07a44"/>
        <circle cx="-5.5" cy="-22.5" r="2.6" fill="#a8743f"/><circle cx="5.5" cy="-22.5" r="2.6" fill="#a8743f"/>
        <ellipse cy="-15" rx="3" ry="2.3" fill="#e6c28f"/><circle cy="-15.8" r=".9" fill="#2a1a10"/>
        <circle cx="-2.5" cy="-18.5" r=".9" fill="#2a1a10"/><circle cx="2.5" cy="-18.5" r=".9" fill="#2a1a10"/>
        <path d="M-6 -11q6 4 12 0l-1 2q-5 3 -10 0z" fill="#c1272d"/>
        <path class="arm" d="M7 -8c3 -2 5 -6 4 -9c-2 0 -4 3 -6 6z" fill="#a8743f"/></g>`;
      th.setAttribute('transform', `translate(0 ${top + 3})`);
      break;
    case 'top':
      th.innerHTML = `<g class="top"><path d="M0 0L-7 -7C-8 -9 -6 -12 0 -12C6 -12 8 -9 7 -7Z" fill="#e63946"/>
        <path d="M-7.4 -8h14.8" stroke="#f1cf6a" stroke-width="1.6"/><path d="M-4 -11.4C-2 -9 2 -9 4 -11.4" stroke="#2f6fb0" stroke-width="1.4" fill="none"/>
        <rect x="-.8" y="-16" width="1.6" height="4" fill="#6b4226"/></g>`;
      item.topX = 0;
      item.anim = settled ? 0 : 1;
      th.setAttribute('transform', settled ? `translate(${b.w * 0.7} 0) rotate(80)` : `translate(0 ${top})`);
      break;
    default:
      th.innerHTML = '';
  }
}

function poke(item) {
  const x = item.p.x, y = item.p.y - item.b.h * item.p.k;
  item.t0 = time.t;
  item.anim = 1;
  switch (item.kind) {
    case 'jack': play('boing', { x, y }); break;
    case 'puppy': play('yip', { x, y }); emit('heart', x, y - 20, 4, { spread: 30 }); break;
    case 'globe': play('sparkle', { x, y }); break;
    case 'teddy': play('giggle', { x, y }); emit('heart', x, y - 30, 2, { spread: 20 }); break;
    case 'top': play('throw', { x, y }); item.topX = item.topX || 0; break;
    default: emit('confetti', x, y - 10, 40, { vy: -240, spread: 160 }); play('tada', { x, y });
  }
}

function update(t, dt) {
  if (!nearView(750, 300)) return;
  const now = time.t;
  for (const item of presents) {
    if (!item) continue;
    if (item.shake > 0) {
      item.shake = Math.max(0, item.shake - dt * 1.6);
      const a = Math.sin(t * 40) * 6 * item.shake;
      item.box.parentNode.setAttribute('transform', `translate(${f1(item.p.x)} ${f1(item.p.y)}) scale(${item.p.k.toFixed(4)}) rotate(${a.toFixed(2)})`);
    }
    if (item.state !== 'open' || !item.thing || still) continue;
    const e = now - item.t0;
    const th = item.thing;
    switch (item.kind) {
      case 'jack': {
        const bounce = item.anim ? Math.exp(-e * 2.2) * Math.sin(e * 14) : 0;
        const ext = 1 + bounce * 0.35;
        th.querySelector('.spring').setAttribute('transform', `scale(1 ${ext.toFixed(3)})`);
        th.querySelector('.head').setAttribute('transform', `translate(0 ${((ext - 1) * -20).toFixed(2)}) rotate(${(Math.sin(t * 2) * 6 + bounce * 12).toFixed(2)} 0 -20)`);
        break;
      }
      case 'puppy': {
        const wag = Math.sin(t * (item.anim && e < 2 ? 14 : 3));
        th.querySelector('.pup').setAttribute('transform', `translate(0 ${(item.anim && e < 1.5 ? -Math.abs(Math.sin(e * 8)) * 3 : Math.sin(t * 1.5) * 0.8).toFixed(2)}) rotate(${(wag * 4).toFixed(2)})`);
        break;
      }
      case 'globe': {
        const swirl = item.anim ? Math.max(0.15, Math.exp(-e * 0.4)) : 0.15;
        th.querySelectorAll('.flakes circle').forEach((c, i) => {
          const a = t * (0.6 + swirl * 3) + i * 1.9;
          const r = 3 + (i % 4) * 1.4;
          c.setAttribute('cx', (Math.cos(a) * r).toFixed(2));
          c.setAttribute('cy', (-13 + Math.sin(a * 1.3) * r * 0.8 + (1 - swirl) * 3).toFixed(2));
        });
        th.querySelector('.globe').setAttribute('transform', `rotate(${(item.anim && e < 0.6 ? Math.sin(e * 30) * 8 : 0).toFixed(2)} 0 -6)`);
        break;
      }
      case 'teddy': {
        const wave = item.anim && e < 2 ? Math.sin(e * 10) * 30 : Math.sin(t * 0.8) * 4;
        th.querySelector('.arm').setAttribute('transform', `rotate(${wave.toFixed(1)} 6 -8)`);
        break;
      }
      case 'top': {
        if (!item.anim) break;
        // Hops out, spins along the floor, slows, wobbles and falls over.
        const b = item.b;
        if (e < 0.5) {
          const q = e / 0.5;
          th.setAttribute('transform', `translate(${(b.w * 0.7 * q).toFixed(1)} ${(-b.h * (1 - q) - Math.sin(q * Math.PI) * 18).toFixed(1)})`);
        } else if (e < 8) {
          const q = (e - 0.5) / 7.5;
          item.topX = b.w * 0.7 + Math.sin(e * 0.9) * 22 * (1 - q * 0.5);
          const wob = q > 0.7 ? Math.sin(e * 9) * (q - 0.7) * 50 : Math.sin(e * 30) * 1.5;
          th.setAttribute('transform', `translate(${item.topX.toFixed(1)} 0) rotate(${wob.toFixed(1)}) scale(${(Math.cos(e * 40) * 0.12 + 0.94).toFixed(3)} 1)`);
        } else if (e < 8.4) {
          th.setAttribute('transform', `translate(${item.topX.toFixed(1)} 0) rotate(${(80 * (e - 8) / 0.4).toFixed(1)})`);
        } else {
          item.anim = 0;
          th.setAttribute('transform', `translate(${item.topX.toFixed(1)} 0) rotate(80)`);
        }
        break;
      }
    }
  }
}

function rewrapAll() {
  if (store.presents.length < presents.length) return;
  store.presentRound = ((store.presentRound || 0) + 1) % 60;
  store.presents = [];
  save();
  toast('Santa wrapped them all up again!', 3);
  play('jingle');
  presents.forEach((item, n) => after(n * 0.25, () => {
    const x = item.p.x, y = item.p.y - item.b.h * item.p.k;
    emit('sparkle', x, y, 10, { spread: 90 });
    item.thing?.remove();
    item.thing = null;
    item.inside.setAttribute('opacity', '0');
    item.lid.removeAttribute('transform');
    item.bow.setAttribute('opacity', '1');
    item.bow.setAttribute('transform', `translate(0 ${-item.b.h - item.b.dep * 0.19})`);
    item.state = 'wrapped';
    setLabel(item.node, 'A wrapped present');
  }));
}

export const presentsApi = { presents, rewrapAll, open: i => { tapPresent(presents[i]); tapPresent(presents[i]); } };
