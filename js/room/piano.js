// A little parlour piano between the front door and the cuckoo clock, under
// the calendar, with a velvet bench and a poinsettia on its lid. Tap it to sit
// down and play (recital.js, a scene of its own). When a carol plays, its keys
// go down here too and the music on its stand lights up and turns its pages.

import { el, g, f1 } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallX, R as WALL_R, F, EYE, HZ } from '../core/pano.js';
import { onFrame, time, tween } from '../core/loop.js';
import { hit } from '../core/input.js';
import { playNote, play } from '../core/sound.js';
import { music, playSong, songBeat } from '../core/music.js';
import { CAROLS, freq } from '../core/carols.js';
import { store, save } from '../core/store.js';
import { part } from './room.js';
import { poinsettia } from './decor.js';
import { sheetSvg, lightNote } from './sheet.js';
import { open as sitDown } from './recital.js';

const W = 'B', U = 118;               // on wall B, between the door and the cuckoo clock
const HW = 52;                        // half its width
const TOP_H = 86, UP_D = 30;          // the lid's height; the upper front's depth
const KEY_H = 71.5, KEY_D0 = 30, KEY_D1 = 46, BLACK_D1 = 40, BLACK_H = 72.9;
const KB = 44;                        // the keyboard runs from -KB to KB
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const keys = [];                      // { name, f, black, node, top, front, dUp, dDown, poly, down }
let root, keyLayer, standSheet, P, place;
const standState = {};
let shownSong = -1, songKey = null, lastIdx = -2;

export function init() {
  P = wp(0, KEY_H, KEY_D1);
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
  hit(root.querySelector('.pianoBody'), { label: 'The piano: sit down and play', size: 60, tap: () => sitDown() });
  hit(keyLayer, { label: 'Piano keys: sit down and play', size: 10, tap: () => sitDown() });
  onFrame(update, 44);
}

// The piano is turned a little out from the wall to face you, so it is seen
// head-on, its keys straight: it is drawn on a plane square to your line of
// sight to it (at its direction, FACE.x), its back FACE.d from where you
// stand. x runs along its front (cm, 0 its middle), h is height, d is depth
// out from its back.
const FACE = { x: wallX(W) + F * Math.atan(U / WALL_R), d: Math.hypot(U, WALL_R) - 12 };
const wp = (x, h, d = 0) => {
  const r = FACE.d - d, q = Math.hypot(x, r);
  return { x: FACE.x + F * Math.atan(x / r), y: HZ - (h - EYE) * F / q, k: F / q };
};
// A front drawn flat, in cm from (0, h0) at depth d: facing you, it is a plain scale.
const flat = (h0, d) => {
  const k = F / (FACE.d - d);
  return `matrix(${k.toFixed(4)} 0 0 ${k.toFixed(4)} ${FACE.x.toFixed(2)} ${(HZ - (h0 - EYE) * k).toFixed(2)})`;
};
// The point (x, h) on such a front, so edges that meet it land exactly on it.
function flatAt(h0, d) {
  const k = F / (FACE.d - d), oy = HZ - (h0 - EYE) * k;
  return (x, h) => ({ x: FACE.x + k * x, y: oy + k * (h0 - h) });
}
// A rectangle at depth d from x1 to x2 and h1 to h2, its edges sampled.
function rect(x1, x2, h1, h2, d) {
  const n = Math.max(2, Math.ceil(Math.abs(x2 - x1) / 8));
  const top = [], bot = [];
  for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n; top.push(wp(x, h2, d)); bot.push(wp(x, h1, d)); }
  return 'M' + [...top, ...bot.reverse()].map(p => `${f1(p.x)} ${f1(p.y)}`).join('L') + 'Z';
}
// The lid: its back edge along the case's back, its front edge the top of the
// flat upper front (so the two meet with no gap).
function lidTop(h, d, x1, x2, fx1, fx2) {
  const n = Math.max(2, Math.ceil((x2 - x1) / 6)), front = flatAt(h, d), back = [];
  for (let i = 0; i <= n; i++) back.push(wp(x1 + (x2 - x1) * i / n, h, 0));
  return 'M' + [...back, front(fx2, h), front(fx1, h)].map(p => `${f1(p.x)} ${f1(p.y)}`).join('L') + 'Z';
}
const pts = list => list.map(p => `${f1(p.x)} ${f1(p.y)}`).join('L');

// --- the case, lid and legs ---------------------------------------------------------------------
function drawBody() {
  const body = g(root, { class: 'pianoBody' });
  // A soft shadow on the floor.
  body.insertAdjacentHTML('beforeend', `<path d="M${pts([wp(-HW - 2, 0, 0), wp(HW + 2, 0, 0), wp(HW + 4, 0, 50), wp(-HW - 4, 0, 50)])}Z" fill="#000" opacity=".2"/>`);
  // The lid: its front edge meets the upper front exactly. (Seen head-on, neither end of the case shows.)
  el('path', { d: lidTop(TOP_H, UP_D, -HW, HW, -HW - 1, HW + 1), fill: 'url(#pianoTop)' }, body);
  // The lower front panel, set back under the keyboard, and the front legs.
  g(body, { transform: flat(66, 40) }, `
    <rect x="-${HW}" y="0" width="${HW * 2}" height="66" fill="url(#pianoWood)"/>
    <rect x="-38" y="8" width="76" height="40" rx="2" fill="none" stroke="#8a4a30" stroke-width=".8"/>
    <rect x="-36" y="10" width="72" height="36" rx="2" fill="none" stroke="#2a0e08" stroke-width=".6"/>
    <path d="M-10 26q10 -8 20 0q-10 8 -20 0z" fill="none" stroke="#c9a050" stroke-width=".7"/>
    <rect x="-${HW}" y="60" width="${HW * 2}" height="6" fill="#2a0e08"/>`);
  g(body, { transform: flat(7, 44) }, `
    <path d="M-9 0h4.6l-.6 -3h-3.4zM4.4 0h4.6l-.6 -3h-3.4z" fill="url(#brass)"/>
    <path d="M-9.5 0.2h5.6M3.9 0.2h5.6" stroke="#6e4c14" stroke-width=".4"/>`);
  g(body, { transform: flat(66, 47) }, `
    ${[-1, 1].map(s => `<path d="M${s * 47.5 - 2.6} 0h5.2l-.8 4h-3.6zM${s * 47.5 - 1.8} 4h3.6l-.4 52h-2.8z" fill="url(#pianoWood)"/>
      <path d="M${s * 47.5 - 2.4} 10h4.8M${s * 47.5 - 2.2} 50h4.4" stroke="#8a4a30" stroke-width=".8"/>
      <circle cx="${s * 47.5}" cy="64.2" r="2" fill="url(#brass)"/><rect x="${s * 47.5 - 1.6}" y="56" width="3.2" height="6.4" fill="#2a0e08"/>`).join('')}`);
  // The cheek blocks either side of the keys.
  for (const s of [-1, 1]) {
    const a = s * KB, b = s * HW;
    const [x1, x2] = a < b ? [a, b] : [b, a];
    body.insertAdjacentHTML('beforeend', `
      <path d="M${pts([wp(x1, 75, KEY_D0), wp(x2, 75, KEY_D0), wp(x2, 75, KEY_D1 + 1), wp(x1, 75, KEY_D1 + 1)])}Z" fill="#7a3a24"/>
      <path d="${rect(x1, x2, 66, 75, KEY_D1 + 1)}" fill="url(#pianoWood)"/>`);
  }
  // The key slip under the keys.
  body.insertAdjacentHTML('beforeend', `<path d="${rect(-KB, KB, 66, KEY_H - 1.9, KEY_D1 + 0.6)}" fill="#4a1e12"/>
    <path d="${rect(-KB, KB, KEY_H - 2.4, KEY_H - 1.9, KEY_D1 + 0.6)}" fill="#8a4a30"/>`);
  // The upper case, with a gilded scroll, and the music rest.
  g(body, { transform: flat(TOP_H, UP_D) }, `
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
    const front = el('path', { d: rect(k.x1, k.x2, KEY_H - 1.9, KEY_H, KEY_D1), fill: '#e8dfcc', stroke: '#b9ae9a', 'stroke-width': 0.3 }, node);
    keys.push({ ...k, f: freq(k.name), black: false, node, top, front, dUp: `M${pts(up)}Z`, dDown: `M${pts(down)}Z`,
      fUp: rect(k.x1, k.x2, KEY_H - 1.9, KEY_H, KEY_D1), fDown: rect(k.x1, k.x2, KEY_H - 2.5, KEY_H - 0.6, KEY_D1), poly: up, down: false });
  }
  for (const k of blacks) {
    const quad = h => [wp(k.x1, h, KEY_D0), wp(k.x2, h, KEY_D0), wp(k.x2, h, BLACK_D1), wp(k.x1, h, BLACK_D1)];
    const up = quad(BLACK_H), down = quad(BLACK_H - 0.5);
    const node = g(keyLayer);
    const front = el('path', { d: rect(k.x1, k.x2, KEY_H, BLACK_H, BLACK_D1), fill: '#0e0a0a' }, node);
    const top = el('path', { d: `M${pts(up)}Z`, fill: '#1e1716' }, node);
    const shine = el('path', { d: `M${pts([wp(k.x1 + 0.6, BLACK_H, KEY_D0 + 1), wp(k.x1 + 1.2, BLACK_H, KEY_D0 + 1), wp(k.x1 + 1.2, BLACK_H, BLACK_D1 - 1), wp(k.x1 + 0.6, BLACK_H, BLACK_D1 - 1)])}Z`, fill: '#5a4a48', opacity: 0.7 }, node);
    keys.push({ ...k, f: freq(k.name), black: true, node, top, front, shine, dUp: `M${pts(up)}Z`, dDown: `M${pts(down)}Z`,
      fUp: rect(k.x1, k.x2, KEY_H, BLACK_H, BLACK_D1), fDown: rect(k.x1, k.x2, KEY_H, BLACK_H - 0.5, BLACK_D1), poly: up, down: false });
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
}

// --- the music stand and the sheet music ------------------------------------------------------------------
function drawStand() {
  // A sheet standing on the music rest, rising above the lid.
  const stand = g(root, { transform: flat(101, UP_D + 1.5) });
  stand.innerHTML = `
    <path d="M-16.5 0.8L16.5 0.8L17 26.4L-17 26.4Z" fill="#000" opacity=".18" transform="translate(.6 .4)"/>
    <path d="M-17 0L17 0L17 26L-17 26Z" fill="#fbf6ea"/>
    <path d="M0 0V26" stroke="#d8ccb0" stroke-width=".3"/>
    <rect x="-17" y="0" width="34" height="26" fill="none" stroke="#d0c4a6" stroke-width=".3"/>
    <text class="title" x="0" y="2.6" font-size="1.7" text-anchor="middle" font-family="Georgia, serif" font-style="italic" fill="#5a2a1a"></text>
    <g class="mini" style="color:#2a1a10"></g>`;
  standSheet = stand.querySelector('.mini');
  hit(stand, { label: 'Sheet music on the piano', size: 30, tap: () => sitDown() });
  showSong(store.piano);
}

// The stand shows three lines of a carol at a time: a page. When the
// playing note runs past the page it turns to the next, and back to the
// first when the carol ends.
const LINES = 3;
let standPage = 0, standRange = { first: 0, last: Infinity, pages: 1 }, turning = null;
function drawStandPage(song, page) {
  const mini = sheetSvg({ ...song, lyrics: "" }, { width: 330, systems: LINES, from: page * LINES });   // (too small up there for words)
  const s = Math.min(31 / mini.width, 21.4 / (LINES * mini.lineH + 4));   // the same size on every page
  standSheet.innerHTML = `<g class="pianoSheet" transform="translate(${f1(-mini.width * s / 2)} 3.6) scale(${s.toFixed(4)})">${mini.markup}</g>`;
  standPage = page;
  standRange = { first: mini.first, last: mini.last, pages: mini.pages };
  for (const k of Object.keys(standState)) delete standState[k];
}

// Turns the stand's page: it folds over and the next unfolds, with a rustle.
function turnStand(page) {
  if (turning) return;
  const song = CAROLS[shownSong % CAROLS.length];
  // (Not heard while you sit at the piano: the music in front of you turns its own pages.)
  if (!document.body.classList.contains('recital')) play('page', { ...place, gain: 0.6 });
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

// Puts carol `i` on the stand.
function showSong(i) {
  const song = CAROLS[i % CAROLS.length];
  shownSong = i;
  drawStandPage(song, 0);
  standSheet.parentNode.querySelector('.title').textContent = song.title;
  lastIdx = -2;
}

// Plays carol i on the piano, from where it stands in the room.
export function playCarol(i) {
  store.piano = i % CAROLS.length;
  save();
  showSong(store.piano);
  return playSong(store.piano, place, { voice: 'piano' });
}

// --- the bench ---------------------------------------------------------------------------------------------
function drawBench() {
  const bench = g(root, { class: 'pianoBench' });
  const D0 = 74, D1 = 98, H = 48;
  g(bench, { transform: flat(H, D0) }, `
    <path d="M-29 4v44M29 4v44" stroke="#3a1810" stroke-width="3"/>`);
  bench.insertAdjacentHTML('beforeend', `<path d="M${pts([wp(-32, H + 1.4, D0), wp(32, H + 1.4, D0), wp(32, H + 1.4, D1), wp(-32, H + 1.4, D1)])}Z" fill="url(#velvet2)"/>
    <path d="M${pts([wp(-30, H + 1.6, D0 + 3), wp(30, H + 1.6, D0 + 3), wp(30, H + 1.6, D1 - 3), wp(-30, H + 1.6, D1 - 3)])}Z" fill="#d23a46" opacity=".35"/>`);
  g(bench, { transform: flat(H, D1) }, `
    <path d="M-32 -1.4h64v1.8q-32 2 -64 0z" fill="#9a1624"/>
    <rect x="-32" y="0" width="64" height="6" fill="url(#pianoWood)"/>
    <path d="M-30 1.6h60" stroke="#c9a050" stroke-width=".4"/>
    <path d="M-29.5 6l.6 40h3l.6 -40zM29.5 6l-.6 40h-3l-.6 -40z" fill="url(#pianoWood)"/>
    <circle cx="-27.4" cy="47" r="1.6" fill="url(#brass)"/><circle cx="27.4" cy="47" r="1.6" fill="url(#brass)"/>`);
  hit(bench, { label: 'The piano bench: sit and play', size: 50, tap: () => sitDown() });
}

// --- life ----------------------------------------------------------------------------------------------------
function update(t) {
  // Free-played keys come back up.
  for (const [k, at] of releaseAt) {
    if (t >= at && k !== songKey) { press(k, false); releaseAt.delete(k); }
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
}

export const pianoApi = { keys, playCarol, keyAt, strike, standState, where: wp, stand: () => standSheet, get standPage() { return standPage; }, get standRange() { return standRange; } };
