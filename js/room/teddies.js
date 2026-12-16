// Teddy bears in their Christmas best, sitting in a green velvet wingback
// chair beside the bookcase: a Santa bear, an elf bear, a reindeer bear and,
// on the arm, a little one in a Christmas sweater and nightcap. Now and then
// one tilts its head or slumps a little. Tap one and it waves.

import { g, f1, rr, pick } from '../core/util.js';
import { wallPoint, at } from '../core/pano.js';
import { onFrame, time, still, reducedMotion } from '../core/loop.js';
import { hit } from '../core/input.js';
import { nearView } from '../core/camera.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { addGlow } from '../core/lighting.js';
import { part } from './room.js';

const SPOT = { wall: 'C', u: -175, depth: 46 };
let chair, bears = [];

const CHAIR = `
  <defs>
    <linearGradient id="tdVelvet" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#143424"/><stop offset=".38" stop-color="#2f6a46"/><stop offset=".62" stop-color="#25583a"/><stop offset="1" stop-color="#0f2a1c"/></linearGradient>
    <linearGradient id="tdSeat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8456"/><stop offset="1" stop-color="#245236"/></linearGradient>
    <radialGradient id="tdBack" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#3a7a50"/><stop offset="1" stop-color="#1a4028"/></radialGradient>
    <pattern id="tdKnit" width="6" height="8" patternUnits="userSpaceOnUse"><rect width="6" height="8" fill="#c1272d"/><rect y="4" width="6" height="4" fill="#f4ecdc"/><path d="M0 4l1.5 1.4l1.5 -1.4l1.5 1.4l1.5 -1.4" stroke="#c1272d" stroke-width=".7" fill="none"/></pattern>
  </defs>
  <ellipse cx="0" cy="1" rx="48" ry="6.5" fill="url(#shadow)"/>
  <path d="M-30 -1v-12h4v12zM26 -1v-12h4v12z" fill="#3a2214"/>
  <path d="M-35 0c-1.6 -3 -1 -6 0 -8c-1 -2 -1 -4 .4 -6h3.2c1.4 2 1.4 4 .4 6c1 2 1.6 5 0 8zM31 0c-1.6 -3 -1 -6 0 -8c-1 -2 -1 -4 .4 -6h3.2c1.4 2 1.4 4 .4 6c1 2 1.6 5 0 8z" fill="#5a3420"/>
  <path d="M-30 -38V-90C-30 -106 30 -106 30 -90V-38Z" fill="url(#tdBack)"/>
  <path d="M-30 -38V-90C-30 -106 30 -106 30 -90V-38Z" fill="none" stroke="#0f2a1c" stroke-width=".8"/>
  <g fill="#123020">${[-86, -73, -60, -48].map((y, r) => [-16, 0, 16].map(x => `<circle cx="${x + (r % 2 ? 8 : 0)}" cy="${y}" r="1.1"/>`).join('')).join('')}</g>
  <path d="M-16 -86l8 13M0 -86l8 13M16 -86l-8 13M-8 -73l8 13M8 -73l-8 13M-16 -60l8 12M16 -60l-8 12" stroke="#1d4630" stroke-width=".6" opacity=".8"/>
  <path d="M-30 -94C-43 -92 -46 -72 -41 -56L-36 -45H-30Z" fill="url(#tdVelvet)"/><path d="M30 -94C43 -92 46 -72 41 -56L36 -45H30Z" fill="url(#tdVelvet)"/>
  <path d="M-30 -94C-43 -92 -46 -72 -41 -56L-36 -45" fill="none" stroke="#5a9a6a" stroke-width=".8" opacity=".7"/><path d="M30 -94C43 -92 46 -72 41 -56L36 -45" fill="none" stroke="#0f2a1c" stroke-width=".8"/>
  <g class="pillow" transform="rotate(-14 -18 -52)"><rect x="-28" y="-62" width="20" height="18" rx="4" fill="url(#plaid)"/><rect x="-28" y="-62" width="20" height="18" rx="4" fill="none" stroke="#5a1418" stroke-width=".8"/></g>
  <path d="M-38 -31V-14H38V-31Z" fill="url(#tdVelvet)"/>
  <path d="M-38 -31H38" stroke="#5a9a6a" stroke-width="1.2"/><path d="M-38 -14H38" stroke="#0f2a1c" stroke-width="1.4"/>
  <path d="M-34 -39H34L38 -31H-38Z" fill="url(#tdSeat)"/>`;
const ARMS = `
  <path d="M-46 -60C-48 -66 -36 -68 -34 -61V-31H-44Z" fill="url(#tdVelvet)"/>
  <circle cx="-40" cy="-61" r="5.6" fill="#2f6a46"/><path d="M-40 -61m-3.4 0a3.4 3.4 0 1 1 3.4 3.4a2 2 0 1 1 -1.4 -3.4" fill="none" stroke="#173a28" stroke-width=".7"/>
  <path d="M46 -60C48 -66 36 -68 34 -61V-31H44Z" fill="url(#tdVelvet)"/>
  <circle cx="40" cy="-61" r="5.6" fill="#25583a"/><path d="M40 -61m3.4 0a3.4 3.4 0 1 0 -3.4 3.4a2 2 0 1 0 1.4 -3.4" fill="none" stroke="#173a28" stroke-width=".7"/>
  <path d="M33 -66C38 -70 46 -68 48 -63L49 -22L44 -18L39 -21L34 -18L32 -40Z" fill="url(#tdKnit)"/>
  <path d="M33 -66C38 -70 46 -68 48 -63" fill="none" stroke="#7a1018" stroke-width=".7"/>
  <path d="M34 -18v3M36.5 -19v3M39 -21v3M41.5 -19.5v3M44 -18v3M46.5 -20v3M49 -22v3" stroke="#f4ecdc" stroke-width=".8"/>`;

// A sitting teddy, drawn in cm, its seat at the origin.
function bearArt(o) {
  const { fur, light, dark } = o;
  const legs = o.striped
    ? `<g><ellipse cx="-5.5" cy="-2.4" rx="4.6" ry="3.4" fill="#f4ecdc"/><path d="M-9 -3.4h7M-9.6 -1.4h8" stroke="#c1272d" stroke-width="1.1"/></g><g><ellipse cx="5.5" cy="-2.4" rx="4.6" ry="3.4" fill="#f4ecdc"/><path d="M2 -3.4h7M1.6 -1.4h8" stroke="#c1272d" stroke-width="1.1"/></g>`
    : `<ellipse cx="-5.5" cy="-2.4" rx="4.6" ry="3.4" fill="${fur}"/><ellipse cx="5.5" cy="-2.4" rx="4.6" ry="3.4" fill="${fur}"/>`;
  const paws = `<ellipse cx="-6.4" cy="-2" rx="2.3" ry="2" fill="${light}"/><ellipse cx="6.4" cy="-2" rx="2.3" ry="2" fill="${light}"/>
    <path d="M-7.4 -3.2h.1M-6.4 -3.6h.1M-5.4 -3.2h.1M5.4 -3.2h.1M6.4 -3.6h.1M7.4 -3.2h.1" stroke="${dark}" stroke-width=".8" stroke-linecap="round"/>`;
  const sleeve = o.sleeve || fur;
  let body = `<ellipse cx="0" cy="-10" rx="8.6" ry="9.6" fill="${fur}"/><ellipse cx="0" cy="-9" rx="5" ry="6" fill="${light}"/>
    <path d="M-5 -14c1 -1 2 -1 3 0M2 -6c1 -1 2 -1 3 0M-6 -6c1 -1 2 -1 3 0" stroke="${dark}" stroke-width=".4" fill="none" opacity=".6"/>`;
  if (o.outfit === 'santa') body += `<path d="M-8.6 -16C-9.6 -6 -8.4 -1 -7 0H7C8.4 -1 9.6 -6 8.6 -16C6 -19.4 -6 -19.4 -8.6 -16Z" fill="#c1272d"/>
    <rect x="-7.6" y="-2.4" width="15.2" height="2.6" rx="1.2" fill="#fbf8f2"/><rect x="-1.2" y="-18" width="2.4" height="16" fill="#fbf8f2"/>
    <rect x="-8.8" y="-9.6" width="17.6" height="2.4" fill="#1a1a1e"/><rect x="-1.8" y="-10" width="3.6" height="3.2" rx=".4" fill="none" stroke="#e0b040" stroke-width=".8"/>`;
  if (o.outfit === 'elf') body += `<path d="M-8.6 -16C-9.6 -6 -8.4 -1 -7 0H7C8.4 -1 9.6 -6 8.6 -16C6 -19.4 -6 -19.4 -8.6 -16Z" fill="#2f7a46"/>
    <path d="M-8 -17l2.6 3l2.6 -3l2.8 3l2.8 -3l2.6 3l2.6 -3" fill="#c1272d" stroke="#c1272d" stroke-width="1.2"/>
    <rect x="-8.8" y="-6" width="17.6" height="2" fill="#5a3418"/><rect x="-1.4" y="-6.4" width="2.8" height="2.8" fill="#e0b040"/>`;
  if (o.outfit === 'sweater') body += `<path d="M-8.6 -16C-9.6 -6 -8.4 -1 -7 0H7C8.4 -1 9.6 -6 8.6 -16C6 -19.4 -6 -19.4 -8.6 -16Z" fill="#f4ecdc"/>
    <path d="M-7.4 -2.4h14.8" stroke="#c1272d" stroke-width="2"/><path d="M-7.4 -1.6h14.8" stroke="#f4ecdc" stroke-width=".5" stroke-dasharray=".8 .8"/>
    <g stroke="#c1272d" stroke-width="1" stroke-linecap="round" transform="translate(0 -9.6)"><path d="M0 -3.6V3.6M-3.1 -1.8L3.1 1.8M-3.1 1.8L3.1 -1.8"/><circle r=".9" fill="#c1272d"/></g>`;
  if (o.outfit === 'reindeer') body += `<path d="M-6 -17.6C-3 -15.6 3 -15.6 6 -17.6L6.4 -15.4C3 -13.2 -3 -13.2 -6.4 -15.4Z" fill="#c1272d"/>
    <path d="M3 -15.6L5 -6.8L7.6 -7.4L5.6 -15.8Z" fill="#c1272d"/><path d="M5 -7l.4 1.4M6.2 -7.2l.4 1.4M7.4 -7.4l.4 1.4" stroke="#f4ecdc" stroke-width=".5"/>`;
  const armL = `<ellipse cx="-8.4" cy="-10.6" rx="2.9" ry="5.6" fill="${sleeve}" transform="rotate(22 -8.4 -10.6)"/>${o.cuffs ? '<ellipse cx="-10.6" cy="-6.2" rx="2.4" ry="1.2" fill="#fbf8f2"/>' : ''}<circle cx="-10.8" cy="-5.6" r="2" fill="${light}"/>`;
  const armR = `<g class="armR"><ellipse cx="8.4" cy="-10.6" rx="2.9" ry="5.6" fill="${sleeve}" transform="rotate(-22 8.4 -10.6)"/>${o.cuffs ? '<ellipse cx="10.6" cy="-6.2" rx="2.4" ry="1.2" fill="#fbf8f2"/>' : ''}<circle cx="10.8" cy="-5.6" r="2" fill="${light}"/></g>`;
  const nose = o.outfit === 'reindeer' ? '<circle cx="0" cy="-21.4" r="1.7" fill="#e0262e"/><circle class="glowNose" cx="-.5" cy="-21.9" r=".6" fill="#ff9a9a"/>' : `<ellipse cx="0" cy="-21.6" rx="1.4" ry="1" fill="${dark}"/>`;
  let hat = '';
  if (o.outfit === 'santa') hat = `<g class="hat"><path d="M-7.6 -27.6C-6 -35 2 -38 8 -35C10 -34 11.4 -31 11.6 -28C9.6 -30 8 -31.4 5 -31.6C3 -29 -2 -27.6 -7.6 -27.6Z" fill="#c1272d"/>
    <rect x="-8.4" y="-29" width="16.8" height="3.2" rx="1.6" fill="#fbf8f2"/><circle cx="11.6" cy="-27.6" r="2" fill="#fbf8f2"/></g>`;
  if (o.outfit === 'elf') hat = `<g class="hat"><path d="M-7.4 -28C-4 -34 2 -40 9 -42C6 -38 6 -33 7.4 -28Z" fill="#2f7a46"/><rect x="-8" y="-29.4" width="16" height="2.6" rx="1.2" fill="#c1272d"/>
    <circle cx="9.2" cy="-42.4" r="1.6" fill="url(#brass)"/></g>`;
  if (o.outfit === 'reindeer') hat = `<g class="hat" stroke="#6b4226" stroke-width="1.3" stroke-linecap="round" fill="none"><path d="M-7.4 -28.4C-8 -26 8 -26 7.4 -28.4" stroke="#8a1a1e"/>
    <path d="M-5 -29C-6 -33 -8 -35 -9 -38M-6.6 -33L-10 -33.6M-7.6 -35.6L-6 -38.6M5 -29C6 -33 8 -35 9 -38M6.6 -33L10 -33.6M7.6 -35.6L6 -38.6"/></g>`;
  if (o.outfit === 'sweater') hat = `<g class="hat"><path d="M-7.4 -27.6C-6 -34 4 -36 10 -32C8 -31 7 -30 7.4 -27.6Z" fill="#2f5fa8"/><rect x="-8" y="-29" width="16" height="2.6" rx="1.2" fill="#f4ecdc"/><circle cx="10.4" cy="-31.6" r="1.8" fill="#f4ecdc"/></g>`;
  return `<ellipse cx="0" cy=".6" rx="10" ry="1.6" fill="#000" opacity=".18"/>
    <g class="body">${legs}${paws}${armL}${body}${armR}
      <g class="head">
        <circle cx="-6.2" cy="-28.4" r="3.3" fill="${fur}"/><circle cx="6.2" cy="-28.4" r="3.3" fill="${fur}"/>
        <circle cx="-6.2" cy="-28.4" r="1.7" fill="${light}"/><circle cx="6.2" cy="-28.4" r="1.7" fill="${light}"/>
        <circle cx="0" cy="-23" r="7.8" fill="${fur}"/>
        <path d="M-5 -27c1 -1 2 -1.2 3 -.6M2 -27.6c1 -.4 2 -.2 3 .6M-6.4 -21c.6 -1 1.4 -1.4 2 -1.2" stroke="${dark}" stroke-width=".4" fill="none" opacity=".55"/>
        <ellipse cx="0" cy="-20.4" rx="3.7" ry="2.9" fill="${light}"/>${nose}
        <path d="M0 -20.6v1.4M-1.4 -18.6q1.4 1 2.8 0" stroke="${dark}" stroke-width=".45" fill="none"/>
        <circle cx="-2.7" cy="-24.6" r=".95" fill="#1a1210"/><circle cx="2.7" cy="-24.6" r=".95" fill="#1a1210"/>
        <circle cx="-3" cy="-24.9" r=".3" fill="#fff"/><circle cx="2.4" cy="-24.9" r=".3" fill="#fff"/>
        ${hat}
      </g>
    </g>`;
}

const BEARS = [
  { name: 'Santa bear', x: -15, y: -35, s: 1.05, fur: '#c48a4a', light: '#ecc890', dark: '#6a4220', outfit: 'santa', sleeve: '#c1272d', cuffs: true, sound: 'sleigh' },
  { name: 'Elf bear', x: 3, y: -35.5, s: 0.95, fur: '#e6cfa2', light: '#f8ecd2', dark: '#7a5a34', outfit: 'elf', sleeve: '#2f7a46', striped: true, sound: 'jingle' },
  { name: 'Reindeer bear', x: 20, y: -35, s: 1, fur: '#8a5a34', light: '#c89a6a', dark: '#3a2010', outfit: 'reindeer', sound: 'squeaky' },
  { name: 'Little bear in a Christmas sweater', x: -40, y: -64.5, s: 0.62, fur: '#c48a4a', light: '#ecc890', dark: '#6a4220', outfit: 'sweater', sleeve: '#f4ecdc', sound: 'giggle' },
];

export function init() {
  const w = wallPoint(SPOT.wall, SPOT.u, 0, SPOT.depth);
  const p = at(w.x, Math.hypot(SPOT.u, 300 - SPOT.depth));
  const root = part('mid', p.x);
  chair = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  chair.innerHTML = CHAIR;
  const seated = g(chair);
  chair.insertAdjacentHTML('beforeend', ARMS);
  for (const b of BEARS) {
    const parent = b.outfit === 'sweater' ? chair : seated;   // the little one sits up on the arm
    const node = g(parent, { transform: `translate(${b.x} ${b.y}) scale(${b.s})` });
    node.innerHTML = bearArt(b);
    const q = s => node.querySelector(s);
    const bear = { ...b, node, body: q('.body'), head: q('.head'), arm: q('.armR'), hat: q('.hat'),
      at: { x: p.x + b.x * p.k, y: p.y + (b.y - 22 * b.s) * p.k }, tilt: 0, tiltTo: 0, slump: 0, slumpTo: 0, wave: -10, glow: -10 };
    hit(node, { label: `${b.name}: give it a hug`, size: 14, tap: () => hug(bear) });
    if (b.outfit === 'reindeer') addGlow({ x: bear.at.x, y: bear.at.y + 1.5 * p.k, r: 26, color: '#ff4040', power: () => Math.max(0, 1 - (time.t - bear.glow) / 1.6) * 0.9 });
    bears.push(bear);
  }
  onFrame(update, 45);
}

function hug(b) {
  b.wave = time.t;
  play(b.sound, b.at, { gain: 0.6 });
  play('squeaky', b.at, { gain: 0.5, delay: 0.15 });
  emit('heart', b.at.x, b.at.y - 10, 4, { spread: 35 });
  if (b.outfit === 'reindeer') b.glow = time.t;
}

let next = 3;
function update(t, dt) {
  if (still || !nearView(chair ? bears[0].at.x : 2425, 250)) return;
  next -= dt;
  if (next <= 0 && !reducedMotion) {
    next = rr(3, 7);
    const b = pick(bears);
    if (Math.random() < 0.65) b.tiltTo = b.tiltTo ? 0 : pick([-12, 10, -8, 14]);
    else b.slumpTo = b.slumpTo ? 0 : pick([-6, 5]);
  }
  // Attributes are written only when they change, so still bears cost nothing.
  const set = (b, node, key, value) => { if (b[key] !== value) { b[key] = value; node.setAttribute('transform', value); } };
  for (const b of bears) {
    b.tilt += (b.tiltTo - b.tilt) * Math.min(1, dt * 3);
    b.slump += (b.slumpTo - b.slump) * Math.min(1, dt * 2);
    const e = t - b.wave;
    const waving = e < 1.8;
    set(b, b.head, '_head', `rotate(${f1(b.tilt + (waving ? Math.sin(e * 6) * 6 : 0))} 0 -17)`);
    set(b, b.body, '_body', `rotate(${f1(b.slump)} 0 0)${waving ? ` translate(0 ${f1(-Math.abs(Math.sin(e * 7)) * 1.2 * Math.max(0, 1 - e))})` : ''}`);
    set(b, b.arm, '_arm', waving ? `rotate(${f1(-120 + Math.sin(e * 14) * 22)} 7 -15)` : '');
    if (b.hat && b.outfit !== 'reindeer') set(b, b.hat, '_hat', waving ? `rotate(${f1(Math.sin(e * 14) * 5)} 0 -28)` : '');
  }
}

export const teddiesApi = { bears, hug };
