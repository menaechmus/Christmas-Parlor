// The night outside: sky, moon and stars, drifting clouds (and the heavier
// ones that roll in with the snow, weather.js), snowy hills with a
// farmhouse, the lane with its street lights, the creek and its little stone
// bridge with gas lamps, the yard, the sledding hill and the front of the
// house. It is drawn in room units, lined up with the windows (see scene.js).
//
// It goes right round the room: whatever lies at x lies again at x ± PERIOD
// (the panorama's width), so windows on every wall see one seamless
// landscape however the wrapped layers are shifted (pano.js wrap). Noise is
// periodic (pnoise), waves fit a whole number of times into a period, and
// scattered details are drawn at each of their copies (copies()).

import { el, g, makeRng, noise1, smoothPath, f1, clamp, mix, setAttr, smooth } from '../core/util.js';
import { onFrame, still, reducedMotion, time, every } from '../core/loop.js';
import { S, WINDOWS, DOOR } from '../core/scene.js';
import { twinkle, smokeIn, sway } from '../core/ambient.js';
import { wrap, wrapNear } from '../core/pano.js';
import { cullable, cullTo } from '../core/cull.js';
import { nearView, yardCam, roomCam } from '../core/camera.js';
import { clockNow, onTimeChange } from '../core/clock.js';
import { sky, refreshSky, onPath } from '../core/daylight.js';
import { wx } from './weather.js';

const art = makeRng(1225);
const ar = (a, b) => a + art() * (b - a);

export const PERIOD = 6000;
const X0 = -3400, X1 = 5400;          // drawn range: a period with a margin each side
// The places a detail at x is drawn: x and its copies a period either side.
export const copies = (x, pad = 300) => [x - PERIOD, x, x + PERIOD].filter(c => c > X0 - pad && c < X1 + pad);
// Smooth noise in [-1, 1] repeating exactly every PERIOD: `cells` random
// values round the period, eased between.
export function pnoise(seed, cells) {
  const r = makeRng(seed);
  const table = Array.from({ length: cells }, () => r() * 2 - 1);
  const step = PERIOD / cells;
  const at = i => table[((i % cells) + cells) % cells];
  return x => {
    const u = x / step, i = Math.floor(u), f = u - i;
    return at(i) + (at(i + 1) - at(i)) * f * f * (3 - 2 * f);
  };
}
// A sine that fits `cycles` times into a period.
export const wave = (x, cycles) => Math.sin((x / PERIOD) * cycles * 2 * Math.PI);

// The moon: where it is now (it crosses the sky by night, daylight.js); it
// was drawn at HOME, and the creek's shimmer under it too.
export const MOON = { x: 514, y: 312, r: 24, up: true };
const HOME = { x: 514, y: 312 };
export const GROUND_Y = 540;          // where the yard's snow meets the creek bank
export const HILL = { x0: 1240, crest: 1800, x1: 2560 };

// The sledding hill's surface height at x (and the yard's, off the hill).
export function hillY(x) {
  if (x <= HILL.x0) return 560 + Math.sin(x * 0.004) * 6;
  if (x >= HILL.x1) return 560;
  if (x < HILL.crest) {
    const p = (x - HILL.x0) / (HILL.crest - HILL.x0);
    // Up from the yard, with a bump two thirds of the way down for jumps.
    const bump = Math.exp(-(((p - 0.33) / 0.05) ** 2)) * 14;
    return 560 - 165 * (0.5 - 0.5 * Math.cos(Math.PI * p)) - bump;
  }
  const p = (x - HILL.crest) / (HILL.x1 - HILL.crest);
  return 395 + 165 * (0.5 - 0.5 * Math.cos(Math.PI * p));
}

// The far edge of the yard's snow at x: the near bank of the creek, or the hill's top.
export const yardTop = x => x > HILL.x0 - 40 && x < HILL.x1 + 40 ? hillY(x) : 540 + wave(x, 5) * 8 + wave(x, 15) * 3;

const flames = [];   // lamps that flicker: { glow, pool, reflection, base, seed, gas }
const clouds = [];
// The clouds that come with the snow: { nodes: [it, twin −PERIOD, twin +PERIOD], x, y, speed, w, need }.
const storms = [];
export const stormClouds = storms;   // for the driver's checks
let overcast, veil, painted = -1;   // the snow clouds' group and the grey over the sky; the cover last drawn (in 40ths)
const weatherStops = [];            // the snow clouds' and the veil's stops, night colour to day colour
let halo, moonWrap, moonGroup, shimmer, dayRect, duskRect, starsG, sunWrap, sunDisc, sunGlow, lastMinute = -1;
const starTw = [[], [], []], farmSmoke = [];   // the twinkling stars, by group; the farmhouse's smoke
const glowStops = [], cloudStops = [];   // the lamp-glow gradients' stops, faded by day; the clouds', whitened

export function buildWorld(svg) {
  const defs = el('defs', {}, svg);
  defs.innerHTML = `
    <linearGradient id="w-sky" x1="0" y1="-500" x2="0" y2="430" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#05081c"/><stop offset=".55" stop-color="#0f1740"/>
      <stop offset=".85" stop-color="#22305e"/><stop offset="1" stop-color="#3b4878"/>
    </linearGradient>
    <radialGradient id="w-halo"><stop offset="0" stop-color="#e8eeff" stop-opacity=".5"/>
      <stop offset=".25" stop-color="#c9d6ff" stop-opacity=".18"/><stop offset="1" stop-color="#9fb2ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-moon" cx=".4" cy=".38" r=".7"><stop offset="0" stop-color="#fffdf2"/>
      <stop offset=".7" stop-color="#f1ecd6"/><stop offset="1" stop-color="#d9d2b6"/></radialGradient>
    <radialGradient id="w-lamp"><stop offset="0" stop-color="#fff6d6" stop-opacity="1"/>
      <stop offset=".18" stop-color="#ffd98a" stop-opacity=".7"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-gas"><stop offset="0" stop-color="#fff0c0" stop-opacity="1"/>
      <stop offset=".2" stop-color="#ffc56a" stop-opacity=".65"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-pool"><stop offset="0" stop-color="#ffe2a0" stop-opacity=".55"/>
      <stop offset="1" stop-color="#ffd080" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-cloud"><stop offset="0" stop-color="#7c88b0" stop-opacity=".55"/>
      <stop offset=".6" stop-color="#5d6a96" stop-opacity=".3"/><stop offset="1" stop-color="#4a5684" stop-opacity="0"/></radialGradient>
    <linearGradient id="w-snow" x1="0" y1="380" x2="0" y2="760" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#c3cde8"/><stop offset=".4" stop-color="#dde4f5"/><stop offset="1" stop-color="#b2bedc"/>
    </linearGradient>
    <linearGradient id="w-far" x1="0" y1="370" x2="0" y2="430" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#8f9cc8"/><stop offset="1" stop-color="#55628f"/>
    </linearGradient>
    <linearGradient id="w-water" x1="0" y1="470" x2="0" y2="510" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#2b3b6a"/><stop offset="1" stop-color="#121b38"/>
    </linearGradient>
    <linearGradient id="w-mhaze" x1="0" y1="250" x2="0" y2="402" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3a4776" stop-opacity="0"/><stop offset=".55" stop-color="#3a4776" stop-opacity=".25"/><stop offset="1" stop-color="#3b4878" stop-opacity=".9"/>
    </linearGradient>
    <linearGradient id="w-foot" x1="0" y1="330" x2="0" y2="405" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#3f4b78"/><stop offset="1" stop-color="#46537f"/>
    </linearGradient>
    <linearGradient id="w-day" x1="0" y1="-500" x2="0" y2="440" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#355f9c"/><stop offset=".6" stop-color="#6a94c8"/><stop offset="1" stop-color="#b4c8e2"/>
    </linearGradient>
    <linearGradient id="w-dusk" x1="0" y1="200" x2="0" y2="440" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#f29a6e" stop-opacity="0"/><stop offset=".55" stop-color="#f0a07c" stop-opacity=".55"/><stop offset="1" stop-color="#ffd09a" stop-opacity=".9"/>
    </linearGradient>
    <radialGradient id="w-sunglow"><stop offset="0" stop-color="#fff6d6" stop-opacity=".95"/>
      <stop offset=".18" stop-color="#ffe7a8" stop-opacity=".45"/><stop offset="1" stop-color="#ffd890" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-storm" cy=".6"><stop offset="0" stop-color="#6c7599" data-day="#f7f8fb" stop-opacity="1"/>
      <stop offset=".6" stop-color="#5a6488" data-day="#e6e9ef" stop-opacity=".8"/><stop offset="1" stop-color="#4d5679" data-day="#d6dae2" stop-opacity="0"/></radialGradient>
    <radialGradient id="w-stormbase" cy=".35"><stop offset="0" stop-color="#252b47" data-day="#8d96aa" stop-opacity=".95"/>
      <stop offset=".6" stop-color="#2a3150" data-day="#9ea6b8" stop-opacity=".65"/><stop offset="1" stop-color="#2e3555" data-day="#b0b7c6" stop-opacity="0"/></radialGradient>
    <linearGradient id="w-overcast" x1="0" y1="-500" x2="0" y2="440" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#1c2240" data-day="#9ea6b6"/><stop offset="1" stop-color="#3a4468" data-day="#ccd1da"/>
    </linearGradient>`;
  for (const id of ['w-lamp', 'w-gas', 'w-pool']) {
    for (const st of defs.querySelectorAll(`#${id} stop`)) glowStops.push({ st, base: Number(st.getAttribute('stop-opacity') ?? 1) });
  }
  // The clouds turn from night's grey-blue to white by day.
  for (const st of defs.querySelectorAll('#w-cloud stop')) cloudStops.push({ st, color: st.getAttribute('stop-color'), base: Number(st.getAttribute('stop-opacity') ?? 1) });
  // So do the snow clouds and the grey they bring, to their own day colours.
  for (const st of defs.querySelectorAll('#w-storm stop, #w-stormbase stop, #w-overcast stop')) weatherStops.push({ st, night: st.getAttribute('stop-color'), day: st.dataset.day });

  const W = {};
  for (const name of ['sky', 'far', 'mid', 'creek', 'yard', 'bridge', 'sled', 'house', 'snowman', 'play', 'front']) {
    W[name] = g(svg, { id: `W-${name}` });
    wrap(W[name], 1000, 'world');
  }
  S.world = W;

  drawSky(W.sky);
  drawFar(W.far);
  drawMid(W.mid);
  drawCreek(W.creek);
  drawBridge(W.bridge);
  drawYard(W.yard);
  drawBackfields(W.yard);
  // The yard's pines stand nearer than the sledding lane, so the sledders
  // pass behind them (the sled layer lies between the yard and the house).
  // They are kept in order of where they stand (data-base, the y of their
  // feet), so scenery.js can slot bushes and bare trees in among them.
  const pinesFront = g(W.house, { id: 'W-pines' });
  W.house.prepend(pinesFront);
  W.pinesFront = pinesFront;
  for (const p of S.pines.slice().sort((a, b) => a.y - b.y)) {
    p.node.dataset.base = p.y;
    pinesFront.appendChild(p.node);
  }

  onFrame(update, 20);
  applySky();
  onTimeChange(applySky);
  return W;
}

// --- sky -----------------------------------------------------------------------
function drawSky(layer) {
  el('rect', { x: X0 - 300, y: -900, width: X1 - X0 + 600, height: 1500, fill: 'url(#w-sky)' }, layer);
  // By day a blue sky over the night one; at dawn and dusk a glow low down.
  dayRect = el('rect', { x: X0 - 300, y: -900, width: X1 - X0 + 600, height: 1500, fill: 'url(#w-day)', opacity: 0 }, layer);
  duskRect = el('rect', { x: X0 - 300, y: 150, width: X1 - X0 + 600, height: 300, fill: 'url(#w-dusk)', opacity: 0 }, layer);
  starsG = g(layer, { class: 'stars' });
  let dim = '', bright = '';
  for (let i = 0; i < 420; i++) {
    const x = ar(-1800, 3800), y = ar(-700, 400);
    if (y > 330 + art() * 80) continue;
    const r = art() < 0.12 ? ar(1.4, 2.2) : ar(0.5, 1.3);
    for (const cx of copies(x)) {
      const dot = `M${f1(cx - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0z`;
      if (r > 1.4) bright += dot; else dim += dot;
    }
  }
  el('path', { d: dim, fill: '#cfd8ff', opacity: 0.75 }, starsG);
  // The brighter stars twinkle (ambient.js, in three groups out of step).
  for (let k = 0; k < 3; k++) {
    const parts = bright.split('z').filter((_, i) => i % 3 === k).join('z') + 'z';
    starTw[k].push(el('path', { d: parts, fill: '#fff8e8' }, starsG));
  }
  // A few with a cross of light.
  const crosses = g(starsG);
  starTw[1].push(crosses);
  for (const [x0, y] of [[420, 230], [1320, 236], [860, 120], [1530, 300], [140, 160], [1960, 200], [-200, 260], [2400, 140], [3300, 180], [-1500, 210]]) for (const x of copies(x0)) {
    g(crosses, { transform: `translate(${x} ${y})` },
      `<path d="M0 -7L1 -1L7 0L1 1L0 7L-1 1L-7 0L-1 -1Z" fill="#fffbe8"/><circle r="1.6" fill="#fff"/>`);
  }
  halo = el('circle', { cx: MOON.x, cy: MOON.y, r: 210, fill: 'url(#w-halo)' }, layer);
  moonWrap = g(layer, { transform: `translate(${MOON.x} ${MOON.y})` });
  moonGroup = g(moonWrap, {}, `
    <circle r="${MOON.r}" fill="url(#w-moon)"/>
    <g fill="#cfc7a6" opacity=".55">
      <circle cx="-9" cy="-6" r="6"/><circle cx="8" cy="8" r="4.5"/>
      <circle cx="11" cy="-10" r="3"/><circle cx="-4" cy="13" r="2.5"/>
    </g>`);
  // The sun, by day, low across the winter sky.
  sunWrap = g(layer, { class: 'sun', display: 'none' });
  sunGlow = el('circle', { r: 150, fill: 'url(#w-sunglow)' }, sunWrap);
  el('circle', { r: 34, fill: '#fff1b8', opacity: 0.35 }, sunWrap);
  sunDisc = el('circle', { r: 23, fill: '#ffe9a0', stroke: '#ffd97a', 'stroke-width': 2 }, sunWrap);
  const cl = g(layer);
  for (let i = 0; i < 5; i++) {
    const c = g(cl);
    const w = ar(180, 300);
    for (let k = 0; k < 5; k++) {
      el('ellipse', { cx: ar(-w / 2, w / 2), cy: ar(-12, 12), rx: ar(60, 110), ry: ar(20, 34), fill: 'url(#w-cloud)' }, c);
    }
    // Twins a period either side drift with it.
    const twins = [c.cloneNode(true), c.cloneNode(true)];
    for (const t of twins) cl.appendChild(t);
    clouds.push({ node: c, twins, x: ar(-1600, 3600), y: ar(110, 320), speed: ar(5, 11), w });
  }
  drawOvercast(layer);
}

// The snow clouds: a grey over the whole sky (light enough that the sun and
// the moon still show through it), and big heavy clouds, lit on top and dark
// underneath, in two rows round the sky. As the clouds roll in, each comes in
// at its own share of the cover (`need`), swelling as it does. They sit in the
// sky the yard and the windows see (the yard from y 150, the windows from
// 266), low enough that the mountains stand in front of some. Hidden while
// it's clear.
function drawOvercast(layer) {
  const r = makeRng(1712);
  const rr = (a, b) => a + r() * (b - a);
  overcast = g(layer, { class: 'overcast', display: 'none' });
  veil = el('rect', { x: X0 - 300, y: -900, width: X1 - X0 + 600, height: 1360, fill: 'url(#w-overcast)', opacity: 0 }, overcast);
  const N = 9;   // clouds a row, round the period
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < N; i++) {
      const w = rr(380, 620);
      const c = g(overcast, { opacity: 0 });
      // Lit puffs on top, then the dark base over their feet.
      for (let k = 0; k < 4; k++) {
        const cx = (k / 3 - 0.5) * w * 0.7 + rr(-25, 25);
        el('ellipse', { cx: f1(cx), cy: f1(rr(-30, -8)), rx: f1(rr(60, 100)), ry: f1(rr(34, 50)), fill: 'url(#w-storm)' }, c);
      }
      for (let k = 0; k < 3; k++) {
        const cx = (k / 2 - 0.5) * w * 0.55 + rr(-20, 20);
        el('ellipse', { cx: f1(cx), cy: f1(rr(6, 16)), rx: f1(rr(w * 0.22, w * 0.3)), ry: f1(rr(22, 30)), fill: 'url(#w-stormbase)' }, c);
      }
      const twins = [c.cloneNode(true), c.cloneNode(true)];
      for (const t of twins) overcast.appendChild(t);
      storms.push({
        nodes: [c, ...twins], w,
        x: -1600 + (i + row * 0.5 + rr(-0.25, 0.25)) * (PERIOD / N),
        y: row ? rr(255, 290) : rr(175, 215),
        speed: rr(7, 13),
        need: 0,
      });
    }
  }
  // Each comes in at its own share of the cover, spread evenly from 0 to 0.75.
  const order = storms.map((s, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.forEach((k, i) => { storms[k].need = (i / (storms.length - 1)) * 0.75; });
}

// A snow cloud for the cover c: faded in at its share of it, swelling a
// little as it comes, at x and at its copies a period either side (each
// shown only while it's within the drawn range).
function placeStorm(s, c) {
  const a = smooth(clamp((c - s.need) / 0.2, 0, 1));
  const k = (0.85 + 0.15 * a).toFixed(3);
  s.nodes.forEach((n, i) => {
    const x = s.x + [0, -PERIOD, PERIOD][i];
    const show = a > 0 && x > X0 - s.w && x < X1 + s.w;
    setAttr(n, 'display', show ? 'inline' : 'none');
    if (!show) return;
    setAttr(n, 'opacity', (a * 0.9).toFixed(3));
    setAttr(n, 'transform', `translate(${x.toFixed(1)} ${s.y.toFixed(1)}) scale(${k})`);
  });
}

// --- distant hills, farmhouse, forest --------------------------------------------
// A rolling skyline: its height at x, and points along it over the drawn range.
function ridgeFn(y, amp, seed) {
  const n1 = pnoise(seed, 23), n2 = pnoise(seed + 101, 67);
  return x => y + n1(x) * amp + n2(x) * amp * 0.3;
}
function ridge(fn, step) {
  const pts = [];
  for (let x = X0; x <= X1; x += step) pts.push([x, fn(x)]);
  return pts;
}

function pine(x, y, h, { body = '#1d3438', shade = '#14262a', snow = '#e6eefc', tiers = 4, trunk = '#2e2420' } = {}) {
  const w = h * 0.56;
  let out = `<rect x="${f1(x - h * 0.035)}" y="${f1(y - h * 0.14)}" width="${f1(h * 0.07)}" height="${f1(h * 0.14)}" fill="${trunk}"/>`;
  for (let i = 0; i < tiers; i++) {
    const bot = y - h * 0.08 - i * h * (0.68 / tiers);
    const top = i === tiers - 1 ? y - h : bot - h * 0.36;
    const hw = (w / 2) * (1 - i * (0.62 / tiers));
    const sag = h * 0.035;
    const tier = `M${f1(x)} ${f1(top)}C${f1(x + hw * 0.3)} ${f1(top + (bot - top) * 0.4)} ${f1(x + hw * 0.7)} ${f1(bot - sag)} ${f1(x + hw)} ${f1(bot)}` +
      `Q${f1(x + hw * 0.5)} ${f1(bot + sag)} ${f1(x)} ${f1(bot - sag * 0.2)}Q${f1(x - hw * 0.5)} ${f1(bot + sag)} ${f1(x - hw)} ${f1(bot)}` +
      `C${f1(x - hw * 0.7)} ${f1(bot - sag)} ${f1(x - hw * 0.3)} ${f1(top + (bot - top) * 0.4)} ${f1(x)} ${f1(top)}Z`;
    out += `<path d="${tier}" fill="${body}"/>`;
    out += `<path d="M${f1(x)} ${f1(top)}C${f1(x + hw * 0.3)} ${f1(top + (bot - top) * 0.4)} ${f1(x + hw * 0.7)} ${f1(bot - sag)} ${f1(x + hw)} ${f1(bot)}Q${f1(x + hw * 0.5)} ${f1(bot + sag)} ${f1(x)} ${f1(bot - sag * 0.2)}Z" fill="${shade}"/>`;
    if (snow) {
      const sb = top + (bot - top) * 0.55;
      out += `<path d="M${f1(x)} ${f1(top)}C${f1(x + hw * 0.2)} ${f1(top + (bot - top) * 0.3)} ${f1(x + hw * 0.4)} ${f1(sb - 2)} ${f1(x + hw * 0.55)} ${f1(sb)}` +
        `q${f1(-hw * 0.15)} ${f1(-h * 0.03)} ${f1(-hw * 0.3)} ${f1(h * 0.01)}t${f1(-hw * 0.25)} ${f1(-h * 0.02)}t${f1(-hw * 0.3)} ${f1(h * 0.015)}t${f1(-hw * 0.25)} ${f1(-h * 0.01)}` +
        `C${f1(x - hw * 0.4)} ${f1(sb - 2)} ${f1(x - hw * 0.2)} ${f1(top + (bot - top) * 0.3)} ${f1(x)} ${f1(top)}Z" fill="${snow}"/>`;
      out += `<path d="M${f1(x - hw)} ${f1(bot)}Q${f1(x - hw * 0.5)} ${f1(bot + sag)} ${f1(x)} ${f1(bot - sag * 0.2)}Q${f1(x + hw * 0.5)} ${f1(bot + sag)} ${f1(x + hw)} ${f1(bot)}" fill="none" stroke="${snow}" stroke-width="${f1(h * 0.02)}" stroke-linecap="round" opacity=".8"/>`;
    }
  }
  return out;
}
export const pineMarkup = pine;

// --- mountains -------------------------------------------------------------------------
// Two ranges far beyond the hills: snow-capped peaks lit on the side facing
// the moon, fading into the haze at their feet, and darker wooded foothills.
// They keep low around the moon and over the town, so neither is hidden.
const mrng = makeRng(7316);
const mr = (a, b) => a + mrng() * (b - a);

// Peaks: [x, top y, half width]. Hand-placed where the windows and the yard
// look; random beyond.
const PEAKS = [
  [-700, 252, 260], [-380, 292, 200], [-120, 240, 240], [130, 278, 210], [300, 322, 170], [462, 352, 150],
  [650, 340, 170], [820, 292, 190], [1000, 324, 140], [1150, 332, 120], [1310, 268, 220], [1560, 240, 260],
  [1850, 286, 200], [2100, 250, 240], [2400, 300, 200], [2660, 262, 230],
];
// The rest of the period (round to the first one again) is random.
for (let x = 2950; x < 5050; x += mr(220, 330)) PEAKS.push([x, mr(235, 320), mr(180, 260)]);

const roughA = pnoise(77, 261), roughB = pnoise(79, 857);
// Each peak counts a period either side too, so the range is seamless.
function profile(peaks, base, x) {
  let y = base;
  for (const [px, py, hw] of peaks) {
    for (const sh of [-PERIOD, 0, PERIOD]) {
      const t = Math.abs(x - px - sh) / hw;
      if (t < 1.4) y = Math.min(y, py + (base - py) * Math.min(1, t ** 0.9));
    }
  }
  const k = clamp((base - y) / (base - 230), 0, 1);
  return y + (roughA(x) * 3.2 + roughB(x) * 1.3) * (0.4 + k);
}

function drawMountains(layer) {
  const snowA = pnoise(78, 176), snowB = pnoise(80, 667);
  const BASE = 404, STEP = 10;
  const top = [];
  for (let x = X0; x <= X1; x += STEP) top.push([x, profile(PEAKS, BASE, x)]);
  // Every peak, with its copies a period either side that fall in the range.
  const peakCopies = PEAKS.flatMap(([px, py, hw], i) => copies(px, hw).map(cx => [cx, py, hw, i]));
  const line = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f1(x)} ${f1(y)}`).join('');
  const body = line(top) + `L${X1} 430L${X0} 430Z`;
  const yAt = x => top[clamp(Math.round((x - X0) / STEP), 0, top.length - 1)][1];

  // Shadow facets: the side of each peak turned away from the moon, cut by a
  // spur running down from the summit.
  let shade = '';
  for (const [px, py, hw, id] of peakCopies) {
    const dir = PEAKS[id][0] >= MOON.x ? 1 : -1;
    const summit = [px, yAt(px)];
    const spurFoot = px + dir * hw * 0.28;
    const pts = [summit];
    for (let x = px; dir > 0 ? x <= px + hw * 1.1 : x >= px - hw * 1.1; x += dir * STEP) pts.push([x, yAt(x)]);
    pts.push([px + dir * hw * 1.1, BASE + 4], [spurFoot, BASE + 4]);
    // The spur wanders a little on its way down.
    for (let i = 5; i >= 1; i--) {
      const t = i / 6;
      pts.push([px + (spurFoot - px) * t + roughA(PEAKS[id][0] + i * 71) * 6, summit[1] + (BASE - summit[1]) * t]);
    }
    shade += line(pts) + 'Z';
  }

  // The snow: down from the tops to a ragged snowline, with fingers down the gullies.
  const snowline = x => 318 + snowA(x) * 13 + Math.abs(wave(x, 87)) * 9 + Math.abs(snowB(x)) * 7;
  const snowTop = [], snowBot = [];
  for (const [x, y] of top) {
    snowTop.push([x, y]);
    snowBot.push([x, Math.max(y, snowline(x))]);
  }
  const snow = line(snowTop) + 'L' + line(snowBot.reverse()).slice(1) + 'Z';

  // Gullies and ribs running down from the summits: dark on the lit faces,
  // pale on the shaded ones, and snow lying in them below the snowline.
  // Each peak's gullies are chosen once, then drawn at each of its copies.
  let gullyLit = '', gullyDark = '', streaks = '';
  const gullies = PEAKS.map(([px, py, hw]) => {
    const dir = px >= MOON.x ? 1 : -1;
    return Array.from({ length: Math.round(hw / 32) }, (_, i) => {
      const side = i % 2 ? dir : -dir;               // alternate faces
      return { side, lit: side !== dir, dx: side * mr(0.06, 0.5) * hw, dy: mr(2, 6), len: mr(0.35, 0.7), streak: mrng() < 0.7 };
    });
  });
  for (const [px, , , id] of peakCopies) {
    for (const gq of gullies[id]) {
      const sx0 = px + gq.dx, sy0 = yAt(sx0) + gq.dy;
      const len = (BASE - sy0) * gq.len;
      const pts = [[sx0, sy0]];
      for (let k = 1; k <= 4; k++) pts.push([sx0 + gq.side * len * 0.18 * k + roughA(PEAKS[id][0] + gq.dx + k * 7) * 4, sy0 + (len / 4) * k]);
      const d = smoothPath(pts);
      if (gq.lit) gullyLit += d; else gullyDark += d;
      if (sy0 < 330 && gq.streak) streaks += smoothPath(pts.slice(0, 3).map(([x, y]) => [x + gq.side * 1.5, y]));
    }
  }
  // No clip paths (they are slow to repaint): the shaded faces are a
  // translucent wash over rock and snow alike.
  layer.insertAdjacentHTML('beforeend', `
    <path d="${body}" fill="#56639a"/>
    <path d="${snow}" fill="#bfc9e8"/>
    <g fill="none" stroke-linecap="round">
      <path d="${gullyLit}" stroke="#3a4472" stroke-width="1.3" opacity=".45"/>
      <path d="${gullyDark}" stroke="#7d89b8" stroke-width="1" opacity=".35"/>
      <path d="${streaks}" stroke="#e4eafa" stroke-width="1.6" opacity=".5"/>
    </g>
    <path d="${shade}" fill="#1c2452" opacity=".34"/>
    <path d="${line(top)}" fill="none" stroke="#d7def4" stroke-width="1.1" opacity=".55"/>
    <path d="${body}" fill="url(#w-mhaze)"/>`);

  // Foothills: lower, darker and wooded, with patches of snow.
  const FOOT = [];
  for (let x = -2340; x < 3480; x += mr(120, 200)) {
    let py = mr(334, 378);
    if (x > 300 && x < 640) py = Math.max(py, 356);
    if (x > 900 && x < 1180) py = Math.max(py, 348);
    FOOT.push([x, py, mr(110, 170)]);
  }
  const ftop = [];
  for (let x = X0; x <= X1; x += STEP) ftop.push([x, profile(FOOT, 408, x)]);
  const fy = x => ftop[clamp(Math.round((x - X0) / STEP), 0, ftop.length - 1)][1];
  let woods = '', patches = '';
  for (let i = 0; i < 900; i++) {
    const x0 = mr(-2400, 3600), dy = mr(3, 30), h = mr(3, 6);
    for (const x of copies(x0)) {
      const y = fy(x0) + dy;
      woods += `M${f1(x)} ${f1(y - h)}l${f1(h * 0.3)} ${f1(h)}h${f1(-h * 0.6)}z`;
    }
  }
  for (let i = 0; i < 120; i++) {
    const x0 = mr(-2400, 3600), dy = mr(2, 18), w = mr(6, 20), up = mr(2, 5), dn = mr(1, 3);
    for (const x of copies(x0)) patches += `M${f1(x - w)} ${f1(fy(x0) + dy)}q${f1(w)} ${f1(-up)} ${f1(2 * w)} 0q${f1(-w)} ${f1(dn)} ${f1(-2 * w)} 0z`;
  }
  layer.insertAdjacentHTML('beforeend', `
    <path d="${line(ftop)}L${X1} 430L${X0} 430Z" fill="url(#w-foot)"/>
    <path d="${patches}" fill="#7e8bb8" opacity=".55"/>
    <path d="${woods}" fill="#2a3458" opacity=".75"/>
    <path d="${line(ftop)}" fill="none" stroke="#8d99c4" stroke-width="1.4" opacity=".6"/>
    <rect x="${X0}" y="360" width="${X1 - X0}" height="50" fill="url(#w-mhaze)" opacity=".5"/>`);
}

function drawFar(layer) {
  drawMountains(layer);
  // Santa's sleigh flies here: in front of the mountains, behind the hills.
  S.world.santa = g(layer, { id: 'W-santa' });
  // Far range: pale moonlit snow fading into blue.
  const farY = ridgeFn(392, 16, 7);
  const far = ridge(farY, 40);
  el('path', { d: smoothPath(far) + `L${X1} 600L${X0} 600Z`, fill: 'url(#w-far)' }, layer);
  // A dark forest along it.
  let trees = '';
  for (let x0 = -2400; x0 < 3600; x0 += ar(9, 22)) {
    if (art() < 0.25) continue;
    const h = ar(10, 22), y = farY(x0) + 10;
    for (const x of copies(x0)) trees += `M${f1(x)} ${f1(y - h)}l${f1(h * 0.28)} ${f1(h)}h${f1(-h * 0.56)}z`;
  }
  el('path', { d: trees, fill: '#24304f', opacity: 0.85 }, layer);
  // Nearer rolling snow.
  const near = ridge(ridgeFn(422, 12, 11), 40);
  el('path', { d: smoothPath(near) + `L${X1} 700L${X0} 700Z`, fill: '#a9b5d8' }, layer);
  el('path', { d: smoothPath(near), fill: 'none', stroke: '#d3dcf2', 'stroke-width': 3, opacity: 0.8 }, layer);
}

function drawMid(layer) {
  // A farmhouse and barn on the rise, seen through window L.
  const farm = g(layer, { transform: 'translate(70 0)' }, `
    <path d="M300 412 l0 -20 l20 -16 l20 16 l0 20z" fill="#5a4a52"/>
    <path d="M296 394 l24 -20 l24 20 l-4 3 l-20 -16 l-20 16z" fill="#e8eefc"/>
    <rect x="328" y="372" width="6" height="12" fill="#3f3338"/>
    <rect x="307" y="398" width="6" height="7" fill="#ffd27a"/><rect x="326" y="398" width="6" height="7" fill="#ffcc6a"/>
    <path d="M345 412 v-16 l15 -12 l15 12 v16z" fill="#5a2622"/>
    <path d="M342 397 l18 -15 l18 15 l-3 2 l-15 -12 l-15 12z" fill="#e8eefc"/>
    <rect x="356" y="400" width="8" height="12" fill="#3a1714"/>
    <path d="M331 370 q-6 -12 2 -22 q8 -10 2 -22" fill="none" stroke="#9aa6c8" stroke-width="3" opacity=".35" class="smoke"/>`);
  farmSmoke.push(...smokeIn(farm));
  el('circle', { cx: 388, cy: 402, r: 26, fill: 'url(#w-pool)', opacity: 0.5 }, layer);
  // The town across the creek (town.js), its feet hidden by the bank.
  S.world.town = g(layer, { id: 'W-town' });
  // Snowy ground in front of the creek.
  const bank = ridge(ridgeFn(452, 6, 3), 50);
  el('path', { d: smoothPath(bank) + `L${X1} 800L${X0} 800Z`, fill: '#c7d1ec' }, layer);
  // Mid-distance pines.
  let row = '';
  for (const [x, h] of [[90, 70], [150, 54], [205, 82], [520, 64], [580, 90], [640, 58], [700, 76], [985, 70], [1040, 52],
                        [1405, 74], [1460, 60], [1690, 66], [-120, 80], [-60, 60], [2350, 80], [2420, 64], [2600, 88], [2680, 60]]) {
    const y = 452 + ar(-4, 4);   // drawn even when skipped, so the scenery after it stays put
    if (x === 985 || x === 1040) continue;   // where the town stands now
    row += pine(x, y, h, { body: '#22383f', shade: '#18292f', snow: '#dce5f7', tiers: 3 });
  }
  layer.insertAdjacentHTML('beforeend', row);
}

// --- the lane and its street lights -------------------------------------------------
function streetLamp(layer, x, y, s) {
  const h = 118 * s;
  const lamp = g(layer);
  el('ellipse', { cx: x, cy: y + 2 * s, rx: 70 * s, ry: 16 * s, fill: 'url(#w-pool)' }, lamp);
  lamp.insertAdjacentHTML('beforeend', `
    <rect x="${f1(x - 2.6 * s)}" y="${f1(y - h)}" width="${f1(5.2 * s)}" height="${f1(h)}" fill="#1a1d26"/>
    <rect x="${f1(x - 5 * s)}" y="${f1(y - 10 * s)}" width="${f1(10 * s)}" height="${f1(10 * s)}" fill="#1a1d26"/>
    <path d="M${f1(x - 9 * s)} ${f1(y - h)}h${f1(18 * s)}l${f1(-3 * s)} ${f1(-20 * s)}h${f1(-12 * s)}z" fill="#ffe9b0"/>
    <path d="M${f1(x - 11 * s)} ${f1(y - h - 20 * s)}h${f1(22 * s)}l${f1(-11 * s)} ${f1(-9 * s)}z" fill="#1a1d26"/>
    <rect x="${f1(x - 10 * s)}" y="${f1(y - h)}" width="${f1(20 * s)}" height="${f1(3 * s)}" fill="#1a1d26"/>
    <path d="M${f1(x - 11 * s)} ${f1(y - h - 21 * s)}h${f1(22 * s)}" stroke="#e8eefc" stroke-width="${f1(3 * s)}" stroke-linecap="round"/>`);
  const glow = el('circle', { cx: x, cy: y - h - 10 * s, r: 46 * s, fill: 'url(#w-lamp)' }, lamp);
  flames.push({ glow, pool: lamp.firstChild, base: 1, seed: art() * 100, gas: false, r: 46 * s, cx: x, cy: y - h - 10 * s });
}

function drawLane(layer) {
  // A country lane winding up towards the farmhouse.
  layer.insertAdjacentHTML('beforeend', `
    <path d="M396 452 C380 470 356 480 360 500 C366 528 452 540 470 580 C488 620 470 680 430 760 L620 760
             C600 700 600 640 560 590 C520 540 420 520 404 492 C396 476 410 464 420 452Z" fill="#b9c3df"/>
    <path d="M408 456 C390 474 378 486 384 502 C394 526 470 546 498 590 C522 630 520 690 500 760" fill="none" stroke="#9ea9c8" stroke-width="3"/>
    <path d="M398 462 C384 478 370 488 372 504 C380 530 462 548 482 590 C502 632 492 690 462 760" fill="none" stroke="#9ea9c8" stroke-width="2"/>`);
  // The far two stand beyond the creek, the near two on this side of it.
  for (const [x, y, s] of [[364, 446, 0.24], [380, 465, 0.34], [446, 518, 0.62], [522, 562, 0.95]]) streetLamp(layer, x, y, s);
}

// --- the creek and its bridges ------------------------------------------------------------
// The creek runs right across the land, left to right; the lane crosses it on
// a little plank footbridge, and the stone bridge crosses it front to back.
const creekTop = x => 474 + wave(x, 7) * 7 + wave(x, 20) * 2;
const creekBot = x => 500 + (wave(x, 7) * 7 + wave(x, 20) * 2) * 0.8 + wave(x, 14) * 2;
export const creekEdges = { top: creekTop, bot: creekBot };

function drawCreek(layer) {
  drawLane(g(layer, { transform: 'translate(30 0)' }));
  const top = [], bot = [];
  for (let x = X0; x <= X1; x += 30) {
    top.push([x, creekTop(x)]);
    bot.push([x, creekBot(x)]);
  }
  const water = smoothPath(top) + 'L' + smoothPath(bot.slice().reverse()).slice(1) + 'Z';
  el('path', { d: water, fill: 'url(#w-water)' }, layer);
  el('path', { d: smoothPath(top), fill: 'none', stroke: '#eef3fd', 'stroke-width': 5, 'stroke-linecap': 'round' }, layer);
  el('path', { d: smoothPath(bot), fill: 'none', stroke: '#8f9bc0', 'stroke-width': 3 }, layer);
  // Ripples catching the light, and the moon's own path on the water under it.
  let ripples = '';
  for (let i = 0; i < 240; i++) {
    const x0 = ar(-2400, 3600), dy = ar(5, creekBot(x0) - creekTop(x0) - 3), len = ar(6, 18);
    for (const x of copies(x0)) ripples += `M${f1(x)} ${f1(creekTop(x0) + dy)}h${f1(len)}`;
  }
  el('path', { d: ripples, stroke: '#5a74ad', 'stroke-width': 1.4, opacity: 0.6, 'stroke-linecap': 'round' }, layer);
  shimmer = g(layer, { opacity: 0.9 });
  for (let i = 0; i < 8; i++) {
    el('rect', { x: MOON.x - 8 + ar(-5, 5), y: creekTop(MOON.x) + 5 + i * 2.6, width: ar(8, 20), height: 1.6, rx: 0.8, fill: '#f3f0dc' }, shimmer);
  }
  footbridge(layer, 412);
}

// The lane's footbridge, seen along its length: planks narrowing away
// across the water, a rail each side.
function footbridge(layer, cx) {
  const n = { y: creekBot(cx) + 4, w: 22 }, f = { y: creekTop(cx) - 3, w: 14 };
  let planks = '';
  for (let i = 1; i < 7; i++) {
    const t = i / 7, y = n.y + (f.y - n.y) * t, w = n.w + (f.w - n.w) * t;
    planks += `M${f1(cx - w)} ${f1(y)}H${f1(cx + w)}`;
  }
  layer.insertAdjacentHTML('beforeend', `
    <path d="M${cx - n.w} ${f1(n.y)}L${cx - f.w} ${f1(f.y)}H${cx + f.w}L${cx + n.w} ${f1(n.y)}Z" fill="#7a5a44"/>
    <path d="M${cx - n.w} ${f1(n.y)}L${cx - f.w} ${f1(f.y)}H${cx + f.w}L${cx + n.w} ${f1(n.y)}Z" fill="#dfe6f4" opacity=".55"/>
    <path d="${planks}" stroke="#5a3e2c" stroke-width="1" opacity=".7"/>
    <path d="M${cx - n.w} ${f1(n.y)}v-12M${cx - f.w} ${f1(f.y)}v-7M${cx + f.w} ${f1(f.y)}v-7M${cx + n.w} ${f1(n.y)}v-12M${cx - n.w * 0.5 - f.w * 0.5} ${f1((n.y + f.y) / 2)}v-9M${cx + n.w * 0.5 + f.w * 0.5} ${f1((n.y + f.y) / 2)}v-9" stroke="#4a3426" stroke-width="2"/>
    <path d="M${cx - n.w} ${f1(n.y - 11)}L${cx - f.w} ${f1(f.y - 6)}M${cx + n.w} ${f1(n.y - 11)}L${cx + f.w} ${f1(f.y - 6)}" stroke="#4a3426" stroke-width="2.2"/>
    <path d="M${cx - n.w} ${f1(n.y - 12.5)}L${cx - f.w} ${f1(f.y - 7)}M${cx + n.w} ${f1(n.y - 12.5)}L${cx + f.w} ${f1(f.y - 7)}" stroke="#eef3fd" stroke-width="1.4" stroke-linecap="round"/>`);
}

// A gas lamp on a post; `reflect`, if given, is the y of its reflection in the water.
function gasLamp(layer, x, y, s = 1, reflect = null) {
  const h = 52 * s;
  const lamp = g(layer);
  const reflection = reflect == null ? null :
    el('ellipse', { cx: x, cy: reflect, rx: 7 * s + 2, ry: 9 * s + 3, fill: 'url(#w-gas)', opacity: 0.7 }, lamp);
  el('ellipse', { cx: x, cy: y + 1, rx: 26 * s, ry: 7 * s, fill: 'url(#w-pool)' }, lamp);
  lamp.insertAdjacentHTML('beforeend', `
    <rect x="${f1(x - 2 * s)}" y="${f1(y - h)}" width="${f1(4 * s)}" height="${f1(h)}" fill="#141720"/>
    <path d="M${f1(x - 6 * s)} ${f1(y)}h${f1(12 * s)}l${f1(-2 * s)} ${f1(-6 * s)}h${f1(-8 * s)}z" fill="#141720"/>
    <path d="M${f1(x - 6 * s)} ${f1(y - h)}h${f1(12 * s)}l${f1(2 * s)} ${f1(-14 * s)}h${f1(-16 * s)}z" fill="#ffdc96"/>
    <path d="M${f1(x - 9 * s)} ${f1(y - h - 14 * s)}h${f1(18 * s)}l${f1(-9 * s)} ${f1(-7 * s)}z" fill="#141720"/>
    <path d="M${f1(x - 9 * s)} ${f1(y - h - 15 * s)}h${f1(18 * s)}" stroke="#eef3fd" stroke-width="${f1(2.4 * s)}" stroke-linecap="round"/>
    <path d="M${f1(x)} ${f1(y - h)}v${f1(-14 * s)}M${f1(x - 6 * s)} ${f1(y - h)}l${f1(-2 * s)} ${f1(-14 * s)}M${f1(x + 6 * s)} ${f1(y - h)}l${f1(2 * s)} ${f1(-14 * s)}" stroke="#141720" stroke-width="${f1(1.2 * s)}"/>`);
  const glow = el('circle', { cx: x, cy: y - h - 7 * s, r: 40 * s, fill: 'url(#w-gas)' }, lamp);
  flames.push({ glow, reflection, base: 1, seed: art() * 100, gas: true, r: 40 * s, cx: x, cy: y - h - 7 * s });
}

// The stone bridge, seen along its length from this bank: a humped,
// snowy deck narrowing away to the far bank between low parapets, the
// creek passing under its arch on both sides, and a gas lamp at each corner.
export const BRIDGE = { x: 1005 };
function drawBridge(layer) {
  const cx = BRIDGE.x;
  const near = { y: 540, w: 30 }, hump = { y: 494, w: 19 }, far = { y: creekTop(cx) - 6, w: 12 };
  const L = (p, k = 1) => `${f1(cx - p.w * k)} ${f1(p.y)}`, R = (p, k = 1) => `${f1(cx + p.w * k)} ${f1(p.y)}`;
  const deck = `M${L(near)}L${L(hump)}L${L(far)}L${R(far)}L${R(hump)}L${R(near)}Z`;
  const wallH = p => 2 + p.w * 0.32;   // parapet height shrinks with distance
  const up = (p, side) => `${f1(cx + side * p.w)} ${f1(p.y - wallH(p))}`;
  const parapet = side => `M${f1(cx + side * near.w)} ${near.y}L${f1(cx + side * hump.w)} ${hump.y}L${f1(cx + side * far.w)} ${f1(far.y)}` +
    `L${up(far, side)}L${up(hump, side)}L${up(near, side)}Z`;
  const cap = side => `M${up(near, side)}L${up(hump, side)}L${up(far, side)}`;
  // Each side face drops to the water, with the arch's dark opening where the creek runs under.
  const side = s => {
    const a = cx + s * (near.w + 2), b = cx + s * (far.w + 2);
    const wt = creekTop(cx), wb = creekBot(cx);
    return `<path d="M${f1(cx + s * near.w)} ${near.y}L${f1(cx + s * far.w)} ${f1(far.y)}L${f1(b)} ${f1(wt + 2)}L${f1(a)} ${f1(wb + 10)}Z" fill="#5d6072"/>
      <path d="M${f1(a - s * 1)} ${f1(wb + 1)}C${f1(a - s * 2)} ${f1(wt + 8)} ${f1(b + s * 4)} ${f1(wt + 1)} ${f1(b + s * 1)} ${f1(wt + 2)}L${f1(b + s * 2)} ${f1(wb - 2)}Z" fill="#0d1428"/>
      <path d="M${f1(a - s * 1)} ${f1(wb + 1)}C${f1(a - s * 2)} ${f1(wt + 8)} ${f1(b + s * 4)} ${f1(wt + 1)} ${f1(b + s * 1)} ${f1(wt + 2)}" fill="none" stroke="#8e91a3" stroke-width="1.6"/>`;
  };
  let joints = '';
  for (const t of [0.18, 0.38, 0.6, 0.8]) {
    const p = t < 0.5 ? { y: near.y + (hump.y - near.y) * t * 2, w: near.w + (hump.w - near.w) * t * 2 } : { y: hump.y + (far.y - hump.y) * (t - 0.5) * 2, w: hump.w + (far.w - hump.w) * (t - 0.5) * 2 };
    for (const sd of [-1, 1]) joints += `M${f1(cx + sd * p.w)} ${f1(p.y)}v${f1(-wallH(p))}`;
  }
  // The trodden path from the yard up to the bridge, with footprints.
  let prints = '';
  for (let i = 0; i < 9; i++) {
    const y = 548 + i * 10, x = cx + (i % 2 ? 6 : -6) + Math.sin(i) * 2;
    prints += `M${f1(x - 2)} ${f1(y)}a2 1.2 0 1 0 4 0a2 1.2 0 1 0 -4 0z`;
  }
  layer.insertAdjacentHTML('beforeend', `
    <path d="M${f1(cx - near.w)} ${near.y}C${f1(cx - near.w - 8)} 580 ${f1(cx - 46)} 610 ${f1(cx - 56)} 650H${f1(cx + 56)}C${f1(cx + 46)} 610 ${f1(cx + near.w + 8)} 580 ${f1(cx + near.w)} ${near.y}Z" fill="#c4cde6"/>
    <path d="${prints}" fill="#a7b2d0"/>
    ${side(-1)}${side(1)}
    <path d="${deck}" fill="#d9e1f2"/>
    <path d="M${f1(cx - 9)} ${near.y}L${f1(cx - 4)} ${f1(far.y)}M${f1(cx + 9)} ${near.y}L${f1(cx + 4)} ${f1(far.y)}" stroke="#b4bfd9" stroke-width="2"/>
    <path d="M${L(hump, 0.95)}L${R(hump, 0.95)}" stroke="#f4f7fe" stroke-width="2.4"/>
    <path d="M${L(hump)}L${L(far)}L${R(far)}L${R(hump)}Z" fill="#9aa4c4" opacity=".35"/>
    <path d="${parapet(-1)}" fill="#7a7d8f"/><path d="${parapet(1)}" fill="#6a6d80"/>
    <path d="${joints}" stroke="#55586a" stroke-width="1"/>
    <path d="${cap(-1)}" fill="none" stroke="#eef3fd" stroke-width="3" stroke-linecap="round"/>
    <path d="${cap(1)}" fill="none" stroke="#eef3fd" stroke-width="3" stroke-linecap="round"/>`);
  // Lamps: the far pair reflect in the creek beyond; the near pair light the path.
  gasLamp(layer, cx - far.w, far.y - wallH(far) + 1, 0.42, creekTop(cx - far.w) + 14);
  gasLamp(layer, cx + far.w, far.y - wallH(far) + 1, 0.42, creekTop(cx + far.w) + 14);
  gasLamp(layer, cx - near.w - 1, near.y - wallH(near) + 2, 0.92);
  gasLamp(layer, cx + near.w + 1, near.y - wallH(near) + 2, 0.92);
}

// --- the yard, the hill and the near pines ----------------------------------------------------
function drawYard(layer) {
  // The near bank and yard, rolling down towards the house.
  const pts = [];
  for (let x = X0; x <= X1; x += 40) pts.push([x, yardTop(x)]);
  el('path', { d: smoothPath(pts) + `L${X1} 1800L${X0} 1800Z`, fill: 'url(#w-snow)' }, layer);      // (far enough down to lie behind a tall tray on a phone: decorate.js)
  el('path', { d: smoothPath(pts), fill: 'none', stroke: '#f4f7fe', 'stroke-width': 4, opacity: 0.9 }, layer);
  // Drifts and soft shadows.
  let drifts = '';
  for (let i = 0; i < 26; i++) {
    const x = ar(-700, 2900), y = ar(600, 760), w = ar(60, 180);
    drifts += `M${f1(x - w)} ${f1(y)}q${f1(w)} ${f1(-ar(8, 18))} ${f1(2 * w)} 0z`;
  }
  el('path', { d: drifts, fill: '#c6d0ea', opacity: 0.8 }, layer);
  // Bushes along the back of the yard stand behind the fence (scenery.js).
  S.world.yardBack = g(layer, { id: 'W-yard-back' });
  // A split-rail fence along the creek side of the yard, in two runs with a
  // gate gap where the path goes up to the bridge.
  let rails = '', posts = '';
  for (const run of [[560, 630, 700, 770, 840, 905, 950], [1062, 1120, 1180]]) {
    run.forEach((x, i) => {
      posts += `M${x} 560v-34h6v34z`;
      if (i < run.length - 1) {
        const dx = run[i + 1] - x;
        rails += `M${x} 534l${dx} ${f1(dx * 0.057)}M${x} 548l${dx} ${f1(dx * 0.043)}`;
      }
    });
  }
  layer.insertAdjacentHTML('beforeend', `
    <path d="${rails}" stroke="#4a3a34" stroke-width="4"/>
    <path d="${posts}" fill="#3a2c27"/>
    <path d="${rails}" stroke="#eef3fd" stroke-width="1.6" transform="translate(0 -2.5)" opacity=".85"/>`);
  // Sled tracks down the hill.
  const track = [];
  for (let x = HILL.crest - 20; x > HILL.x0 - 60; x -= 30) track.push([x, hillY(x) + 6 + (HILL.crest - x) * 0.02]);
  el('path', { d: smoothPath(track), fill: 'none', stroke: '#b4bfdc', 'stroke-width': 3 }, layer);
  el('path', { d: smoothPath(track.map(([x, y]) => [x + 6, y + 4])), fill: 'none', stroke: '#b4bfdc', 'stroke-width': 3 }, layer);
  // Pines in the yard, the big ones near the house and by the hill.
  S.pines = [];
  for (const [x, y, h] of [[78, 652, 300], [800, 650, 250], [2060, 700, 330], [2300, 600, 240], [2790, 655, 220], [230, 706, 200]]) {
    const tree = g(layer, { class: 'pine' }, pine(x, y, h, { body: '#1f3a3c', shade: '#162a2c', snow: '#eef3fd', tiers: 5 }));
    S.pines.push({ x, y, h, node: tree });
  }
}

// --- the back fields, seen from the windows by the buffet --------------------------------------
// Off past the left end of the yard (beyond where the yard camera goes): a
// red barn with a lantern, and a woodshed with its woodpile, pines and a
// split-rail fence. Each is drawn at its copies, so it is the same whichever
// way round the wrapped world sits.
const BARN = { x: -1960, y: 600 }, SHED = { x: -1040, y: 605 };
// The pines beside them: [dx, dy, height, tiers].
const BARN_PINES = [[-92, 14, 132, 5], [86, 6, 104, 4]], SHED_PINES = [[-104, 8, 138, 5], [100, 14, 112, 4]];
export const FIELD_PINES = [[BARN, BARN_PINES], [SHED, SHED_PINES]].flatMap(([o, list]) => list.map(([dx, dy, h]) => ({ x: o.x + dx, y: o.y + dy, h })));
const fieldPines = (list, x, y) => list.map(([dx, dy, h, tiers]) => pine(x + dx, y + dy, h, { body: '#1f3a3c', shade: '#162a2c', snow: '#eef3fd', tiers })).join('');

function drawBackfields(layer) {
  // Bare trees behind the barn and the woodshed (scenery.js).
  S.world.fieldsBack = g(layer, { id: 'W-fields-back' });
  for (const x of copies(BARN.x)) barn(layer, x, BARN.y);
  for (const x of copies(SHED.x)) woodshed(layer, x, SHED.y);
  let rails = '', posts = '';
  for (const x0 of copies(-2140)) {
    for (let i = 0; i <= 18; i++) {
      const x = x0 + i * 70;
      posts += `M${x} 640v-30h5v30z`;
      if (i < 18) rails += `M${x} 616l70 1.2M${x} 628l70 .8`;
    }
  }
  layer.insertAdjacentHTML('beforeend', `
    <path d="${rails}" stroke="#4a3a34" stroke-width="3.4"/>
    <path d="${posts}" fill="#3a2c27"/>
    <path d="${rails}" stroke="#eef3fd" stroke-width="1.4" transform="translate(0 -2.2)" opacity=".85"/>`);
}

function barn(layer, x, y) {
  let boards = '';
  for (let bx = x - 38; bx < x + 42; bx += 6) boards += `M${bx} ${y - 50}V${y}`;
  layer.insertAdjacentHTML('beforeend', `
    ${fieldPines(BARN_PINES, x, y)}
    <ellipse cx="${x}" cy="${y + 4}" rx="64" ry="8" fill="#8e9ac0" opacity=".45"/>
    <path d="M${x + 42} ${y}V${y - 52}l14 -6V${y - 4}z" fill="#5e1f1b"/>
    <path d="M${x} ${y - 94}l14 -5L${x + 52} ${y - 82}l12 -6L${x + 60} ${y - 58}l-14 6L${x + 46} ${y - 70}z" fill="#d7dff2"/>
    <rect x="${x - 42}" y="${y - 52}" width="84" height="52" fill="#8a2e28"/>
    <path d="${boards}" stroke="#6a221e" stroke-width=".8"/>
    <path d="M${x - 46} ${y - 52}L${x - 36} ${y - 78}L${x} ${y - 94}L${x + 36} ${y - 78}L${x + 46} ${y - 52}Z" fill="#8a2e28"/>
    <path d="M${x - 46} ${y - 52}L${x - 36} ${y - 78}L${x} ${y - 94}L${x + 36} ${y - 78}L${x + 46} ${y - 52}" fill="none" stroke="#f2f6fd" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M${x - 45} ${y - 49}L${x - 35} ${y - 75}L${x} ${y - 90}L${x + 35} ${y - 75}L${x + 45} ${y - 49}" fill="none" stroke="#8a93b4" stroke-width=".8"/>
    <rect x="${x - 8}" y="${y - 82}" width="16" height="14" fill="#3a1410"/><path d="M${x - 8} ${y - 82}l16 14M${x + 8} ${y - 82}l-16 14" stroke="#f0e8d8" stroke-width="1.2"/>
    <rect x="${x - 8.6}" y="${y - 82.6}" width="17.2" height="15.2" fill="none" stroke="#f0e8d8" stroke-width="1.2"/>
    <rect x="${x - 20}" y="${y - 36}" width="40" height="36" fill="#ffd27a" opacity=".55"/>
    <rect x="${x - 20}" y="${y - 36}" width="17" height="36" fill="#7a2622"/><rect x="${x + 6}" y="${y - 36}" width="14" height="36" fill="#7a2622"/>
    <path d="M${x - 20} ${y - 36}l17 36M${x - 3} ${y - 36}l-17 36M${x + 6} ${y - 36}l14 36M${x + 20} ${y - 36}l-14 36" stroke="#f0e8d8" stroke-width="1.3"/>
    <path d="M${x - 21} ${y - 37}h42" stroke="#f0e8d8" stroke-width="1.6"/>
    <rect x="${x - 36}" y="${y - 44}" width="9" height="8" fill="#ffd98a"/><rect x="${x + 27}" y="${y - 44}" width="9" height="8" fill="#ffd98a"/>
    <path d="M${x - 31.5} ${y - 44}v8M${x + 31.5} ${y - 44}v8" stroke="#6a221e" stroke-width=".7"/>
    <path d="M${x - 46} ${y + 1}q20 -7 40 -2t52 0" fill="#eef3fd"/>
    <ellipse cx="${x}" cy="${y + 6}" rx="40" ry="7" fill="url(#w-pool)"/>`);
  gasLamp(layer, x + 30, y - 2, 0.55);
}

function woodshed(layer, x, y) {
  let planks = '', logs = '';
  for (let bx = x - 34; bx < x + 38; bx += 7) planks += `M${bx} ${y - 44}V${y}`;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 6 - (r % 2); c++) {
      const lx = x - 27 + c * 8.4 + (r % 2) * 4.2, ly = y - 5 - r * 8;
      logs += `<circle cx="${f1(lx)}" cy="${f1(ly)}" r="4" fill="#c8a070"/><circle cx="${f1(lx)}" cy="${f1(ly)}" r="2" fill="none" stroke="#9a7048" stroke-width=".6"/>`;
    }
  }
  layer.insertAdjacentHTML('beforeend', `
    ${fieldPines(SHED_PINES, x, y)}
    <ellipse cx="${x}" cy="${y + 4}" rx="58" ry="7" fill="#8e9ac0" opacity=".45"/>
    <rect x="${x - 38}" y="${y - 46}" width="76" height="46" fill="#6a4a34"/>
    <path d="${planks}" stroke="#4a3222" stroke-width=".8"/>
    <rect x="${x - 32}" y="${y - 38}" width="52" height="38" fill="#2a1c14"/>
    ${logs}
    <path d="M${x - 46} ${y - 44}L${x + 46} ${y - 56}l0 6L${x - 46} ${y - 38}z" fill="#4a3426"/>
    <path d="M${x - 47} ${y - 45}L${x + 47} ${y - 57}" stroke="#f2f6fd" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M${x - 44} ${y - 37.6}l3 3.6l2 -3.2l3 4l2 -4.6l3 3.4" fill="#e8f0ff" opacity=".85"/>
    <path d="M${x + 28} ${y - 50}v6" stroke="#222" stroke-width=".8"/>
    <rect x="${x + 25.6}" y="${y - 44}" width="4.8" height="6" rx="1" fill="#ffd98a"/>
    <circle cx="${x + 28}" cy="${y - 41}" r="20" fill="url(#w-lamp)" opacity=".7"/>
    <ellipse cx="${x + 10}" cy="${y + 5}" rx="34" ry="6" fill="url(#w-pool)"/>
    <g transform="translate(${x + 54} ${y})">
      <path d="M-7 0v-9h14v9z" fill="#7a5a3a"/><ellipse cx="0" cy="-9" rx="7" ry="2" fill="#c8a070"/>
      <path d="M-1 -10l10 -11" stroke="#6a4a2a" stroke-width="1.6" stroke-linecap="round"/><path d="M6 -24l6 1l-2 6z" fill="#9aa4b2"/>
    </g>
    <g transform="translate(${x - 62} ${y})">
      ${[0, 1, 2].map(r => [0, 1, 2, 3].slice(r).map(c => `<circle cx="${f1(-12 + c * 8 + r * 4 - r * 4)}" cy="${-4 - r * 7.4}" r="4" fill="#b8905e"/>`).join('')).join('')}
      <path d="M-17 -18q10 -6 22 -1" stroke="#eef3fd" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    </g>`);
}

// The front of the house, seen from the yard, is drawn by house.js.

// --- life: flicker, drifting clouds, the moon's shimmer ------------------------------------------------
const flick = noise1(42);
// Is world x on screen, or nearly (in the room, through the windows)?
function seen(x, margin) {
  if (S.scene) return false;
  if (S.mode === 'outside') return x > yardCam.x - margin && x < yardCam.x + yardCam.w + margin;
  return nearView(x, margin);
}
// Can any of the sky be seen: from the yard, or through a window or the door?
// Is any copy of world x seen (a period either side too)?
const seenAny = (x, margin) => seen(x - PERIOD, margin) || seen(x, margin) || seen(x + PERIOD, margin);
const skySeen = () => S.mode === 'outside' || WINDOWS.some(w => seen(w.cx, w.box.w / 2 + 20)) || seen(DOOR.cx, DOOR.box.w / 2 + 20);

// --- day and night ----------------------------------------------------------------------------------
// Once a minute (and at once when the time is set at the bridge clock): the
// sky, the sun and the moon, the stars, the lamps' glow, and the daylight on
// the whole outdoor picture (which the parlor's windows show too).
export function applySky() {
  refreshSky(clockNow());
  paintLight();
  lastMinute = Math.floor(clockNow().getTime() / 60000);
}

// The light outdoors, from the time of day (daylight.js) and the weather (the
// cloud cover, weather.js, in 40ths so a roll-in redraws it about 40 times).
function paintLight() {
  const st = sky, L = st.L, tw = st.twilight;
  painted = Math.round(wx.cover * 40);
  const c = painted / 40;
  setAttr(dayRect, 'opacity', L.toFixed(3));
  setAttr(duskRect, 'opacity', (tw * 0.85 * (1 - 0.6 * c)).toFixed(3));
  // The stars fade by day and behind the clouds.
  const stars = Math.max(0, 1 - L * 1.7) * (1 - c);
  setAttr(starsG, 'opacity', stars.toFixed(3));
  setAttr(starsG, 'display', stars < 0.01 ? 'none' : 'inline');
  for (const { st: stop, color, base } of cloudStops) {
    setAttr(stop, 'stop-color', mix(color, '#f4f7fd', L));
    setAttr(stop, 'stop-opacity', (base * (1 + 0.25 * L)).toFixed(3));
  }
  // The snow clouds, and the grey they bring over the sky (light enough to see the sun or the moon through).
  for (const { st: stop, night, day } of weatherStops) setAttr(stop, 'stop-color', mix(night, day, L));
  setAttr(overcast, 'display', c > 0 ? 'inline' : 'none');
  setAttr(veil, 'opacity', (c * (0.4 + 0.1 * L)).toFixed(3));
  if (c > 0) for (const s of storms) placeStorm(s, c);
  // The sun, warmer low down, its glow dimmed by the clouds.
  if (st.sun.up) {
    const p = onPath(st.sun.p), alt = Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, st.sun.p))));
    setAttr(sunWrap, 'display', 'inline');
    setAttr(sunWrap, 'transform', `translate(${f1(p.x)} ${f1(p.y)})`);
    setAttr(sunDisc, 'fill', alt < 0.3 ? '#ffb85a' : '#ffe9a0');
    setAttr(sunGlow, 'opacity', ((0.45 + 0.35 * Math.min(1, alt * 2)) * (1 - 0.6 * c)).toFixed(2));
  } else setAttr(sunWrap, 'display', 'none');
  // The moon (and its shimmer on the creek), while it is up.
  const m = onPath(st.moon.p);
  Object.assign(MOON, { x: m.x, y: m.y, up: st.moon.up });
  setAttr(moonWrap, 'transform', `translate(${f1(m.x)} ${f1(m.y)})`);
  setAttr(moonWrap, 'display', st.moon.up ? 'inline' : 'none');
  setAttr(halo, 'cx', f1(m.x)); setAttr(halo, 'cy', f1(m.y));
  setAttr(halo, 'display', st.moon.up && L < 0.5 ? 'inline' : 'none');
  setAttr(shimmer, 'display', st.moon.up && L < 0.4 ? 'inline' : 'none');
  // Lamps and lanterns fade by day.
  const k = 1 - 0.85 * L;
  for (const { st: stop, base } of glowStops) setAttr(stop, 'stop-opacity', (base * k).toFixed(3));
  // Daylight on everything outdoors: brighter and a touch less blue, warm at
  // dawn and dusk; greyer and a little duller under cloud.
  const filter = L < 0.01 && tw < 0.05 && c < 0.01 ? '' :
    `brightness(${(1 + 0.24 * L - 0.1 * c * L).toFixed(3)}) saturate(${((1 - 0.1 * L) * (1 - 0.25 * c)).toFixed(3)}) sepia(${(0.2 * tw * (1 - 0.5 * c)).toFixed(3)})`;
  if (S.worldSvg.style.filter !== filter) S.worldSvg.style.filter = filter;
}

function update(t, dt) {
  // The sky moves on once a minute.
  if (Math.floor(clockNow().getTime() / 60000) !== lastMinute) applySky();
  if (still) t = 10;
  // The stars twinkle and the farmhouse smoke sways, ten times a second, while seen.
  if (every(6)) {
    if (starsG.getAttribute('display') !== 'none' && skySeen()) twinkle(starTw, t);
    if (seen(401, 60)) sway(farmSmoke, t);
  }
  // A third of the frame rate is plenty for a gas flicker, and spares redrawing;
  // and only the lamps that can be seen.
  const flickerNow = every(3);
  for (const lamp of flames) {
    if (!flickerNow) break;
    if (!seen(lamp.cx, 120)) continue;
    const k = lamp.gas
      ? 0.82 + 0.12 * flick(t * 3.1 + lamp.seed) + 0.06 * flick(t * 13 + lamp.seed * 2)
      : 0.94 + 0.04 * flick(t * 1.7 + lamp.seed) + (flick(t * 0.3 + lamp.seed) > 0.85 ? -0.25 : 0);
    const a = reducedMotion ? 0.92 : clamp(k, 0.4, 1.1);
    lamp.glow.setAttribute('opacity', a.toFixed(3));
    lamp.glow.setAttribute('r', (lamp.r * (0.9 + 0.12 * a)).toFixed(1));
    lamp.reflection?.setAttribute('opacity', (0.6 * a).toFixed(3));
  }
  // The cloud cover changed enough to show.
  if (Math.round(wx.cover * 40) !== painted) paintLight();
  // Clouds drift (faster while the snow clouds roll in or out); one passing the moon dims its halo.
  // They drift slowly, so a move every third frame is plenty (and each move repaints).
  let pass = 0;
  const moveNow = every(3), hurry = 1 + 1.5 * wx.hurry;
  for (const c of clouds) {
    if (!reducedMotion) c.x += c.speed * hurry * dt;
    if (c.x >= 3600) c.x -= PERIOD;
    if (moveNow && seen(c.x, c.w + 200)) {
      c.node.setAttribute('transform', `translate(${c.x.toFixed(1)} ${c.y.toFixed(1)})`);
      c.twins[0].setAttribute('transform', `translate(${(c.x - PERIOD).toFixed(1)} ${c.y.toFixed(1)})`);
      c.twins[1].setAttribute('transform', `translate(${(c.x + PERIOD).toFixed(1)} ${c.y.toFixed(1)})`);
    }
    const d = Math.hypot(c.x - MOON.x, c.y - MOON.y);
    pass = Math.max(pass, clamp(1 - d / (c.w * 0.75), 0, 1));
  }
  lastPass = pass;
  // The snow clouds are big, so each move redraws much of the sky: ten moves a second.
  const cover = painted / 40;
  const moveStorms = cover > 0 && every(6);
  for (const s of storms) {
    if (!reducedMotion) s.x += s.speed * hurry * dt;
    if (s.x >= 4400) s.x -= PERIOD;
    if (moveStorms && seenAny(s.x, s.w + 200)) placeStorm(s, cover);
  }
  // The moon is seen through window L and from the yard; dimmed under the snow clouds too.
  if (!seen(MOON.x, 260)) return;
  setAttr(halo, 'opacity', ((1 - pass * 0.65) * (1 - 0.5 * cover)).toFixed(3));
  setAttr(moonGroup, 'opacity', ((1 - pass * 0.35) * (1 - 0.35 * cover)).toFixed(3));
  if (!moveNow) return;
  shimmer.setAttribute('transform', `translate(${(MOON.x - HOME.x + Math.sin(t * 1.3) * 2).toFixed(2)} 0)`);
  shimmer.setAttribute('opacity', ((0.75 + 0.25 * Math.sin(t * 2.3)) * (1 - pass * 0.7) * (1 - 0.6 * cover)).toFixed(3));
}

// How much a passing cloud hides the moon now (0 to 1).
let lastPass = 0;
export const moonCover = () => lastPass;

// --- hiding what can't be seen (cull.js) ----------------------------------------------------------
// Once every toy is drawn: the parts of the still layers. Wide groups are
// split into their own parts. The sky, and the layers where things fly or
// slide about (Santa, the sledders and skaters, the snowmen, snowballs, the
// window visitors), are never hidden.
export function cullOutdoors() {
  const take = (layer, node, depth) => {
    for (const kid of node.children) {
      if (kid.id === 'W-santa') continue;
      const b = kid.getBBox();
      if (depth < 2 && kid.children.length > 1 && b.width > 1200) take(layer, kid, depth + 1);
      else cullable([kid], layer);
    }
  };
  for (const name of ['far', 'mid', 'creek', 'yard', 'bridge', 'house']) take(S.world[name], S.world[name], 0);
}

// Each frame: what can be seen of the outdoor picture. In the yard, the
// screen and a margin; in the parlor, only what lies behind a window or the
// door in view (the picture moves with the room's camera there). `slack`:
// see cull.js.
export function cullOutdoorsTo(margin, slack) {
  if (S.scene) return;
  if (S.tabbing) return cullTo(null);
  if (S.mode === 'outside') return cullTo([[yardCam.x - margin, yardCam.x + yardCam.w + margin]], slack);
  const spans = [];
  for (const o of [...WINDOWS, DOOR]) {
    if (!nearView(o.cx, o.box.w / 2 + margin)) continue;
    const x = wrapNear(o.cx, roomCam.cx) - o.cx + o.box.x;
    spans.push([x - 30, x + o.box.w + 30]);
  }
  cullTo(spans, slack);
}
