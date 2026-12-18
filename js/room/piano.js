// A little parlour piano between the front door and the cuckoo clock, under
// the calendar, with a velvet bench and a poinsettia on its lid. Go to it (tap it) and play: tap the keys or slide
// along them, or use the computer keys A W S E D F T G Y H U J K; or choose a
// carol and it plays itself, the keys going down, the notes lighting up on
// the sheet music in the panel and on the piano's music stand.

import { el, g, f1 } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wallMatrix, wallRect, flatTop, R as WALL_R, F, EYE } from '../core/pano.js';
import { onFrame, time, tween } from '../core/loop.js';
import { hit, onKey } from '../core/input.js';
import { playNote, play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { music, playSong, stopSong, songBeat } from '../core/music.js';
import { CAROLS, freq } from '../core/carols.js';
import { store, save } from '../core/store.js';
import { openCloseup, choiceRow, button, toast, tabs } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { part } from './room.js';
import { poinsettia } from './decor.js';
import { sheetSvg, lightNote, LINE_HEIGHT } from './sheet.js';

const W = 'B', U = 118;               // on wall B, between the door and the cuckoo clock
const HW = 52;                        // half its width
const TOP_H = 86, UP_D = 30;          // the lid's height; the upper front's depth
const KEY_H = 71.5, KEY_D0 = 30, KEY_D1 = 46, BLACK_D1 = 40, BLACK_H = 72.9;
const KB = 44;                        // the keyboard runs from -KB to KB
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const keys = [];                      // { name, f, black, node, top, front, dUp, dDown, poly, down }
let root, keyLayer, standSheet, panelSheet, P, place;
const standState = {}, panelState = {};
let shownSong = -1, dragKey = null, songKey = null, lastIdx = -2;

export function init() {
  P = wallPoint(W, U, KEY_H, KEY_D1);
  place = { x: P.x, y: P.y };
  root = part('mid', P.x);
  root.insertAdjacentHTML('beforeend', `<defs>
    <linearGradient id="pianoWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a1810"/><stop offset=".35" stop-color="#6e2e1c"/><stop offset=".6" stop-color="#5a2416"/><stop offset="1" stop-color="#2e120c"/></linearGradient>
    <linearGradient id="pianoTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1e12"/><stop offset="1" stop-color="#7a3a24"/></linearGradient>
    <linearGradient id="velvet2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c22a36"/><stop offset="1" stop-color="#7a0f1a"/></linearGradient>
  </defs>`);
  drawBody();
  keyLayer = g(root);
  drawKeys();
  drawStand();
  drawBench();
  hit(root.querySelector('.pianoBody'), { label: 'The piano: go and play it', size: 60, tap: () => openCloseup(closeup) });
  hit(keyLayer, {
    label: 'Piano keys: tap or slide to play',
    size: 10,
    closeup,
    tap: pt => { const k = keyAt(pt); if (k) strike(k); else openCloseup(closeup); },
    drag: {
      start: pt => { const k = keyAt(pt); if (!k) return false; dragKey = k; strike(k); return true; },
      move: pt => { const k = keyAt(pt); if (k && k !== dragKey) { if (dragKey && dragKey !== songKey) press(dragKey, false); dragKey = k; strike(k); } },
      end: () => { if (dragKey && dragKey !== songKey) press(dragKey, false); dragKey = null; },
    },
  });
  // The computer's keys, while at the piano: a row of white and black notes.
  const KEYMAP = { a: 'C4', w: 'C#4', s: 'D4', e: 'D#4', d: 'E4', f: 'F4', t: 'F#4', g: 'G4', y: 'G#4', h: 'A4', u: 'A#4', j: 'B4', k: 'C5', o: 'C#5', l: 'D5', p: 'D#5', ';': 'E5' };
  onKey(e => {
    if (S.focus !== closeup || e.repeat || e.ctrlKey || e.metaKey) return false;
    const name = KEYMAP[e.key.toLowerCase()];
    const k = name && keys.find(x => x.name === name);
    if (!k) return false;
    strike(k);
    return true;
  });
  onFrame(update, 44);
}

const wp = (x, h, d) => wallPoint(W, U + x, h, d);
// The point (x, h) on a front drawn flat with wallMatrix(W, U, h0, d), so
// edges that meet such a front land exactly on it.
function flatAt(h0, d) {
  const r = WALL_R - d, a = Math.atan(U / r), c = Math.cos(a), sn = Math.sin(a);
  const o = wallPoint(W, U, h0, d);
  const A = F * c * c / r, B = (h0 - EYE) * F * sn * c * c / (r * r), D = F * c / r;
  return (x, h) => ({ x: o.x + A * x, y: o.y + B * x + D * (h0 - h) });
}
const pts = list => list.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L');

// --- the case, lid and legs ---------------------------------------------------------------------
function drawBody() {
  const body = g(root, { class: 'pianoBody' });
  // A soft shadow on the floor.
  body.insertAdjacentHTML('beforeend', `<path d="M${pts([wp(-HW - 2, 0, 0), wp(HW + 2, 0, 0), wp(HW + 4, 0, 50), wp(-HW - 4, 0, 50)])}Z" fill="#000" opacity=".2"/>`);
  drawSide(body);
  // The lid: its front edge meets the upper front exactly (pano.flatTop).
  const lid = flatTop(W, U, TOP_H, UP_D, U - HW, U + HW, U - HW - 1, U + HW + 1);
  el('path', { d: lid.d, fill: 'url(#pianoTop)' }, body);
  // The lower front panel, set back under the keyboard, and the front legs.
  g(body, { transform: wallMatrix(W, U, 66, 40) }, `
    <rect x="-${HW}" y="0" width="${HW * 2}" height="66" fill="url(#pianoWood)"/>
    <rect x="-38" y="8" width="76" height="40" rx="2" fill="none" stroke="#8a4a30" stroke-width=".8"/>
    <rect x="-36" y="10" width="72" height="36" rx="2" fill="none" stroke="#2a0e08" stroke-width=".6"/>
    <path d="M-10 26q10 -8 20 0q-10 8 -20 0z" fill="none" stroke="#c9a050" stroke-width=".7"/>
    <rect x="-${HW}" y="60" width="${HW * 2}" height="6" fill="#2a0e08"/>`);
  g(body, { transform: wallMatrix(W, U, 7, 44) }, `
    <path d="M-9 0h4.6l-.6 -3h-3.4zM4.4 0h4.6l-.6 -3h-3.4z" fill="url(#brass)"/>
    <path d="M-9.5 0.2h5.6M3.9 0.2h5.6" stroke="#6e4c14" stroke-width=".4"/>`);
  g(body, { transform: wallMatrix(W, U, 66, 47) }, `
    ${[-1, 1].map(s => `<path d="M${s * 47.5 - 2.6} 0h5.2l-.8 4h-3.6zM${s * 47.5 - 1.8} 4h3.6l-.4 52h-2.8z" fill="url(#pianoWood)"/>
      <path d="M${s * 47.5 - 2.4} 10h4.8M${s * 47.5 - 2.2} 50h4.4" stroke="#8a4a30" stroke-width=".8"/>
      <circle cx="${s * 47.5}" cy="64.2" r="2" fill="url(#brass)"/><rect x="${s * 47.5 - 1.6}" y="56" width="3.2" height="6.4" fill="#2a0e08"/>`).join('')}`);
  // The cheek blocks either side of the keys.
  for (const s of [-1, 1]) {
    const a = s * KB, b = s * HW;
    const [x1, x2] = a < b ? [a, b] : [b, a];
    body.insertAdjacentHTML('beforeend', `
      <path d="M${pts([wp(x1, 75, KEY_D0), wp(x2, 75, KEY_D0), wp(x2, 75, KEY_D1 + 1), wp(x1, 75, KEY_D1 + 1)])}Z" fill="#7a3a24"/>
      <path d="${wallRect(W, U + x1, U + x2, 66, 75, KEY_D1 + 1)}" fill="url(#pianoWood)"/>`);
  }
  // The key slip under the keys.
  body.insertAdjacentHTML('beforeend', `<path d="${wallRect(W, U - KB, U + KB, 66, KEY_H - 1.9, KEY_D1 + 0.6)}" fill="#4a1e12"/>
    <path d="${wallRect(W, U - KB, U + KB, KEY_H - 2.4, KEY_H - 1.9, KEY_D1 + 0.6)}" fill="#8a4a30"/>`);
  // The upper case, with a gilded scroll, and the music rest.
  g(body, { transform: wallMatrix(W, U, TOP_H, UP_D) }, `
    <rect x="-${HW}" y="0" width="${HW * 2}" height="${TOP_H - KEY_H}" fill="url(#pianoWood)"/>
    <rect x="-${HW + 1}" y="-.2" width="${HW * 2 + 2}" height="1.4" fill="#8a4a30"/>
    <rect x="-40" y="2.4" width="80" height="6.6" rx="1" fill="none" stroke="#c9a050" stroke-width=".5"/>
    <path d="M-30 5.7q5 -3 10 0t10 0M10 5.7q5 -3 10 0t10 0" fill="none" stroke="#d9b060" stroke-width=".5"/>
    <path d="M-4 5.7q4 -3.2 8 0q-4 3.2 -8 0z" fill="#d9b060"/>
    <rect x="-24" y="10.2" width="48" height="1.8" rx=".5" fill="#2a0e08"/>
    <rect x="-24" y="10.2" width="48" height=".6" fill="#9a5a38"/>
    <path d="M-${HW} ${TOP_H - KEY_H - 1.6}h${HW * 2}" stroke="#2a0e08" stroke-width="1.2"/>`);
  // On the lid: a poinsettia, and a stack of music books.
  const pp = wp(-34, TOP_H, 13);
  const pot = g(body, { transform: `translate(${f1(pp.x)} ${f1(pp.y)}) scale(${(pp.k * 0.55).toFixed(3)})` });
  poinsettia(pot, { seed: 31 });
  const bp = wp(34, TOP_H, 14);
  g(body, { transform: `translate(${f1(bp.x)} ${f1(bp.y)}) scale(${(bp.k).toFixed(3)})` }, `
    <rect x="-11" y="-2.4" width="22" height="2.4" fill="#2f5a3c"/><rect x="-10" y="-4.6" width="20" height="2.2" fill="#7a1a1e"/><rect x="-11.6" y="-6.6" width="21" height="2" fill="#1f3a5e"/>
    <path d="M-11 -1.2h22M-10 -3.5h20M-11.6 -5.6h21" stroke="#e0c070" stroke-width=".3"/>`);
}

// The end of the case turned towards the room (the left one, right of the
// wall's middle), from exact points so it meets the lid, the cheek block and
// the lower front without a seam. Its edges are sampled, to bend with the room.
function drawSide(body) {
  const ex = U > 0 ? -HW : HW;
  const P = (h, d) => wp(ex, h, d);
  const run = (h0, d0, h1, d1, n) => Array.from({ length: n + 1 }, (_, i) => P(h0 + ((h1 - h0) * i) / n, d0 + ((d1 - d0) * i) / n));
  // Where it meets the flat lower and upper fronts, it follows their mapping.
  const lower = flatAt(66, 40), upper = flatAt(TOP_H, UP_D);
  const lowerEdge = [0, 22, 44, 66].map(h => lower(ex, h));
  const upperEdge = [75, 86].map(h => upper(ex, h));
  const outline = [
    ...run(0, 0, 0, 34, 5),                 // along the floor
    ...lowerEdge,                           // up the lower front
    ...run(66, 47, 75, 47, 1),              // the keyboard's cheek
    ...run(75, 44, 75, 33, 2),              // back along its top
    ...upperEdge,                           // up the upper case
    ...run(86, 24, 86, 0, 4),               // back along the lid's edge
  ];
  const front = [...lowerEdge, ...run(66, 47, 75, 47, 1), ...run(75, 44, 75, 33, 2), ...upperEdge];
  const inset = [P(8, 5), P(8, 35), P(60, 35), P(60, 5)];
  const side = g(body, { class: 'pianoSide' });
  side.innerHTML = `
    <path d="M${pts(outline)}Z" fill="#3e1a10"/>
    <path d="M${pts([P(0, 0), P(0, 40), P(5, 40), P(5, 0)])}Z" fill="#240c06"/>
    <path d="M${pts(inset)}Z" fill="none" stroke="#5e2616" stroke-width=".9"/>
    <path d="M${pts(inset)}Z" fill="none" stroke="#1e0a04" stroke-width=".5" transform="translate(.6 .6)"/>
    <path d="M${pts(front)}" fill="none" stroke="#8a4a30" stroke-width="1" stroke-linejoin="round"/>
    <path d="M${pts(run(86, 30, 86, 0, 5))}" fill="none" stroke="#9a5a38" stroke-width=".8"/>`;
}

// --- the keys ---------------------------------------------------------------------------------------
function drawKeys() {
  const whites = [], blacks = [];
  const wkw = (KB * 2) / 15;
  let wi = 0;
  for (let semi = 0; semi <= 24; semi++) {
    const n = NAMES[semi % 12], name = `${n}${4 + Math.floor(semi / 12)}`;
    if (n.includes('#')) {
      const cx = -KB + wi * wkw;
      blacks.push({ name, x1: cx - 1.7, x2: cx + 1.7 });
    } else {
      whites.push({ name, x1: -KB + wi * wkw, x2: -KB + (wi + 1) * wkw });
      wi++;
    }
  }
  for (const k of whites) {
    const quad = h => [wp(k.x1, h, KEY_D0), wp(k.x2, h, KEY_D0), wp(k.x2, h, KEY_D1), wp(k.x1, h, KEY_D1)];
    const up = quad(KEY_H), down = quad(KEY_H - 0.6);
    const node = g(keyLayer);
    const top = el('path', { d: `M${pts(up)}Z`, fill: '#fbf7ec', stroke: '#b9ae9a', 'stroke-width': 0.35 }, node);
    const front = el('path', { d: wallRect(W, U + k.x1, U + k.x2, KEY_H - 1.9, KEY_H, KEY_D1), fill: '#e8dfcc', stroke: '#b9ae9a', 'stroke-width': 0.3 }, node);
    keys.push({ ...k, f: freq(k.name), black: false, node, top, front, dUp: `M${pts(up)}Z`, dDown: `M${pts(down)}Z`,
      fUp: wallRect(W, U + k.x1, U + k.x2, KEY_H - 1.9, KEY_H, KEY_D1), fDown: wallRect(W, U + k.x1, U + k.x2, KEY_H - 2.5, KEY_H - 0.6, KEY_D1), poly: up, down: false });
  }
  for (const k of blacks) {
    const quad = h => [wp(k.x1, h, KEY_D0), wp(k.x2, h, KEY_D0), wp(k.x2, h, BLACK_D1), wp(k.x1, h, BLACK_D1)];
    const up = quad(BLACK_H), down = quad(BLACK_H - 0.5);
    const node = g(keyLayer);
    const front = el('path', { d: wallRect(W, U + k.x1, U + k.x2, KEY_H, BLACK_H, BLACK_D1), fill: '#0e0a0a' }, node);
    const top = el('path', { d: `M${pts(up)}Z`, fill: '#1e1716' }, node);
    const shine = el('path', { d: `M${pts([wp(k.x1 + 0.6, BLACK_H, KEY_D0 + 1), wp(k.x1 + 1.2, BLACK_H, KEY_D0 + 1), wp(k.x1 + 1.2, BLACK_H, BLACK_D1 - 1), wp(k.x1 + 0.6, BLACK_H, BLACK_D1 - 1)])}Z`, fill: '#5a4a48', opacity: 0.7 }, node);
    keys.push({ ...k, f: freq(k.name), black: true, node, top, front, shine, dUp: `M${pts(up)}Z`, dDown: `M${pts(down)}Z`,
      fUp: wallRect(W, U + k.x1, U + k.x2, KEY_H, BLACK_H, BLACK_D1), fDown: wallRect(W, U + k.x1, U + k.x2, KEY_H, BLACK_H - 0.5, BLACK_D1), poly: up, down: false });
  }
  // Black keys sit on top of the white ones.
  for (const k of keys) if (k.black) keyLayer.appendChild(k.node);
}

function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

// The key under a room point: black keys first, as they sit on top.
function keyAt(pt) {
  const x = pt.x + 6000 * Math.round((P.x - pt.x) / 6000);
  return keys.find(k => k.black && inside(k.poly, x, pt.y)) ||
    keys.find(k => !k.black && (inside(k.poly, x, pt.y) || inside(frontPoly(k), x, pt.y))) || null;
}
const frontPoly = k => [wp(k.x1, KEY_H, KEY_D1), wp(k.x2, KEY_H, KEY_D1), wp(k.x2, KEY_H - 1.9, KEY_D1), wp(k.x1, KEY_H - 1.9, KEY_D1)];

function press(k, down) {
  if (k.down === down) return;
  k.down = down;
  k.top.setAttribute('d', down ? k.dDown : k.dUp);
  k.front.setAttribute('d', down ? k.fDown : k.fUp);
  if (k.black) {
    k.top.setAttribute('fill', down ? '#3a2e2c' : '#1e1716');
    k.shine?.setAttribute('opacity', down ? 0.2 : 0.7);
  } else {
    k.top.setAttribute('fill', down ? '#e6dcc6' : '#fbf7ec');
  }
}

let releaseAt = new Map();
function strike(k) {
  playNote(k.f, place);
  press(k, true);
  releaseAt.set(k, time.t + 0.28);
  if (Math.random() < 0.3) emit('note', P.x + (k.x1 + k.x2) / 2 * P.k, P.y - 30 * P.k, 1, { spread: 10, vy: -30, scale: P.k / 3 });
}

// --- the music stand and the sheet music ------------------------------------------------------------------
function drawStand() {
  // A sheet standing on the music rest, rising above the lid.
  const stand = g(root, { transform: wallMatrix(W, U, 101, UP_D + 1.5) });
  stand.innerHTML = `
    <path d="M-16.5 0.8L16.5 0.8L17 26.4L-17 26.4Z" fill="#000" opacity=".18" transform="translate(.6 .4)"/>
    <path d="M-17 0L17 0L17 26L-17 26Z" fill="#fbf6ea"/>
    <path d="M0 0V26" stroke="#d8ccb0" stroke-width=".3"/>
    <rect x="-17" y="0" width="34" height="26" fill="none" stroke="#d0c4a6" stroke-width=".3"/>
    <text class="title" x="0" y="2.6" font-size="1.7" text-anchor="middle" font-family="Georgia, serif" font-style="italic" fill="#5a2a1a"></text>
    <g class="mini" style="color:#2a1a10"></g>`;
  standSheet = stand.querySelector('.mini');
  hit(stand, { label: 'Sheet music on the piano', size: 30, tap: () => openCloseup(closeup) });
  showSong(store.piano);
}

// The stand shows three lines of a carol at a time: a page. When the
// playing note runs past the page it turns to the next, and back to the
// first when the carol ends.
const LINES = 3;
let standPage = 0, standRange = { first: 0, last: Infinity, pages: 1 }, turning = null;
function drawStandPage(song, page) {
  const mini = sheetSvg(song, { width: 330, systems: LINES, from: page * LINES });
  const s = Math.min(31 / mini.width, 21.4 / (LINES * LINE_HEIGHT + 4));   // the same size on every page
  standSheet.innerHTML = `<g class="pianoSheet" transform="translate(${f1(-mini.width * s / 2)} 3.6) scale(${s.toFixed(4)})">${mini.markup}</g>`;
  standPage = page;
  standRange = { first: mini.first, last: mini.last, pages: mini.pages };
  for (const k of Object.keys(standState)) delete standState[k];
}

// Turns the stand's page: it folds over and the next unfolds, with a rustle.
function turnStand(page) {
  if (turning) return;
  const song = CAROLS[shownSong % CAROLS.length];
  play('page', place, { gain: 0.6 });
  let swapped = false;
  turning = tween(0.34, q => {
    if (!swapped && q >= 0.5) {
      swapped = true;
      drawStandPage(song, page);
      lightNote(standSheet, lastIdx, standState);
    }
    standSheet.setAttribute('transform', `scale(${Math.max(0.02, Math.abs(Math.cos(q * Math.PI))).toFixed(3)} 1)`);
  }, { done: () => { standSheet.removeAttribute('transform'); turning = null; } });
}

// Puts carol `i` on the stand (and in the panel, if open).
function showSong(i) {
  const song = CAROLS[i % CAROLS.length];
  shownSong = i;
  drawStandPage(song, 0);
  standSheet.parentNode.querySelector('.title').textContent = song.title;
  if (panelSheet) {
    const width = Math.max(300, Math.min(720, panelSheet.clientWidth - 12 || 640));
    const sh = sheetSvg(song, { width });
    panelSheet.innerHTML = `<svg viewBox="0 0 ${sh.width} ${sh.height}" class="sheetSvg" role="img" aria-label="Sheet music: ${song.title}">${sh.markup}</svg>`;
    for (const k of Object.keys(panelState)) delete panelState[k];
  }
  lastIdx = -2;
}

export function playCarol(i) {
  store.piano = i % CAROLS.length;
  save();
  showSong(store.piano);
  const song = playSong(store.piano, place, { voice: 'piano' });
  toast(`♪ ${song.title}`, 2.2);
}

// --- the bench ---------------------------------------------------------------------------------------------
function drawBench() {
  const bench = g(root, { class: 'pianoBench' });
  const D0 = 74, D1 = 98, H = 48;
  g(bench, { transform: wallMatrix(W, U, H, D0) }, `
    <path d="M-29 4v44M29 4v44" stroke="#3a1810" stroke-width="3"/>`);
  // Its end turned towards the room: the apron's end and the cushion's.
  const ex = U > 0 ? -32 : 32;
  bench.insertAdjacentHTML('beforeend', `<path d="M${pts([wp(ex, H - 6, D0), wp(ex, H - 6, D1), wp(ex, H, D1), wp(ex, H, D0)])}Z" fill="#3a1810"/>
    <path d="M${pts([wp(ex, H - 5, D0 + 1), wp(ex, H - 5, D1 - 1)])}" stroke="#9a6a3a" stroke-width=".5"/>
    <path d="M${pts([wp(ex, H, D0), wp(ex, H, D1), wp(ex, H + 1.4, D1), wp(ex, H + 1.4, D0)])}Z" fill="#8a1420"/>`);
  bench.insertAdjacentHTML('beforeend', `<path d="M${pts([wp(-32, H + 1.4, D0), wp(32, H + 1.4, D0), wp(32, H + 1.4, D1), wp(-32, H + 1.4, D1)])}Z" fill="url(#velvet2)"/>
    <path d="M${pts([wp(-30, H + 1.6, D0 + 3), wp(30, H + 1.6, D0 + 3), wp(30, H + 1.6, D1 - 3), wp(-30, H + 1.6, D1 - 3)])}Z" fill="#d23a46" opacity=".35"/>`);
  g(bench, { transform: wallMatrix(W, U, H, D1) }, `
    <path d="M-32 -1.4h64v1.8q-32 2 -64 0z" fill="#9a1624"/>
    <rect x="-32" y="0" width="64" height="6" fill="url(#pianoWood)"/>
    <path d="M-30 1.6h60" stroke="#c9a050" stroke-width=".4"/>
    <path d="M-29.5 6l.6 40h3l.6 -40zM29.5 6l-.6 40h-3l-.6 -40z" fill="url(#pianoWood)"/>
    <circle cx="-27.4" cy="47" r="1.6" fill="url(#brass)"/><circle cx="27.4" cy="47" r="1.6" fill="url(#brass)"/>`);
  hit(bench, { label: 'The piano bench: sit and play', size: 50, tap: () => openCloseup(closeup) });
}

// --- the close-up ------------------------------------------------------------------------------------------
// A picture for each carol.
const CAROL_ICON = {
  'Jingle Bells': icon('0 0 32 28', `<path d="M16 4q-6 1 -7 9q0 5 -3 7h12q-3 -2 -3 -7q0 -6 1 -9z" fill="#e0b040" transform="rotate(-14 12 14)"/>
    <path d="M17 4q6 1 7 9q0 5 3 7h-12q3 -2 3 -7q0 -6 -1 -9z" fill="#f0c858" transform="rotate(14 20 14)"/>
    <circle cx="11" cy="22" r="2" fill="#a07820"/><circle cx="21" cy="22" r="2" fill="#a07820"/>
    <path d="M16 5l-5 -3l1 5zM16 5l5 -3l-1 5z" fill="#c1272d"/><circle cx="16" cy="5" r="1.8" fill="#9a1622"/>`),
  'Deck the Halls': icon('0 0 32 28', `<path d="M15 15q-6 -10 -13 -8q2 2 1 4q3 0 2 3q3 -1 3 2q3 -2 7 -1z" fill="#2f7a3e"/>
    <path d="M17 15q6 -10 13 -8q-2 2 -1 4q-3 0 -2 3q-3 -1 -3 2q-3 -2 -7 -1z" fill="#246a33"/>
    <path d="M5 8q5 3 10 7M27 8q-5 3 -10 7" stroke="#1a4a26" stroke-width=".8" fill="none"/>
    <circle cx="13.6" cy="17" r="3" fill="#d42a33"/><circle cx="18.4" cy="17" r="3" fill="#c1272d"/><circle cx="16" cy="20.6" r="3" fill="#e03a40"/><circle cx="15" cy="19.6" r=".9" fill="#fff" opacity=".7"/>`),
  'We Wish You a Merry Christmas': icon('0 0 32 28', `<ellipse cx="16" cy="24" rx="12" ry="2.6" fill="#e8e0d0"/><path d="M5 23q0 -15 11 -15t11 15z" fill="#6a3a1e"/>
    <path d="M7 15q2 -6 9 -6t9 6q-2 2 -3 0q-1 3 -3 1q-1 3 -3 0q-2 3 -3 0q-2 2 -3 -1q-2 2 -3 0z" fill="#fbf6ea"/>
    <circle cx="11" cy="19" r=".9" fill="#2a160a"/><circle cx="17" cy="20" r=".9" fill="#2a160a"/><circle cx="21" cy="18" r=".9" fill="#2a160a"/>
    <path d="M16 8q-4 -4 -7 -2q3 1 7 2M16 8q4 -4 7 -2q-3 1 -7 2" fill="#2f7a3e"/><circle cx="16" cy="7.4" r="1.6" fill="#d42a33"/>`),
  'Good King Wenceslas': icon('0 0 32 28', `<path d="M5 21l-1 -13l6 6l6 -9l6 9l6 -6l-1 13z" fill="#e0b040"/><rect x="5" y="20" width="22" height="4" rx="1" fill="#c99a2a"/>
    <circle cx="4" cy="8" r="1.6" fill="#f4d878"/><circle cx="16" cy="5" r="1.8" fill="#f4d878"/><circle cx="28" cy="8" r="1.6" fill="#f4d878"/>
    <circle cx="10" cy="22" r="1.3" fill="#c1272d"/><circle cx="16" cy="22" r="1.4" fill="#2f6fb0"/><circle cx="22" cy="22" r="1.3" fill="#2f7a3e"/>`),
  'O Christmas Tree': icon('0 0 32 28', `<rect x="14.5" y="22" width="3" height="4" fill="#6b4226"/><path d="M16 4l6 8h-3l5 6h-3l5 6h-20l5 -6h-3l5 -6h-3z" fill="#2f6b3a"/>
    <path d="M16 4l6 8h-3l5 6h-3l5 6h-10z" fill="#24572f"/><circle cx="12" cy="20" r="1.3" fill="#d42a33"/><circle cx="19" cy="15" r="1.3" fill="#e0b040"/><circle cx="15" cy="12" r="1.2" fill="#4d8fe0"/><circle cx="21" cy="21" r="1.3" fill="#e0b040"/>
    <path d="M16 1l1 2.2l2.4 .3l-1.8 1.6l.5 2.4l-2.1 -1.2l-2.1 1.2l.5 -2.4l-1.8 -1.6l2.4 -.3z" fill="#ffd54a"/>`),
  'Silent Night': icon('0 0 32 28', `<path d="M2 27q14 -9 28 0z" fill="#3a4a7a"/><path d="M9 23v-6l7 -5l7 5v6z" fill="#7a4a2a"/><path d="M8 17.6l8 -6l8 6" stroke="#e9eefb" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <rect x="14" y="18" width="4" height="5" fill="#ffd27a"/>
    <path d="M16 1l1.2 4.4l4.4 1.2l-4.4 1.2l-1.2 4.4l-1.2 -4.4l-4.4 -1.2l4.4 -1.2z" fill="#fff4c0"/><circle cx="16" cy="6.6" r="1.6" fill="#fff"/>`),
  'Joy to the World': icon('0 0 32 28', `<path d="M3 13h14l9 -7v18l-9 -7h-14z" fill="#e0b040"/><path d="M3 13v4" stroke="#a07820" stroke-width="2"/>
    <path d="M7 17h10v6q-5 3 -10 0z" fill="#c1272d"/><path d="M8 19h8" stroke="#e0b040" stroke-width="1"/>
    <path d="M28 8l2 -2M29 15h2.4M28 22l2 2" stroke="#ffd54a" stroke-width="1.4" stroke-linecap="round"/>`),
};
const SHORT = { 'We Wish You a Merry Christmas': 'We Wish You…' };

const closeup = {
  id: 'piano',
  title: 'The piano',
  rect: () => {
    // All four corners: the near end of the keyboard sits lower on screen.
    const c = [wp(-HW - 3, 103, KEY_D1), wp(HW + 3, 103, KEY_D1), wp(-HW - 3, 64, KEY_D1 + 2), wp(HW + 3, 64, KEY_D1 + 2)];
    const xs = c.map(p => p.x), ys = c.map(p => p.y);
    return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  },
  pad: 0.03,
  panel(box) {
    const t = tabs(box, [
      { id: 'carols', label: 'Carols', icon: ICON.note, build: pane => {
        pane.insertAdjacentHTML('beforeend', '<p>Tap or slide along the keys (or press A to K), or pick a carol:</p>');
        choiceRow(pane, '', CAROLS.map((c, i) => ({ id: i, label: SHORT[c.title] ?? c.title, title: c.title, icon: CAROL_ICON[c.title] ?? ICON.note })),
          music.playing && music.from === 'piano' ? music.index : -1, id => { playCarol(Number(id)); t.show('sheet'); });
      } },
      { id: 'sheet', label: 'Sheet music', icon: ICON.sheet, fill: true, build: pane => {
        panelSheet = document.createElement('div');
        panelSheet.className = 'sheet';
        pane.appendChild(panelSheet);
        const tools = document.createElement('div');
        tools.className = 'tools';
        pane.appendChild(tools);
        button(tools, 'Stop', () => { if (music.from === 'piano') stopSong(); }, '', ICON.stop);
        showSong(store.piano);
      } },
    ], {
      // Drawn again to fit the width it has once it shows.
      onShow: id => { if (id === 'sheet') requestAnimationFrame(() => { if (panelSheet) showSong(shownSong >= 0 ? shownSong : store.piano); }); },
    });
    return () => { panelSheet = null; };
  },
};

// --- life ----------------------------------------------------------------------------------------------------
function update(t) {
  // Free-played keys come back up.
  for (const [k, at] of releaseAt) {
    if (t >= at && k !== dragKey && k !== songKey) { press(k, false); releaseAt.delete(k); }
  }
  const beat = music.from === 'piano' ? songBeat() : -1;
  let idx = -1;
  if (beat >= 0) {
    if (music.index !== shownSong) showSong(music.index);
    const notes = music.notes;
    for (let i = 0; i < notes.length; i++) if (notes[i].at <= beat) idx = i; else break;
    if (idx >= 0 && beat > notes[idx].at + notes[idx].len) idx = -1;
  }
  // Back to the stand's first page once the tune is over.
  if (beat < 0 && standPage !== 0 && !turning) turnStand(0);
  if (idx === lastIdx) return;
  lastIdx = idx;
  // On to the next page when the tune runs past this one.
  if (idx > standRange.last && standPage + 1 < standRange.pages) turnStand(standPage + 1);
  // The key for this note goes down; the last one comes up.
  const n = idx >= 0 ? music.notes[idx] : null;
  const k = n ? keys.find(x => x.name === n.name) : null;
  if (songKey && songKey !== k) { press(songKey, false); }
  songKey = k;
  if (k) press(k, true);
  lightNote(standSheet, idx, standState);
  lightNote(panelSheet, idx, panelState);
  // Keep the lit note in view on the card.
  if (panelSheet && idx >= 0) {
    const node = panelSheet.querySelector(`.n[data-i="${idx}"]`);
    if (node) {
      const box = panelSheet.getBoundingClientRect(), nb = node.getBoundingClientRect();
      // Off the shown part: turn on, so its line is at the top.
      if (nb.top < box.top + 8 || nb.bottom > box.bottom - 8) panelSheet.scrollTop += nb.top - box.top - 34;
    }
  }
}

export const pianoApi = { keys, closeup, playCarol, keyAt, strike, standState, panelState, where: wp, get sheet() { return panelSheet; }, stand: () => standSheet, get standPage() { return standPage; }, get standRange() { return standRange; } };
