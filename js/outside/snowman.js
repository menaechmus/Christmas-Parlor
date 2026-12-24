// The two snowmen in the yard. The first stands by the bridge path, seen
// through window R; the little one faces him across the snow at the foot of
// the hill. Each blinks, tips his hat, waves and looks about, and shuffles
// to a new spot when nobody is looking. Every so often they play together:
// a snowball fight, a wave, a chat, or one's head falls off and rolls over
// to the other, who scoops it up and lobs it back on. Outside, tap one (or
// "Dress the snowman") to open its wardrobe: size, hat, scarf, nose, arms,
// buttons, pipe and earmuffs.
//
// Interactions are timelines read off the room clock every frame (not
// promises), so the driver's step() plays them through exactly.

import { g, el, f1, rr, pick, lerp, clamp, ease, chance, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, tween, time, still, reducedMotion, after } from '../core/loop.js';
import { hit } from '../core/input.js';
import { roomCam, yardCam } from '../core/camera.js';
import { store, save } from '../core/store.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { openCloseup, choiceRow, toggleRow, button, tabs } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { yardAction } from './outside.js';
import { wrapNear } from '../core/pano.js';

export const SNOWMAN = { x: 1104, y: 650 };   // the first snowman's spot (it moves)

const DEFS = [
  { key: 'snowman', x: 1104, y: 650, spots: [1094, 1104, 1116], faces: 1, label: 'The snowman', title: "The snowman's wardrobe", id: 'snowman' },
  { key: 'snowman2', x: 1288, y: 672, spots: [1276, 1288, 1300], faces: -1, label: 'The little snowman', title: "The little snowman's wardrobe", id: 'snowman2' },
];

const HATS = {
  top: '<rect x="-11" y="-3" width="22" height="3" rx="1" fill="#16161a"/><rect x="-7.6" y="-21" width="15.2" height="18.4" fill="#1e1e24"/><rect x="-7.6" y="-7.6" width="15.2" height="3" fill="#c1272d"/><path d="M-6 -20h3" stroke="#3a3a44" stroke-width="1"/>',
  beanie: '<path d="M-11 -1C-11 -14 11 -14 11 -1Z" fill="#c1272d"/><rect x="-11.6" y="-3" width="23.2" height="4" rx="2" fill="#f4efe2"/><path d="M-6 -10l2 6M0 -12v7M6 -10l-2 6" stroke="#a51c26" stroke-width="1"/><circle cy="-13.6" r="3.2" fill="#f4efe2"/>',
  santa: '<path d="M-11 -1C-9 -12 2 -18 9 -14C12 -12 14 -6 15 -2C12 -6 10 -9 6 -10C3 -7 -4 -4 -11 -1Z" fill="#d42a33"/><rect x="-12" y="-3" width="22" height="4.6" rx="2.2" fill="#fbf8f2"/><circle cx="15" cy="-1" r="3" fill="#fbf8f2"/>',
  bucket: '<path d="M-10 0L-8 -15H8L10 0Z" fill="#9aa4b2"/><path d="M-10 0L-8 -15H8L10 0Z" fill="url(#tin)"/><path d="M-9.4 -4h18.8M-8.6 -10h17.2" stroke="#7a8492" stroke-width=".8"/><path d="M-10 -1c-3 -6 -3 -12 0 -15" stroke="#5a6472" stroke-width=".7" fill="none"/>',
  none: '',
};
const SCARVES = { red: ['#c1272d', '#8a1a1e'], green: ['#2f7a46', '#1f5a32'], blue: ['#2f5fa8', '#1f3f78'], striped: ['#c1272d', '#f4efe2'], none: null };
const NOSES = {
  carrot: '<path d="M0 -1.6L13 1L0 1.8Z" fill="#f2851a"/><path d="M4 -.8v1.8M8 0v1.2" stroke="#c4600a" stroke-width=".5"/>',
  pinecone: '<ellipse cx="3" cy="0" rx="3.6" ry="2.4" fill="#6b4226"/><path d="M1 -1.6l1 3M3 -2l1 4M5 -1.6l1 3" stroke="#3e2414" stroke-width=".5"/>',
  button: '<circle cx="1.6" cy="0" r="2" fill="#c1272d"/><circle cx="1.2" cy="-.4" r=".4" fill="#fff" opacity=".6"/>',
};

export const men = [];
const balls = [];
let ballLayer, together = null, nextTogether = rr(16, 30), hits = { volley: 0, heads: 0 };

export function init() {
  const layer = S.world.snowman;
  layer.insertAdjacentHTML('beforeend', `<defs><linearGradient id="tin" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
    <radialGradient id="snowBall" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e6edf8"/><stop offset="1" stop-color="#b6c4dc"/></radialGradient></defs>`);
  for (const def of DEFS) {
    const m = {
      ...def, node: g(layer), parts: {}, last: {},
      nextBlink: rr(2, 5), nextAct: rr(8, 16), act: null, actT: 0, nextShuffle: rr(35, 70),
      head: { x: 0, y: 0, a: 0 }, hat: { off: false, x: 0, y: -128, a: 0 }, hatBusy: false,
      ov: {}, wobbleT: -9, squintT: -9,
    };
    m.closeup = wardrobe(m);
    build(m);
    hit(m.node, { label: `${def.label}: dress ${def.faces > 0 ? 'him' : 'him'} up`, size: 60, tap: () => { if (S.mode === 'outside') openCloseup(m.closeup); else wave(m); } });
    men.push(m);
  }
  ballLayer = g(S.world.play);
  yardAction('dress', () => {
    // The one nearer the middle of the view.
    const m = men.reduce((a, b) => (Math.abs(b.x - yardCam.cx) < Math.abs(a.x - yardCam.cx) ? b : a));
    openCloseup(m.closeup);
  });
  onFrame(update, 40);
}

const size = m => store[m.key].size;
const other = m => men.find(o => o !== m);

function build(m) {
  m.node.innerHTML = figure(store[m.key]);
  const q = s => m.node.querySelector(s);
  m.parts = { head: q('.head'), headRoot: q('.headRoot'), hat: q('.hat'), hatRoot: q('.hatRoot'), hatLook: q('.hatLook'), eyes: q('.eyes'), armL: q('.armL'), armR: q('.armR') };
  m.last = {};
  draw(m, time.t);
}

// A snowman in outfit o (feet at 0,0). `still`: with the hat in place, for
// the wardrobe's pictures (in the yard, draw() places it as it moves).
function figure(o, still = false) {
  const scarf = o.scarf in SCARVES ? SCARVES[o.scarf] : SCARVES.red;   // ('none' is null: no scarf)
  return `
    <ellipse cx="0" cy="2" rx="42" ry="8" fill="#9aa8c8" opacity=".55"/>
    <g class="armL">${arm(o.arms, -1)}</g>
    <circle cx="0" cy="-30" r="31" fill="url(#snowBall)"/>
    <circle cx="0" cy="-78" r="23" fill="url(#snowBall)"/>
    <g class="armR">${arm(o.arms, 1)}</g>
    ${o.buttons === 'coal' ? '<g fill="#1e1e22"><circle cx="0" cy="-88" r="2.2"/><circle cx="0" cy="-78" r="2.2"/><circle cx="0" cy="-68" r="2.2"/><circle cx="0" cy="-42" r="2.4"/><circle cx="0" cy="-30" r="2.4"/></g>' : ''}
    ${o.buttons === 'buttons' ? '<g><circle cx="0" cy="-88" r="2.4" fill="#2f5fa8"/><circle cx="0" cy="-78" r="2.4" fill="#e0b040"/><circle cx="0" cy="-68" r="2.4" fill="#c1272d"/></g>' : ''}
    <g class="headRoot"><g class="head">
      <circle cx="0" cy="-115" r="17" fill="url(#snowBall)"/>
      <g class="eyes"><circle cx="-6" cy="-120" r="2.4" fill="#1e1e22"/><circle cx="6" cy="-120" r="2.4" fill="#1e1e22"/></g>
      <g transform="translate(1 -113)">${NOSES[o.nose] ?? NOSES.carrot}</g>
      <g fill="#1e1e22"><circle cx="-7" cy="-108" r="1.3"/><circle cx="-3.6" cy="-106" r="1.3"/><circle cx="0" cy="-105.4" r="1.3"/><circle cx="3.6" cy="-106" r="1.3"/><circle cx="7" cy="-108" r="1.3"/></g>
      ${o.extras.includes('pipe') ? '<path d="M5 -106l10 3" stroke="#6b4226" stroke-width="1.6"/><path d="M14 -105h4v-5h-4z" fill="#5a3418"/>' : ''}
      ${o.extras.includes('earmuffs') ? '<path d="M-16 -122C-12 -138 12 -138 16 -122" fill="none" stroke="#3a3a44" stroke-width="2"/><circle cx="-16" cy="-117" r="5" fill="#d42a33"/><circle cx="16" cy="-117" r="5" fill="#d42a33"/>' : ''}
    </g></g>
    ${scarf ? `<g class="scarf"><path d="M-17 -101C-8 -96 8 -96 17 -101L17 -95C8 -90 -8 -90 -17 -95Z" fill="${scarf[0]}"/>
      <path d="M6 -96L10 -76L16 -78L12 -96Z" fill="${scarf[0]}"/>${o.scarf === 'striped' ? `<path d="M-12 -98v5M-4 -97v5M4 -97v5M12 -98v5M7 -88h7M8 -82h7" stroke="${scarf[1]}" stroke-width="2.4"/>` : `<path d="M8 -80h7" stroke="${scarf[1]}" stroke-width="1.4"/>`}</g>` : ''}
    <g class="hatRoot"><g class="hatLook"><g class="hat"${still ? ' transform="translate(0 -128)"' : ''}>${HATS[o.hat] ?? HATS.top}</g></g></g>`;
}

function arm(kind, side) {
  const s = side;
  const base = `<path d="M${18 * s} -84L${42 * s} -102M${34 * s} -97L${40 * s} -110M${36 * s} -99L${46 * s} -98" stroke="#5a3a22" stroke-width="2.6" stroke-linecap="round"/>`;
  if (kind === 'none') return '';
  if (kind === 'broom' && s > 0) return `<path d="M18 -84L40 -96" stroke="#5a3a22" stroke-width="2.6" stroke-linecap="round"/><path d="M38 -130L44 -40" stroke="#8a5a30" stroke-width="2.4"/><path d="M40 -46L36 -26L54 -26L48 -46Z" fill="#d9b06a"/><path d="M40 -40L37 -27M44 -40L44 -27M47 -41L51 -27" stroke="#a87a3a" stroke-width=".8"/>`;
  if (kind === 'mittens') return base + `<ellipse cx="${43 * s}" cy="-103" rx="5" ry="4" fill="#c1272d"/><ellipse cx="${46 * s}" cy="-107" rx="1.8" ry="2.4" fill="#c1272d"/>`;
  return base;
}

// --- where things are ------------------------------------------------------------------------
// Local (the snowman's own units, +x towards the other one) and world.
const toWorld = (m, lx, ly) => ({ x: m.x + lx * size(m) * m.faces, y: m.y + ly * size(m) });
const toLocal = (m, wx, wy) => ({ x: (wx - m.x) / (size(m) * m.faces), y: (wy - m.y) / size(m) });

function hand(m) {
  // The front (throwing) arm's hand, after its swing about the shoulder.
  const a = ((m.ov.armR ?? 0) * Math.PI) / 180, vx = 26, vy = -20;
  return toWorld(m, 18 + vx * Math.cos(a) - vy * Math.sin(a), -84 + vx * Math.sin(a) + vy * Math.cos(a));
}

export function snowmanBox(m = men[0]) {
  const sz = size(m);
  return { x: m.x - 34 * sz, y: m.y - 150 * sz, w: 68 * sz, h: 152 * sz, sz };
}

// Which part of snowman m is at a world point: 'hat', 'head', 'body' or null
// (the balls he is made of, and a little over).
export function partAt(m, px, py) {
  const { x, y } = toLocal(m, px, py), over = 3;
  if (!m.hat.off && store[m.key].hat !== 'none' && Math.abs(x) < 14 + over && y > -152 - over && y < -127) return 'hat';
  if (Math.hypot(x - m.head.x, y + 115 - m.head.y) < 17 + over) return 'head';
  return Math.hypot(x, y + 78) < 23 + over || (Math.hypot(x, y + 30) < 31 + over && y < 4) ? 'body' : null;
}

// The snowman at a world point, nearer one first.
export const snowmanAt = (px, py) => [...men].sort((a, b) => b.y - a.y).find(m => partAt(m, px, py)) ?? null;

// --- drawing -----------------------------------------------------------------------------------
function setT(m, key, node, value) {
  if (m.last[key] === value) return;
  m.last[key] = value;
  node.setAttribute('transform', value);
}

function draw(m, t) {
  if (!m.parts.head) return;
  const sz = size(m);
  // The idle act, unless an interaction is steering.
  const e = t - m.actT;
  let armA = 0, hatY = 0, hatA = 0, look = 0;
  if (m.act === 'wave') { armA = -Math.sin(Math.min(1, e / 0.3) * Math.PI / 2) * 40 + Math.sin(e * 10) * 12; if (e > 2.2) m.act = null; }
  else if (m.act === 'tip') { const s = Math.sin(Math.min(1, e / 1.4) * Math.PI); hatY = -s * 10; hatA = -s * 18; if (e > 1.4) m.act = null; }
  else if (m.act === 'look') { look = Math.sin(e * 2) * 8; if (e > 3) m.act = null; }
  armA = m.ov.armR ?? armA;
  look = m.ov.look ?? look;
  const we = t - m.wobbleT;
  const lean = (m.ov.lean ?? 0) + (we < 0.7 ? Math.sin(we * 22) * 5 * (1 - we / 0.7) : 0);
  setT(m, 'man', m.node, `translate(${f1(m.x)} ${f1(m.y)}) scale(${(sz * m.faces).toFixed(3)} ${sz.toFixed(3)})${lean ? ` rotate(${f1(lean)})` : ''}`);
  setT(m, 'armR', m.parts.armR, `rotate(${f1(armA)} 18 -84)`);
  setT(m, 'armL', m.parts.armL, `rotate(${f1(m.ov.armL ?? 0)} -18 -84)`);
  const headT = `rotate(${f1(look)} 0 -100)`;
  const rootT = `translate(${f1(m.head.x)} ${f1(m.head.y)}) rotate(${f1(m.head.a)} 0 -115)`;
  setT(m, 'head', m.parts.head, headT);
  setT(m, 'headRoot', m.parts.headRoot, rootT);
  if (!m.hat.off) {
    setT(m, 'hatRoot', m.parts.hatRoot, rootT);
    setT(m, 'hatLook', m.parts.hatLook, headT);
    setT(m, 'hat', m.parts.hat, `translate(0 ${f1(-128 + hatY)}) rotate(${f1(hatA)})`);
  } else {
    setT(m, 'hatRoot', m.parts.hatRoot, '');
    setT(m, 'hatLook', m.parts.hatLook, '');
    setT(m, 'hat', m.parts.hat, `translate(${f1(m.hat.x)} ${f1(m.hat.y)}) rotate(${f1(m.hat.a)})`);
  }
  const shut = t < m.nextBlink + 0.15 && t > m.nextBlink;
  const squint = t - m.squintT < 0.45;
  setT(m, 'eyes', m.parts.eyes, shut || squint ? 'translate(0 -120) scale(1 .15) translate(0 120)' : '');
}

// --- each one's own life ------------------------------------------------------------------------
function wave(m) { m.act = 'wave'; m.actT = time.t; }

function seen(m) {
  if (S.mode === 'outside') return true;
  if (m.key !== 'snowman') return false;
  // Window R looks out at the first one; is it on screen?
  const x = wrapNear(1064, roomCam.cx);
  return Math.abs(x - roomCam.cx) < roomCam.w / 2 + 100;
}

function busy(m) { return together && (together.a === m || together.b === m); }

function update(t, dt) {
  if (still) { for (const m of men) draw(m, 3); return; }
  for (const m of men) {
    if (t > m.nextBlink + 0.15) m.nextBlink = t + rr(3, 6);
    if (t > m.nextAct && !m.act && !busy(m) && !reducedMotion) { m.act = pick(['wave', 'tip', 'look']); m.actT = t; m.nextAct = t + rr(10, 22); }
    // Shuffle to a new spot while nobody is watching.
    m.nextShuffle -= dt;
    if (m.nextShuffle <= 0 && !seen(m) && !busy(m) && !m.hat.off) {
      m.nextShuffle = rr(35, 70);
      m.x = pick(m.spots.filter(x => x !== m.x));
      if (m.key === 'snowman') SNOWMAN.x = m.x;
    }
  }
  // Playing together.
  if (together) {
    if (together.step(t) === false) { for (const m of men) m.ov = {}; together = null; nextTogether = rr(25, 50); }
  } else {
    nextTogether -= dt;
    if (nextTogether <= 0) {
      const dressing = S.focus && men.some(m => m.closeup === S.focus);
      if (dressing || reducedMotion || men.some(m => m.hat.off || m.hatBusy || m.fling)) nextTogether = 6;
      else { const r = Math.random(); r < 0.45 ? volley() : r < 0.7 ? headOff() : r < 0.85 ? waveTogether() : chat(); }
    }
  }
  for (const m of men) {
    if (m.owes && !busy(m)) { const { until, release } = m.owes; m.owes = null; if (t < until) throwAtYou(m, release); }
    if (m.fling) flingStep(m, t);
  }
  updateBalls(t);
  for (const m of men) draw(m, t);
}

// --- hats ------------------------------------------------------------------------------------------
// Off it flies (to local side `dir`) and lands in the snow; back it hops
// after `back` seconds, or when hatBack() is called.
function knockHat(m, dir, back = 3) {
  if (m.hat.off || m.hatBusy || store[m.key].hat === 'none') return false;
  m.hat.off = true; m.hatBusy = true;
  const from = { x: m.head.x, y: -128 + m.head.y };
  play('pop', toWorld(m, 0, -128));
  tween(0.8, q => {
    m.hat.x = from.x + dir * 50 * q;
    m.hat.y = from.y - Math.sin(q * Math.PI) * 50 + q * (2 - from.y);
    m.hat.a = dir * 300 * q;
  }, { done: () => { m.hatBusy = false; if (back != null) after(back, () => hatBack(m)); } });
  return true;
}

function hatBack(m) {
  if (!m.hat.off || m.hatBusy) return;
  m.hatBusy = true;
  const from = { ...m.hat };
  tween(0.7, q => {
    m.hat.x = lerp(from.x, 0, q);
    m.hat.y = lerp(from.y, -128, q) - Math.sin(q * Math.PI) * 40;
    m.hat.a = from.a * (1 - q);
  }, { done: () => { m.hat.off = false; m.hatBusy = false; play('boing', toWorld(m, 0, -128)); } });
}

// A hit from the player's snowball: the hat flies off, a head-shot now and
// then knocks the whole head off, otherwise a wobble.
export function hitSnowman(px, py, m = snowmanAt(px, py) || men[0]) {
  const local = toLocal(m, px, py);
  if (local.y < -128 && !m.hat.off && store[m.key].hat !== 'none') {
    knockHat(m, px < m.x ? m.faces : -m.faces);
    return 'hat';
  }
  if (local.y < -98 && !together && !m.fling && !m.hat.off && chance(1 / 3)) {
    headOff(m);
    return 'head';
  }
  m.wobbleT = time.t;
  m.squintT = time.t;
  return 'body';
}

// A lump of the player's snow, stuck where it hit: it goes with him (and with
// his head, if that is where it is) until it drops off.
export function stickSnow(m, px, py) {
  const { x, y } = toLocal(m, px, py), onHead = Math.hypot(x, y + 115) < 20;
  const host = onHead ? m.parts.head : m.node;
  if (!host) return;
  const lump = g(host, { class: 'stuck-snow', transform: `translate(${f1(x)} ${f1(y)}) scale(${onHead ? 0.6 : 0.8})` }, `
    <path d="M-9 1C-11 -5 -5 -9 0 -8C7 -10 11 -4 9 1C11 6 5 9 0 8C-6 10 -10 6 -9 1Z" fill="#a9b8d6" transform="translate(.8 1.6)"/>
    <path d="M-9 1C-11 -5 -5 -9 0 -8C7 -10 11 -4 9 1C11 6 5 9 0 8C-6 10 -10 6 -9 1Z" fill="#fdfeff"/>
    <path d="M-5 3q4 3 9 0" stroke="#c6d2e8" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <circle cx="-12" cy="-4" r="1.6" fill="#fdfeff" stroke="#a9b8d6" stroke-width=".5"/><circle cx="12" cy="4" r="1.8" fill="#fdfeff" stroke="#a9b8d6" stroke-width=".5"/>`);
  tween(9, q => setAttr(lump, 'opacity', (1 - Math.max(0, q - 0.75) * 4).toFixed(2)), { done: () => lump.remove() });
  const lumps = m.node.querySelectorAll('.stuck-snow');
  if (lumps.length > 6) lumps[0].remove();
}

// --- throwing ------------------------------------------------------------------------------------------
const THROW = { release: 0.45, end: 0.95 };   // seconds into the throw that the ball leaves his hand, and that he is done
// How he stands e seconds into a throw: wind up, fling, follow through.
function windUp(m, e) {
  m.ov.armR = e < 0.35 ? -75 * ease.out(e / 0.35) : e < 0.5 ? lerp(-75, 40, (e - 0.35) / 0.15) : e < THROW.end ? 40 * (1 - (e - 0.5) / 0.45) : undefined;
  m.ov.lean = e < 0.35 ? -3 * (e / 0.35) : e < 0.6 ? lerp(-3, 4, (e - 0.35) / 0.25) : e < THROW.end ? 4 * (1 - (e - 0.6) / 0.35) : undefined;
}

// Throws one back at the player: a moment to shake off the snow, then the
// wind-up; release(hand) as the ball leaves his hand, a world point. Busy
// with the other one, he owes you one, and throws it as soon as he is free
// (within OWES seconds). (Moving things kept still: he just waves.)
const OWES = 12;
export function throwAtYou(m, release) {
  if (m.fling) return;
  if (busy(m)) m.owes = { until: time.t + OWES, release };
  else if (reducedMotion) wave(m);
  else m.fling = { t0: time.t + 0.5, release };
}

function flingStep(m, t) {
  const e = t - m.fling.t0;
  if (e < 0) return;
  windUp(m, e);
  if (e >= THROW.release && m.fling.release) { const go = m.fling.release; m.fling.release = null; go(hand(m)); }
  if (e >= THROW.end) { m.ov = {}; m.fling = null; }
}

// --- playing together ---------------------------------------------------------------------------------
// A snowball fight: two to four throws back and forth.
export function volley(n = 2 + Math.floor(Math.random() * 3), first = pick(men)) {
  if (together) return false;
  let thrower = first, throwT = time.t + 0.2, left = n, released = false;
  const [a, b] = men;
  together = {
    kind: 'volley', a, b,
    step(t) {
      if (left > 0 && t >= throwT) {
        const e = t - throwT, T = thrower;
        windUp(T, e);
        if (!released && e >= THROW.release) {
          released = true;
          throwBall(T, other(T), chance(0.33) ? 'hat' : 'body');
        }
        if (e >= THROW.end) {
          T.ov = {};
          left--;
          released = false;
          thrower = other(T);
          throwT = t + 0.8 + Math.random() * 0.5;
        }
      }
      return left > 0 || balls.length > 0;
    },
  };
  return true;
}

function throwBall(from, to, aim) {
  const h = hand(from);
  const target = aim === 'hat' && !to.hat.off && store[to.key].hat !== 'none' ? toWorld(to, 0, -136) : toWorld(to, rr(-6, 6), -78 + rr(-8, 8));
  const node = el('circle', { r: 5.6, fill: '#fbfdff', stroke: '#8f9dc2', 'stroke-width': 1.2 }, ballLayer);
  play('throw', h, { gain: 0.6 });
  balls.push({ node, x0: h.x, y0: h.y, x1: target.x, y1: target.y, t0: time.t, dur: 0.7, arc: 55, onHit: () => {
    play('thud', target, { gain: 0.6 });
    emit('puff', target.x, target.y, 10, { space: 'world', spread: 50, vy: -40 });
    hits.volley++;
    if (aim === 'hat' && knockHat(to, -1, 2.4)) return;
    to.wobbleT = time.t;
    to.squintT = time.t;
  } });
}

function updateBalls(t) {
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i];
    const q = Math.min(1, (t - b.t0) / b.dur);
    b.node.setAttribute('cx', f1(lerp(b.x0, b.x1, q)));
    b.node.setAttribute('cy', f1(lerp(b.y0, b.y1, q) - Math.sin(q * Math.PI) * b.arc));
    if (q >= 1) { b.node.remove(); balls.splice(i, 1); b.onHit(); }
  }
}

// One's head falls off and rolls over to the other, who scoops it up and
// lobs it back on.
export function headOff(a = pick(men)) {
  if (together) return false;
  const b = other(a), t0 = time.t;
  const szA = size(a), szB = size(b);
  const dirW = Math.sign(b.x - a.x) || 1;
  hits.heads++;
  // Where the fall ends (local, offsets from the head's place) and where the roll stops.
  const fall = { x: 30, y: 98 };
  const fallW = toWorld(a, fall.x, -115 + fall.y);
  const stopW = { x: b.x - dirW * (31 * szB + 17 * szA + 4), y: b.y - 17 * szA };
  const stopL = toLocal(a, stopW.x, stopW.y);
  const stop = { x: stopL.x, y: stopL.y + 115 };
  const rollA = 100 + ((Math.abs(stopW.x - fallW.x) / (17 * szA)) * 180) / Math.PI;
  let landed = false, thudded = false, tossed = false;
  together = {
    kind: 'head', a, b,
    step(t) {
      const e = t - t0;
      if (e < 0.5) { a.ov.lean = Math.sin(e * 30) * 3; return true; }
      a.ov.lean = 0;
      if (e < 1.1) {
        const q = (e - 0.5) / 0.6;
        if (!a.hat.off && store[a.key].hat !== 'none' && !a.hatBusy) knockHat(a, -1, null);
        a.head.x = fall.x * q;
        a.head.y = fall.y * q * q - 14 * Math.sin(Math.PI * q);
        a.head.a = 100 * q;
        return true;
      }
      if (!thudded) {
        thudded = true;
        play('thud', fallW, { gain: 0.8 });
        emit('puff', fallW.x, fallW.y + 15 * szA, 12, { space: 'world', spread: 50, vy: -40 });
        a.squintT = t;
      }
      if (e < 2.7) {
        const q = ease.out((e - 1.1) / 1.6);
        a.head.x = lerp(fall.x, stop.x, q);
        a.head.y = lerp(fall.y, stop.y, q);
        a.head.a = lerp(100, rollA, q);
        return true;
      }
      if (e < 3.2) {
        // The friend looks down and reaches.
        const q = ease.inOut((e - 2.7) / 0.5);
        b.ov.look = 14 * q; b.ov.armR = 62 * q; b.ov.lean = 6 * q;
        return true;
      }
      if (e < 4.1) {
        const q = (e - 3.2) / 0.9;
        if (!tossed) { tossed = true; play('swoosh', stopW, { gain: 0.5 }); }
        b.ov.armR = lerp(62, -50, ease.out(Math.min(1, q * 2)));
        b.ov.lean = lerp(6, -2, Math.min(1, q * 2));
        b.ov.look = 14 * (1 - q);
        a.head.x = lerp(stop.x, 0, q);
        a.head.y = lerp(stop.y, 0, q) - Math.sin(Math.PI * q) * 70;
        const end = Math.ceil(rollA / 360) * 360 + 360;
        a.head.a = lerp(rollA, end, q);
        return true;
      }
      if (!landed) {
        landed = true;
        a.head.x = a.head.y = a.head.a = 0;
        a.wobbleT = t;
        a.nextBlink = t;
        play('boing', toWorld(a, 0, -115));
        emit('flake', toWorld(a, 0, -115).x, toWorld(a, 0, -115).y, 8, { space: 'world', spread: 40 });
      }
      if (e < 4.6) {
        const q = (e - 4.1) / 0.5;
        b.ov.armR = -50 * (1 - q); b.ov.lean = -2 * (1 - q);
        return true;
      }
      if (a.hat.off && !a.hatBusy) hatBack(a);
      return e < 5.6;
    },
  };
  return true;
}

function waveTogether() {
  const [a, b] = men;
  const t0 = time.t;
  wave(a);
  together = { kind: 'wave', a, b, step(t) { if (t - t0 > 0.6 && b.act !== 'wave' && t - t0 < 1) wave(b); return t - t0 < 3; } };
}

function chat() {
  const [a, b] = men;
  const t0 = time.t;
  together = {
    kind: 'chat', a, b,
    step(t) {
      const e = t - t0;
      const k = Math.min(1, e / 0.4) * Math.min(1, Math.max(0, (3.6 - e) / 0.4));
      a.ov.look = 9 * k + Math.sin(e * 7) * 3 * k;
      b.ov.look = 9 * k + Math.sin(e * 7 + 2) * 3 * k;
      a.ov.lean = Math.sin(e * 6) * 2 * k;
      b.ov.lean = Math.sin(e * 6 + 1.5) * 2 * k;
      return e < 3.6;
    },
  };
}

// --- wardrobes ------------------------------------------------------------------------------------
// Each choice is a picture: a little snowman wearing it, cropped to the part
// it dresses.
const VIEWS = { hat: '-26 -156 52 50', face: '-23 -137 46 42', scarf: '-30 -136 60 64', arms: '-58 -134 116 104', body: '-28 -106 56 54' };
const BARE = { hat: 'none', scarf: 'none', nose: 'carrot', arms: 'none', buttons: 'none', extras: [] };
const look = (view, change) => `<svg viewBox="${VIEWS[view]}" aria-hidden="true" focusable="false">${figure({ ...BARE, ...change }, true)}</svg>`;
const OPTIONS = {
  hat: [['top', 'Top hat'], ['beanie', 'Beanie'], ['santa', 'Santa hat'], ['bucket', 'Bucket'], ['none', 'None']],
  scarf: [['red', 'Red'], ['green', 'Green'], ['blue', 'Blue'], ['striped', 'Striped'], ['none', 'None']],
  nose: [['carrot', 'Carrot'], ['pinecone', 'Pine cone'], ['button', 'Button']],
  arms: [['sticks', 'Sticks'], ['mittens', 'Mittens'], ['broom', 'Broom'], ['none', 'None']],
  buttons: [['coal', 'Coal'], ['buttons', 'Buttons'], ['none', 'None']],
};
const VIEW_OF = { hat: 'hat', scarf: 'scarf', nose: 'face', arms: 'arms', buttons: 'body' };

function wardrobe(m) {
  return {
    id: m.id,
    title: m.title,
    rect: () => { const b = snowmanBox(m); return { x: b.x - 30, y: b.y - 10, w: b.w + 60, h: b.h + 16 }; },
    pad: 0.04,
    panel(box) {
      const o = store[m.key];
      const at = () => toWorld(m, 0, -80);
      const set = (key, id) => { o[key] = id; save(); build(m); play('place', at()); emit('flake', m.x, m.y - 80 * size(m), 8, { space: 'world', spread: 60 }); };
      const row = (pane, key, title = '') => choiceRow(pane, title, OPTIONS[key].map(([id, label]) => ({ id, label, icon: look(VIEW_OF[key], { [key]: id }) })), o[key], id => set(key, id));
      tabs(box, [
        { id: 'hat', label: 'Hat', icon: look('hat', { hat: 'top' }), build: p => row(p, 'hat') },
        { id: 'scarf', label: 'Scarf', icon: look('scarf', { scarf: 'striped' }), build: p => row(p, 'scarf') },
        { id: 'face', label: 'Face', icon: look('face', {}), build: p => {
          row(p, 'nose', 'Nose');
          toggleRow(p, 'Extras', [['pipe', 'Pipe'], ['earmuffs', 'Earmuffs']].map(([id, label]) => ({ id, label, icon: look('face', { extras: [id] }), on: o.extras.includes(id) })), id => {
            const list = o.extras, i = list.indexOf(id);
            if (i >= 0) list.splice(i, 1); else list.push(id);
            save(); build(m); play('place', at());
            return list.includes(id);
          });
        } },
        { id: 'arms', label: 'Arms', icon: look('arms', { arms: 'mittens' }), build: p => row(p, 'arms') },
        { id: 'body', label: 'Body', icon: look('body', { buttons: 'coal' }), build: p => {
          row(p, 'buttons', 'Buttons');
          const tools = document.createElement('div');
          tools.className = 'tools';
          p.appendChild(tools);
          button(tools, 'Smaller', () => { o.size = Math.max(0.7, Math.round((o.size - 0.1) * 100) / 100); save(); play('crunch', at()); }, '', ICON.smaller);
          button(tools, 'Bigger', () => { o.size = Math.min(1.35, Math.round((o.size + 0.1) * 100) / 100); save(); play('crunch', at()); }, '', ICON.bigger);
        } },
      ]);
    },
  };
}

export const snowmanApi = {
  get closeup() { return men[0].closeup; },
  build: (m = men[0]) => build(m),
  hitSnowman, snowmanBox, snowmanAt, partAt, throwAtYou, men, volley, headOff, chat, waveTogether, balls,
  headOffOf: i => headOff(men[i]),
  get together() { return together; },
  hits,
};
