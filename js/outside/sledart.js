// The sledding run's pictures, drawn once as SVG and turned into bitmaps the
// run's canvases scale and place each frame (sled.js). Every picture is in
// centimetres with its foot at 0,0 (y up is negative) and faces up the hill,
// towards you; animals are drawn walking to the right, in frames. Box-shaped
// things (presents, hay bales, crates, the houses' walls and roofs, ramps)
// are not here: sled.js draws them in true perspective, so the side facing
// you shows. The houses' fronts are here, laid onto their walls.

import { f1, makeRng, mix } from '../core/util.js';
import { pineMarkup } from './world.js';
import { bareTree, bush } from './scenery.js';

const SNOW = '#eef3fd', SNOW_SHADE = '#c9d4ea', SHADOW = '#8e9ac0';
const shadow = (w, x = 0) => `<ellipse cx="${f1(x + w * 0.06)}" cy="2" rx="${f1(w * 0.55)}" ry="${f1(Math.max(4, w * 0.08))}" fill="${SHADOW}" opacity=".42"/>`;
const BULBS = ['#ff5a4e', '#ffd34a', '#5ad06a', '#5aa8ff', '#ff8ad8'];

// Each picture: { box: [x0, y0, w, h] (cm), svg, px (bitmap pixels per cm), glows: [[x, y, r, colour]] }.

// --- trees and bushes -------------------------------------------------------------------------------------
// A pine about h tall; lit, with strings of coloured bulbs on its tiers.
export function pine(h, seed, lit = false) {
  const r = makeRng(seed);
  const tiers = 4 + Math.floor(r() * 2);
  const tone = r();
  let svg = shadow(h * 0.5) + pineMarkup(0, 0, h, {
    body: mix('#1d3438', '#24423a', tone), shade: mix('#14262a', '#183028', tone), snow: SNOW, tiers, trunk: '#2e2420',
  });
  const glows = [];
  if (lit) {
    const w = h * 0.56;
    let bulbs = '';
    for (let i = 0; i < tiers; i++) {
      const bot = -h * 0.08 - i * h * (0.68 / tiers);
      const hw = (w / 2) * (1 - i * (0.62 / tiers)) * 0.86;
      const n = Math.max(3, Math.round(6 - i));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = -hw + 2 * hw * t, y = bot - h * 0.012 + Math.sin(t * Math.PI) * h * 0.02;
        const c = BULBS[(i * 3 + k) % BULBS.length];
        bulbs += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(h * 0.011)}" fill="${c}"/>`;
        if (k % 2 === 0) glows.push([x, y, h * 0.06, c]);
      }
    }
    svg += bulbs + `<path d="M0 ${f1(-h - h * 0.05)}l${f1(h * 0.018)} ${f1(h * 0.035)}l${f1(h * 0.038)} 0l${f1(-h * 0.03)} ${f1(h * 0.022)}l${f1(h * 0.012)} ${f1(h * 0.038)}l${f1(-h * 0.038)} ${f1(-h * 0.024)}l${f1(-h * 0.038)} ${f1(h * 0.024)}l${f1(h * 0.012)} ${f1(-h * 0.038)}l${f1(-h * 0.03)} ${f1(-h * 0.022)}l${f1(h * 0.038)} 0z" fill="#ffd34a"/>`;
    glows.push([0, -h * 1.01, h * 0.1, '#ffd34a']);
  }
  return { box: [-h * 0.32, -h * 1.1, h * 0.64, h * 1.13], svg, px: 0.8, glows };
}

export function bare(h, kind, seed) {
  const t = bareTree(0, 0, h, kind, seed);
  const w = Math.max(h * 0.5, t.w + 40);
  return { box: [-w / 2, -h * 1.12, w, h * 1.12 + 10], svg: t.markup, px: 0.7 };
}

export function shrub(w, kind, seed) {
  const b = bush(0, 0, w, kind, seed);
  return { box: [-w * 0.7, -w * 0.95, w * 1.4, w * 0.95 + 10], svg: b.markup, px: 0.9 };
}

// --- obstacles ---------------------------------------------------------------------------------------------
export function rock(seed) {
  const r = makeRng(seed);
  const w = 110 + r() * 40, h = 55 + r() * 25;
  const pts = [];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1 - i / 10), rad = 0.85 + r() * 0.25;
    pts.push([Math.cos(a) * w / 2 * rad, -Math.sin(a) * h * rad]);
  }
  pts[0][1] = 0; pts[10][1] = 0;
  const d = 'M' + pts.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L') + 'Z';
  const lit = 'M' + pts.slice(1, 6).map(([x, y]) => `${f1(x * 0.8)} ${f1(y * 0.86)}`).join('L') + `L${f1(pts[5][0] * 0.3)} ${f1(-h * 0.3)}L${f1(-w * 0.3)} ${f1(-h * 0.25)}Z`;
  const cap = 'M' + pts.slice(2, 9).map(([x, y]) => `${f1(x * 0.92)} ${f1(y * 1.02)}`).join('L') +
    `Q${f1(w * 0.2)} ${f1(-h * 0.62)} ${f1(0)} ${f1(-h * 0.7)}Q${f1(-w * 0.2)} ${f1(-h * 0.6)} ${f1(pts[2][0] * 0.92)} ${f1(pts[2][1])}Z`;
  const svg = shadow(w) + `<path d="${d}" fill="#5f6578" stroke="#3e4252" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="${lit}" fill="#7d8398"/><path d="M${f1(w * 0.1)} ${f1(-h * 0.45)}L${f1(w * 0.3)} -6" stroke="#454a5c" stroke-width="2" fill="none"/>
    <path d="${cap}" fill="${SNOW}"/><path d="M${f1(-w * 0.42)} -2Q0 6 ${f1(w * 0.42)} -2" stroke="${SNOW}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  return { box: [-w * 0.62, -h * 1.15, w * 1.24, h * 1.15 + 10], svg, px: 1 };
}

// A snowman facing up the hill; cheering ones have their arms up.
export function snowman(cheer = false, seed = 1) {
  const r = makeRng(seed);
  const hat = r() < 0.5;
  const ball = (cy, rad) => `<circle cy="${cy}" r="${rad}" fill="#f4f7fd" stroke="#b8c4de" stroke-width="1.5"/>
    <path d="M${f1(rad * 0.25)} ${f1(cy - rad * 0.97)}A${rad} ${rad} 0 0 1 ${f1(rad * 0.25)} ${f1(cy + rad * 0.97)}A${f1(rad * 0.8)} ${rad} 0 0 0 ${f1(rad * 0.25)} ${f1(cy - rad * 0.97)}Z" fill="${SNOW_SHADE}" opacity=".7"/>`;
  const arm = cheer
    ? `<path d="M-24 -110L-58 -158M-48 -144l-12 -2M24 -110L58 -158M48 -144l12 -2" stroke="#5a3a22" stroke-width="4" stroke-linecap="round" fill="none"/>
       <circle cx="-60" cy="-161" r="7" fill="#c1272d"/><circle cx="60" cy="-161" r="7" fill="#c1272d"/>`
    : `<path d="M-26 -104L-70 -122M-56 -117l-6 -10M26 -104L70 -122M56 -117l6 -10" stroke="#5a3a22" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  const hatSvg = hat
    ? `<rect x="-24" y="-172" width="48" height="6" rx="2" fill="#1e1e24"/><rect x="-15" y="-200" width="30" height="30" fill="#24242c"/><rect x="-15" y="-180" width="30" height="5" fill="#c1272d"/><path d="M8 -199v28" stroke="#3a3a44" stroke-width="3"/>`
    : `<path d="M-20 -164Q-20 -190 0 -192Q20 -190 20 -164Z" fill="#2f7a46"/><rect x="-22" y="-168" width="44" height="7" rx="3.5" fill="#f4efe2"/><circle cy="-194" r="7" fill="#f4efe2"/>`;
  const svg = shadow(90) + ball(-40, 42) + ball(-104, 31) + ball(-148, 22) + arm +
    `<circle cy="-104" r="3.4" fill="#1e1e24"/><circle cy="-88" r="3.4" fill="#1e1e24"/><circle cy="-120" r="3.4" fill="#1e1e24"/>
    <path d="M-20 -129Q0 -120 20 -129L20 -122Q0 -113 -20 -122Z" fill="#c1272d"/><path d="M8 -124l6 26l10 -2l-8 -25z" fill="#a51c26"/>
    <path d="M-12 -126v6M-4 -124v6M4 -124v6M12 -126v6" stroke="#f4efe2" stroke-width="2.2"/>
    <circle cx="-7" cy="-153" r="3" fill="#1e1e24"/><circle cx="7" cy="-153" r="3" fill="#1e1e24"/>
    <path d="M0 -147l20 4l-20 4z" fill="#f2851a"/>
    <path d="M-8 -139q8 ${cheer ? 8 : 4} 16 0" stroke="#1e1e24" stroke-width="2.4" fill="none" stroke-linecap="round"/>` + hatSvg;
  return { box: [-80, -205, 160, 215], svg, px: 0.9 };
}

// A log lying across the run, its cut end towards you on the right.
export function log() {
  const svg = shadow(320) + `<rect x="-160" y="-44" width="315" height="44" rx="6" fill="#5e3e26"/>
    <path d="M-158 -32h300M-150 -20h290M-156 -9h305" stroke="#46301c" stroke-width="2.6" stroke-dasharray="40 14 22 10"/>
    <path d="M-160 -38h314" stroke="#7a5434" stroke-width="3" opacity=".7"/>
    <ellipse cx="155" cy="-22" rx="12" ry="22" fill="#caa070" stroke="#5e3e26" stroke-width="3"/>
    <ellipse cx="155" cy="-22" rx="7" ry="13" fill="none" stroke="#a07a4a" stroke-width="1.6"/><ellipse cx="155" cy="-22" rx="3" ry="6" fill="none" stroke="#a07a4a" stroke-width="1.4"/>
    <path d="M-160 -42Q-100 -56 -40 -46Q20 -54 80 -45Q130 -54 162 -42Q120 -40 -160 -40Z" fill="${SNOW}"/>`;
  return { box: [-180, -60, 360, 70], svg, px: 1 };
}

// A slalom pole striped like a candy cane, with a pennant; red or green.
export function pole(color) {
  const flag = color === 'red' ? '#c1272d' : '#2f8a4a', stripe = color === 'red' ? '#d42a33' : '#2f8a4a';
  let stripes = '';
  for (let y = -6; y > -176; y -= 18) stripes += `<path d="M-4 ${y}L4 ${y - 8}L4 ${y - 16}L-4 ${y - 8}Z" fill="${stripe}"/>`;
  const svg = `<ellipse cx="2" cy="2" rx="12" ry="3.5" fill="${SHADOW}" opacity=".45"/>
    <rect x="-4" y="-178" width="8" height="178" fill="#fbf6ee"/>${stripes}<rect x="1" y="-178" width="3" height="178" fill="#000" opacity=".14"/>
    <path d="M4 -172L62 -156L4 -136Z" fill="${flag}"/><path d="M4 -160L38 -153" stroke="#fff" stroke-width="2.4" opacity=".55"/>
    <circle cy="-180" r="6" fill="#e8c46a" stroke="#a8842a" stroke-width="1.4"/><circle cx="-2" cy="-182" r="2" fill="#fff5c8"/>
    <path d="M-9 -2h18" stroke="${SNOW}" stroke-width="5" stroke-linecap="round"/>`;
  return { box: [-14, -190, 80, 196], svg, px: 1.2 };
}

// A lamp post with a lantern, a bow and a cap of snow; it glows at night.
export function lantern() {
  const svg = shadow(40) + `<rect x="-5" y="-200" width="10" height="200" fill="#2a2a32"/><rect x="1" y="-200" width="4" height="200" fill="#000" opacity=".25"/>
    <rect x="-12" y="-14" width="24" height="14" rx="3" fill="#2a2a32"/>
    <path d="M-6 -120l-14 12l6 4l14 -10z M6 -120l14 12l-6 4l-14 -10z" fill="#c1272d"/><circle cy="-120" r="6" fill="#a51c26"/>
    <path d="M-18 -204h36l-6 -40h-24z" fill="#ffe7a8" stroke="#2a2a32" stroke-width="4" stroke-linejoin="round"/>
    <path d="M0 -204v-40M-12 -224h24" stroke="#2a2a32" stroke-width="2.4"/><ellipse cy="-212" rx="7" ry="10" fill="#fff8d8"/>
    <path d="M-24 -244h48l-24 -18z" fill="#2a2a32"/><path d="M-26 -246q26 -24 52 0q-10 4 -26 2q-16 2 -26 -2z" fill="${SNOW}"/>
    <path d="M-6 -6h12" stroke="${SNOW}" stroke-width="5" stroke-linecap="round"/>`;
  return { box: [-30, -268, 60, 274], svg, px: 1, glows: [[0, -222, 90, '#ffcf6a']] };
}

// A stretch of split-rail fence (the cardinals perch on its posts).
export function fence() {
  let svg = shadow(300);
  for (const x of [-140, 0, 140]) svg += `<rect x="${x - 7}" y="-112" width="14" height="112" fill="#5a4030"/><rect x="${x + 2}" y="-112" width="5" height="112" fill="#000" opacity=".2"/><ellipse cx="${x}" cy="-113" rx="10" ry="4" fill="${SNOW}"/>`;
  svg += `<path d="M-150 -84L150 -80M-150 -46L150 -42" stroke="#6a4a36" stroke-width="9" stroke-linecap="round"/>
    <path d="M-150 -88L150 -84M-150 -50L150 -46" stroke="${SNOW}" stroke-width="3.5" stroke-linecap="round" opacity=".9"/>
    <path d="M-160 -2Q0 -14 160 -2" stroke="${SNOW}" stroke-width="10" fill="none" stroke-linecap="round"/>`;
  return { box: [-170, -125, 340, 132], svg, px: 0.9 };
}

// A cardinal: perched, or flying with its wings up or down.
export function cardinal(frame = 'perch') {
  const wing = frame === 'up' ? `<path d="M-2 -14Q-8 -34 6 -40Q8 -24 4 -12Z" fill="#a01820"/><path d="M0 -14Q-14 -30 -20 -24Q-10 -14 -2 -10Z" fill="#8a1018"/>`
    : frame === 'down' ? `<path d="M-2 -10Q-6 6 8 10Q8 -2 4 -8Z" fill="#a01820"/>`
      : `<path d="M-8 -12Q2 -6 10 -10Q2 -16 -8 -12Z" fill="#a01820"/>`;
  const svg = `${frame === 'perch' ? '' : ''}<path d="M-10 -10Q-22 -6 -26 2Q-16 0 -8 -4Z" fill="#8a1018"/>
    <ellipse cx="0" cy="-12" rx="11" ry="8" fill="#d42a33"/>${wing}
    <circle cx="9" cy="-20" r="6.5" fill="#d42a33"/><path d="M6 -26L4 -34L12 -26Z" fill="#d42a33"/>
    <path d="M10 -22q5 2 4 6q-4 1 -7 -2z" fill="#1e1e24"/><path d="M14 -20l6 1.6l-6 2z" fill="#f29a3a"/><circle cx="10.5" cy="-21" r="1" fill="#fff"/>
    ${frame === 'perch' ? '<path d="M-1 -4v4M3 -4v4" stroke="#5a3a2a" stroke-width="1.4"/>' : ''}`;
  return { box: [-28, -44, 52, 48], svg, px: 2 };
}

// An owl on a branch stub: eyes open or blinking.
export function owl(blink = false) {
  const eyes = blink
    ? `<path d="M-11 -42q4 3 8 0M3 -42q4 3 8 0" stroke="#2a2a2a" stroke-width="1.8" fill="none" stroke-linecap="round"/>`
    : `<circle cx="-7" cy="-42" r="6" fill="#ffd34a"/><circle cx="7" cy="-42" r="6" fill="#ffd34a"/><circle cx="-7" cy="-42" r="3" fill="#1e1e24"/><circle cx="7" cy="-42" r="3" fill="#1e1e24"/><circle cx="-6" cy="-43.5" r="1" fill="#fff"/><circle cx="8" cy="-43.5" r="1" fill="#fff"/>`;
  const svg = `<path d="M-40 2Q0 -6 40 0" stroke="#3e3330" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M-40 -2Q0 -10 40 -4" stroke="${SNOW}" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M-16 -4Q-22 -30 -14 -48L-18 -62L-8 -52Q0 -56 8 -52L18 -62L14 -48Q22 -30 16 -4Z" fill="#7a6a58"/>
    <path d="M-10 -6Q-12 -24 0 -28Q12 -24 10 -6Z" fill="#c9b89a"/><path d="M-6 -20l3 3l3 -3l3 3l3 -3M-6 -13l3 3l3 -3l3 3l3 -3" stroke="#7a6a58" stroke-width="1.2" fill="none"/>
    <circle cx="-7" cy="-42" r="9" fill="#d8c8aa"/><circle cx="7" cy="-42" r="9" fill="#d8c8aa"/>${eyes}<path d="M-2 -36L0 -31L2 -36Z" fill="#e8a040"/>
    <path d="M-6 -2l-2 4M-2 -2v4M2 -2v4M6 -2l2 4" stroke="#e8a040" stroke-width="1.6" stroke-linecap="round"/>`;
  return { box: [-44, -66, 88, 74], svg, px: 1.6 };
}

// --- animals, walking to the right, in frames ----------------------------------------------------------------
// A leg from its top (x, y), swung by `a` degrees, bent at the knee by `bend`.
function leg(x, y, len, a, bend, w, color, hoof) {
  const r = d => (d * Math.PI) / 180;
  const kx = x + Math.sin(r(a)) * len * 0.5, ky = y + Math.cos(r(a)) * len * 0.5;
  const fx = kx + Math.sin(r(a - bend)) * len * 0.5, fy = ky + Math.cos(r(a - bend)) * len * 0.5;
  return `<path d="M${f1(x)} ${f1(y)}L${f1(kx)} ${f1(ky)}L${f1(fx)} ${f1(fy)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    (hoof ? `<path d="M${f1(fx - w * 0.5)} ${f1(fy)}h${f1(w * 1.2)}" stroke="${hoof}" stroke-width="${f1(w * 0.9)}" stroke-linecap="round"/>` : '');
}
// The swing of each leg in walk frame i of 4: [near front, far front, near back, far back].
function gait(i, amp) {
  const s = Math.sin((i / 4) * Math.PI * 2 + 0.6), c = Math.sin((i / 4) * Math.PI * 2 + 0.6 + Math.PI);
  return [[s * amp, Math.max(0, -s) * amp * 1.4], [c * amp, Math.max(0, -c) * amp * 1.4], [c * amp, Math.max(0, c) * amp * 0.8], [s * amp, Math.max(0, s) * amp * 0.8]];
}

// Reindeer (harness bells, no red nose) and deer: one body, dressed differently.
export function deer(frame, kind = 'reindeer') {
  const rein = kind === 'reindeer';
  const body = rein ? '#7a5a3c' : '#9a6a40', dark = rein ? '#5a4028' : '#74502e', belly = rein ? '#d8c4a0' : '#e8d8bc';
  const by = -104, L = 82;
  const [nf, ff, nb, fb] = gait(frame, 20);
  let svg = shadow(150);
  svg += leg(34, by + 14, L, ff[0], ff[1], 9, dark, '#2a2018') + leg(-40, by + 12, L, fb[0], -fb[1], 10, dark, '#2a2018');
  svg += `<path d="M-60 ${by - 6}Q-66 ${by - 18} -58 ${by - 22}" stroke="${body}" stroke-width="8" stroke-linecap="round" fill="none"/>
    ${rein ? '' : `<path d="M-60 ${by - 10}l-10 -12l8 -2z" fill="#f4efe2"/>`}
    <ellipse cx="-2" cy="${by}" rx="60" ry="26" fill="${body}"/><ellipse cx="2" cy="${by + 12}" rx="46" ry="12" fill="${belly}" opacity=".75"/>
    <ellipse cx="-52" cy="${by - 4}" rx="12" ry="16" fill="#f0e8da" opacity="${rein ? 0.9 : 0.6}"/>
    <path d="M-30 ${by - 24}Q0 ${by - 30} 36 ${by - 20}" stroke="#000" stroke-width="5" opacity=".1" fill="none"/>
    <path d="M30 ${by - 14}L44 ${by - 64}L64 ${by - 60}L54 ${by + 4}Z" fill="${body}"/>
    ${rein ? `<path d="M36 ${by - 6}Q48 ${by - 30} 50 ${by - 58}L58 ${by - 56}Q58 ${by - 24} 46 ${by + 6}Z" fill="#f0e6d2" opacity=".85"/>` : ''}
    <ellipse cx="70" cy="${by - 66}" rx="18" ry="11" transform="rotate(18 70 ${by - 66})" fill="${body}"/>
    <path d="M78 ${by - 64}L96 ${by - 56}Q100 ${by - 50} 92 ${by - 48}L76 ${by - 54}Z" fill="${body}"/>
    <circle cx="96" cy="${by - 53}" r="4" fill="#2a2020"/><circle cx="70" cy="${by - 70}" r="2.4" fill="#1e1e24"/>
    <path d="M58 ${by - 74}L50 ${by - 88}L64 ${by - 78}Z" fill="${dark}"/>`;
  // Antlers: a main beam swept back, with tines.
  const ant = (dx, c) => `<path d="M${62 + dx} ${by - 76}C${54 + dx} ${by - 100} ${44 + dx} ${by - 118} ${54 + dx} ${by - 140}M${57 + dx} ${by - 96}L${74 + dx} ${by - 106}M${50 + dx} ${by - 114}L${36 + dx} ${by - 126}M${52 + dx} ${by - 126}L${66 + dx} ${by - 140}${rein ? `M${60 + dx} ${by - 82}L${76 + dx} ${by - 84}` : ''}" stroke="${c}" stroke-width="${rein ? 5 : 4}" stroke-linecap="round" fill="none"/>`;
  svg = svg.replace(`<ellipse cx="70"`, ant(-8, '#8a7458') + `<ellipse cx="70"`);
  svg += ant(0, '#c8b08a');
  if (rein) {
    svg += `<path d="M36 ${by - 34}Q46 ${by - 20} 58 ${by - 30}" stroke="#c1272d" stroke-width="7" fill="none" stroke-linecap="round"/>
      <circle cx="40" cy="${by - 22}" r="5" fill="#e8c46a" stroke="#a8842a" stroke-width="1.2"/><circle cx="49" cy="${by - 18}" r="5" fill="#e8c46a" stroke="#a8842a" stroke-width="1.2"/><circle cx="57" cy="${by - 24}" r="5" fill="#e8c46a" stroke="#a8842a" stroke-width="1.2"/>
      <path d="M-20 ${by - 25}V${by + 24}" stroke="#c1272d" stroke-width="6"/><circle cx="-20" cy="${by + 10}" r="4.5" fill="#e8c46a"/>`;
  }
  svg += leg(28, by + 16, L, nf[0], nf[1], 10, body, '#2a2018') + leg(-44, by + 14, L, nb[0], -nb[1], 11, body, '#2a2018');
  return { box: [-80, by - 150, 190, -by + 154], svg, px: 1.2 };
}

export function fox(frame) {
  const by = -40, [nf, ff, nb, fb] = gait(frame, 26);
  let svg = shadow(90);
  svg += leg(22, by + 6, 34, ff[0], ff[1], 5, '#2a2020') + leg(-24, by + 6, 34, fb[0], -fb[1], 5.5, '#2a2020');
  svg += `<path d="M-30 ${by - 2}Q-60 ${by - 4} -86 ${by + 16}Q-62 ${by + 18} -34 ${by + 8}Z" fill="#c8602a"/><path d="M-76 ${by + 10}Q-84 ${by + 14} -90 ${by + 18}Q-80 ${by + 20} -70 ${by + 16}Z" fill="#f4efe2"/>
    <ellipse cx="0" cy="${by}" rx="36" ry="14" fill="#d0662a"/><ellipse cx="6" cy="${by + 7}" rx="24" ry="6" fill="#f0dcc4" opacity=".8"/>
    <path d="M24 ${by - 4}L44 ${by - 20}L60 ${by - 12}L66 ${by - 6}L48 ${by + 2}Z" fill="#d0662a"/><path d="M50 ${by - 4}L66 ${by - 6}L50 ${by + 3}Z" fill="#f4efe2"/>
    <circle cx="66" cy="${by - 6}" r="2.6" fill="#1e1e24"/><circle cx="52" cy="${by - 13}" r="1.8" fill="#1e1e24"/>
    <path d="M42 ${by - 18}L42 ${by - 32}L50 ${by - 20}ZM48 ${by - 17}L52 ${by - 30}L56 ${by - 16}Z" fill="#a84a1e"/>`;
  svg += leg(18, by + 8, 34, nf[0], nf[1], 5.5, '#2a2020') + leg(-28, by + 8, 34, nb[0], -nb[1], 6, '#2a2020');
  return { box: [-96, by - 40, 172, -by + 44], svg, px: 1.6 };
}

// A snowshoe hare in its white winter coat: sitting, or stretched out mid-hop.
export function hare(frame) {
  const sit = frame === 'sit';
  const svg = shadow(40) + (sit
    ? `<ellipse cx="-2" cy="-16" rx="17" ry="14" fill="#eef1f8"/><ellipse cx="4" cy="-10" rx="12" ry="7" fill="${SNOW_SHADE}" opacity=".6"/>
       <ellipse cx="-14" cy="-6" rx="11" ry="6" fill="#e2e8f4"/><circle cx="-18" cy="-20" r="5" fill="#fff"/>
       <circle cx="13" cy="-28" r="9" fill="#f2f4fa"/><path d="M10 -34Q6 -52 10 -60Q16 -50 15 -35ZM14 -35Q16 -52 22 -58Q24 -46 18 -34Z" fill="#eef1f8"/>
       <path d="M9 -56Q10 -60 10 -60Q14 -56 14 -52Z" fill="#4a4a54"/><circle cx="17" cy="-29" r="1.8" fill="#1e1e24"/><circle cx="21.5" cy="-25.5" r="1.4" fill="#d08a9a"/>`
    : `<ellipse cx="0" cy="-20" rx="24" ry="10" fill="#eef1f8" transform="rotate(-8 0 -20)"/><ellipse cx="4" cy="-15" rx="16" ry="5" fill="${SNOW_SHADE}" opacity=".6"/>
       <path d="M-18 -16L-40 -6L-36 -2L-14 -10Z" fill="#e2e8f4"/><path d="M16 -14L30 -2L26 0L12 -10Z" fill="#e2e8f4"/><circle cx="-22" cy="-24" r="5" fill="#fff"/>
       <circle cx="26" cy="-30" r="8.5" fill="#f2f4fa"/><path d="M22 -36Q14 -50 12 -58Q22 -52 26 -38ZM26 -37Q24 -52 28 -60Q34 -48 30 -36Z" fill="#eef1f8"/>
       <path d="M12 -56Q12 -58 12 -58Q17 -55 18 -51Z" fill="#4a4a54"/><circle cx="30" cy="-31" r="1.8" fill="#1e1e24"/><circle cx="34" cy="-27.5" r="1.4" fill="#d08a9a"/>`);
  return { box: [-46, -64, 86, 70], svg, px: 2 };
}

// --- Christmas set pieces ---------------------------------------------------------------------------------------
// The big decorated tree at the finish: ornaments, a gold garland, lights and a star.
export function bigTree() {
  const h = 1100, base = pine(h, 77, true);
  const r = makeRng(55);
  let orn = '';
  for (let i = 0; i < 26; i++) {
    const t = 0.12 + r() * 0.78, y = -h * t, hw = h * 0.27 * (1 - t) * 0.9;
    const x = (r() * 2 - 1) * hw;
    const c = ['#c1272d', '#e8c46a', '#2f5fa8', '#f4efe2', '#8a3ab0'][i % 5];
    orn += `<circle cx="${f1(x)}" cy="${f1(y)}" r="16" fill="${c}"/><circle cx="${f1(x - 5)}" cy="${f1(y - 5)}" r="5" fill="#fff" opacity=".55"/>`;
  }
  let garland = '';
  for (let i = 0; i < 4; i++) {
    const y0 = -h * (0.2 + i * 0.18), hw = h * 0.26 * (1 - (0.2 + i * 0.18));
    garland += `<path d="M${f1(-hw)} ${f1(y0 - 30)}Q0 ${f1(y0 + 40)} ${f1(hw)} ${f1(y0 - 60)}" stroke="#e8c46a" stroke-width="8" fill="none" stroke-dasharray="14 6"/>`;
  }
  const gifts = [[-150, '#c1272d', '#e8c46a'], [-60, '#2f7a46', '#c1272d'], [70, '#2f5fa8', '#f4efe2'], [160, '#e8c46a', '#c1272d']].map(([x, c, rb], i) => {
    const w = 70 + (i % 2) * 30, hh = 60 + (i % 3) * 15;
    return `<rect x="${x - w / 2}" y="${-hh}" width="${w}" height="${hh}" fill="${c}"/><rect x="${x - 6}" y="${-hh}" width="12" height="${hh}" fill="${rb}"/><rect x="${x - w / 2}" y="${-hh / 2 - 6}" width="${w}" height="12" fill="${rb}"/><path d="M${x} ${-hh}q-22 -22 -26 -4zM${x} ${-hh}q22 -22 26 -4z" fill="${rb}"/>`;
  }).join('');
  return { box: [-380, -h * 1.12, 760, h * 1.12 + 20], svg: base.svg + garland + orn + gifts, px: 0.42, glows: base.glows };
}

// Santa's sleigh, parked, with a sack of presents.
export function sleigh() {
  const svg = shadow(320) + `<path d="M-150 -6H120Q170 -6 170 -50Q170 -70 150 -66Q160 -40 140 -26H-150Z" fill="#e8c46a" stroke="#a8842a" stroke-width="3"/>
    <path d="M-110 -6v-24M-30 -6v-24M60 -6v-24M120 -6v-24" stroke="#a8842a" stroke-width="6"/>
    <path d="M-140 -30H120Q150 -30 150 -70L130 -110Q100 -96 60 -100L-60 -100L-120 -170Q-160 -170 -160 -130L-150 -60Q-150 -30 -140 -30Z" fill="#b3202a"/>
    <path d="M-150 -60Q-150 -32 -140 -32H118Q146 -32 148 -66" fill="none" stroke="#e8c46a" stroke-width="7"/>
    <path d="M-120 -168Q-160 -168 -158 -130L-150 -64" fill="none" stroke="#e8c46a" stroke-width="7"/>
    <path d="M-40 -64q20 -26 40 0q20 26 40 0M-110 -110q14 -20 26 0" stroke="#e8c46a" stroke-width="4" fill="none"/>
    <path d="M-30 -70Q-20 -150 60 -150Q120 -140 110 -70Z" fill="#8a5a32"/><path d="M-10 -96Q40 -110 96 -92" stroke="#6a4224" stroke-width="5" fill="none"/>
    <rect x="-6" y="-170" width="40" height="34" fill="#2f7a46"/><rect x="10" y="-170" width="8" height="34" fill="#e8c46a"/>
    <rect x="44" y="-180" width="34" height="44" fill="#2f5fa8"/><rect x="44" y="-162" width="34" height="8" fill="#f4efe2"/>
    <path d="M-150 -168q40 -10 50 6" stroke="${SNOW}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
  return { box: [-180, -200, 360, 210], svg, px: 0.9 };
}

// A post of a garland arch over the run, striped like a candy cane.
export function archPost(h = 420) {
  let stripes = '';
  for (let y = -10; y > -h; y -= 34) stripes += `<path d="M-12 ${y}L12 ${y - 16}L12 ${y - 30}L-12 ${y - 14}Z" fill="#d42a33"/>`;
  const svg = shadow(50) + `<rect x="-12" y="${-h}" width="24" height="${h}" fill="#fbf6ee"/>${stripes}<rect x="3" y="${-h}" width="9" height="${h}" fill="#000" opacity=".14"/>
    <circle cy="${-h - 6}" r="16" fill="#e8c46a" stroke="#a8842a" stroke-width="2"/><path d="M-14 -4h28" stroke="${SNOW}" stroke-width="8" stroke-linecap="round"/>`;
  return { box: [-34, -h - 26, 68, h + 32], svg, px: 0.9 };
}

// The red bow at the middle of a garland over the run, tied at 0,0.
export function bow() {
  const svg = `<path d="M0 0q-70 -50 -80 10q40 10 80 -10zM0 0q70 -50 80 10q-40 10 -80 -10z" fill="#c1272d" stroke="#8a1a1e" stroke-width="3"/>
    <path d="M-10 4l-30 90l24 -8l16 22l4 -100zM10 4l30 90l-24 -8l-16 22l-4 -100z" fill="#c1272d" stroke="#8a1a1e" stroke-width="2"/>
    <path d="M-60 -6q20 -14 44 0M60 -6q-20 -14 -44 0" stroke="#e8505a" stroke-width="4" fill="none"/><circle r="14" fill="#a51c26"/>`;
  return { box: [-90, -50, 180, 168], svg, px: 0.9 };
}

// The words on a banner across the run, 1000 by 150: FINISH (red, chequered) or START (green).
// sled.js stretches the banner's cloth from post to post and lays this in its middle.
export function banner(text) {
  const fill = text === 'FINISH' ? '#b3202a' : '#2f7a46';
  let checks = '';
  for (let x = 0; x < 1000; x += 40) {
    checks += `<rect x="${x}" y="0" width="20" height="20" fill="#1e1e24"/><rect x="${x + 20}" y="0" width="20" height="20" fill="#f4f7fd"/>`;
    checks += `<rect x="${x + 20}" y="130" width="20" height="20" fill="#1e1e24"/><rect x="${x}" y="130" width="20" height="20" fill="#f4f7fd"/>`;
  }
  const svg = `<rect width="1000" height="150" fill="${fill}"/>${checks}<rect y="20" width="1000" height="8" fill="#000" opacity=".15"/>
    <text x="500" y="106" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="92" fill="#ffe08a" stroke="#5a2a10" stroke-width="4" paint-order="stroke" letter-spacing="10">${text}</text>
    <path d="M0 -4Q250 -22 500 -6Q750 -24 1000 -4" stroke="${SNOW}" stroke-width="12" fill="none" stroke-linecap="round"/>`;
  return { box: [-10, -20, 1020, 180], svg, px: 0.6 };
}

// A brass bell with a red bow, hung from its top at 0,0.
export function bellArt() {
  const svg = `<path d="M0 0v10" stroke="#8a1a1e" stroke-width="3"/><path d="M0 8q-10 -10 -16 -2q8 6 16 2zM0 8q10 -10 16 -2q-8 6 -16 2z" fill="#c1272d"/>
    <path d="M-12 40Q-14 14 0 12Q14 14 12 40Q14 44 0 44Q-14 44 -12 40Z" fill="#e8c46a" stroke="#a8842a" stroke-width="1.6"/><path d="M-6 18q-4 10 -3 20" stroke="#fff5c8" stroke-width="2.4" fill="none" opacity=".8"/>
    <circle cy="46" r="4" fill="#a8842a"/>`;
  return { box: [-20, -2, 40, 54], svg, px: 2 };
}

// --- the houses' fronts, laid on their walls (sled.js draws the walls and roofs around them) ---------------------
// Each front is w across with its gable rising to `ridge`; walls are `wall` high. 0,0 is the middle of its foot.
export const HOUSES = {
  hut: { w: 240, d: 200, wall: 200, ridge: 270, color: '#6a4228', side: '#55341e', roof: '#f2f6fd', trim: '#f4f7fe' },
  gingerbread: { w: 420, d: 360, wall: 240, ridge: 370, color: '#a8642e', side: '#8a4f22', roof: '#f6f2ea', trim: '#fffaf2' },
  cabin: { w: 600, d: 480, wall: 260, ridge: 420, color: '#6a4528', side: '#563620', roof: '#f2f6fd', trim: '#f4f7fe' },
};

export function houseFront(kind) {
  const H = HOUSES[kind], w = H.w, hw = w / 2, wall = H.wall, ridge = H.ridge;
  const outline = `M${-hw} 0V${-wall}L0 ${-ridge}L${hw} ${-wall}V0Z`;
  let svg = `<path d="${outline}" fill="${H.color}"/>`;
  const glows = [];
  const win = (x, y, ww, hh, round = false) => {
    glows.push([x, y, Math.max(ww, hh) * 1.6, '#ffcf6a']);
    return round
      ? `<circle cx="${x}" cy="${y}" r="${ww / 2}" fill="#ffd98a" stroke="#fffaf2" stroke-width="7"/><path d="M${x - ww / 2} ${y}h${ww}M${x} ${y - ww / 2}v${ww}" stroke="#c1272d" stroke-width="5"/>`
      : `<rect x="${x - ww / 2}" y="${y - hh / 2}" width="${ww}" height="${hh}" fill="#ffd98a" stroke="#3a2418" stroke-width="5"/><path d="M${x} ${y - hh / 2}v${hh}M${x - ww / 2} ${y}h${ww}" stroke="#3a2418" stroke-width="4"/>
         <path d="M${x - ww / 2 - 6} ${y + hh / 2 + 4}h${ww + 12}" stroke="${SNOW}" stroke-width="7" stroke-linecap="round"/>`;
  };
  if (kind === 'cabin' || kind === 'hut') {
    // Logs (or planks) across, with their round ends at the corners.
    let logs = '';
    const step = kind === 'cabin' ? 26 : 22;
    for (let y = -step / 2; y > -wall; y -= step) logs += `<path d="M${-hw} ${y + step / 2 - 2}H${hw}" stroke="#3a2418" stroke-width="2.4" opacity=".6"/>`;
    for (let y = -step / 2; y > -wall; y -= step) logs += `<circle cx="${-hw + 8}" cy="${y}" r="${step / 2 - 1}" fill="#a07a50" stroke="#5a3a22" stroke-width="2"/><circle cx="${hw - 8}" cy="${y}" r="${step / 2 - 1}" fill="#a07a50" stroke="#5a3a22" stroke-width="2"/>`;
    svg += logs + `<path d="M${-hw} ${-wall}L0 ${-ridge}L${hw} ${-wall}" fill="none" stroke="#3a2418" stroke-width="2"/>`;
    for (let y = -wall - 16; y > -ridge + 10; y -= 18) {
      const t = (-y - wall) / (ridge - wall), half = hw * (1 - t);
      svg += `<path d="M${f1(-half)} ${y}H${f1(half)}" stroke="#3a2418" stroke-width="2" opacity=".45"/>`;
    }
    const dw = kind === 'cabin' ? 90 : 70, dh = kind === 'cabin' ? 170 : 140;
    svg += `<rect x="${-dw / 2}" y="${-dh}" width="${dw}" height="${dh}" rx="8" fill="#2f5a3a" stroke="#3a2418" stroke-width="5"/><path d="M${-dw / 2 + 12} ${-dh + 14}h${dw - 24}v${dh - 28}h${-dw + 24}z" fill="none" stroke="#244a2e" stroke-width="3"/><circle cx="${dw / 2 - 14}" cy="${-dh / 2}" r="5" fill="#e8c46a"/>`;
    svg += `<circle cy="${-dh + 46}" r="${kind === 'cabin' ? 30 : 24}" fill="none" stroke="#2f6a3e" stroke-width="${kind === 'cabin' ? 14 : 11}"/><circle cy="${-dh + 46}" r="${kind === 'cabin' ? 30 : 24}" fill="none" stroke="#c1272d" stroke-width="3" stroke-dasharray="3 14"/><path d="M0 ${-dh + 70}q-14 -10 -16 2q8 4 16 -2zM0 ${-dh + 70}q14 -10 16 2q-8 4 -16 -2z" fill="#c1272d"/>`;
    if (kind === 'cabin') {
      svg += win(-180, -150, 90, 80) + win(180, -150, 90, 80) + win(0, -wall - 60, 60, 50, true);
      // A string of lights along the eaves.
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = -hw + t * w, y = t < 0.5 ? -wall - (ridge - wall) * t * 2 + 12 : -wall - (ridge - wall) * (1 - t) * 2 + 12;
        const c = BULBS[i % BULBS.length];
        svg += `<circle cx="${f1(x)}" cy="${f1(y)}" r="7" fill="${c}"/>`;
        if (i % 2 === 0) glows.push([x, y, 50, c]);
      }
    } else svg += win(0, -wall - 30, 40, 34, true);
  } else {
    // Gingerbread: icing scallops, peppermint windows, a candy-striped door, gumdrops along the foot.
    svg += `<path d="M${-hw} ${-wall}L0 ${-ridge}L${hw} ${-wall}" fill="none" stroke="#7a4418" stroke-width="3"/>`;
    let scallop = '';
    for (let x = -hw; x < hw; x += 30) scallop += `<path d="M${x} ${-wall + 2}q15 22 30 0" fill="none" stroke="${H.trim}" stroke-width="7" stroke-linecap="round"/>`;
    svg += scallop;
    svg += win(-120, -150, 80, 80, true) + win(120, -150, 80, 80, true) + win(0, -wall - 58, 54, 54, true);
    svg += `<path d="M-48 0V-130Q-48 -170 0 -170Q48 -170 48 -130V0Z" fill="#5a2e14" stroke="#fffaf2" stroke-width="9"/>
      <path d="M-48 -20l14 -14M-48 -60l14 -14M-48 -100l14 -14M34 -20l14 -14M34 -60l14 -14M34 -100l14 -14" stroke="#d42a33" stroke-width="7"/>
      <circle cx="28" cy="-80" r="6" fill="#e8c46a"/><path d="M-30 -120h60" stroke="#fffaf2" stroke-width="5" stroke-dasharray="8 6"/>`;
    for (const sx of [-1, 1]) {
      const x = sx * 80;
      svg += `<path d="M${x} 0V-120a18 18 0 0 1 ${sx * 36} 0" fill="none" stroke="#fbf6ee" stroke-width="12" stroke-linecap="round"/><path d="M${x} 0V-120a18 18 0 0 1 ${sx * 36} 0" fill="none" stroke="#d42a33" stroke-width="12" stroke-dasharray="10 12" stroke-linecap="round"/>`;
    }
    for (let i = 0; i < 13; i++) {
      const x = -hw + 16 + i * ((w - 32) / 12), c = ['#d42a33', '#2f8a4a', '#e8c46a', '#8a3ab0', '#f28a1a'][i % 5];
      svg += `<path d="M${f1(x - 12)} 0q0 -22 12 -22q12 0 12 22z" fill="${c}"/><circle cx="${f1(x - 3)}" cy="-14" r="3" fill="#fff" opacity=".5"/>`;
    }
  }
  svg += `<path d="M${-hw - 10} 0Q0 -16 ${hw + 10} 0" stroke="${SNOW}" stroke-width="14" fill="none" stroke-linecap="round"/>`;
  return { box: [-hw - 14, -ridge - 6, w + 28, ridge + 14], svg, px: 0.8, glows };
}
