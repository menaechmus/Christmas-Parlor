// The little town across the creek, beyond the stone bridge: cottages and
// row houses with snowy roofs and smoking chimneys, a toy shop and a bakery
// with lit windows, a white church with a steeple, and a square with a
// Christmas tree. Townsfolk go about from door to door (they turn round only
// while indoors, so nobody is ever seen to flip), three carolers sing by
// the tree, and lights go on and off in the houses. Tap the church to ring
// its bell. Seen through window R and from the yard.

import { el, g, f1, makeRng, noise1, rr, pick, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, still, reducedMotion, time, tween, every } from '../core/loop.js';
import { nearView, yardCam } from '../core/camera.js';
import { hit } from '../core/input.js';
import { playBell } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { twinkle, smokeIn, sway } from '../core/ambient.js';

const art = makeRng(5150);
const ar = (a, b) => a + art() * (b - a);
const BASE = 445;            // the street, where front-row walls meet the snow
const SPAN = [820, 1300];
const CENTRE = 1060;         // buildings show the side that faces here

const WARM = '#ffd98a', WARM2 = '#fff0c0', DARK = '#2b3352';

// Whether any of the church, or of the town, is at (x, y), for snowballs.
export const CHURCH = { x: 1112, base: BASE };
export function churchAt(x, y) {
  const up = BASE - y, dx = Math.abs(x - CHURCH.x);
  if (up < 0 || up > 97) return false;
  return dx < (up < 26 ? 21 : up < 41 ? Math.max(8, 21 * (41 - up) / 15) : up < 66 ? 8 : 1.5 + 6.5 * (97 - up) / 31);
}
export const townAt = (x, y) => x > SPAN[0] && x < SPAN[1] && y > BASE - 38;

let layer, folk, toggles = [], walkers = [], carolers = [], bellNode, churchTop;
let lightTw = [], smokes = [];   // the twinkling lights, by group; the chimneys' smoke

export function init() {
  layer = S.world.town;
  if (!layer) return;
  const defs = layer.ownerSVGElement.querySelector('defs');
  defs.insertAdjacentHTML('beforeend', `
    <linearGradient id="t-stain" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a0"/><stop offset=".45" stop-color="#ff9e5a"/><stop offset=".7" stop-color="#d0506a"/><stop offset="1" stop-color="#6a78d8"/></linearGradient>
    <linearGradient id="t-white" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e4e9f6"/><stop offset="1" stop-color="#c9d1e6"/></linearGradient>
    <radialGradient id="t-pool"><stop offset="0" stop-color="#ffd890" stop-opacity=".55"/><stop offset="1" stop-color="#ffc870" stop-opacity="0"/></radialGradient>`);
  drawBackRow();
  drawFrontRow();
  drawSquare();
  drawStreet();
  folk = g(layer);
  makeCarolers();
  makeWalkers();
  lightTw = [0, 1, 2].map(k => [...layer.querySelectorAll(`.twinkle.t${k}`)]);
  smokes = smokeIn(layer);
  onFrame(update, 30);
}

// --- buildings ---------------------------------------------------------------------------------
const doors = [];

// One building, front-on, with the side that faces the town's centre.
// kind: 'gable' (gable end to the street) or 'eave' (roof slope to the street).
function building(parent, o) {
  const { x, w, h, base = BASE, wall, side = shade(wall), roofH = w * 0.45, kind = 'gable' } = o;
  const x0 = x - w / 2, x1 = x + w / 2, top = base - h;
  const sd = x < CENTRE ? 1 : -1;            // which side shows
  const sx = sd > 0 ? x1 : x0;                // the corner it shows from
  const dep = 6, lift = dep * 0.32;
  let s = '';
  // The side wall, receding.
  s += `<path d="M${f1(sx)} ${f1(base + 20)}V${f1(top)}l${f1(sd * dep)} ${f1(-lift)}V${f1(base + 20)}Z" fill="${side}"/>`;
  // The front wall, a little darker at the edge away from the light.
  s += `<rect x="${f1(x0)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h + 20)}" fill="${wall}"/>`;
  s += `<rect x="${f1(sd > 0 ? x0 : x1 - 2)}" y="${f1(top)}" width="2" height="${f1(h + 20)}" fill="#000" opacity=".12"/>`;
  if (kind === 'gable') {
    const peak = top - roofH;
    // The far roof slope, snowy, seen past the gable.
    s += `<path d="M${f1(x)} ${f1(peak)}l${f1(sd * dep)} ${f1(-lift)}L${f1(sx + sd * (dep + 1.5))} ${f1(top - lift)}L${f1(sx + sd * 1.5)} ${f1(top)}Z" fill="#dfe6f6"/>`;
    s += `<path d="M${f1(x0 - 1.5)} ${f1(top)}L${f1(x)} ${f1(peak)}L${f1(x1 + 1.5)} ${f1(top)}Z" fill="${wall}"/>`;
    s += `<path d="M${f1(x0 - 1.5)} ${f1(top)}L${f1(x)} ${f1(peak)}L${f1(x1 + 1.5)} ${f1(top)}" fill="none" stroke="#eef3fd" stroke-width="2.2" stroke-linejoin="round"/>`;
    s += `<path d="M${f1(x0 - 1)} ${f1(top + 1.3)}L${f1(x)} ${f1(peak + 1.6)}L${f1(x1 + 1)} ${f1(top + 1.3)}" fill="none" stroke="#8a93b4" stroke-width=".7"/>`;
    if (o.gableWindow) s += win(x - 2.4, top - roofH * 0.55, 4.8, 4.6, o.lit !== false);
  } else {
    const ridge = top - roofH * 0.7;
    s += `<path d="M${f1(x0 - 2)} ${f1(top)}L${f1(x0 + 3)} ${f1(ridge)}H${f1(x1 - 3)}L${f1(x1 + 2)} ${f1(top)}Z" fill="#dfe6f6"/>`;
    s += `<path d="M${f1(sx + sd * 2)} ${f1(top)}L${f1(sx - sd * 3)} ${f1(ridge)}l${f1(sd * dep)} ${f1(-lift)}L${f1(sx + sd * (dep + 2))} ${f1(top - lift)}Z" fill="#c4cce4"/>`;
    s += `<path d="M${f1(x0 - 2)} ${f1(top + 0.6)}H${f1(x1 + 2)}" stroke="#8a93b4" stroke-width="1"/>`;
    // Snow drifting over the eave.
    s += `<path d="M${f1(x0 - 2)} ${f1(top)}q${f1(w / 4)} 2 ${f1(w / 2 + 2)} .5t${f1(w / 2 + 2)} -.3" fill="none" stroke="#f4f7fe" stroke-width="1.6" stroke-linecap="round"/>`;
  }
  // Icicles along the eave.
  let ice = '';
  for (let ix = x0 + 2; ix < x1 - 1; ix += ar(2.5, 4.5)) ice += `M${f1(ix)} ${f1(top + 0.4)}l.5 ${f1(ar(1.2, 3))}l.5 ${f1(-ar(1.2, 3))}z`;
  s += `<path d="${ice}" fill="#e8f0ff" opacity=".85"/>`;
  // Chimney with a cap of snow and a curl of smoke.
  if (o.chimney) {
    const cx = x + o.chimney * w * 0.3, ct = top - roofH * (kind === 'gable' ? 0.75 : 0.85);
    s += `<rect x="${f1(cx - 1.6)}" y="${f1(ct - 4)}" width="3.2" height="${f1(roofH * 0.5 + 4)}" fill="#6a4038"/>`;
    s += `<rect x="${f1(cx - 2.1)}" y="${f1(ct - 5)}" width="4.2" height="1.4" rx=".6" fill="#eef3fd"/>`;
    s += `<path d="M${f1(cx)} ${f1(ct - 6)}q-2.5 -4.5 .8 -8q3 -3.5 .8 -8" fill="none" stroke="#9aa6c8" stroke-width="1.6" opacity=".2" stroke-linecap="round" class="smoke"/>`;
  }
  const bg = g(parent);
  bg.insertAdjacentHTML('beforeend', s);
  // Windows and doors on the front.
  const rows = o.rows ?? Math.max(1, Math.floor((h - 8) / 10));
  const cols = o.cols ?? Math.max(1, Math.floor(w / 10));
  const doorX = o.door === 'left' ? x0 + w * 0.22 : o.door === 'right' ? x1 - w * 0.22 : x;
  let front = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = x0 + (w / cols) * (c + 0.5), wy = top + 4 + r * 10;
      if (r === rows - 1 && o.door !== false && Math.abs(wx - doorX) < 5 && !o.shop) continue;   // the door is here
      if (o.shop && r === rows - 1) continue;
      const lit = art() < 0.68;
      const node = winNode(bg, wx - 2.2, wy, 4.4, 5.2, lit);
      if (art() < 0.3) toggles.push({ node, lit, next: rr(6, 30) });
    }
  }
  if (o.shop) {
    // A big lit display window full of good things, under a striped awning.
    const sw = w - 12, sy = BASE - 11;
    front += `<rect x="${f1(x0 + 3)}" y="${f1(sy)}" width="${f1(sw)}" height="9" fill="#ffe2a0"/>`;
    front += `<rect x="${f1(x0 + 3)}" y="${f1(sy)}" width="${f1(sw)}" height="9" fill="none" stroke="#5a3a2a" stroke-width=".8"/>`;
    for (let ix = x0 + 5; ix < x0 + 3 + sw - 1.5; ix += 2.6) {
      front += `<circle cx="${f1(ix)}" cy="${f1(sy + ar(5, 7.5))}" r="${f1(ar(0.7, 1.2))}" fill="${pick(o.goods)}"/>`;
    }
    const stripes = o.awning;
    const aw = w + 2, ax = x0 - 1;
    let a = '';
    for (let i = 0; i < 8; i++) a += `<path d="M${f1(ax + (aw / 8) * i)} ${f1(sy - 6)}h${f1(aw / 8)}v4.5q${f1(-aw / 16)} 1.6 ${f1(-aw / 8)} 0z" fill="${stripes[i % 2]}"/>`;
    front += a + `<path d="M${f1(ax)} ${f1(sy - 6.4)}h${f1(aw)}" stroke="#eef3fd" stroke-width="1.6" stroke-linecap="round"/>`;
    front += `<rect x="${f1(x - 7)}" y="${f1(sy - 12)}" width="14" height="4.2" rx="1" fill="#3a2a22"/><path d="M${f1(x - 5)} ${f1(sy - 9.9)}h10" stroke="#e0b860" stroke-width=".9" stroke-dasharray="1.4 .8"/>`;
    front += `<ellipse cx="${f1(x)}" cy="${f1(BASE + 3)}" rx="${f1(w * 0.6)}" ry="3.5" fill="url(#t-pool)"/>`;
    doors.push(x1 - 4.5);
    front += `<rect x="${f1(x1 - 7.5)}" y="${f1(BASE - 9)}" width="5" height="9" fill="#4a2a22"/><rect x="${f1(x1 - 6.8)}" y="${f1(BASE - 8)}" width="3.6" height="3" fill="${WARM}"/>`;
  } else if (o.door !== false) {
    front += `<rect x="${f1(doorX - 2.6)}" y="${f1(BASE - 9)}" width="5.2" height="9" fill="${o.doorColor || '#5a2a26'}"/>`;
    front += `<circle cx="${f1(doorX)}" cy="${f1(BASE - 6.2)}" r="1.5" fill="none" stroke="#2f6a3a" stroke-width="1"/><circle cx="${f1(doorX)}" cy="${f1(BASE - 5)}" r=".5" fill="#c1272d"/>`;
    front += `<rect x="${f1(doorX - 2.6)}" y="${f1(BASE - 10.6)}" width="5.2" height="1.4" fill="${WARM}" opacity=".9"/>`;
    front += `<ellipse cx="${f1(doorX)}" cy="${f1(BASE + 2)}" rx="7" ry="2.4" fill="url(#t-pool)" opacity=".7"/>`;
    doors.push(doorX);
  }
  bg.insertAdjacentHTML('beforeend', front);
  return bg;
}

const shade = c => {
  const n = parseInt(c.slice(1), 16);
  const k = v => Math.round(v * 0.72).toString(16).padStart(2, '0');
  return `#${k(n >> 16)}${k((n >> 8) & 255)}${k(n & 255)}`;
};

function win(x, y, w, h, lit) {
  return `<rect x="${f1(x - 0.5)}" y="${f1(y - 0.5)}" width="${f1(w + 1)}" height="${f1(h + 1)}" fill="#eef3fd" opacity=".8"/>` +
    `<rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${lit ? WARM : DARK}"/>` +
    `<path d="M${f1(x + w / 2)} ${f1(y)}v${f1(h)}M${f1(x)} ${f1(y + h / 2)}h${f1(w)}" stroke="#5a4a40" stroke-width=".45"/>`;
}

function winNode(parent, x, y, w, h, lit) {
  const n = g(parent);
  n.innerHTML = `<rect x="${f1(x - 0.5)}" y="${f1(y - 0.5)}" width="${f1(w + 1)}" height="${f1(h + 1)}" fill="#eef3fd" opacity=".8"/>
    <rect x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${DARK}"/>
    <rect class="lit" x="${f1(x)}" y="${f1(y)}" width="${f1(w)}" height="${f1(h)}" fill="${WARM}" opacity="${lit ? 1 : 0}"/>
    <rect x="${f1(x + 0.6)}" y="${f1(y + h * 0.55)}" width="${f1(w - 1.2)}" height="${f1(h * 0.4)}" fill="${WARM2}" opacity="${lit ? 0.5 : 0}" class="lit2"/>
    <path d="M${f1(x + w / 2)} ${f1(y)}v${f1(h)}M${f1(x)} ${f1(y + h / 2)}h${f1(w)}" stroke="#5a4a40" stroke-width=".45"/>
    <path d="M${f1(x - 0.8)} ${f1(y + h + 0.4)}h${f1(w + 1.6)}" stroke="#f4f7fe" stroke-width="1.2" stroke-linecap="round"/>`;
  return n;
}

function drawBackRow() {
  const back = g(layer, { opacity: 0.92 });
  for (const [x, w, h, wall, kind] of [[870, 26, 20, '#6a7090', 'gable'], [952, 30, 26, '#7a6a78', 'eave'], [1000, 22, 30, '#5e6a8a', 'gable'],
                                       [1168, 28, 24, '#6e6276', 'gable'], [1228, 34, 22, '#646e8c', 'eave'], [1276, 24, 18, '#706878', 'gable']]) {
    building(back, { x, w, h, base: BASE - 8, wall, kind, chimney: art() < 0.6 ? (art() < 0.5 ? -1 : 1) : 0, door: false, rows: 1 });
  }
}

function drawFrontRow() {
  const front = g(layer);
  building(front, { x: 852, w: 30, h: 22, wall: '#8a5a4a', chimney: -1, door: 'left', gableWindow: true });
  building(front, { x: 893, w: 36, h: 30, wall: '#9a4a40', kind: 'eave', chimney: 1, door: 'right' });
  building(front, { x: 936, w: 34, h: 26, wall: '#5a6a8a', shop: true, goods: ['#e04848', '#4aa0e0', '#f0c040', '#58c070'], awning: ['#c1272d', '#f4efe2'], chimney: -1, rows: 2 });
  building(front, { x: 975, w: 24, h: 32, wall: '#6a7a98', chimney: 1, gableWindow: true, door: 'left' });
  drawChurch(front, CHURCH.x);
  building(front, { x: 1160, w: 34, h: 24, wall: '#7a5a46', shop: true, goods: ['#e8c890', '#c08a50', '#f4e0b0', '#a06030'], awning: ['#2f7a46', '#f4efe2'], chimney: 1, rows: 2 });
  building(front, { x: 1202, w: 30, h: 28, wall: '#a0806a', kind: 'eave', chimney: -1 });
  building(front, { x: 1244, w: 34, h: 22, wall: '#8a6a7a', gableWindow: true, chimney: 1, door: 'right' });
  building(front, { x: 1284, w: 26, h: 26, wall: '#6a5a4a', kind: 'eave', door: 'left' });
}

// The church: white walls, a slate roof under snow, a square tower with a
// louvred belfry and a bell, a spire with a gold cross, and glowing
// stained-glass windows.
function drawChurch(parent, cx) {
  const c = g(parent);
  const w = 40, h = 26, top = BASE - h, x0 = cx - w / 2, x1 = cx + w / 2;
  const roofPeak = top - 15;
  const tw = 12, tTop = roofPeak - 16, bel = tTop - 9, spire = bel - 26;
  churchTop = spire - 5;
  c.innerHTML = `
    <path d="M${x0} ${BASE + 20}V${top}l-6 -2V${BASE + 20}Z" fill="#aeb7d0"/>
    <path d="M${cx} ${roofPeak}l-6 -2L${x0 - 7.5} ${top - 2}L${x0 - 1.5} ${top}Z" fill="#dfe6f6"/>
    <rect x="${x0}" y="${top}" width="${w}" height="${h + 20}" fill="url(#t-white)"/>
    <path d="M${x0 - 1.5} ${top}L${cx} ${roofPeak}L${x1 + 1.5} ${top}Z" fill="url(#t-white)"/>
    <path d="M${x0 - 1.5} ${top}L${cx} ${roofPeak}L${x1 + 1.5} ${top}" fill="none" stroke="#f6f9ff" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M${x0 - 1} ${top + 1.3}L${cx} ${roofPeak + 1.6}L${x1 + 1} ${top + 1.3}" fill="none" stroke="#7e88aa" stroke-width=".7"/>
    <rect x="${cx - tw / 2}" y="${tTop}" width="${tw}" height="${roofPeak - tTop + 4}" fill="url(#t-white)"/>
    <path d="M${cx - tw / 2} ${tTop}l-3 -1v${roofPeak - tTop + 3}l3 1z" fill="#aeb7d0"/>
    <rect x="${cx - tw / 2 - 1}" y="${tTop - 1.4}" width="${tw + 2}" height="1.8" fill="#f6f9ff"/>
    <rect x="${cx - tw / 2 + 0.5}" y="${bel}" width="${tw - 1}" height="9" fill="url(#t-white)"/>
    <path d="M${cx - 3.4} ${tTop - 0.5}v-5.5a3.4 3.4 0 0 1 6.8 0v5.5z" fill="#2a2f48"/>
    <path d="M${cx - 2.6} ${tTop - 2.6}h5.2M${cx - 2.6} ${tTop - 4.2}h5.2" stroke="#5a6078" stroke-width=".5"/>
    <g class="bell"><path d="M${cx - 1.6} ${tTop - 2.2}q0 -3 1.6 -3.2q1.6 .2 1.6 3.2z" fill="#d4a94a"/></g>
    <path d="M${cx - tw / 2 - 0.5} ${bel}L${cx} ${spire}L${cx + tw / 2 + 0.5} ${bel}Z" fill="#3e4566"/>
    <path d="M${cx} ${spire}L${cx - tw / 2 - 0.5} ${bel}l-2.4 -1L${cx} ${spire}Z" fill="#2c3150"/>
    <path d="M${cx - 2} ${bel - 6}l1.6 -9M${cx + 1.4} ${bel - 3}l-.4 -7M${cx - 4.6} ${bel - 1}l2.6 -6" stroke="#dfe6f6" stroke-width=".9" stroke-linecap="round" opacity=".8"/>
    <path d="M${cx - tw / 2 - 0.5} ${bel}h${tw + 1}" stroke="#f6f9ff" stroke-width="1.4"/>
    <path d="M${cx} ${spire}v-5M${cx - 1.8} ${spire - 3.4}h3.6" stroke="#e8c060" stroke-width="1.1" stroke-linecap="round"/>
    <circle cx="${cx}" cy="${top - 6}" r="3.2" fill="url(#t-stain)"/><circle cx="${cx}" cy="${top - 6}" r="3.2" fill="none" stroke="#5a4a5a" stroke-width=".5"/>
    <path d="M${cx} ${top - 9.2}v6.4M${cx - 3.2} ${top - 6}h6.4" stroke="#5a4a5a" stroke-width=".4"/>
    ${[-13, -6.5, 6.5, 13].map(dx => `<path d="M${cx + dx - 2} ${BASE - 9}v-8a2 2 0 0 1 4 0v8z" fill="url(#t-stain)"/><path d="M${cx + dx - 2} ${BASE - 9}v-8a2 2 0 0 1 4 0v8z" fill="none" stroke="#5a4a5a" stroke-width=".5"/>`).join('')}
    <path d="M${cx - 3.6} ${BASE}v-9a3.6 3.6 0 0 1 7.2 0v9z" fill="#6a3a2a"/>
    <path d="M${cx} ${BASE}v-12.4" stroke="#3a2018" stroke-width=".6"/>
    <path d="M${cx - 2.8} ${BASE - 9.4}a2.8 2.8 0 0 1 5.6 0z" fill="${WARM}"/>
    <ellipse cx="${cx}" cy="${BASE + 3}" rx="14" ry="3.6" fill="url(#t-pool)"/>
    <path d="M${x0 + 2} ${BASE - 0.3}h${w - 4}" stroke="#f4f7fe" stroke-width="1.4"/>`;
  bellNode = c.querySelector('.bell');
  doors.push(cx);
  hit(c, { label: 'The church: ring its bell', size: 24, tap: ringBell });
}

function ringBell() {
  const x = CHURCH.x, y = churchTop + 20;
  for (let i = 0; i < 3; i++) playBell(196, { x, y, gain: 0.55, delay: i * 1.7, length: 3.2, bright: 0.6 });
  if (S.mode === 'outside') emit('note', x, y, 3, { space: 'world', spread: 14, vy: -20 });
  tween(5, q => bellNode.setAttribute('transform', `rotate(${f1(Math.sin(q * 5 * Math.PI * 2 / 1.7) * 24 * (1 - q * 0.6))} ${CHURCH.x} ${churchTop + 26})`));
  bellRings++;
}
let bellRings = 0;

// The square: a Christmas tree with twinkling lights, two lamp posts and a
// garland strung across.
function drawSquare() {
  const sq = g(layer);
  const tx = 1062, ty = BASE + 1;
  let lights = ['', '', ''];
  const COLS = ['#ff5a5a', '#ffd84a', '#6ad0ff', '#ff9a3a', '#b38cff'];
  for (let i = 0; i < 26; i++) {
    const t = art(), y = ty - 6 - t * 26, hw = 1 + (1 - t) * 8.5;
    const x = tx + ar(-hw, hw);
    lights[i % 3] += `<circle cx="${f1(x)}" cy="${f1(y)}" r=".9" fill="${pick(COLS)}"/>`;
  }
  sq.innerHTML = `
    <ellipse cx="${tx}" cy="${ty + 1}" rx="16" ry="3.5" fill="url(#t-pool)"/>
    <rect x="${tx - 1}" y="${ty - 6}" width="2" height="6" fill="#3a2a22"/>
    <path d="M${tx} ${ty - 34}L${tx + 6} ${ty - 22}h-2.5L${tx + 9} ${ty - 13}h-3L${tx + 11} ${ty - 5}H${tx - 11}l5 -8h-3l5 -9h-2.5Z" fill="#1f4a34"/>
    <path d="M${tx} ${ty - 34}L${tx + 6} ${ty - 22}h-2.5L${tx + 9} ${ty - 13}h-3L${tx + 11} ${ty - 5}H${tx}Z" fill="#163a28"/>
    <path d="M${tx - 5} ${ty - 22}h9M${tx - 8} ${ty - 13}h13M${tx - 10} ${ty - 5.3}h19" stroke="#eef3fd" stroke-width="1" stroke-linecap="round" opacity=".8"/>
    ${lights.map((l, k) => `<g class="twinkle t${k}">${l}</g>`).join('')}
    <path d="M${tx} ${ty - 37.5}l1 2.4l2.5 .2l-1.9 1.6l.6 2.5l-2.2 -1.3l-2.2 1.3l.6 -2.5l-1.9 -1.6l2.5 -.2z" fill="#ffe27a"/>
    <path d="M${tx - 8} ${ty + 0.5}h4v-2.6h-4zM${tx + 4} ${ty + 0.5}h3.4v-3.2h-3.4z" fill="#c1272d"/><path d="M${tx - 6} ${ty - 2.1}v2.6M${tx + 5.7} ${ty - 2.7}v3.2" stroke="#f0c040" stroke-width=".6"/>`;
  // Lamp posts and a garland strung between them across the square.
  let posts = '';
  for (const lx of [1024, 1090]) {
    posts += `<rect x="${lx - 0.6}" y="${BASE - 19}" width="1.2" height="19" fill="#1a1d26"/><rect x="${lx - 1.8}" y="${BASE - 23}" width="3.6" height="4" fill="#ffe2a0"/><path d="M${lx - 2.4} ${BASE - 23}h4.8l-2.4 -2z" fill="#1a1d26"/>`;
    posts += `<circle cx="${lx}" cy="${BASE - 21}" r="7" fill="url(#w-lamp)" opacity=".75"/>`;
  }
  let bulbs = '';
  for (let i = 1; i < 12; i++) {
    const t = i / 12, x = 1024 + 66 * t, y = BASE - 22 + Math.sin(t * Math.PI) * 6;
    bulbs += `<circle cx="${f1(x)}" cy="${f1(y + 0.8)}" r=".7" fill="${COLS[i % COLS.length]}"/>`;
  }
  sq.insertAdjacentHTML('beforeend', posts + `<path d="M1024 ${BASE - 22}Q1057 ${BASE - 10} 1090 ${BASE - 22}" fill="none" stroke="#2a5a3a" stroke-width=".9"/><g class="twinkle t1">${bulbs}</g>`);
}

// The snowy street in front, with cart ruts, and the road down to the stone bridge.
function drawStreet() {
  const n = noise1(515);
  const pts = [];
  for (let x = SPAN[0] - 30; x <= SPAN[1] + 30; x += 10) pts.push(`${x} ${f1(BASE - 0.5 + n(x / 40) * 0.8)}`);
  // The ends slope gently down into the bank, so the street has no edge.
  const a = SPAN[0] - 30, b = SPAN[1] + 30;
  layer.insertAdjacentHTML('beforeend', `
    <path d="M${a - 60} 466Q${a - 20} ${BASE - 0.5} ${a} ${BASE - 0.5}L${pts.join('L')}Q${b + 20} ${BASE - 0.5} ${b + 60} 466L${b + 60} 472L${a - 60} 472Z" fill="#c9d3ee"/>
    <path d="M${SPAN[0] - 20} ${BASE + 3}H${SPAN[1] + 20}M${SPAN[0] - 10} ${BASE + 5.5}H${SPAN[1] + 10}" stroke="#aeb9d8" stroke-width=".8" opacity=".8"/>`);
  // The road from the bridge's far end up into the square, drawn over the bank.
  const road = g(S.world.bridge);
  S.world.bridge.prepend(road);
  road.innerHTML = `<path d="M995 470L1012 470L1056 ${BASE + 6}L1040 ${BASE + 6}Z" fill="#d3dbf0"/>
    <path d="M1000 470L1044 ${BASE + 6}M1007 470L1051 ${BASE + 6}" stroke="#b4bfdc" stroke-width=".8"/>`;
}

// --- townsfolk -----------------------------------------------------------------------------------
const SKIN = ['#f3cfa8', '#d9a57a', '#a8704a', '#f0c8a0', '#c48a5a'];
const COATS = ['#2f5fa8', '#c1272d', '#2f7a46', '#7a4a8a', '#3a3a48', '#8a5a30', '#b8862a'];
const HATS = {
  beanie: c => `<path d="M-1.4 -9.4a1.5 1.5 0 0 1 2.9 0z" fill="${c}"/><circle cx=".05" cy="-10.9" r=".55" fill="#f4efe2"/>`,
  top: () => `<rect x="-1.1" y="-12.4" width="2.3" height="2.6" fill="#1e1e24"/><rect x="-1.8" y="-10" width="3.6" height=".6" fill="#1e1e24"/>`,
  bonnet: c => `<path d="M-1.6 -8.6q-.2 -2.8 1.7 -2.8q1.9 0 1.7 2.8" fill="${c}"/><path d="M-1.3 -8.4l-.3 1.2" stroke="${c}" stroke-width=".4"/>`,
  bare: c => `<path d="M-1.3 -9.4a1.4 1.4 0 0 1 2.7 -.2z" fill="${c}"/>`,
};

// A person facing right, feet at 0, about 11 tall.
function personSvg(p, cls = '') {
  return `<g class="${cls}">
    <path class="lb" d="M-.4 -3.4v3.4h1" stroke="${shade(p.legs)}" stroke-width="1.1" stroke-linecap="round" fill="none"/>
    <path class="lf" d="M.3 -3.4v3.4h1" stroke="${p.legs}" stroke-width="1.15" stroke-linecap="round" fill="none"/>
    <path d="M-1.9 -2.6L-1.3 -7.4Q0 -8.1 1.3 -7.4L1.9 -2.6Q0 -2 -1.9 -2.6Z" fill="${p.coat}"/>
    <path d="M.9 -7.2L1.9 -2.6Q1.2 -2.3 .4 -2.4Z" fill="#000" opacity=".18"/>
    <path class="arm" d="M.1 -6.8l.5 3.1" stroke="${shade(p.coat)}" stroke-width="1.05" stroke-linecap="round"/>
    <rect x="-1.3" y="-7.9" width="2.7" height="1" rx=".45" fill="${p.scarf}"/>
    <circle cx=".15" cy="-8.9" r="1.4" fill="${p.skin}"/>
    <circle cx=".9" cy="-9.1" r=".22" fill="#222"/>
    ${HATS[p.hat](p.hatColor)}
    ${p.carry || ''}
  </g>`;
}

function makeWalker(def) {
  const node = g(folk, { opacity: 0 });
  const faces = {};
  for (const dir of [1, -1]) {
    const f = g(node, { transform: dir < 0 ? 'scale(-1 1)' : '', display: 'none' });
    f.innerHTML = def.svg;
    faces[dir] = {
      node: f,
      lf: [...f.querySelectorAll('.lf')], lb: [...f.querySelectorAll('.lb')], arm: [...f.querySelectorAll('.arm')],
      dog: f.querySelector('.dog'), sled: f.querySelector('.tsled'),
    };
  }
  const w = {
    ...def, node, faces, dir: 1, x: def.x, y: BASE + def.dy, state: 'inside', wait: def.wait ?? rr(0, 6),
    alpha: 0, phase: rr(0, 6), last: '',
  };
  setFace(w, 1);
  walkers.push(w);
  return w;
}

function setFace(w, dir) {
  w.dir = dir;
  w.faces[1].node.setAttribute('display', dir > 0 ? 'inline' : 'none');
  w.faces[-1].node.setAttribute('display', dir < 0 ? 'inline' : 'none');
}

function makeWalkers() {
  const person = (o = {}) => ({
    coat: o.coat ?? pick(COATS), legs: o.legs ?? '#2a2a34', scarf: o.scarf ?? pick(['#c1272d', '#f0c040', '#2f7a46', '#f4efe2']),
    skin: o.skin ?? pick(SKIN), hat: o.hat ?? pick(['beanie', 'top', 'bonnet', 'bare']), hatColor: o.hatColor ?? pick(['#c1272d', '#2f5fa8', '#2f7a46', '#5a3a2a', '#f4efe2']),
    carry: o.carry,
  });
  const parcels = `<g transform="translate(1.3 -4.4)"><rect x="0" y="-1.6" width="2.6" height="2.4" fill="#c1272d"/><rect x=".4" y="-3.4" width="1.8" height="1.8" fill="#2f7a46"/><path d="M1.3 -3.4v4.2M0 -.4h2.6" stroke="#f0c040" stroke-width=".35"/></g>`;
  const lantern = `<g transform="translate(1.1 -3.6)"><path d="M0 0v1" stroke="#222" stroke-width=".3"/><rect x="-.6" y="1" width="1.2" height="1.6" fill="#ffd98a"/><circle cx="0" cy="1.8" r="2.2" fill="#ffd98a" opacity=".25"/></g>`;
  const defs = [
    { x: 860, dy: 1.5, speed: 7, svg: personSvg(person({ hat: 'top', coat: '#3a3a48', scarf: '#c1272d', carry: parcels })) },
    { x: 1000, dy: 2.5, speed: 6, svg: personSvg(person({ hat: 'bonnet', coat: '#7a4a8a', hatColor: '#c1272d' })) + `<g transform="translate(-3.4 0)">${personSvg(person({ hat: 'top', coat: '#2f3a5a', legs: '#1e1e24' }))}</g>` },
    { x: 1180, dy: 3, speed: 8, svg: `<g transform="scale(.8)">${personSvg(person({ hat: 'beanie', coat: '#c1272d', hatColor: '#2f7a46' }))}</g>` +
      `<g class="tsled"><path d="M-10.5 -.6h6.4q1 0 1.4 -.9" stroke="#8a3a2a" stroke-width=".7" fill="none"/><rect x="-10" y="-2" width="5.6" height="1.2" fill="#a0522d"/><path d="M-4.2 -1.4L-.4 -5" stroke="#6a5a4a" stroke-width=".3"/></g>` },
    { x: 1250, dy: 1, speed: 6.5, svg: personSvg(person({ hat: 'beanie', coat: '#2f7a46', hatColor: '#c1272d' })) +
      `<g class="dog" transform="translate(5 0)"><path d="M-2 -2.4h3.4q1 0 1.4 -.8l.8 -.6l.2 1.4q-.2 .8 -1 1.2l-.2 1.2M-1.6 -1.6v1.6M-.8 -1.6v1.6M.6 -1.6v1.6M1.4 -1.6v1.6" stroke="#6a4a2a" stroke-width=".9" stroke-linecap="round" fill="#6a4a2a"/><path d="M-2 -2.2l-1.2 -1" stroke="#6a4a2a" stroke-width=".6" stroke-linecap="round"/></g>` +
      `<path d="M.8 -4.2Q2.5 -2 3.6 -2.6" stroke="#c1272d" stroke-width=".25" fill="none"/>` },
    { x: 920, dy: 2, speed: 7.5, svg: personSvg(person({ hat: 'bare', hatColor: '#3a2418', coat: '#b8862a', carry: lantern })) },
    { x: 1130, dy: 0.5, speed: 6, svg: personSvg(person({ hat: 'bonnet', coat: '#2f5fa8', hatColor: '#f4efe2', carry: parcels })) },
    { x: 1040, dy: 3.5, speed: 7, svg: personSvg(person({ hat: 'beanie', coat: '#8a5a30', hatColor: '#f0c040' })) },
  ];
  defs.forEach((d, i) => {
    const w = makeWalker(d);
    // Some start out walking, some indoors.
    if (i % 2 === 0) { w.state = 'walk'; w.alpha = 1; w.target = pickDoor(w.x); setFace(w, w.target > w.x ? 1 : -1); }
  });
}

function pickDoor(from) {
  const far = doors.filter(d => Math.abs(d - from) > 30);
  return pick(far.length ? far : doors);
}

function makeCarolers() {
  // Three singers facing us by the tree, with songbooks.
  const SING = [['#c1272d', '#f4efe2', 'bonnet'], ['#2f5fa8', '#c1272d', 'top'], ['#2f7a46', '#f0c040', 'beanie']];
  SING.forEach(([coat, scarf, hat], i) => {
    const x = 1036 + i * 5, y = BASE + 2.5 + (i % 2) * 0.8;
    const n = g(folk, { transform: `translate(${x} ${y})` });
    const skin = SKIN[(i * 2) % SKIN.length];
    n.innerHTML = `
      <path d="M-.7 -3v3M.7 -3v3" stroke="#2a2a34" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M-2 -2.4L-1.4 -7.4Q0 -8.1 1.4 -7.4L2 -2.4Q0 -1.8 -2 -2.4Z" fill="${coat}"/>
      <rect x="-1.5" y="-7.9" width="3" height="1" rx=".45" fill="${scarf}"/>
      <rect x="-1.6" y="-6" width="3.2" height="2.2" fill="#f4efe2"/><path d="M0 -6v2.2" stroke="#8a2a2a" stroke-width=".3"/>
      <circle cx="0" cy="-9" r="1.4" fill="${skin}"/>
      <circle cx="-.5" cy="-9.2" r=".2" fill="#222"/><circle cx=".5" cy="-9.2" r=".2" fill="#222"/><ellipse class="mouth" cx="0" cy="-8.3" rx=".3" ry=".35" fill="#6a2a2a"/>
      ${HATS[hat]('#c1272d').replace('cx=".05"', 'cx="0"')}`;
    carolers.push({ node: n, x, y, phase: i * 1.3, last: '' });
  });
}

// --- life --------------------------------------------------------------------------------------------
function visible() {
  if (S.scene) return false;
  if (S.mode === 'outside') return yardCam.x < SPAN[1] + 20 && yardCam.x + yardCam.w > SPAN[0] - 20;
  return nearView(1040, 160);
}

function update(t, dt) {
  if (still) return;
  // Lights go on and off now and then, seen or not.
  for (const w of toggles) {
    w.next -= dt;
    if (w.next <= 0) {
      w.next = rr(12, 40);
      w.lit = !w.lit;
      w.node.querySelector('.lit').setAttribute('opacity', w.lit ? 1 : 0);
      w.node.querySelector('.lit2').setAttribute('opacity', w.lit ? 0.5 : 0);
    }
  }
  if (!visible()) { stepFolk(dt, false); return; }
  stepFolk(dt, every(2));
  if (every(6)) { twinkle(lightTw, t); sway(smokes, t); }
  if (!every(2)) return;
  for (const c of carolers) {
    const a = reducedMotion ? 0 : Math.sin(t * 2.2 + c.phase) * 3;
    const tr = `translate(${c.x} ${c.y}) rotate(${a.toFixed(1)})`;
    if (tr !== c.last) { c.node.setAttribute('transform', tr); c.last = tr; }
  }
  if (S.mode === 'outside' && !reducedMotion && Math.random() < dt * 0.5) emit('note', 1041, BASE - 14, 1, { space: 'world', spread: 6, vy: -14, scale: 0.6 });
}

// Walkers go on whether seen or not; drawing waits for when they are.
function stepFolk(dt, draw) {
  for (const w of walkers) {
    if (w.state === 'walk') {
      const step = w.speed * dt * (reducedMotion ? 0.6 : 1);
      w.x += w.dir * step;
      w.phase += step * 0.55;
      if ((w.dir > 0 && w.x >= w.target) || (w.dir < 0 && w.x <= w.target)) {
        w.x = w.target;
        w.state = 'enter';
      }
    } else if (w.state === 'enter') {
      w.alpha = Math.max(0, w.alpha - dt * 1.6);
      if (w.alpha === 0) { w.state = 'inside'; w.wait = rr(4, 16); }
    } else if (w.state === 'inside') {
      w.wait -= dt;
      if (w.wait <= 0) {
        // Out again, already facing the way they will go.
        w.target = pickDoor(w.x);
        setFace(w, w.target > w.x ? 1 : -1);
        w.state = 'exit';
      }
    } else if (w.state === 'exit') {
      w.alpha = Math.min(1, w.alpha + dt * 1.6);
      if (w.alpha === 1) w.state = 'walk';
    }
    if (!draw) continue;
    const walking = w.state === 'walk';
    const swing = walking && !reducedMotion ? Math.sin(w.phase) : 0;
    const bob = walking && !reducedMotion ? Math.abs(Math.sin(w.phase)) * 0.35 : 0;
    const tr = `translate(${w.x.toFixed(1)} ${(w.y - bob).toFixed(2)})`;
    const key = tr + w.alpha.toFixed(2) + swing.toFixed(2);
    if (key === w.last) continue;
    w.last = key;
    setAttr(w.node, 'transform', tr);
    setAttr(w.node, 'opacity', w.alpha.toFixed(2));
    const f = w.faces[w.dir];
    const a = (swing * 26).toFixed(0);
    for (const l of f.lf) setAttr(l, 'transform', `rotate(${a} 0 -3.4)`);
    for (const l of f.lb) setAttr(l, 'transform', `rotate(${-a} 0 -3.4)`);
    for (const l of f.arm) setAttr(l, 'transform', `rotate(${(-swing * 22).toFixed(0)} 0 -6.8)`);
    if (f.dog) setAttr(f.dog, 'transform', `translate(5 ${(-Math.abs(Math.sin(w.phase * 1.6)) * 0.4).toFixed(2)})`);
  }
}

export const townApi = { walkers, carolers, doors, ringBell, get bellRings() { return bellRings; }, toggles };
