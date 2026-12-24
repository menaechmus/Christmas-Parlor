// Cooking the twelve dishes, in pictures (feast.js, the "Cook it" tab).
//
// COOK[id] is a list of stages. Each is a function of p, 0 before its button
// is pressed and 1 once the step is done, that returns its picture in the same
// frame as the dishes (dishart.js VIEW). The words for each are in dishes.js.

import { makeRng, clamp, lerp, mix, smooth, f1 } from '../core/util.js';
import {
  plate, board, strawberry, tamale, openTamale, sBun, uszko, soupBowl, bananaLeaf, meringue, porkRoast, eggHalf, drumstick, crumbsOn,
  whole, pudding, buche, stollen, panettone, shortcake, bibingka, pavlova, dorowat, barszcz, brandyFlames, E,
} from './dishart.js';

const f2 = v => Math.round(v * 100) / 100;
const part = (p, a, b) => clamp((p - a) / (b - a), 0, 1);     // p's progress through [a, b]
const drop = (p, a, b) => part(p, a, b) ** 2;                 // falling: slow, then fast

// --- the kitchen ----------------------------------------------------------------------------------------
// A mixing bowl. fill: the colour of what is in it; level 0..1; bump heaps it
// up; over: markup on top of it; tool: 'spoon' | 'whisk' and its angle.
function bowl({ fill = '#f0dcae', level = 0.6, bump = 0, over = '', tool = null, turn = 0 } = {}) {
  const y = -25 + (1 - level) * 15, rx = 36 * (0.7 + 0.25 * level), ry = rx * 0.32;
  const tx = Math.sin(turn) * 13, ty = y + Math.cos(turn) * 4;
  const handle = tool && `<path d="M${f1(tx)} ${f1(ty)}L${f1(tx * 0.5 + 20)} -62" stroke="${tool === 'whisk' ? '#8a93a2' : '#8a5a30'}" stroke-width="3" stroke-linecap="round"/><path d="M${f1(tx)} ${f1(ty)}L${f1(tx * 0.5 + 20)} -62" stroke="${tool === 'whisk' ? '#eef1f6' : '#c08a55'}" stroke-width="1.2" stroke-linecap="round"/>
    ${tool === 'whisk' ? `<g transform="translate(${f1(tx)} ${f1(ty)}) rotate(${f1(28 - tx * 0.6)})" fill="none" stroke="#aeb6c3" stroke-width=".9"><path d="M0 -14C-9 -8 -7 3 0 3C7 3 9 -8 0 -14ZM0 -14C-4 -8 -3 3 0 3C3 3 4 -8 0 -14Z"/></g>` : ''}`;
  return `<ellipse cx="1.5" cy="11" rx="31" ry="8" fill="#2a1206" opacity=".26"/>
    <ellipse cx="0" cy="-25" rx="38" ry="12.6" fill="#b7a582"/><ellipse cx="0" cy="-24.4" rx="36" ry="11.4" fill="#8f7f5e"/>
    ${level > 0 ? `<ellipse cx="0" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}"/>${bump ? `<path d="M${f1(-rx * 0.86)} ${f1(y)}C${f1(-rx * 0.6)} ${f1(y - bump)} ${f1(rx * 0.6)} ${f1(y - bump)} ${f1(rx * 0.86)} ${f1(y)}C${f1(rx * 0.5)} ${f1(y + ry * 0.7)} ${f1(-rx * 0.5)} ${f1(y + ry * 0.7)} ${f1(-rx * 0.86)} ${f1(y)}Z" fill="${fill}"/>` : ''}
    <path d="M${f1(-rx * 0.6)} ${f1(y - 1 - bump * 0.4)}Q0 ${f1(y - 4 - bump * 0.62)} ${f1(rx * 0.5)} ${f1(y - 2 - bump * 0.4)}" stroke="#fff" stroke-width="1.2" opacity=".4" fill="none" stroke-linecap="round"/>` : ''}
    ${over}${handle || ''}
    <path d="M-38 -25A38 12.6 0 0 0 38 -25C36.6 0 22 10.6 0 10.6C-22 10.6 -36.6 0 -38 -25Z" fill="url(#ft-bowl)"/><path d="M-38 -25A38 12.6 0 0 0 38 -25" fill="none" stroke="#fffaf0" stroke-width="2.2"/>
    <path d="M-35 -10.6Q0 8.6 35 -10.6" stroke="#2f5fa8" stroke-width="2" fill="none" opacity=".8"/><path d="M-33 -6.6Q0 11.6 33 -6.6" stroke="#2f5fa8" stroke-width=".8" fill="none" opacity=".7"/>`;
}

// Things falling into a bowl: [x, kind colour, size], one after another.
const falling = (p, list, y1 = -22) => list.map(([x, c, r], i) => {
  const q = drop(p, i * 0.6 / list.length, i * 0.6 / list.length + 0.4);
  return q >= 1 ? '' : `<ellipse cx="${x}" cy="${f1(lerp(-74, y1, q))}" rx="${r}" ry="${f1(r * 0.8)}" fill="${c}"/>`;
}).join('');
const strewn = (seed, n, colors, { rx = 24, ry = 7, y = -22, r = 1.3, show = 1 } = {}) => {
  const q = makeRng(seed);
  return Array.from({ length: n }, () => {
    const a = q() * 6.283, d = Math.sqrt(q()), c = colors[Math.floor(q() * colors.length)], s = r * (0.7 + q() * 0.6), on = q() < show;
    return on ? `<ellipse cx="${f1(Math.cos(a) * d * rx)}" cy="${f1(y + Math.sin(a) * d * ry)}" rx="${f1(s)}" ry="${f1(s * 0.72)}" fill="${c}"/>` : '';
  }).join('');
};

// A pot on a lit ring. lid: null for none, else how high it is lifted.
function pot({ fill = '#7e96a8', level = 0.8, over = '', lid = null, color = 'url(#ft-enamel)', t = 0, boil = 0 } = {}) {
  const y = -27 + (1 - level) * 16, rx = 31 * (0.86 + 0.1 * level);
  const bubbles = boil ? Array.from({ length: 9 }, (_, i) => { const u = (t * 1.6 + i * 0.37) % 1; return `<ellipse cx="${f1(Math.sin(i * 2.4) * rx * 0.7)}" cy="${f1(y + Math.cos(i * 1.7) * 5)}" rx="${f1(0.6 + u * 2)}" ry="${f1((0.6 + u * 2) * 0.6)}" fill="none" stroke="#fff" stroke-width=".7" opacity="${f2(boil * (1 - u) * 0.8)}"/>`; }).join('') : '';
  return `<ellipse cx="0" cy="14" rx="36" ry="8" fill="#23272f"/><ellipse cx="0" cy="13" rx="33" ry="6.6" fill="#3a404c"/>
    <g fill="#5f86ff">${Array.from({ length: 11 }, (_, i) => { const x = -26 + i * 5.2; return `<path d="M${f1(x - 2)} ${f1(13 + Math.cos(x / 20) * 1.6)}Q${f1(x)} ${f1(5 + Math.sin(t * 13 + i * 2) * 1.2)} ${f1(x + 2)} ${f1(13 + Math.cos(x / 20) * 1.6)}Z" opacity=".85"/>`; }).join('')}</g>
    <path d="M-34 -18C-44 -19 -44 -8 -33 -9M34 -18C44 -19 44 -8 33 -9" fill="none" stroke="#7a1218" stroke-width="3.6"/>
    <ellipse cx="0" cy="-27" rx="33" ry="11" fill="#6e0f15"/><ellipse cx="0" cy="-26.4" rx="31" ry="9.8" fill="#e8dccb"/>
    ${level > 0 ? `<ellipse cx="0" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(rx * 0.31)}" fill="${fill}"/>` : ''}${over}${bubbles}
    <path d="M-33 -27A33 11 0 0 0 33 -27V0C33 7 18 10.6 0 10.6C-18 10.6 -33 7 -33 0Z" fill="${color}"/><path d="M-33 -27A33 11 0 0 0 33 -27" fill="none" stroke="#f08a8e" stroke-width="1.6"/>
    <path d="M-25 -13V0" stroke="#fff" stroke-width="2.6" opacity=".35" stroke-linecap="round"/>
    ${lid != null ? `<g transform="translate(0 ${f1(-lid)})"><path d="M-34 -28C-33 -40 -18 -45 0 -45C18 -45 33 -40 34 -28A34 11 0 0 1 -34 -28Z" fill="${color}"/><path d="M-24 -36Q-14 -42 0 -42.6" stroke="#fff" stroke-width="2" opacity=".4" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-46" rx="5" ry="3" fill="url(#ft-gold)"/></g>` : ''}`;
}

// An oven with its door shut, what is in it seen through the glass.
function oven(inner, { heat = 1, k = 0.62, y = -12 } = {}) {
  return `<ellipse cx="0" cy="19" rx="54" ry="5" fill="#2a1206" opacity=".3"/><rect x="-54" y="-63" width="108" height="81" rx="5" fill="url(#ft-ovenbox)"/><rect x="-54" y="-63" width="108" height="2" rx="1" fill="#8a93a2"/>
    ${[-40, -28, 28, 40].map((x, i) => `<circle cx="${x}" cy="-54.6" r="3.8" fill="url(#ft-steel)"/><path d="M${x} -54.6l${i % 2 ? 2 : -1.6} -2.6" stroke="#23272f" stroke-width="1.1"/>`).join('')}
    <rect x="-13" y="-58.4" width="26" height="7.6" rx="1.6" fill="#120d0a"/><path d="M-9 -54.6h${f1(18 * heat)}" stroke="#ff8a3a" stroke-width="2" stroke-linecap="round"/>
    <rect x="-46" y="-47" width="92" height="59" rx="4" fill="#1a1512"/><path d="M-46 9.4H46" stroke="#4a4038" stroke-width="1.2"/>
    <rect x="-46" y="-47" width="92" height="59" rx="4" fill="url(#ft-heat)" opacity="${f2(heat * 0.95)}"/>
    <path d="M-44 6H44M-44 8.4H44" stroke="#8d95a3" stroke-width=".9"/><g transform="translate(0 ${y}) scale(${k})">${inner}</g>
    <path d="M-42 -43L-22 -43L-40 -10ZM-14 -43H-6L-36 8L-41 8Z" fill="#fff" opacity=".1"/>
    <rect x="-34" y="-50.4" width="68" height="3" rx="1.5" fill="url(#ft-steel)"/>`;
}

// The hours going by: a clock whose hands spin with p.
const clock = (p, turns = 3, x = 44, y = -50) => {
  const a = p * turns * 6.283;
  return `<g transform="translate(${x} ${y})"><circle r="11.6" fill="url(#ft-gold)"/><circle r="9.6" fill="#fffaf0"/>${Array.from({ length: 12 }, (_, i) => `<path d="M0 -8.6v1.6" stroke="#5a3a1a" stroke-width=".7" transform="rotate(${i * 30})"/>`).join('')}
    <path d="M0 0L${f1(Math.sin(a / 6) * 4.6)} ${f1(-Math.cos(a / 6) * 4.6)}" stroke="#2a1a10" stroke-width="1.6" stroke-linecap="round"/><path d="M0 0L${f1(Math.sin(a) * 7.2)} ${f1(-Math.cos(a) * 7.2)}" stroke="#c1272d" stroke-width="1" stroke-linecap="round"/><circle r="1" fill="#2a1a10"/></g>`;
};

// A ball or loaf of dough on the board, squashed by `press` (-1..1).
const dough = ({ w = 28, h = 26, press = 0, fill = 'url(#ft-dough)', over = '', y = 4 } = {}) => {
  const a = w * (1 + press * 0.24), b = h * (1 - press * 0.3);
  return `<ellipse cx="1" cy="${y + 0.6}" rx="${f1(a + 1)}" ry="6" fill="#2a1206" opacity=".25"/><path d="M${f1(-a)} ${y - 4}C${f1(-a * 1.02)} ${f1(y - b * 1.2)} ${f1(a * 0.98)} ${f1(y - b * 1.32)} ${f1(a)} ${y - 4}C${f1(a)} ${y + 3.4} ${f1(-a)} ${y + 3.4} ${f1(-a)} ${y - 4}Z" fill="${fill}"/>
    <path d="M${f1(-a * 0.62)} ${f1(y - b * 0.62)}Q${f1(-a * 0.3)} ${f1(y - b * 0.92)} ${f1(a * 0.1)} ${f1(y - b * 0.92)}" stroke="#fffdf0" stroke-width="2.4" fill="none" opacity=".75" stroke-linecap="round"/><path d="M${f1(-a * 0.2)} ${y - 5}q${f1(a * 0.3)} -5 ${f1(a * 0.7)} -2" stroke="#cda86a" stroke-width=".9" fill="none"/>${over}`;
};
const kneading = p => Math.sin(p * Math.PI * 6) * (p < 1 ? 1 : 0);

// A round cake tin, its batter risen by `rise`.
const tin = ({ fill = '#f6dfa0', rise = 0, rx = 30, h = 20, top = '' } = {}) => {
  const ry = rx * E;
  return `<path d="M${-rx} ${-h}V0A${rx} ${f1(ry)} 0 0 0 ${rx} 0V${-h}Z" fill="url(#ft-steel)"/><ellipse cx="0" cy="${-h}" rx="${rx}" ry="${f1(ry)}" fill="#6d7583"/><ellipse cx="0" cy="${f1(-h + 3)}" rx="${rx - 2}" ry="${f1(ry - 1.4)}" fill="${fill}"/>
    ${rise ? `<path d="M${-rx + 1} ${-h}C${-rx + 2} ${f1(-h - rise * 1.5)} ${rx - 2} ${f1(-h - rise * 1.5)} ${rx - 1} ${-h}A${rx - 1} ${f1(ry)} 0 0 1 ${-rx + 1} ${-h}Z" fill="${fill}"/>` : ''}${top}
    <path d="M${-rx} ${-h}A${rx} ${f1(ry)} 0 0 0 ${rx} ${-h}" fill="none" stroke="#eef1f6" stroke-width="1.6"/>`;
};
const steamUp = (p, y = -48) => Array.from({ length: 3 }, (_, i) => `<path d="M${-12 + i * 12} ${y}q${4 * Math.sin(p * 12 + i * 2)} -6 0 -11t0 -9" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity="${f2(0.45 * smooth(clamp(p * 3, 0, 1)))}"/>`).join('');
const sparkle = (p, seed = 5) => {
  const r = makeRng(seed);
  return p <= 0 || p >= 1 ? '' : Array.from({ length: 9 }, () => { const x = -42 + r() * 84, y = -58 + r() * 50, s = Math.sin(clamp(p * 1.7 - r() * 0.7, 0, 1) * Math.PI) * 3.4; return `<path d="M${f1(x)} ${f1(y - s)}L${f1(x + s * 0.25)} ${f1(y - s * 0.25)}L${f1(x + s)} ${f1(y)}L${f1(x + s * 0.25)} ${f1(y + s * 0.25)}L${f1(x)} ${f1(y + s)}L${f1(x - s * 0.25)} ${f1(y + s * 0.25)}L${f1(x - s)} ${f1(y)}L${f1(x - s * 0.25)} ${f1(y - s * 0.25)}Z" fill="#ffe28a"/>`; }).join('');
};
// A pan or jug pouring from the top right.
const pour = (p, color, { x = 0, y = -24 } = {}) => {
  const on = Math.sin(clamp(p, 0, 1) * Math.PI);
  return p <= 0 || p >= 1 ? '' : `<path d="M${x + 17} -53Q${x + 6} -52 ${x} ${y}" stroke="${color}" stroke-width="${f1(1 + 2.6 * on)}" fill="none" stroke-linecap="round"/><g transform="translate(${x + 30} -54) rotate(${f1(-20 - 40 * on)})"><path d="M-10 -9H9V9C6 11 -7 11 -10 9L-15 -8Z" fill="url(#ft-cream)"/><path d="M9 -5C17 -6 17 6 9 5" stroke="#d9ccb2" stroke-width="2.4" fill="none"/><path d="M-11 -2H9" stroke="#2f5fa8" stroke-width="1.4"/></g>`;
};
const FRUITS = ['#2c0f06', '#1c0803', '#c8761f', '#a01620', '#e0c48c'];

// The pudding basin, tied up in its cloth by `tied`.
const basin = (level, tied = 0) => `<path d="M-23 -30C-22 -8 -17 6 0 6C17 6 22 -8 23 -30Z" fill="url(#ft-cream)"/><ellipse cx="0" cy="-30" rx="24" ry="7.6" fill="#fffdf6"/><ellipse cx="0" cy="-29.6" rx="21.6" ry="6.2" fill="#b9ab8c"/>
  ${level > 0 ? `<ellipse cx="0" cy="${f1(-29 + (1 - level) * 16)}" rx="${f1(21 - (1 - level) * 6)}" ry="${f1(6 - (1 - level) * 1.6)}" fill="#4a2010"/>${strewn(7, 12, FRUITS, { rx: 15, ry: 3.6, y: -29 + (1 - level) * 16, r: 1 })}` : ''}
  <path d="M-24 -30A24 7.6 0 0 0 24 -30" fill="none" stroke="#fffdf6" stroke-width="2"/>
  ${tied > 0 ? `<g transform="translate(0 ${f1((1 - tied) * -34)})"><path d="M-25 -29C-25 -40 25 -40 25 -29L27 -19Q22 -16 18 -19Q12 -14 7 -18Q0 -13 -6 -18Q-12 -14 -17 -19Q-22 -16 -27 -19Z" fill="#fbf4e4" stroke="#c9b894" stroke-width=".7"/><path d="M-25.4 -26Q0 -18 25.4 -26" stroke="#b5522a" stroke-width="1.6" fill="none"/><path d="M-20 -33Q0 -39 20 -33" stroke="#fff" stroke-width="1.4" fill="none"/><path d="M0 -21.6C-6 -28 -10 -22 -1 -21.6C8 -28 10 -22 1 -21.6L4 -15M0 -21.6L-4 -15" stroke="#b5522a" stroke-width="1.3" fill="none"/></g>` : ''}`;

// A husk laid out flat, masa spread on it, a filling down the middle, and its
// sides folded in.
const husk = ({ masa = 0, fill = 0, fold = 0 } = {}) => {
  const w = lerp(1, 0.44, fold);
  return `<path d="M-34 -30C-20 -36 18 -36 32 -30L26 6C12 12 -14 12 -28 6Z" transform="scale(${f2(w)} 1)" fill="url(#ft-husk)" stroke="#a88446" stroke-width=".7"/>
    <path d="M-24 -31L-19 8M-12 -33L-9 10M0 -34V10M12 -33L9 10M24 -31L18 8" transform="scale(${f2(w)} 1)" stroke="#b9985a" stroke-width=".7" fill="none"/>
    ${masa > 0 && fold < 0.95 ? `<path d="M-20 -28C-8 -31 8 -31 20 -28L16 0C6 3 -6 3 -16 0Z" transform="translate(0 -13) scale(${f2(masa * Math.max(0.4, w))} ${f2(masa)}) translate(0 13)" fill="url(#ft-masa)"/>` : ''}
    ${fill > 0 && fold < 0.8 ? `<g opacity="${f2(fill)}"><path d="M-5.6 -25C-4 -28 4 -28 5.8 -25C7.4 -18 6.6 -9 5 -4C3 -1 -4 -1 -5.4 -4C-7 -10 -7 -19 -5.6 -25Z" fill="#8e2010"/><path d="M-4.6 -24C-3 -26.6 3 -26.6 4.6 -24C6 -18 5.2 -10 3.8 -5.4C2 -3 -3 -3 -4.4 -5.4C-5.8 -11 -5.8 -19 -4.6 -24Z" fill="#b8341a"/><path d="M-2.8 -23q-1.6 5 .2 9t-.8 8M.6 -25q1.8 5 0 10t1 9M3.2 -22q1.4 5 -.2 8.6" stroke="#ec8250" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M-1 -20q-1 4 .6 8M2 -12q.8 3 -.4 6" stroke="#6e1408" stroke-width=".9" fill="none" stroke-linecap="round"/></g>` : ''}
    ${fold > 0 ? `<path d="M${f1(-34 * w)} -30L${f1(lerp(-34, 9, fold))} -31L${f1(lerp(-28, 7, fold))} 8L${f1(-28 * w)} 6Z" fill="#eed79c" stroke="#a88446" stroke-width=".7"/><path d="M${f1(32 * w)} -30L${f1(lerp(32, -6, fold))} -31L${f1(lerp(26, -5, fold))} 8L${f1(26 * w)} 6Z" fill="#e0c684" stroke="#a88446" stroke-width=".7"/>` : ''}`;
};

// Dough cut square, folded to a triangle, its corners pinched into an "ear".
const ear = p => {
  const a = smooth(part(p, 0, 0.5)), b = smooth(part(p, 0.55, 1));
  if (b >= 1) return uszko(0, -10, 3.2);
  const w = 22 - b * 7, y = -12 + b * 9, tip = lerp(12, -33, a), edge = 'stroke="#b9985c" stroke-width="1" stroke-linejoin="round"';
  return `<path d="M${f1(-w)} ${f1(y)}L0 -34L${f1(w)} ${f1(y)}Q0 ${f1(-12 + b * 22)} ${f1(-w)} ${f1(y)}Z" fill="#e8d3a2" ${edge}/>
    ${a < 0.62 ? '<ellipse cx="0" cy="-14" rx="7" ry="4.6" fill="#6a4a2c"/><path d="M-4 -15q3 -2 6 0" stroke="#a07a50" stroke-width="1" fill="none"/>' : ''}
    <path d="M${f1(-w)} ${f1(y)}L0 ${f1(tip)}L${f1(w)} ${f1(y)}Q0 ${f1(-12 + b * 22)} ${f1(-w)} ${f1(y)}Z" fill="${a < 0.5 ? '#f4e3ba' : '#fbeecb'}" ${edge}/>
    ${a > 0.9 ? `<path d="M${f1(-w * 0.5)} ${f1(y - 3)}Q0 ${f1(y - 17)} ${f1(w * 0.5)} ${f1(y - 3)}" stroke="#fffaf0" stroke-width="2" fill="none" opacity=".7" stroke-linecap="round"/>` : ''}`;
};

const beets = p => [[-25, 0.02], [0, 0.3], [25, 0.58]].map(([x, a]) => {
  const cut = part(p, a, a + 0.25);
  return cut <= 0 ? `<g transform="translate(${x} -6)"><path d="M-2 -12Q-8 -26 -4 -34M1 -12Q0 -26 5 -36M3 -12Q9 -20 12 -30" stroke="#8a1238" stroke-width="1.8" fill="none"/><path d="M-5 -32q-5 -3 -4 -9q7 1 5 9zM5 -34q-3 -6 2 -10q5 5 -1 10zM12 -28q0 -6 6 -8q2 7 -5 9z" fill="#4a8a34"/><path d="M-11 -3C-12 -12 12 -12 11 -3C10 5 3 6 0 11C-3 6 -10 5 -11 -3Z" fill="url(#ft-beetroot)"/><path d="M-7 -6Q-4 -9 0 -9" stroke="#f0a0b8" stroke-width="1.6" fill="none" opacity=".6" stroke-linecap="round"/></g>`
    : [0, 1, 2].map(i => `<g transform="translate(${f1(x + (i - 1) * 6.4 * cut)} ${f1(-4 + i * 2)})"><ellipse rx="8.6" ry="7.4" fill="#5a0a26"/><ellipse cx="-.8" cy="-.4" rx="7.6" ry="6.6" fill="#a01844"/><ellipse cx="-.8" cy="-.4" rx="4.8" ry="4" fill="none" stroke="#d8547c" stroke-width=".9"/><ellipse cx="-.8" cy="-.4" rx="2" ry="1.6" fill="#d8547c"/></g>`).join('');
}).join('');

// A knife, its point at (x, y) and its handle up to the right.
const knife = (x, y) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(-42)"><path d="M0 0L5 -6.4H31V.8Q14 2.4 0 0Z" fill="url(#ft-steel)"/><path d="M1 -.2Q14 1.8 31 .4" stroke="#fff" stroke-width=".8" fill="none" opacity=".8"/><path d="M31 -7H49C52.6 -7 52.6 1.2 49 1.2H31Z" fill="#3a2414"/><path d="M34 -5.2H48" stroke="#8a5a30" stroke-width="1" opacity=".8"/><circle cx="37" cy="-2.8" r=".9" fill="#c9d0da"/><circle cx="45" cy="-2.8" r=".9" fill="#c9d0da"/></g>`;

// --- the dishes, stage by stage -----------------------------------------------------------------------
export const COOK = {
  england: [
    p => bowl({ fill: '#c9a270', level: 0.35 + 0.3 * p, bump: 9 * p, over: strewn(3, 40, [...FRUITS, '#f0e0b8'], { y: -20 - 5 * p, rx: 23, ry: 6, show: smooth(p) }) + falling(p, [[-14, '#2c0f06', 2.6], [6, '#f0e0b8', 3.4], [16, '#c8761f', 2.4], [-4, '#a01620', 2.6], [10, '#5a2a10', 3.8], [-18, '#e0c48c', 2.4], [2, '#2c0f06', 2.6], [18, '#f0e0b8', 3], [-9, '#c8761f', 2.4]]) }),
    p => bowl({ fill: mix('#c9a270', '#5a2a14', smooth(p)), level: 0.65, bump: 8, tool: 'spoon', turn: p * 25, over: strewn(3, 40, FRUITS, { y: -25, rx: 23, ry: 6 }) }) + sparkle(p),
    p => board(50) + basin(part(p, 0, 0.45), smooth(part(p, 0.55, 1))) + falling(part(p, 0, 0.5), [[-6, '#4a2010', 5], [5, '#5a2a14', 5.6], [-2, '#4a2010', 5]], -28),
    p => pot({ fill: '#a8c4d4', level: 0.5, lid: (1 - smooth(part(p, 0, 0.2))) * 14, t: p * 8 }) + steamUp(p) + clock(p, 8),
    p => { const up = smooth(part(p, 0.15, 0.85)); return plate(44, { rim: '#2f5fa8' }) + pudding(4, 4, { sauce: p >= 0.95, plated: false }) + (up < 1 ? `<g transform="translate(0 ${f1(-34 - up * 50)}) scale(1.16 -1.06)" opacity="${f2(1 - part(up, 0.7, 1))}">${basin(0)}</g>` : ''); },
    p => whole('england') + (p > 0 ? brandyFlames(p * 6, Math.sin(clamp(p * 1.15, 0, 1) * Math.PI) ** 0.6) : ''),
  ],
  france: [
    p => bowl({ fill: mix('#f0b23a', '#fbeec4', smooth(p)), level: 0.3 + 0.55 * p, bump: 10 * p, tool: 'whisk', turn: p * 34 }),
    p => oven(`<g transform="translate(0 4)"><path d="M-54 -8H54L60 8H-60Z" fill="url(#ft-steel)"/><path d="M-50 ${f1(-9 - 7 * smooth(p))}H50L54 5H-54Z" fill="${mix('#b98a62', '#7a4a2c', p)}"/><path d="M-50 ${f1(-9 - 7 * smooth(p))}H50L51 ${f1(-6 - 7 * smooth(p))}H-51Z" fill="${mix('#d8b088', '#9a6a48', p)}"/></g>`, { heat: 1, y: 0 }) + clock(p, 1, 40, -28),
    p => `${board(58)}<path d="M-46 -14H44L50 5H-52Z" fill="#8f5f3e"/><path d="M-52 5H50V8H-52Z" fill="#5e3a22"/><clipPath id="ck-fr3-${f1(p * 99)}"><rect x="-60" y="-40" width="${f1(108 * smooth(p))}" height="60"/></clipPath><g clip-path="url(#ck-fr3-${f1(p * 99)})"><path d="M-44 -14Q-20 -17 0 -14.6T42 -14L47 3Q20 6 0 3.6T-49 3Z" fill="#fff6e2"/><path d="M-40 -8q20 -4 40 0t40 -1M-44 -2q24 -4 46 0t42 0" stroke="#e2d2b0" stroke-width="1.2" fill="none"/></g>${p > 0 && p < 1 ? `<g transform="translate(${f1(-54 + 106 * smooth(p))} -8) rotate(-24)"><path d="M0 -4H26L28 0L26 4H0C-3 2 -3 -2 0 -4Z" fill="url(#ft-steel)"/><rect x="26" y="-2.6" width="18" height="5.2" rx="2" fill="#6e4423"/></g>` : ''}`,
    p => { const q = smooth(p), x = lerp(44, -6, q), R = 5 + 10 * q; return `${board(58)}${q < 1 ? `<path d="M-46 -14H${f1(x)}L${f1(x + 5 * (x / 44))} 5H-52Z" fill="#fff6e2"/><path d="M-52 5H${f1(x + 5 * (x / 44))}V8H-52Z" fill="#5e3a22"/>` : ''}
      <g transform="translate(${f1(x)} ${f1(-R + 5)})"><ellipse cx="0" cy="${f1(R)}" rx="${f1(R + 6)}" ry="4" fill="#2a1206" opacity=".3"/><path d="M${f1(-x * 0.1)} -17L0 0" stroke="#5e3822" stroke-width="${f1(R * 1.96)}" stroke-linecap="round"/><path d="M${f1(-x * 0.1 - R * 0.35)} ${f1(-17 - R * 0.66)}L${f1(-R * 0.35)} ${f1(-R * 0.66)}" stroke="#a87650" stroke-width="2.4" stroke-linecap="round" opacity=".7"/><circle r="${f1(R)}" fill="#8f5f3e"/><path d="${Array.from({ length: 50 }, (_, i) => { const t = i / 49, a = -t * (2 + 3 * q) * 6.283 + p * 7, r = R * (0.06 + 0.84 * t); return `${i ? 'L' : 'M'}${f1(Math.cos(a) * r)} ${f1(Math.sin(a) * r)}`; }).join('')}" fill="none" stroke="#fff4dc" stroke-width="2" stroke-linecap="round"/></g>`; },
    p => buche(5, 5, { iced: Math.max(0.001, smooth(p)), snow: 0, trim: false }) + (p > 0 && p < 1 ? `<g transform="translate(${f1(-50 + 92 * smooth(p))} -20) rotate(-30)"><path d="M0 -4H26L28 0L26 4H0C-3 2 -3 -2 0 -4Z" fill="url(#ft-steel)"/><rect x="26" y="-2.6" width="18" height="5.2" rx="2" fill="#6e4423"/></g>` : ''),
    p => buche(5, 5, { snow: smooth(p), trim: p > 0.6 }) + (p > 0 && p < 1 ? strewn(Math.floor(p * 20), 26, ['#fff'], { rx: 40, ry: 16, y: -44, r: 0.9 }) : ''),
  ],
  germany: [
    p => board() + dough({ press: kneading(p), w: 27, h: 25 }),
    p => board() + dough({ press: kneading(p) * 0.7, w: 29, h: 27, over: strewn(9, 34, FRUITS, { rx: 23, ry: 8, y: -8, show: smooth(p) }) }) + falling(p, [[-16, '#2c0f06', 2.4], [4, '#c8761f', 2.4], [14, '#e0c48c', 2.6], [-6, '#2c0f06', 2.4], [10, '#a01620', 2.4], [-12, '#c8761f', 2.4]], -14),
    p => { const q = smooth(part(p, 0.35, 1)), m = smooth(part(p, 0, 0.3)); return `${board(58)}<path d="M-46 0C-48 -16 -20 -22 2 -21C26 -22 46 -14 45 -2C42 8 -40 9 -46 0Z" fill="url(#ft-dough)"/>${strewn(9, 26, FRUITS, { rx: 38, ry: 8, y: -7 })}<g transform="translate(0 ${f1(-30 * (1 - m))})" opacity="${f2(m)}"><rect x="-37" y="-11" width="74" height="7.6" rx="3.8" fill="#fbe9ac" stroke="#d8b25e" stroke-width=".7"/><path d="M-33 -9.4H30" stroke="#fffbe0" stroke-width="1.4" stroke-linecap="round"/></g>
      ${q > 0 ? `<path d="M-46 -4C-46 ${f1(lerp(-18, -20, q))} -20 ${f1(lerp(-24, -29, q))} 2 ${f1(lerp(-24, -28, q))}C26 ${f1(lerp(-24, -29, q))} 45 -17 45 -5C40 ${f1(lerp(-16, 1, q))} 20 ${f1(lerp(-20, 2, q))} 0 ${f1(lerp(-20, 3, q))}S-42 ${f1(lerp(-16, 2, q))} -46 -4Z" fill="url(#ft-dough)" stroke="#cda86a" stroke-width=".8"/>${strewn(19, 18, FRUITS, { rx: 34, ry: 7, y: -14, show: q })}` : ''}`; },
    p => oven(`<path d="M-54 0H54V3H-54Z" fill="url(#ft-steel)"/><path d="M-44 0C-50 ${f1(-20 - 6 * p)} -20 ${f1(-26 - 8 * p)} 2 ${f1(-25 - 8 * p)}C28 ${f1(-26 - 8 * p)} 50 ${f1(-18 - 6 * p)} 44 0Z" fill="${mix('#f0dcae', '#c07a34', smooth(p))}"/><path d="M-42 -8Q-10 ${f1(-16 - 4 * p)} 42 -10" stroke="${mix('#cda86a', '#7e4416', p)}" stroke-width="1.6" fill="none"/>${strewn(19, 18, FRUITS, { rx: 34, ry: 8, y: -12 })}`, { y: 3 }) + clock(p, 1, 40, -28),
    p => stollen(5, 5, { sugar: smooth(part(p, 0.4, 1)) }) + (p > 0 && p < 0.45 ? `<g transform="translate(${f1(-34 + 160 * p)} -26) rotate(28)"><path d="M-4 0H4L5 9Q0 12 -5 9Z" fill="#e8c46a"/><rect x="-4.4" y="-5" width="8.8" height="6" fill="url(#ft-gold)"/><rect x="-2" y="-26" width="4" height="22" rx="2" fill="#8a5a30"/></g>` : '') + (p > 0.4 && p < 1 ? strewn(Math.floor(p * 24), 34, ['#fff'], { rx: 40, ry: 15, y: -44, r: 0.9 }) : ''),
  ],
  italy: [
    p => bowl({ fill: mix('#f4e2b4', '#f7d88a', p), level: 0.5, bump: 12 + kneading(p) * 4, over: `<g opacity="${f2(1 - part(p, 0.5, 0.95))}">${[[-12, 0.05], [6, 0.2], [14, 0.35]].map(([x, a]) => `<g transform="translate(${x} ${f1(lerp(-72, -30, drop(p, a, a + 0.3)))})"><path d="M-6 -3L0 -6L7 -3L1 0Z" fill="#ffeaa0"/><path d="M-6 -3L1 0V5L-6 2Z" fill="#f4cf62"/><path d="M7 -3L1 0V5L7 2Z" fill="#dcae3e"/></g>`).join('')}</g>` }),
    p => board() + dough({ w: 28, h: 28, fill: 'url(#ft-saffron)', press: kneading(p) * 0.6, over: strewn(29, 32, ['#2c0f06', '#e8872a', '#5a2410', '#ffb84a'], { rx: 22, ry: 9, y: -10, show: smooth(p) }) }) + falling(p, [[-14, '#2c0f06', 2.4], [6, '#e8872a', 2.6], [14, '#2c0f06', 2.4], [-4, '#ffb84a', 2.6], [10, '#e8872a', 2.4]], -16),
    p => { const q = smooth(p); return `<ellipse cx="0" cy="8" rx="26" ry="7" fill="#2a1206" opacity=".26"/><path d="M-21 -30V4A21 7 0 0 0 21 4V-30Z" fill="url(#ft-paper)"/><ellipse cx="0" cy="-30" rx="21" ry="7" fill="#4c2a10"/><clipPath id="ck-it3-${f1(p * 99)}"><path d="M-21 -70H21V-30A21 7 0 0 1 -21 -30Z"/></clipPath><g clip-path="url(#ck-it3-${f1(p * 99)})"><path d="M-20 -20C-22 ${f1(lerp(-20, -50, q))} 22 ${f1(lerp(-20, -50, q))} 20 -20Z" fill="url(#ft-saffron)"/>${q > 0.4 ? strewn(29, 10, ['#2c0f06', '#e8872a'], { rx: 13, ry: 3.4, y: -31 - 5 * q, r: 1.1 }) : ''}</g><path d="M-21 -30A21 7 0 0 0 21 -30" fill="none" stroke="#e0b060" stroke-width="1.4"/><path d="M-20.6 -10A21 7 0 0 0 20.6 -10M-20.6 -4A21 7 0 0 0 20.6 -4" stroke="#f0d28a" stroke-width=".8" fill="none"/>${clock(p, 4)}`; },
    p => oven(`<g transform="translate(0 8) scale(.96)"><path d="M-21 -24V0A21 7 0 0 0 21 0V-24Z" fill="url(#ft-paper)"/><path d="M-21.5 -22C-${f1(24 + 7 * p)} ${f1(-30 - 6 * p)} -24 ${f1(-38 - 14 * p)} 0 ${f1(-38 - 15 * p)}C24 ${f1(-38 - 14 * p)} ${f1(24 + 7 * p)} ${f1(-30 - 6 * p)} 21.5 -22A21.5 7 0 0 1 -21.5 -22Z" fill="${mix('#f3cf68', '#b9682a', smooth(p))}"/><path d="M-12 ${f1(-36 - 11 * p)}Q0 ${f1(-30 - 9 * p)} 13 ${f1(-36 - 10 * p)}" stroke="${mix('#fff0b8', '#f2c47c', p)}" stroke-width="2.4" fill="none"/></g>`, { y: 0 }) + clock(p, 1, 40, -28),
    p => { const a = smooth(part(p, 0.05, 0.6)) * 180; return `<path d="M-46 14V-54M46 14V-54" stroke="#8a5a30" stroke-width="5" stroke-linecap="round"/><path d="M-54 15H-38M38 15H54" stroke="#6e4423" stroke-width="4" stroke-linecap="round"/><g transform="translate(0 -26) rotate(${f1(a)}) translate(0 22) scale(.86)">${panettone(4, 4, { bow: false, plated: false })}<path d="M-54 -1H54" stroke="#8d95a3" stroke-width="2"/></g>${p > 0.6 ? clock(part(p, 0.6, 1), 3, 0, -54) : ''}`; },
    p => (p < 1 ? plate(42, { rim: '#c1272d' }) + `<g transform="translate(0 ${f1((1 - smooth(part(p, 0, 0.6))) * -16)})">${panettone(4, 4, { bow: p > 0.6, plated: false })}</g>` : whole('italy')) + sparkle(p),
  ],
  mexico: [
    p => bowl({ fill: '#a9d2e2', level: 0.75, over: [[-12, -20], [10, 14], [-2, -4]].map(([x, r], i) => { const q = drop(p, i * 0.22, i * 0.22 + 0.45); return `<g transform="translate(${x} ${f1(lerp(-80, -29, q))}) rotate(${r}) scale(.9 ${f2(lerp(0.9, 0.5, q))})"><path d="M-20 0C-14 -9 10 -10 21 -5L17 6C6 10 -14 9 -20 0Z" fill="url(#ft-husk)" stroke="#a88446" stroke-width=".7"/><path d="M-17 0Q0 -4 18 -2M-14 4Q2 4 16 3" stroke="#a88446" stroke-width=".7" fill="none"/></g>`; }).join('') }) + steamUp(p, -42),
    p => board() + husk({ masa: smooth(p) }) + (p > 0 && p < 1 ? `<g transform="translate(${f1(-16 + 34 * Math.sin(p * 9) * 0.5 + 16)} ${f1(-20 + 10 * p)}) rotate(-40)"><ellipse rx="6" ry="4" fill="url(#ft-steel)"/><rect x="5" y="-1.4" width="28" height="2.8" rx="1.4" fill="url(#ft-steel)"/></g>` : ''),
    p => board() + husk({ masa: 1, fill: smooth(part(p, 0.4, 1)) }) + falling(p, [[-3, '#a82a16', 4], [3, '#c43a1e', 4.4], [0, '#a82a16', 4]], -14),
    p => board() + (p < 0.9 ? husk({ masa: 1, fill: 1, fold: smooth(part(p, 0, 0.85)) }) : tamale(0, -8, 0, 1.6)),
    p => pot({ fill: '#c9d6dc', level: 0.95, t: p * 8, over: p < 0.35 ? [[-15, -10], [0, -14], [15, -10], [-8, -7], [8, -7]].map(([x, y], i) => `<g transform="translate(${x} ${f1(-32 + y * 0.4 - (1 - drop(p, i * 0.03, 0.2)) * 40)}) rotate(90) scale(.62)">${tamale(0, 0)}</g>`).join('') : '', lid: p < 0.35 ? null : (1 - smooth(part(p, 0.35, 0.5))) * 20 }) + (p > 0.45 ? steamUp(part(p, 0.45, 1)) + clock(part(p, 0.45, 1), 1.4) : ''),
    p => (p < 1 ? `${plate(54, { rim: '#2a5fa8', edge: '#9aa2b4' })}<g transform="translate(0 -6)">${p < 0.5 ? tamale(0, 0, 0, 1.5) : openTamale(0, 2, 1 + 0.35 * smooth(part(p, 0.5, 0.8)))}</g>` : whole('mexico')) + steamUp(part(p, 0.4, 1), -28),
  ],
  sweden: [
    p => pot({ fill: mix('#fffaf0', '#ffcf4a', smooth(p)), level: 0.7, t: p * 6, over: strewn(37, 24, ['#d8481c', '#b8320f'], { rx: 22, ry: 6, y: -22, r: 0.9, show: smooth(part(p, 0.15, 0.6)) }) + (p > 0 && p < 1 ? falling(p, [[-6, '#d8481c', 1.3], [4, '#b8320f', 1.3], [0, '#d8481c', 1.3], [9, '#d8481c', 1.3], [-10, '#b8320f', 1.3]], -24) : '') }),
    p => board() + dough({ w: 28, h: 26, press: kneading(p), fill: 'url(#ft-saffron)' }),
    p => board(58) + sBun(-28, 0, 1.15, { curl: smooth(part(p, 0, 0.6)), raisins: 0, bake: 0 }) + sBun(4, -8, 1.15, { curl: smooth(part(p, 0.2, 0.8)), raisins: 0, bake: 0 }) + sBun(26, 3, 1.15, { curl: smooth(part(p, 0.4, 1)), raisins: 0, bake: 0 }),
    p => board(58) + [[-28, 0, 0], [4, -8, 0.25], [26, 3, 0.5]].map(([x, y, a]) => { const q = drop(p, a, a + 0.4); return sBun(x, y, 1.15, { raisins: q >= 1 ? 1 : 0, bake: 0 }) + (q > 0 && q < 1 ? `<ellipse cx="${x - 7}" cy="${f1(lerp(y - 60, y, q))}" rx="2.2" ry="1.7" fill="#2c0f08"/><ellipse cx="${x + 7}" cy="${f1(lerp(y - 60, y, q))}" rx="2.2" ry="1.7" fill="#2c0f08"/>` : ''); }).join(''),
    p => oven(`<path d="M-62 -4H62L66 6H-66Z" fill="url(#ft-steel)"/>${[-38, 0, 38].map(x => sBun(x, -3, 1.2 + 0.24 * smooth(p), { bake: smooth(p) })).join('')}${[-20, 20].map(x => sBun(x, -14, 1.05 + 0.2 * smooth(p), { bake: smooth(p) })).join('')}`, { y: 2 }) + clock(p, 0.4, 40, -28),
    p => (p < 1 ? plate(50, { rim: '#2a5a9a' }) + [[-25, -1], [0, 4], [25, -1], [-13, -10], [13, -11], [0, -20]].map(([x, y], i) => { const q = drop(p, i * 0.1, i * 0.1 + 0.35); return q > 0 ? sBun(x, f1(lerp(y - 50, y, q)), 1.12) : ''; }).join('') : whole('sweden')),
  ],
  poland: [
    p => board(58) + beets(p) + (p > 0 && p < 0.9 ? knife(-32 + 62 * p, -1 - Math.abs(Math.sin(p * 40)) * 7) : ''),
    p => pot({ fill: mix('#c9b8a0', '#a00f38', smooth(p)), level: 0.85, t: p * 7, boil: 0.35, over: `<g opacity="${f2(1 - 0.5 * p)}">${[[-16, -25, '#a01844'], [6, -28, '#a01844'], [15, -23, '#e8872a'], [-4, -22, '#f4e6c4'], [-20, -29, '#e8872a']].map(([x, y, c]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.6" fill="${c}"/>`).join('')}<path d="M8 -23q5 -3 9 0q-4 3 -9 0z" fill="#4a6a2c"/></g>` }) + steamUp(p) + clock(p, 2),
    p => `${board(58)}<g transform="translate(-10 4)">${ear(p)}</g>${[[36, -4], [44, 3], [32, 5]].map(([x, y]) => uszko(x, y, 1)).join('')}`,
    p => pot({ fill: '#bcd4de', level: 0.85, t: p * 8, boil: 1, over: [[-16, -26], [2, -30], [16, -25], [-5, -22], [9, -22]].map(([x, y], i) => { const q = drop(p, i * 0.05, i * 0.05 + 0.25), sink = part(p, 0.3, 0.5) * (1 - part(p, 0.65, 0.85)); return q > 0 ? `<g opacity="${f2(1 - sink * 0.75)}">${uszko(x, lerp(y - 50, y + sink * 3, q), 0.95, i * 20)}</g>` : ''; }).join('') }) + steamUp(p),
    p => (p < 1 ? plate(52, { rim: '#b51f3a' }) + soupBowl({ level: Math.max(0.02, smooth(part(p, 0.1, 0.75))), dumplings: Math.floor(part(p, 0.55, 1) * 5.9) }) + pour(part(p, 0, 0.75), '#a00f38', { x: 0, y: -18 }) : whole('poland')),
  ],
  japan: [
    p => bowl({ fill: mix('#f0b23a', '#fff3cc', smooth(p)), level: 0.3 + 0.6 * p, bump: 11 * p, tool: 'whisk', turn: p * 36 }),
    p => oven(`<g transform="translate(0 6)">${tin({ fill: mix('#fbe7b0', '#d99a4a', smooth(p)), rise: 9 * smooth(p) })}</g>`, { y: 0 }) + clock(p, 0.6, 40, -28),
    p => {
      const layer = (y, h) => `<path d="M-28 ${f1(y - h)}V${f1(y)}A28 9.5 0 0 0 28 ${f1(y)}V${f1(y - h)}Z" fill="url(#ft-sponge)"/><ellipse cx="0" cy="${f1(y - h)}" rx="28" ry="9.5" fill="#fbe6b4"/>`;
      const c = smooth(part(p, 0, 0.35)), s = smooth(part(p, 0.3, 0.65)), t = part(p, 0.65, 1);
      return `${plate(46, { rim: '#d8a4ae' })}${layer(0, 10)}${c > 0 ? `<ellipse cx="0" cy="-11.6" rx="${f1(27 * c)}" ry="${f1(9 * c)}" fill="#fffdf6" stroke="#e2d6bc" stroke-width=".6"/>` : ''}${s > 0 ? [[-16, 0], [-5, 4], [7, 3], [17, 0], [-9, -4], [3, -5], [12, -4], [0, 0]].map(([x, y], i) => `<g transform="translate(${x} ${f1(-12 + y - (1 - drop(s, i * 0.06, 0.6 + i * 0.05)) * 40)})" opacity="${s > i * 0.06 ? 1 : 0}"><path d="M-4 1.6C-4 -3 -1 -4.6 0 -5C1 -4.6 4 -3 4 1.6Q0 3 -4 1.6Z" fill="#e02a2c"/><path d="M-2.2 .8Q-1.8 -2 0 -3Q1.8 -2 2.2 .8Z" fill="#ffc4b4"/></g>`).join('') : ''}${t > 0 ? layer(lerp(-54, -14, 1 - (1 - t) ** 3), 10) : ''}`;
    },
    p => { const q = smooth(p), id = `ck-jp4-${f1(p * 99)}`; return `${plate(46, { rim: '#d8a4ae' })}${shortcake(4, 4, { berries: 0, cream: 0, plated: false })}<clipPath id="${id}"><rect x="-40" y="-50" width="${f1(80 * q)}" height="70"/></clipPath><g clip-path="url(#${id})">${shortcake(4, 4, { berries: 0, plated: false })}</g>${p > 0 && p < 1 ? `<g transform="translate(${f1(-34 + 72 * q)} -30) rotate(-34)"><path d="M0 -3.4H24L26 0L24 3.4H0C-3 2 -3 -2 0 -3.4Z" fill="url(#ft-steel)"/><rect x="24" y="-2.4" width="17" height="4.8" rx="2" fill="#6e4423"/></g>` : ''}`; },
    p => (p < 1 ? shortcake(4, 4, { berries: Math.max(0.01, 1 - (1 - smooth(p)) ** 2 * 1) * (p > 0 ? 1 : 0) }) : whole('japan')) + sparkle(p),
  ],
  philippines: [
    p => bowl({ fill: mix('#fffdf4', '#fbefc8', p), level: 0.4 + 0.25 * p, tool: p > 0.55 ? 'whisk' : null, turn: p * 26, over: p < 0.55 ? falling(p * 1.6, [[-10, '#f0a02c', 4.4], [6, '#f0a02c', 4.4]]) : '' }) + pour(part(p, 0, 0.55), '#fffdf6', { x: 2, y: -22 }),
    p => { const q = smooth(p); return `${board(56)}<path d="M-36 -8V0A36 12 0 0 0 36 0V-8Z" fill="#8a4326"/><ellipse cx="0" cy="-8" rx="36" ry="12" fill="url(#ft-clay)"/><ellipse cx="0" cy="-6.6" rx="32" ry="10" fill="#7a3a20"/><g transform="translate(0 ${f1(-8 - (1 - q) * 44)}) rotate(${f1((1 - q) * -14)}) scale(${f2(lerp(0.9, 0.8, q))})">${bananaLeaf(45, 0)}</g>`; },
    p => { const q = smooth(part(p, 0.1, 0.9)); return `${board(56)}<path d="M-36 -8V0A36 12 0 0 0 36 0V-8Z" fill="#8a4326"/><ellipse cx="0" cy="-8" rx="36" ry="12" fill="url(#ft-clay)"/><g transform="translate(0 -8) scale(.8)">${bananaLeaf(45, 0)}</g><ellipse cx="0" cy="-8" rx="${f1(27 * q)}" ry="${f1(8.4 * q)}" fill="#fbefc8"/><path d="M${f1(-18 * q)} -10Q0 ${f1(-10 - 4 * q)} ${f1(14 * q)} -12" stroke="#fff" stroke-width="1.4" fill="none" opacity=".7"/>${pour(p, '#fbefc8', { x: 2, y: -10 })}`; },
    p => {
      const g = 0.45 + 0.55 * smooth(p), coal = (x, y, i) => `<path d="M${x - 5} ${y}L${x - 3} ${y - 5}L${x + 3} ${y - 5.6}L${x + 5.6} ${y - 1}L${x + 2} ${y + 2.6}H${x - 3}Z" fill="${mix('#3a2a26', '#ff6a1c', g * (0.55 + 0.45 * Math.sin(p * 20 + i * 2.2)))}" stroke="#1e1412" stroke-width=".7"/>`;
      return `<ellipse cx="0" cy="0" rx="58" ry="26" fill="url(#ft-heat)" opacity="${f2(g * 0.6)}"/>${[-34, -22, -10, 2, 14, 26, 36].map((x, i) => coal(x, 14 + (i % 2) * 2, i)).join('')}<path d="M-37 -9L-31 9H31L37 -9Z" fill="#a8542e"/><path d="M-37 -9A37 11 0 0 0 37 -9L36 -5A36 11 0 0 1 -36 -5Z" fill="#c87a4a"/><ellipse cx="0" cy="-9" rx="37" ry="11" fill="#6e341c"/>
        <g transform="translate(0 ${f1(-6 - (1 - smooth(part(p, 0, 0.25))) * 18)})"><path d="M-38 -8C-36 -17 36 -17 38 -8L36 -3H-36Z" fill="#8d95a3"/><path d="M-38 -8A38 9 0 0 0 38 -8" stroke="#c9d0da" stroke-width="1.4" fill="none"/><ellipse cx="0" cy="-11" rx="33" ry="6.6" fill="#5a626e"/>${[-24, -14, -4, 6, 16, 25].map((x, i) => coal(x, -12 + (i % 2) * 2.4, i + 3)).join('')}</g>${clock(p, 0.6)}`;
    },
    p => (p < 1 ? bibingka(4, 4, { top: Math.max(0, part(p, 0.35, 0.9)) }) + (p > 0 && p < 0.4 ? `<g transform="translate(${f1(-22 + 100 * p)} -18) rotate(24)"><path d="M-4 0H4L5 8Q0 11 -5 8Z" fill="#ffe28a"/><rect x="-2" y="-22" width="4" height="23" rx="2" fill="#8a5a30"/></g>` : '') + (p > 0.4 ? strewn(Math.floor(p * 20), 20, ['#fffdf4'], { rx: 28, ry: 12, y: -34, r: 1 }) : '') : whole('philippines')),
  ],
  australia: [
    p => bowl({ fill: mix('#f0eedc', '#ffffff', p), level: 0.3 + 0.6 * p, bump: 16 * smooth(p), tool: 'whisk', turn: p * 40, over: p > 0.75 ? `<path d="M-8 -36C-6 -46 0 -50 5 -52C2 -46 6 -40 10 -36Z" fill="#fff" opacity="${f2(part(p, 0.75, 1))}"/>` : '' }),
    p => { const q = smooth(p); return `${board(58)}<path d="M-46 -12H46L50 6H-50Z" fill="#fbf6ea"/><ellipse cx="0" cy="-2" rx="37" ry="11" fill="none" stroke="#b8a888" stroke-width=".8" stroke-dasharray="3 2"/>${q > 0 ? `<g transform="translate(0 -1) scale(${f2(0.4 + 0.6 * q)} ${f2(0.5 + 0.5 * q)})">${meringue({ bake: 0 })}</g>` : ''}`; },
    p => oven(`<path d="M-56 0H56L60 8H-60Z" fill="url(#ft-steel)"/>${meringue({ bake: p > 0.6 ? 1 : 0 })}`, { heat: 0.9 - 0.9 * part(p, 0.65, 1), y: 2 }) + clock(p, 2, 40, -28),
    p => pavlova(4, 4, { cream: Math.max(0.001, smooth(p)) * (p > 0 ? 1 : 0), fruit: 0 }),
    p => (p < 1 ? pavlova(4, 4, { fruit: p > 0 ? Math.max(0.02, 1 - (1 - p) ** 2) : 0 }) : whole('australia')) + sparkle(p),
  ],
  puertorico: [
    p => board(58) + porkRoast({ brown: 0, crisp: 0, scored: smooth(p) }) + (p > 0 && p < 1 ? knife(-26 + 46 * p, -28 + 9 * Math.sin(p * 30)) : ''),
    p => board(58) + porkRoast({ brown: 0, crisp: 0, scored: 1, rub: smooth(p) }) + falling(p, [[-22, '#7a8f3c', 2.6], [4, '#f4e8b8', 3], [18, '#5f7a2c', 2.6], [-8, '#f4e8b8', 3], [26, '#7a8f3c', 2.6], [-28, '#f4e8b8', 2.8]], -34),
    p => {
      const q = p;
      return `<rect x="-50" y="-64" width="100" height="86" rx="6" fill="url(#ft-cream)" stroke="#b3a994" stroke-width="1"/><rect x="-44" y="-58" width="88" height="74" rx="3" fill="#cfe2ee"/><path d="M-44 -30H44M-44 12H44" stroke="#8fb0c4" stroke-width="1.6"/><rect x="-44" y="-58" width="88" height="74" fill="#0f1c3c" opacity="${f2(0.5 * Math.sin(q * Math.PI))}"/>
        <g transform="translate(0 6) scale(.78)">${porkRoast({ brown: 0, crisp: 0, scored: 1, rub: 1 })}</g><path d="M-33 2C-36 -26 34 -28 33 2" fill="#dfe8f0" opacity=".45"/><g transform="translate(${f1(lerp(-36, 36, q))} ${f1(-40 - Math.sin(q * Math.PI) * 10)})"><circle r="6.4" fill="#ffe9a8"/><circle cx="3" cy="-2" r="5.4" fill="#33456e" opacity="${f2(Math.sin(q * Math.PI))}"/></g>`;
    },
    p => oven(`<path d="M-58 4H58L52 13H-52Z" fill="url(#ft-steel)"/>${porkRoast({ brown: p < 0.5 ? p : 1, crisp: 0, scored: 1, rub: 1 - 0.6 * p })}`, { heat: 0.75, y: 0 }) + clock(p, 6, 40, -28),
    p => oven(`<path d="M-58 4H58L52 13H-52Z" fill="url(#ft-steel)"/>${porkRoast({ crisp: p > 0.5 ? 1 : 0, rub: 0.4 * (1 - p) })}${p > 0.1 && p < 1 ? strewn(Math.floor(p * 18), 12, ['#fff3c0', '#ffd98e'], { rx: 32, ry: 12, y: -34, r: 1 }) : ''}`, { heat: 1, y: 0 }) + clock(p, 0.5, 40, -28),
    p => (p < 0.75 ? whole('puertorico', -1) + `<g transform="translate(0 ${f1((1 - smooth(part(p, 0, 0.7))) * -30)})">${porkRoast()}</g>` : whole('puertorico')) + sparkle(p),
  ],
  ethiopia: [
    p => pot({ fill: mix('#f0d8e0', '#c07a2c', smooth(p)), level: 0.8 - 0.25 * p, t: p * 8, over: strewn(43, 44, [mix('#e8b8d0', '#a8601c', p), mix('#fff0f4', '#d8963c', p)], { rx: 24, ry: 6.6, y: -22 + 4 * p, r: 2 }) }) + steamUp(p) + clock(p, 1),
    p => pot({ fill: mix('#c07a2c', '#8e2410', smooth(p)), level: 0.58, t: p * 8, over: strewn(43, 40, [mix('#a8601c', '#c43a18', p), mix('#d8963c', '#7a1a0a', p)], { rx: 23, ry: 6, y: -19, r: 1.9 }) + falling(p, [[-10, '#d8381a', 2.2], [4, '#b8240e', 2.6], [10, '#e8562a', 2], [-3, '#d8381a', 2.4], [7, '#b8240e', 2.2], [-7, '#e8562a', 2]], -20) }) + steamUp(p),
    p => pot({ fill: '#9a2c12', level: 0.72, t: p * 8, boil: 0.5 * part(p, 0.5, 1), over: [[-10, -26, -20], [10, -23, 20], [0, -29, 4]].map(([x, y, r], i) => { const q = drop(p, i * 0.12, i * 0.12 + 0.35); return q > 0 ? drumstick(x, lerp(y - 50, y, q), r, 0.82) : ''; }).join('') }) + (p > 0.5 ? steamUp(part(p, 0.5, 1)) + clock(part(p, 0.5, 1), 1) : ''),
    p => pot({ fill: '#9a2c12', level: 0.74, t: p * 8, boil: 0.5, over: drumstick(-10, -26, -20, 0.8) + drumstick(10, -23, 20, 0.8) + [[-19, -22], [0, -20], [19, -27], [-3, -30]].map(([x, y], i) => { const q = drop(p, i * 0.12, i * 0.12 + 0.4); return q > 0 ? eggHalf(x, lerp(y - 50, y, q), 0.95, true) : ''; }).join('') }) + steamUp(p),
    p => (p < 1 ? dorowat(p > 0.15 ? 4 : 0, 4, { stew: Math.max(0.05, smooth(part(p, 0.15, 0.95))) }) : whole('ethiopia')) + sparkle(p),
  ],
};
