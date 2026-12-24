// The pictures for the Christmas table (feast.js): twelve dishes, each drawn
// whole or part eaten, and their flags. (Cooking them is in cookart.js.)
//
// Every dish is drawn round (0, 0), the middle of its plate, inside VIEW, and
// seen from a seat at the table: a round thing `rx` wide is rx * E deep.
// whole(id, left) returns the markup with `left` of its helpings still there
// (HELPINGS[id] when nobody has touched it).

import { makeRng, clamp, lerp, f1 } from '../core/util.js';

export const VIEW = '-60 -66 120 92';
export const E = 0.34;

const f2 = v => Math.round(v * 100) / 100;
let ids = 0;
const uid = () => `ftc${ids = (ids + 1) % 1e6}`;

// The colours they share. They go once into the scene (feast.js), not into each picture.
const lin = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="ft-${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
const rad = (id, stops, cx = 0.4, cy = 0.32, r = 0.75) => `<radialGradient id="ft-${id}" cx="${cx}" cy="${cy}" r="${r}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</radialGradient>`;
export const DEFS = `
  <linearGradient id="ft-tongue" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2f4fd8" stop-opacity=".12"/><stop offset=".22" stop-color="#3f66f0" stop-opacity=".62"/><stop offset=".62" stop-color="#7fa6ff" stop-opacity=".5"/><stop offset="1" stop-color="#cfe0ff" stop-opacity=".08"/></linearGradient>
  <linearGradient id="ft-core" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#8fb4ff" stop-opacity="0"/><stop offset=".45" stop-color="#e4eeff" stop-opacity=".55"/><stop offset="1" stop-color="#ffd9a0" stop-opacity=".3"/></linearGradient>
  <radialGradient id="ft-blue"><stop offset="0" stop-color="#86a6ff" stop-opacity=".42"/><stop offset=".55" stop-color="#6a90ff" stop-opacity=".16"/><stop offset="1" stop-color="#6a90ff" stop-opacity="0"/></radialGradient>
  ${rad('china', [[0, '#ffffff'], [0.7, '#f3f1ec'], [1, '#d5d0c6']], 0.45, 0.35, 0.7)}
  ${rad('clay', [[0, '#d98a56'], [0.7, '#b8623a'], [1, '#8a4326']], 0.45, 0.35, 0.7)}
  ${rad('basket', [[0, '#e8c98a'], [0.75, '#c79a55'], [1, '#94682f']], 0.45, 0.35, 0.7)}
  ${lin('wood', [[0, '#c08a55'], [1, '#8a5a30']])}
  ${lin('steel', [[0, '#8d95a3'], [0.25, '#eef1f6'], [0.55, '#aab2bf'], [1, '#6d7583']], 1, 0)}
  ${lin('enamel', [[0, '#7a1218'], [0.25, '#e2454c'], [0.6, '#b91f28'], [1, '#6e0f15']], 1, 0)}
  ${lin('bowl', [[0, '#b7a582'], [0.28, '#fbf3e0'], [0.65, '#e2d3b2'], [1, '#a18f6c']], 1, 0)}
  ${rad('pud', [[0, '#8f4f2a'], [0.45, '#5b2a14'], [1, '#260d05']], 0.36, 0.26, 0.85)}
  ${lin('choc', [[0, '#8a5230'], [0.35, '#5e321a'], [1, '#2c140a']])}
  ${lin('sponge', [[0, '#f8dfa6'], [1, '#e3b768']])}
  ${lin('cocoa', [[0, '#8f5f3e'], [1, '#6a3f26']])}
  ${lin('cream', [[0, '#cfc2a8'], [0.22, '#fffdf7'], [0.65, '#f6eedd'], [1, '#c4b698']], 1, 0)}
  ${rad('creamtop', [[0, '#ffffff'], [0.8, '#f7f0e0'], [1, '#e6dbc4']], 0.45, 0.4, 0.7)}
  ${lin('sugar', [[0, '#ffffff'], [0.55, '#f3ece2'], [1, '#cdbfae']])}
  ${rad('crust', [[0, '#e6a254'], [0.5, '#b9682a'], [1, '#6e3412']], 0.38, 0.24, 0.85)}
  ${lin('crumb', [[0, '#f9e3a2'], [1, '#eec878']])}
  ${lin('paper', [[0, '#5a3416'], [0.25, '#b07a3e'], [0.6, '#8e5c2a'], [1, '#4c2a10']], 1, 0)}
  ${rad('dough', [[0, '#fff4d8'], [0.6, '#f0dcae'], [1, '#cfb27a']], 0.38, 0.28, 0.8)}
  ${lin('husk', [[0, '#f7e8bd'], [0.5, '#e4cb8c'], [1, '#b99554']])}
  ${lin('masa', [[0, '#fdf0c4'], [1, '#e5c67c']])}
  ${rad('saffron', [[0, '#ffdf7e'], [0.55, '#f0b035'], [1, '#b76c12']], 0.38, 0.28, 0.8)}
  ${rad('beet', [[0, '#c81f4c'], [0.6, '#9a0d34'], [1, '#5a041c']], 0.42, 0.35, 0.75)}
  ${rad('beetroot', [[0, '#b83a62'], [0.55, '#7e1238'], [1, '#43061c']], 0.35, 0.3, 0.8)}
  ${rad('bib', [[0, '#fbdc88'], [0.55, '#eeb24a'], [1, '#a9621c']], 0.45, 0.42, 0.65)}
  ${lin('bibside', [[0, '#d99a3c'], [1, '#8a4c14']])}
  ${rad('leaf', [[0, '#7fbf52'], [0.6, '#4a8a34'], [1, '#2b5a22']], 0.4, 0.35, 0.8)}
  ${lin('meringue', [[0, '#d8c9b2'], [0.25, '#fffaf0'], [0.65, '#f4e8d4'], [1, '#c2ae90']], 1, 0)}
  ${rad('pork', [[0, '#d98c4a'], [0.5, '#a85a26'], [1, '#5a2810']], 0.4, 0.22, 0.85)}
  ${lin('crackle', [[0, '#f0b45c'], [0.5, '#c8742a'], [1, '#8a4414']])}
  ${rad('meat', [[0, '#e9b69a'], [0.65, '#cf8f70'], [1, '#a8643f']], 0.5, 0.45, 0.65)}
  ${rad('wat', [[0, '#d2572a'], [0.5, '#a03316'], [1, '#54140a']], 0.4, 0.3, 0.8)}
  ${rad('injera', [[0, '#e9dcc2'], [0.75, '#d3c09c'], [1, '#a8906a']], 0.45, 0.4, 0.7)}
  ${rad('berry', [[0, '#ff8069'], [0.45, '#e02a2c'], [1, '#930d1a']], 0.35, 0.28, 0.85)}
  ${rad('egg', [[0, '#ffffff'], [0.7, '#f7f0e2'], [1, '#d6c8ae']], 0.4, 0.3, 0.75)}
  ${lin('gold', [[0, '#f8e29a'], [0.5, '#d0a443'], [1, '#8a6420']], 1, 1)}
  ${lin('ovenbox', [[0, '#5a6270'], [0.5, '#3a404c'], [1, '#23272f']])}
  ${rad('heat', [[0, '#ffd37a', 0.95], [0.5, '#ff9a3c', 0.5], [1, '#ff7a20', 0]], 0.5, 0.6, 0.6)}
  ${rad('halo', [[0, '#ffe3a0', 0.85], [0.35, '#ffc060', 0.3], [1, '#ffa040', 0]], 0.5, 0.5, 0.5)}`;

// --- pieces ----------------------------------------------------------------------------------------
export const plate = (rx, { fill = 'url(#ft-china)', rim = '#c9a65e', edge = '#b3a994' } = {}) => {
  const ry = rx * E;
  return `<ellipse cx="1.5" cy="${f1(ry * 0.12 + 3)}" rx="${f1(rx * 1.02)}" ry="${f1(ry)}" fill="#2a1206" opacity=".26"/>
    <ellipse cx="0" cy="2" rx="${rx}" ry="${f1(ry)}" fill="${edge}"/>
    <ellipse cx="0" cy="0" rx="${rx}" ry="${f1(ry)}" fill="${fill}"/>
    <ellipse cx="0" cy="0" rx="${f1(rx - 1.4)}" ry="${f1(ry - 0.8)}" fill="none" stroke="${rim}" stroke-width=".9"/>
    <ellipse cx="0" cy=".5" rx="${f1(rx * 0.76)}" ry="${f1(ry * 0.74)}" fill="#6a5a48" opacity=".1"/>
    <ellipse cx="0" cy="1.1" rx="${f1(rx * 0.75)}" ry="${f1(ry * 0.72)}" fill="${fill}"/>`;
};

export const board = (w = 54) => `<path d="M${-w + 5} -12H${w - 5}L${w} 8H${-w}Z" fill="#2a1206" opacity=".25" transform="translate(1.5 4)"/>
  <path d="M${-w} 7H${w}V11H${-w}Z" fill="#6e4423"/><path d="M${-w + 5} -12H${w - 5}L${w} 7H${-w}Z" fill="url(#ft-wood)"/>
  <path d="M${-w + 4} -7.5q${w * 0.5} 1.6 ${w} 0t${w - 8} 0M${-w + 2} -1q${w * 0.6} -1.8 ${w * 1.1} .4t${w * 0.8} -.4M${-w + 1} 4q${w * 0.5} 1.2 ${w} 0t${w - 6} .2" stroke="#6e4423" stroke-width=".6" fill="none" opacity=".55"/>
  <path d="M${-w + 5} -12H${w - 5}" stroke="#dcae78" stroke-width=".7"/>`;

export const crumbsOn = (seed, color, n = 9, rx = 26) => {
  const r = makeRng(seed);
  return `<g fill="${color}">${Array.from({ length: n }, () => {
    const a = r() * 6.28, d = Math.sqrt(r()) * rx;
    return `<ellipse cx="${f1(Math.cos(a) * d)}" cy="${f1(Math.sin(a) * d * E + 0.6)}" rx="${f1(0.6 + r() * 0.9)}" ry="${f1(0.4 + r() * 0.5)}"/>`;
  }).join('')}</g>`;
};

const holly = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M0 0C-2 -4 -5 -3.4 -6.6 -6C-8 -4.6 -10 -5 -12 -3.6C-10.6 -2.4 -11.4 -.8 -10.4 .8C-8.4 .4 -7.4 2 -5.4 1.4C-3.6 2 -1.6 1.4 0 0Z" fill="#2c6e33"/>
  <path d="M0 0C2 -4.4 4.6 -4 6 -6.8C7.6 -5.4 9.6 -6 11.6 -4.8C10.4 -3.4 11.4 -1.8 10.6 -.2C8.4 -.4 7.6 1.4 5.4 1C3.6 1.8 1.6 1.2 0 0Z" fill="#3a8740"/>
  <path d="M-10.6 -3Q-5 -2.4 0 0Q5 -2.6 10.4 -4" stroke="#1d4d24" stroke-width=".5" fill="none"/>
  <circle cx="-1.6" cy="-.6" r="1.9" fill="#a90f1a"/><circle cx="1.7" cy="-.8" r="1.9" fill="#c4161f"/><circle cx="0" cy="-2.6" r="1.9" fill="#de2a30"/>
  <circle cx="-.6" cy="-3.2" r=".55" fill="#fff" opacity=".8"/><circle cx="1.1" cy="-1.4" r=".45" fill="#fff" opacity=".7"/></g>`;

// A strawberry, point up, standing on (x, y).
export const strawberry = (x, y, s = 1, rot = 0) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${s})">
  <path d="M0 -9.4C2.6 -8.4 5.2 -4.4 4.9 -1.6C4.6 .8 2.4 1.5 0 1.5C-2.4 1.5 -4.6 .8 -4.9 -1.6C-5.2 -4.4 -2.6 -8.4 0 -9.4Z" fill="url(#ft-berry)"/>
  <path d="M-2.4 -4.6v.8M.2 -6.6v.8M2.4 -4.4v.8M-.8 -2.6v.8M1.6 -1.6v.8M-3 -1.6v.8" stroke="#ffd98a" stroke-width=".6" stroke-linecap="round"/>
  <path d="M-2.2 -6.4Q-3.6 -4.6 -3.6 -2.8" stroke="#fff" stroke-width=".8" opacity=".55" fill="none" stroke-linecap="round"/></g>`;

const mushroom = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-1.4 0C-1.6 -2.4 -1.1 -4 -1 -5.4H1C1.1 -4 1.6 -2.4 1.4 0Z" fill="#fbf0dc" stroke="#b89468" stroke-width=".5"/>
  <path d="M-4.4 -4.8C-4.4 -8.4 4.4 -8.4 4.4 -4.8C2.6 -3.9 -2.6 -3.9 -4.4 -4.8Z" fill="#ecd3ac" stroke="#a87c4e" stroke-width=".6"/><path d="M-3 -6.2Q-1.6 -7.4 .6 -7.3" stroke="#fffaf0" stroke-width=".9" fill="none" stroke-linecap="round"/>
  <g fill="#7e5028" opacity=".8"><circle cx="-1.6" cy="-6.4" r=".5"/><circle cx="1" cy="-6.9" r=".45"/><circle cx="2.4" cy="-5.6" r=".4"/></g></g>`;

const spiral = (cx, cy, rx, ry, turns = 2.4) => {
  let d = '';
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, a = t * turns * 6.283 + 0.6, r = 0.08 + 0.9 * t;
    d += `${i ? 'L' : 'M'}${f1(cx + Math.cos(a) * rx * r)} ${f1(cy + Math.sin(a) * ry * r)}`;
  }
  return d;
};

// A round thing (its height at radius r is z(r)) with a cut across it, from
// front to back and leaning right so its face can be seen; k of n helpings
// are left. { clip, face, strip(a, b), keep(x) }, or null when it is whole.
export function cutRound({ rx, z, k, n }) {
  if (k >= n) return null;
  const c = -rx + 2 * rx * (k / n), w = rx * 0.34, ry = rx * E;
  const xf = clamp(c - w / 2, -rx * 0.98, rx * 0.98), xb = clamp(c + w / 2, -rx * 0.98, rx * 0.98);
  const yf = ry * Math.sqrt(1 - (xf / rx) ** 2), yb = -ry * Math.sqrt(1 - (xb / rx) ** 2);
  const at = (t, h) => {
    const x = lerp(xf, xb, t), y = lerp(yf, yb, t);
    return [x, y - z(Math.min(rx, Math.hypot(x, y / E))) * h];
  };
  const run = (h, back = false) => Array.from({ length: 13 }, (_, i) => at(back ? 1 - i / 12 : i / 12, h).map(f1).join(' ')).join('L');
  let top = [0, 99], ti = 0;
  for (let i = 0; i <= 12; i++) { const p = at(i / 12, 1); if (p[1] < top[1]) { top = p; ti = i; } }
  const edge = Array.from({ length: ti + 1 }, (_, i) => at((ti - i) / 12, 1).map(f1).join(' ')).join('L');
  return {
    clip: `M-90 -99H${f1(top[0])}L${edge}L${f1(xf)} ${f1(yf)}V50H-90Z`,
    face: `M${f1(xf)} ${f1(yf)}L${run(1)}L${f1(xb)} ${f1(yb)}Z`,
    strip: (a, b) => `M${run(a)}L${run(b, true)}Z`,
    keep: x => x < (xf + xb) / 2 - 1,
  };
}

// Draws `body` cut across, with `face(cut)` painted on the cut.
function sliced(cut, body, face) {
  if (!cut) return body;
  const a = uid(), b = uid();
  return `<clipPath id="${a}"><path d="${cut.clip}"/></clipPath><g clip-path="url(#${a})">${body}</g>
    <clipPath id="${b}"><path d="${cut.face}"/></clipPath><g clip-path="url(#${b})">${face(cut)}</g>
    <path d="${cut.face}" fill="none" stroke="#3a1a08" stroke-width=".5" opacity=".35"/>`;
}

// Bits scattered over a face or a top.
const bits = (seed, n, x0, x1, y0, y1, colors, r0 = 0.6, r1 = 1.2) => {
  const r = makeRng(seed);
  return Array.from({ length: n }, () => `<ellipse cx="${f1(lerp(x0, x1, r()))}" cy="${f1(lerp(y0, y1, r()))}" rx="${f1(lerp(r0, r1, r()))}" ry="${f1(lerp(r0, r1, r()) * 0.75)}" fill="${colors[Math.floor(r() * colors.length)]}"/>`).join('');
};

// --- the dishes -------------------------------------------------------------------------------------
const FRUIT = ['#1c0803', '#2c0f06', '#c8761f', '#a01620', '#e0c48c', '#1c0803'];

export function pudding(k = 4, n = 4, { sauce = true, plated = true } = {}) {
  const body = `<path d="M-25 0C-25 -45 25 -45 25 0A25 8.5 0 0 1 -25 0Z" fill="url(#ft-pud)"/>
    ${bits(5, 26, -20, 20, -20, 5, FRUIT)}
    <path d="M-17 -12C-15 -24 -9 -30 -2 -32" stroke="#d08a58" stroke-width="2.4" opacity=".28" fill="none" stroke-linecap="round"/>
    ${sauce ? `<path d="M-19 -18C-17 -31 -8 -35.4 0 -35.4C8 -35.4 17 -31 19 -18C18.4 -13 15.4 -13.4 14.4 -17.6C13.4 -10 9 -9.4 8.4 -15.6C7 -8.4 2.8 -7.6 2 -15.2C0 -10.4 -3.2 -10 -4.2 -15.8C-5.6 -6.6 -10 -7.2 -10.6 -15C-12.2 -10.4 -17.6 -10.8 -19 -18Z" fill="#d9c9a6"/>
      <path d="M-19 -19C-17 -32 -8 -36.2 0 -36.2C8 -36.2 17 -32 19 -19C18.4 -14.2 15.4 -14.6 14.4 -18.6C13.4 -11.2 9 -10.6 8.4 -16.6C7 -9.6 2.8 -8.8 2 -16.2C0 -11.6 -3.2 -11.2 -4.2 -16.8C-5.6 -7.8 -10 -8.4 -10.6 -16C-12.2 -11.6 -17.6 -12 -19 -19Z" fill="#fffaec"/>
      <path d="M-13 -24C-11 -30 -6 -32.6 -1 -33" stroke="#fff" stroke-width="1.6" fill="none" stroke-linecap="round"/>` : ''}`;
  const cut = cutRound({ rx: 25, z: r => 32 * Math.sqrt(Math.max(0, 1 - (r / 25) ** 2)), k, n });
  return `${plated ? plate(44, { rim: '#2f5fa8' }) : ''}
    ${k > 0 ? sliced(cut, body, c => `<path d="${c.face}" fill="#6b3519"/>${bits(9, 60, -30, 30, -36, 10, FRUIT, 0.6, 1.3)}`) : crumbsOn(3, '#5b2a14', 12)}
    ${k > n / 2 && sauce ? holly(0, -35, 0.95) : k > 0 && sauce ? holly(-12, -31, 0.7) : ''}`;
}

export function buche(k = 5, n = 5, { iced = 1, snow = 1, trim = true } = {}) {
  const x0 = -41, x1 = x0 + 80 * (k / n), cy = -13, R = 15, ex = 6.5;
  const r = makeRng(12);
  let bark = '';
  for (let i = 0; i < 26; i++) {
    const y = cy - R + 2 + r() * (2 * R - 5), x = x0 + r() * 70, len = 8 + r() * 22;
    bark += `M${f1(x)} ${f1(y)}q${f1(len / 3)} ${f1(-1.4 + r() * 2.8)} ${f1(len / 2)} 0t${f1(len / 2)} ${f1(-0.8 + r() * 1.6)}`;
  }
  const a = uid();
  const log = `M${x0} ${cy - R}H${f1(x1)}A${ex} ${R} 0 0 1 ${f1(x1)} ${cy + R}H${x0}A${ex} ${R} 0 0 1 ${x0} ${cy - R}Z`;
  const stub = k >= 2 ? `<g transform="translate(-22 -26) rotate(-24)"><path d="M-5 6V-4A5 2.4 0 0 1 5 -4V6Z" fill="url(#ft-choc)"/><ellipse cx="0" cy="-4" rx="5" ry="2.5" fill="#e8c48c"/><path d="${spiral(0, -4, 4.4, 2.1, 2)}" fill="none" stroke="#6a3f26" stroke-width=".8"/></g>` : '';
  return `${plate(55, { rim: '#c9a65e' })}
    ${k > 0 ? `${stub}<path d="${log}" fill="${iced >= 1 ? 'url(#ft-choc)' : 'url(#ft-cocoa)'}"/>
    <clipPath id="${a}"><path d="${log}"/></clipPath><g clip-path="url(#${a})">
      ${iced > 0 && iced < 1 ? `<rect x="-60" y="-34" width="${f1(110 * iced)}" height="50" fill="url(#ft-choc)"/>` : ''}
      ${iced > 0.4 ? `<path d="${bark}" fill="none" stroke="#2a1208" stroke-width="1" opacity=".75"/><path d="${bark}" fill="none" stroke="#a8714a" stroke-width=".55" opacity=".7" transform="translate(0 -1)"/>` : ''}
      ${snow > 0 ? `<g opacity="${f2(snow)}"><path d="M-50 -30H48V-24.6q-3 1.8 -6 .4t-7 1q-4 2.4 -8 .4t-8 .8q-4 1.4 -7 -.4t-8 1q-5 1.8 -8 -.2t-8 .6q-5 1.6 -10 -.4t-12 1H-60V-30z" fill="#fff" opacity=".92"/>${bits(8, 34, -44, 40, -24, -2, ['#fff'], 0.3, 0.6)}</g>` : ''}</g>
    <ellipse cx="${f1(x1)}" cy="${cy}" rx="${ex}" ry="${R}" fill="#5e321a"/><ellipse cx="${f1(x1)}" cy="${cy}" rx="${ex - 0.7}" ry="${R - 1.6}" fill="#8f5f3e"/>
    <path d="${spiral(x1, cy, ex - 1.2, R - 2.4)}" fill="none" stroke="#fff4dc" stroke-width="1.5" stroke-linecap="round"/>` : crumbsOn(4, '#5e321a', 14, 34)}
    ${trim ? `${mushroom(-31, 9, 1.3)}${mushroom(-20, 11.6, 0.95)}${holly(17, 9, 0.85)}` : ''}`;
}

export function stollen(k = 5, n = 5, { sugar = 1 } = {}) {
  const x0 = -44, x1 = x0 + 84 * (k / n);
  const a = uid();
  const d = `M${f1(x1)} 4H${x0 + 9}C${x0 - 5} 4 ${x0 - 5} -17 ${x0 + 12} -21C${f1(Math.min(x0 + 24, x1 - 3))} -25 ${f1(Math.max(x0 + 14, x1 - 14))} -24.6 ${f1(x1)} -23Z`;
  return `${board(56)}
    ${k > 0 ? `<ellipse cx="${f1((x0 + x1) / 2)}" cy="5" rx="${f1((x1 - x0) / 2 + 2)}" ry="3.4" fill="#2a1206" opacity=".3"/>
    <path d="${d}" fill="url(#ft-crust)"/><clipPath id="${a}"><path d="${d}"/></clipPath><g clip-path="url(#${a})">
      ${bits(21, 16, -42, 40, -8, 2, ['#3a160a', '#c8761f', '#7e1a1a'], 1, 1.7)}
      <g opacity="${f2(sugar)}"><path d="M-60 -30H50V-4q-5 2.4 -10 .2t-11 1q-6 2.4 -12 0t-12 .8q-6 1.6 -11 -.6t-12 1q-6 1.4 -12 -1t-20 1z" fill="url(#ft-sugar)"/>
        <path d="M-46 -7Q-20 -14 6 -12T46 -10" stroke="#b9a68e" stroke-width="1.6" fill="none" opacity=".75"/><path d="M-46 -9Q-20 -16 6 -14T46 -12" stroke="#fff" stroke-width="1.6" fill="none"/>
        ${bits(23, 9, -38, 36, -20, -8, ['#d99a4a', '#c07a34', '#5a2410'], 0.8, 1.5)}</g></g>
    <path d="M${f1(x1)} 4C${f1(x1 - 9)} 4 ${f1(x1 - 9)} -20 ${f1(x1 - 1)} -23C${f1(x1 + 8)} -24 ${f1(x1 + 9)} 4 ${f1(x1)} 4Z" fill="#a85e26"/>
    <path d="M${f1(x1)} 2.8C${f1(x1 - 7.4)} 2.8 ${f1(x1 - 7.4)} -18.6 ${f1(x1 - 0.8)} -21.4C${f1(x1 + 6.4)} -22.4 ${f1(x1 + 7.4)} 2.8 ${f1(x1)} 2.8Z" fill="url(#ft-crumb)"/>
    <ellipse cx="${f1(x1)}" cy="-9.6" rx="2.7" ry="4.6" fill="#fff0bc" stroke="#d8b25e" stroke-width=".5"/>
    <g fill="#3a160a"><ellipse cx="${f1(x1 - 3.4)}" cy="-4" rx=".8" ry="1.3"/><ellipse cx="${f1(x1 + 3)}" cy="-2.4" rx=".8" ry="1.3"/><ellipse cx="${f1(x1 + 3.2)}" cy="-14" rx=".8" ry="1.3"/><ellipse cx="${f1(x1 - 2.6)}" cy="-15.6" rx=".8" ry="1.2"/></g>
    <g fill="#d9761f"><ellipse cx="${f1(x1 - 1)}" cy="-1.4" rx=".8" ry="1"/><ellipse cx="${f1(x1 + 0.6)}" cy="-17.6" rx=".7" ry="1"/></g>` : crumbsOn(6, '#eec878', 14, 34)}
    ${[[47, 1, 20], [41, 5.4, -14]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-4.6 0C-3 -3.2 2 -3 4.8 0C2 3 -3 3.2 -4.6 0Z" fill="#a8622e" stroke="#6e3a16" stroke-width=".5"/><path d="M-3 -.6Q0 -1.6 3 -.4M-3 .8Q0 1.2 3 .6" stroke="#d9a068" stroke-width=".5" fill="none"/></g>`).join('')}`;
}

const DOME = 'M-21.5 -20C-32 -27 -25 -49 0 -50C25 -49 32 -27 21.5 -20A21.5 7 0 0 1 -21.5 -20Z';
export function panettone(k = 4, n = 4, { bow = true, plated = true } = {}) {
  const body = `<path d="M-21.5 -21L-20 0A20 6.8 0 0 0 20 0L21.5 -21A21.5 7 0 0 1 -21.5 -21Z" fill="url(#ft-paper)"/>
    <path d="M-20.8 -4A20.4 6.8 0 0 0 20.8 -4M-21.3 -16A21.2 7 0 0 0 21.3 -16" stroke="#f0d28a" stroke-width=".7" fill="none"/>
    <g fill="#f0d28a" opacity=".85">${[-15, -9, -3, 3, 9, 15].map(x => `<path d="M${x} ${f1(-10 + 6.8 * Math.sqrt(1 - (x / 20.6) ** 2))}l1.5 -2l1.5 2l-1.5 2z"/>`).join('')}</g>
    <path d="${DOME}" fill="url(#ft-crust)"/>
    <path d="M-15 -43Q0 -33 17 -42M-4 -49.6Q2 -40 1 -27" stroke="#f2c47c" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".85"/><path d="M-15 -43Q0 -33 17 -42M-4 -49.6Q2 -40 1 -27" stroke="#8a4818" stroke-width=".6" fill="none"/>
    ${bits(31, 13, -20, 20, -44, -24, ['#3a160a', '#fff4dc', '#e8952c'], 0.8, 1.4)}
    <path d="M-20 -30C-20 -40 -12 -46 -4 -47.6" stroke="#ffe0a4" stroke-width="2" fill="none" opacity=".5" stroke-linecap="round"/>
    ${bow ? '<path d="M-21.2 -11.4A21 7 0 0 0 21.2 -11.4L21 -7.6A20.8 7 0 0 1 -21 -7.6Z" fill="#c1272d"/>' : ''}`;
  const cut = cutRound({ rx: 21, z: r => 21 + 27 * Math.sqrt(Math.max(0, 1 - (r / 21.5) ** 2)), k, n });
  return `${plated ? plate(42, { rim: '#c1272d' }) : ''}
    ${k > 0 ? sliced(cut, body, c => `<path d="${c.face}" fill="#9a5420"/><path d="${c.strip(0.03, 0.965)}" fill="url(#ft-crumb)"/>${bits(33, 46, -26, 26, -50, 8, ['#4a1c0a', '#e8872a', '#5a2410', '#fff4cc', '#fff4cc'], 0.6, 1.3)}`) : crumbsOn(7, '#eec878', 12)}
    ${bow && k === n ? '<g transform="translate(-3 -2.2)"><path d="M0 0C-8 -7 -13 -2 -10 1.6C-7 3 -3 2 0 0ZM0 0C8 -7 13 -2 10 1.6C7 3 3 2 0 0Z" fill="#d8343c" stroke="#8e1622" stroke-width=".5"/><path d="M0 0L-5 7.4L-2.6 7L-1.6 8.6L1 1ZM0 0L4.6 7.8L5.4 5.8L7.6 6L2 0Z" fill="#b51f2a"/><circle r="1.9" fill="#e8555c"/></g>' : ''}`;
}

// A tamale in its husk, lying `rot` degrees round, or opened out.
export const tamale = (x, y, rot = 0, s = 1) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">
  <path d="M-19 1.5C-19 -6.4 -13 -7.8 -5 -7.8H10C15 -7.8 19 -5 21 -6.6L20 -1L22 4C18.6 3.8 15 6.6 10 6.6H-5C-13 6.6 -19 7 -19 1.5Z" fill="#7a5a28" opacity=".5" transform="translate(.6 1.6)"/>
  <path d="M-19 0C-19 -7 -13 -8 -5 -8H10C15 -8 18 -5 22 -7.4L20.4 -1.4L22.6 4C18.6 3 15 6 10 6H-5C-13 6 -19 6 -19 0Z" fill="url(#ft-husk)"/>
  <path d="M-17 -3.4Q0 -6.4 19 -4.6M-18.4 .2Q0 -1 20 -1M-16.6 3.4Q0 4 19 2.4" stroke="#a88446" stroke-width=".6" fill="none" opacity=".8"/><path d="M-14 -6Q-4 -7.4 8 -7" stroke="#fffbe6" stroke-width="1.2" fill="none" opacity=".7" stroke-linecap="round"/>
  <path d="M8.4 -8.2C10 -4 10 2 8.4 6.2L10.6 6C12 2 12 -4 10.6 -8Z" fill="#c9a55c" stroke="#8a6a30" stroke-width=".4"/><path d="M9.6 -8L7.6 -11.6L10 -10.4L12 -12.4L11 -8Z" fill="#dcbc78"/></g>`;
export const openTamale = (x, y, s = 1, bitten = false) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-25 2C-22 -9 -10 -12 2 -11C14 -12 24 -8 26 0C22 9 10 11 0 10.4C-12 11 -22 9 -25 2Z" fill="url(#ft-husk)"/><path d="M-22 1Q-10 -7 4 -7T23 0M-20 5Q-6 9 8 8" stroke="#a88446" stroke-width=".6" fill="none"/>
  <path d="M-15 .6C-15 -5.6 -10 -6.4 -4 -6.4H${bitten ? 2 : 10}C${bitten ? '5 -5 3 -3 6 -1C3 1 5 3 2 5' : '15 -6.4 17 -4 17 -.4C17 4 14 5.4 10 5.4'}H-4C-10 5.4 -15 5 -15 .6Z" fill="url(#ft-masa)"/>
  <path d="M-10 -1.2C-8 -3.4 -4 -2.4 -1 -3C${bitten ? 1 : 4} -3.6 ${bitten ? '3 -3 4 -.6C2 1.6' : '10 -3.8 12 -1.4C12 1.4 8 2 4 1.6C2 1.6'} -8 3 -10 -1.2Z" fill="#a82a16"/><path d="M-7 -1.4q2 -1 4 0M0 -.6q2 -1.4 3 0" stroke="#e2693a" stroke-width=".9" fill="none" stroke-linecap="round"/></g>`;

export function tamales(k = 5, n = 5) {
  const at = [[-20, -4, 8], [17, -6, -8], [-9, -14, -4], [12, -16, 6]];
  return `${plate(54, { rim: '#2a5fa8', edge: '#9aa2b4' })}
    <g fill="none" stroke="#2a5fa8" stroke-width="1" opacity=".55">${Array.from({ length: 20 }, (_, i) => { const a = i / 20 * 6.283; return `<circle cx="${f1(Math.cos(a) * 47)}" cy="${f1(Math.sin(a) * 16)}" r="1"/>`; }).join('')}</g>
    ${at.slice(0, Math.max(0, k - 1)).map(([x, y, r]) => tamale(x, y, r, 1.05)).join('')}
    ${k > 0 ? openTamale(-4, 6.5, 0.95, k === 1) : crumbsOn(9, '#e5c67c', 10, 30)}
    <g transform="translate(38 4)"><path d="M-8.6 -4.6C-8.4 1.6 -4 3.4 0 3.4C4 3.4 8.4 1.6 8.6 -4.6Z" fill="#a8502c"/><ellipse cy="-4.6" rx="8.6" ry="3" fill="#7a341a"/><ellipse cy="-4.2" rx="7.2" ry="2.3" fill="#3f8a36"/><g fill="#a8d468"><circle cx="-3" cy="-4.6" r=".7"/><circle cx="2" cy="-3.8" r=".8"/><circle cx="4" cy="-5" r=".5"/></g></g>`;
}

// A saffron bun: a rope of dough curled into an S. curl 0 is the straight rope;
// bake 0 is raw, 1 golden.
export function sBun(x, y, s = 1, { curl = 1, raisins = 1, bake = 1, rot = 0 } = {}) {
  const pts = [];
  const N = 22;
  const half = i => {
    const t = i / N, a = Math.PI + (1 - t) * -2 * Math.PI * 1.25, r = 1 + 5.4 * t;
    return [6.4 + Math.cos(a) * r, Math.sin(a) * r];
  };
  for (let i = 0; i <= N; i++) pts.push(half(i));
  for (let i = N - 1; i >= 0; i--) { const [px, py] = half(i); pts.push([-px, -py]); }
  const L = pts.length - 1;
  const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${f1(lerp(20 - (40 * i) / L, px, curl))} ${f1(lerp(0, py * 0.78, curl))}`).join('');
  const w = 5.6 + bake * 0.7;
  const c = bake > 0.5 ? ['#9a5a10', '#eba92e', '#ffdc82'] : ['#c79a3a', '#f3cf68', '#fff0b8'];
  return `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke="#4a2406" stroke-width="${w + 1}" opacity=".28" transform="translate(.6 2)"/>
    <path d="${d}" stroke="${c[0]}" stroke-width="${f1(w + 0.9)}"/><path d="${d}" stroke="${c[1]}" stroke-width="${f1(w - 0.6)}"/><path d="${d}" stroke="${c[2]}" stroke-width="1.5" opacity=".85" transform="translate(-.5 -1.4)"/>
    ${raisins > 0 ? `<g fill="#2c0f08" stroke="none" opacity="${f2(raisins)}"><ellipse cx="6.4" cy="0" rx="1.9" ry="1.5"/><ellipse cx="-6.4" cy="0" rx="1.9" ry="1.5"/><circle cx="5.9" cy="-.5" r=".45" fill="#a8705a"/><circle cx="-6.9" cy="-.5" r=".45" fill="#a8705a"/></g>` : ''}</g>`;
}

export function lussekatter(k = 6, n = 6) {
  const at = [[-25, -1, -6], [0, 4, 4], [25, -1, -4], [-13, -10, 5], [13, -11, -5], [0, -20, 3]];
  return `${plate(50, { rim: '#2a5a9a' })}
    ${k ? '' : crumbsOn(11, '#e0a02c', 12, 30)}${at.slice(0, k).map(([x, y, r]) => sBun(x, y, 1.12, { rot: r })).join('')}`;
}

// A little mushroom dumpling, an "ear".
export const uszko = (x, y, s = 1, rot = 0) => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${s})">
  <path d="M-6.4 1.4C-6.6 -2.4 -3.6 -6.6 0 -7.2C3.6 -6.6 6.6 -2.4 6.4 1.4C4 4 -4 4 -6.4 1.4Z" fill="#e9d6a8" stroke="#b9985c" stroke-width=".5"/>
  <path d="M-3.8 1C-3 -2.4 -1.4 -4 0 -4.4C1.4 -4 3 -2.4 3.8 1C1.4 2.2 -1.4 2.2 -3.8 1Z" fill="#fff6dc"/><path d="M-6 1.6Q0 5 6 1.6Q3 1 0 2.4Q-3 1 -6 1.6Z" fill="#d6bc84"/></g>`;

export function soupBowl({ level = 1, dumplings = 5, soup = 'url(#ft-beet)' } = {}) {
  const sy = -17 + (1 - level) * 9, srx = 35 - (1 - level) * 9;
  const spots = [[-15, -1], [10, -2.6], [-2, 3.4], [20, 2.4], [-24, 3]];
  const c = uid();
  return `<path d="M-38 -18C-37 2 -22 9 0 9C22 9 37 2 38 -18Z" fill="url(#ft-cream)"/><path d="M-36.6 -8Q0 10 36.6 -8" stroke="#b51f3a" stroke-width="1.6" fill="none" opacity=".85"/><path d="M-35 -4Q0 13 35 -4" stroke="#b51f3a" stroke-width=".7" fill="none" opacity=".7"/>
    <ellipse cx="0" cy="-18" rx="38" ry="12.6" fill="#fffdf6"/><ellipse cx="0" cy="-17.6" rx="35.6" ry="11.4" fill="#d9ccb2"/>
    <clipPath id="${c}"><ellipse cx="0" cy="-17.6" rx="35.6" ry="11.4"/></clipPath><g clip-path="url(#${c})">
    ${level > 0 ? `<ellipse cx="0" cy="${f1(sy)}" rx="${f1(srx)}" ry="${f1(srx * 0.31)}" fill="${soup}"/><path d="M${f1(-srx * 0.7)} ${f1(sy - 4)}Q-8 ${f1(sy - 9)} 12 ${f1(sy - 8)}" stroke="#ff9ab0" stroke-width="1.3" fill="none" opacity=".55" stroke-linecap="round"/>
      ${spots.slice(0, dumplings).map(([x, y], i) => `<ellipse cx="${x * 0.92}" cy="${f1(sy + y + 1.6)}" rx="6.6" ry="2.2" fill="#4a0418" opacity=".5"/>${uszko(x * 0.92, sy + y, 0.95, i * 17 - 30)}`).join('')}
      <g fill="#5f8f3c">${[[-6, -5], [3, 5], [16, -6], [-19, -5], [27, -2], [-10, 6]].map(([x, y]) => `<ellipse cx="${x}" cy="${f1(sy + y)}" rx="1.1" ry=".6"/>`).join('')}</g>` : ''}</g>`;
}

export function barszcz(k = 5, n = 5) {
  return `${plate(52, { rim: '#b51f3a' })}${soupBowl({ level: k / n, dumplings: k })}
    <g transform="translate(47 4) rotate(-12)"><path d="M0 -26L1.6 -26L1.2 -2H.2Z" fill="url(#ft-steel)"/><ellipse cx=".8" cy="2" rx="3.4" ry="5.4" fill="url(#ft-steel)"/><ellipse cx=".5" cy="1.4" rx="2" ry="3.6" fill="#fff" opacity=".4"/></g>`;
}

const rosette = (x, y, s = 1) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s})"><path d="M-3.8 .6C-4.4 -2 -2 -4.4 0 -5C2 -4.4 4.4 -2 3.8 .6C2 2 -2 2 -3.8 .6Z" fill="#fffdf6" stroke="#dccfb4" stroke-width=".45"/><path d="M-2.6 -.4Q0 1 2.6 -.8M-1.6 -2.4Q.4 -1.4 1.6 -2.8" stroke="#dccfb4" stroke-width=".6" fill="none"/></g>`;

export function shortcake(k = 4, n = 4, { berries = 1, cream = 1, plated = true } = {}) {
  const rx = 30, h = 25, ry = rx * E;
  const cut = cutRound({ rx, z: () => h, k, n });
  const ring = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * 6.283 + 0.3; return [Math.cos(a) * 23.5, -h + Math.sin(a) * 23.5 * E, i % 2]; }).sort((p, q) => p[1] - q[1]);
  const keep = x => !cut || cut.keep(x);
  const body = `<path d="M${-rx} ${-h}V0A${rx} ${f1(ry)} 0 0 0 ${rx} 0V${-h}Z" fill="${cream >= 1 ? 'url(#ft-cream)' : 'url(#ft-sponge)'}"/>
    <g fill="#fffdf6" stroke="#dccfb4" stroke-width=".45">${Array.from({ length: 13 }, (_, i) => { const x = -rx + (i * 2 * rx) / 12; return `<ellipse cx="${f1(x)}" cy="${f1(ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)) - 1)}" rx="2.9" ry="2.2"/>`; }).join('')}</g>
    <ellipse cx="0" cy="${-h}" rx="${rx}" ry="${f1(ry)}" fill="url(#ft-creamtop)"/><ellipse cx="0" cy="${-h}" rx="${rx - 0.5}" ry="${f1(ry - 0.4)}" fill="none" stroke="#dccfb4" stroke-width=".5"/>`;
  const topping = berries > 0 ? ring.filter(p => keep(p[0])).map(([x, y, b]) => (b ? strawberry(x, y + 1 - (1 - berries) * 30, 0.86) : rosette(x, y + 1, 0.95))).join('') : '';
  // A little sugar Santa, as the shop-window cakes have.
  const santa = berries >= 1 && keep(2) ? `<g transform="translate(0 ${-h + 1.5})"><path d="M-5 1C-5.4 -6 5.4 -6 5 1C3 2.6 -3 2.6 -5 1Z" fill="#c1272d"/><circle cy="-6.6" r="3.7" fill="#f4cfae"/><path d="M-3.8 -6.4C-4 -1.6 4 -1.6 3.8 -6.4C2.6 -4.6 -2.6 -4.6 -3.8 -6.4Z" fill="#fff"/><path d="M-3.9 -8C-2.6 -12.6 1 -13.4 4.6 -13C2.6 -11.6 3.4 -9.6 3.9 -8Z" fill="#d42a33"/><rect x="-4.4" y="-9" width="8.8" height="2.1" rx="1" fill="#fff"/><circle cx="4.8" cy="-12.8" r="1.4" fill="#fff"/><circle cx="-1.2" cy="-6.6" r=".5" fill="#2a1a10"/><circle cx="1.2" cy="-6.6" r=".5" fill="#2a1a10"/></g>` : '';
  return `${plated ? plate(46, { rim: '#d8a4ae' }) : ''}
    ${k > 0 ? sliced(cut, body, c => `<path d="${c.face}" fill="#fffaf0"/><path d="${c.strip(0.04, 0.4)}" fill="url(#ft-sponge)"/><path d="${c.strip(0.55, 0.9)}" fill="url(#ft-sponge)"/><path d="${c.strip(0.42, 0.53)}" fill="#fffaf0"/><path d="${c.strip(0.44, 0.51)}" fill="none" stroke="#e02a2c" stroke-width="2.6" stroke-dasharray="3.4 2"/>`) : crumbsOn(13, '#f3d79c', 12)}
    ${k > 0 ? topping + santa : ''}`;
}

export function bananaLeaf(rx = 45, y = 0) {
  const r = makeRng(51);
  let d = '';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * 6.283, q = rx * (i % 2 ? 1.02 : 0.9 + r() * 0.05);
    d += `${i ? 'L' : 'M'}${f1(Math.cos(a) * q)} ${f1(y + Math.sin(a) * q * E - (i % 2 ? 1.6 : 0))}`;
  }
  return `<path d="${d}Z" fill="#234c1c" transform="translate(0 1.6)"/><path d="${d}Z" fill="url(#ft-leaf)"/>
    <g stroke="#2f6a26" stroke-width=".6" opacity=".8">${Array.from({ length: 11 }, (_, i) => `<path d="M${f1(-rx * 0.8 + i * rx * 0.16)} ${f1(y - rx * E * 0.62)}l${f1(-2 + i * 0.4)} ${f1(rx * E * 1.25)}"/>`).join('')}</g><path d="M${-rx * 0.9} ${y}H${rx * 0.9}" stroke="#a8d078" stroke-width=".9" opacity=".7"/>`;
}

export function bibingka(k = 4, n = 4, { top = 1, tray = true, bake = 1 } = {}) {
  const rx = 34, h = 7, ry = rx * E;
  const cut = cutRound({ rx, z: () => h, k, n });
  const keep = x => !cut || cut.keep(x + 4);
  const eggs = [[-17, 1], [2, -5], [18, 1], [-1, 5.6]];
  const r = makeRng(53);
  const shreds = Array.from({ length: 46 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * 29; return [Math.cos(a) * q, Math.sin(a) * q * E, r() * 3 - 1.5, r() * 1.6 - 0.8]; });
  const body = `<path d="M${-rx} ${-h}V0A${rx} ${f1(ry)} 0 0 0 ${rx} 0V${-h}Z" fill="url(#ft-bibside)"/><ellipse cx="0" cy="${-h}" rx="${rx}" ry="${f1(ry)}" fill="${bake > 0.5 ? 'url(#ft-bib)' : '#f6e8c0'}"/>
    ${bake > 0.5 ? `<g fill="#6e360c" opacity=".55">${[[-22, -3, 4], [12, 4, 5], [24, -3, 3], [-6, 2, 3.6], [-12, 6, 3.4], [8, -8, 3]].map(([x, y, w]) => `<ellipse cx="${x}" cy="${y - h}" rx="${w}" ry="${f1(w * 0.36)}"/>`).join('')}</g>` : ''}`;
  return `${tray ? plate(54, { fill: 'url(#ft-basket)', rim: '#7a5220', edge: '#6e4a1e' }) : ''}${bananaLeaf(47, 0)}
    ${k > 0 ? sliced(cut, body, c => `<path d="${c.face}" fill="#fbeab4"/><path d="${c.strip(0.86, 1)}" fill="#c9862c"/><path d="${c.strip(0, 0.1)}" fill="#c9862c"/>`) : crumbsOn(15, '#eeb24a', 12, 28)}
    ${k > 0 && top > 0 ? `<g opacity="${f2(top)}">${eggs.filter(p => keep(p[0])).map(([x, y]) => `<g transform="translate(${x} ${y - h - 0.6})"><ellipse rx="5.6" ry="2.6" fill="#c8a46a" opacity=".5" cy=".8"/><ellipse rx="5.4" ry="2.5" fill="#fffdf4"/><ellipse rx="2.9" ry="1.35" fill="#f08a1c"/><ellipse cx="-.8" cy="-.4" rx="1" ry=".4" fill="#ffc870"/></g>`).join('')}
      <g stroke="#fffdf4" stroke-width=".9" stroke-linecap="round">${shreds.filter(p => keep(p[0])).map(([x, y, a, b]) => `<path d="M${f1(x)} ${f1(y - h - 0.6)}l${f1(a)} ${f1(b)}"/>`).join('')}</g></g>` : ''}`;
}

const kiwi = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s} ${f2(s * 0.62)})"><circle r="5.6" fill="#7a5a30"/><circle r="5" fill="#8cc63e"/><circle r="1.7" fill="#eef6cc"/><g fill="#1e2a10">${Array.from({ length: 9 }, (_, i) => `<circle cx="${f1(Math.cos(i * 0.698) * 2.8)}" cy="${f1(Math.sin(i * 0.698) * 2.8)}" r=".5"/>`).join('')}</g></g>`;

export function meringue({ h = 15, rx = 36, bake = 1 } = {}) {
  const ry = rx * E, w = [];
  for (let i = 0; i <= 12; i++) { const x = -rx + (2 * rx * i) / 12; w.push([x, -h + (i % 2 ? -1.6 : 0.8) + ry * 0.5 * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2))]); }
  return `<path d="M${-rx} ${-h}C${-rx - 4} ${-h * 0.5} ${-rx - 2} 0 ${-rx + 2} 1A${rx - 2} ${f1(ry)} 0 0 0 ${rx - 2} 1C${rx + 2} 0 ${rx + 4} ${-h * 0.5} ${rx} ${-h}Z" fill="${bake > 0.5 ? 'url(#ft-meringue)' : '#fffdf8'}"/>
    <g stroke="${bake > 0.5 ? '#c9b494' : '#e2dccf'}" stroke-width=".8" fill="none" opacity=".8">${Array.from({ length: 11 }, (_, i) => { const x = -rx + 5 + (i * (2 * rx - 10)) / 10, y = ry * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2)); return `<path d="M${f1(x)} ${f1(y - 1)}q2.4 ${f1(-h * 0.5)} -.6 ${f1(-h + 2)}"/>`; }).join('')}</g>
    <ellipse cx="0" cy="${-h}" rx="${rx}" ry="${f1(ry)}" fill="${bake > 0.5 ? '#fbf2e2' : '#ffffff'}"/><ellipse cx="0" cy="${-h + 0.8}" rx="${f1(rx * 0.8)}" ry="${f1(ry * 0.74)}" fill="${bake > 0.5 ? '#eee0c8' : '#f3eee4'}"/>
    ${bake > 0.5 ? `<path d="M-30 ${-h + 7}l4 2.6l2 -1.4l3 3M14 ${-h + 10.4}l3 2l2.6 -1l3 2.4" stroke="#a88e68" stroke-width=".6" fill="none"/>` : ''}`;
}

export function pavlova(k = 4, n = 4, { cream = 1, fruit = 1, plated = true } = {}) {
  const rx = 36, h = 15;
  const cut = cutRound({ rx, z: () => h + 4 * cream, k, n });
  const keep = x => !cut || cut.keep(x + 3);
  const body = `${meringue({ h, rx })}${cream > 0 ? `<g transform="translate(0 ${-h}) scale(${f2(0.3 + 0.7 * cream)})"><path d="M-30 0C-32 -5 -24 -9 -16 -8C-10 -12 -2 -11 4 -9C12 -12 22 -9 24 -6C31 -5 32 2 26 4C22 8 14 6 9 8C2 11 -6 9 -10 7.6C-18 9.6 -28 6 -30 0Z" fill="#fffef9"/><path d="M-24 2Q-14 6 -8 4T8 5T24 1" stroke="#e2d8c4" stroke-width=".9" fill="none"/></g>` : ''}`;
  const top = [
    [-20, -2, () => kiwi(0, 0, 1)], [-6, -6, () => strawberry(0, 2, 0.8, 24)], [10, -6, () => kiwi(0, 0, 0.95)], [22, -2, () => strawberry(0, 2, 0.8, -20)],
    [-13, 3, () => strawberry(0, 2, 0.86, -30)], [0, 0, () => kiwi(0, 0, 1.05)], [13, 3, () => strawberry(0, 2, 0.84, 34)], [-3, 6, () => strawberry(0, 1.4, 0.7, 10)],
  ];
  const drop = (1 - fruit) * -34;
  return `${plated ? plate(52, { rim: '#6aa0a8' }) : ''}
    ${k > 0 ? sliced(cut, body, c => `<path d="${c.face}" fill="#fffef9"/><path d="${c.strip(0, 0.8)}" fill="#e2cfae"/><path d="${c.strip(0.07, 0.72)}" fill="#fffaf2"/>${bits(61, 14, -34, 36, -16, 6, ['#efe4d2'], 0.7, 1.4)}`) : crumbsOn(17, '#f4e8d4', 14, 30)}
    ${k > 0 && fruit > 0 ? `${top.filter(p => keep(p[0])).map(([x, y, art]) => `<g transform="translate(${x} ${f1(y - h - 5 + drop)})">${art()}</g>`).join('')}
      <g transform="translate(0 ${f1(-h - 4 + drop)})">${[[-26, 3], [-9, 0], [5, 4], [17, -1], [-1, -4], [26, 2]].filter(p => keep(p[0])).map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M-3 0C-3 -1.8 3 -1.8 3 0C3.4 1.8 1 2 .4 3.6C-.6 2 -3.4 1.8 -3 0Z" fill="#f4a81c"/><circle cx="-1.2" cy="0" r=".6" fill="#2a1606"/><circle cx="1.1" cy=".3" r=".6" fill="#2a1606"/><circle cx="0" cy="-.7" r=".5" fill="#2a1606"/></g>`).join('')}
      ${keep(2) ? '<path d="M3 -8C6 -13 11 -12 12 -10C9 -7.6 6 -7 3 -8ZM2 -8C0 -13 -5 -13.4 -7 -11.6C-4 -8.4 -1 -7.4 2 -8Z" fill="#4f9a3c" stroke="#2f6a26" stroke-width=".4"/>' : ''}</g>` : ''}`;
}

// The roast shoulder: browned 0..1, its skin scored and then crisped.
export function porkRoast({ x1 = 38, brown = 1, scored = 1, crisp = 1, rub = 0 } = {}) {
  const a = uid();
  const d = 'M-38 -8C-42 -28 -22 -44 2 -42C24 -41 41 -28 39 -10C38 4 14 7 0 6.6C-16 7 -36 4 -38 -8Z';
  const skin = 'M-37 -16C-34 -34 -18 -43 2 -42C22 -41 38 -31 39 -15C30 -21 22 -13 12 -16C2 -19 -6 -12 -16 -15C-24 -17 -30 -12 -37 -16Z';
  let hatch = '';
  for (let i = 0; i < 11; i++) hatch += `M${-46 + i * 9} -8L${-22 + i * 9} -46M${-40 + i * 9} -46L${-24 + i * 9} -8`;
  return `<clipPath id="${a}"><path d="${d}"/></clipPath><g clip-path="url(#${a})">
      <path d="${d}" fill="${brown > 0.5 ? 'url(#ft-pork)' : '#e8a898'}"/>${brown > 0 && brown <= 0.5 ? `<path d="${d}" fill="url(#ft-pork)" opacity="${f2(brown)}"/>` : ''}
      <path d="M-30 -4Q-10 -10 10 -5T38 -6M-34 1Q-12 -3 8 1T34 0" stroke="#4a1e0a" stroke-width="1" fill="none" opacity=".35"/>
      <path d="${skin}" fill="${crisp > 0.5 ? 'url(#ft-crackle)' : brown > 0.5 ? '#c98446' : '#f6cdb8'}"/>
      ${scored > 0 ? `<clipPath id="${a}s"><path d="${skin}"/></clipPath><g clip-path="url(#${a}s)"><path d="${hatch}" stroke="${brown > 0.5 ? '#6a2e0c' : '#b86a5a'}" stroke-width="1.1" fill="none" stroke-dasharray="${f1(scored * 60)} 400"/>${crisp > 0.5 ? `<path d="${hatch}" stroke="#ffd98e" stroke-width=".6" fill="none" transform="translate(1.2 -.4)" opacity=".75"/>${bits(71, 22, -34, 36, -40, -17, ['#ffe2a0', '#f8c468'], 0.6, 1.3)}` : ''}</g>` : ''}
      ${rub > 0 ? `<g opacity="${f2(rub)}">${bits(73, 80, -40, 40, -42, 4, ['#5f7a2c', '#7a8f3c', '#f4e8b8', '#3a2a14', '#f4e8b8'], 0.6, 1.3)}</g>` : ''}
      <path d="M-24 -34Q-10 -41 6 -39" stroke="#fff" stroke-width="2.2" opacity=".35" fill="none" stroke-linecap="round"/></g>`;
}

export function pernil(k = 5, n = 5) {
  const c = -36 + 74 * (k / n), a = uid();
  const half = 24.5 * Math.sqrt(Math.max(0.02, 1 - (c / 41) ** 2));
  const whole = k >= n;
  return `${plate(57, { rim: '#c9a65e' })}
    <g fill="#5fa03c"><path d="M-52 2C-56 -4 -48 -8 -44 -5C-42 -10 -34 -8 -34 -3C-36 4 -46 7 -52 2Z"/><path d="M50 3C55 -3 48 -8 43 -5C41 -9 33 -7 34 -2C36 5 45 8 50 3Z"/><path d="M-22 11C-26 7 -18 3 -14 6C-10 2 -4 5 -5 9C-9 13 -18 14 -22 11Z" fill="#74b34a"/></g>
    <path d="M-50 0Q-44 -4 -37 0M48 1Q42 -4 36 0M-20 10Q-13 6 -6 9" stroke="#3a7426" stroke-width=".7" fill="none"/>
    ${k > 0 ? `<g transform="translate(-36 -8)"><path d="M4 -4L-9 -6.6C-13 -10 -16 -5.4 -13 -3.4C-16.4 -.6 -12.4 3.4 -9 .6L4 5Z" fill="#f6ead0" stroke="#c4ac80" stroke-width=".6"/></g>
    ${whole ? porkRoast() : `<clipPath id="${a}"><rect x="-60" y="-60" width="${f1(c + 60)}" height="80"/></clipPath><g clip-path="url(#${a})">${porkRoast()}</g>
      <ellipse cx="${f1(c)}" cy="-17.6" rx="${f1(half * 0.34)}" ry="${f1(half)}" fill="#b8682a"/><ellipse cx="${f1(c)}" cy="-16.8" rx="${f1(half * 0.29)}" ry="${f1(half * 0.86)}" fill="#f6dfc4"/><ellipse cx="${f1(c)}" cy="-16" rx="${f1(half * 0.27)}" ry="${f1(half * 0.8)}" fill="url(#ft-meat)"/>
      <path d="M${f1(c - half * 0.14)} ${f1(-16 - half * 0.4)}q${f1(half * 0.14)} ${f1(half * 0.3)} 0 ${f1(half * 0.7)}M${f1(c + half * 0.1)} ${f1(-16 - half * 0.3)}q${f1(-half * 0.1)} ${f1(half * 0.3)} 0 ${f1(half * 0.7)}" stroke="#a8643f" stroke-width=".7" fill="none"/>`}` : k === 0 ? crumbsOn(19, '#a85a26', 12, 34) : ''}
    ${[[-31, 8, 14], [33, 9, -12]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><path d="M-6.4 0A6.4 6.4 0 0 1 6.4 0Z" fill="#4f9a34"/><path d="M-5.4 0A5.4 5.4 0 0 1 5.4 0Z" fill="#d8ee9a"/><path d="M0 0V-5M0 0L-3.8 -3.4M0 0L3.8 -3.4" stroke="#9ac85a" stroke-width=".6"/></g>`).join('')}
    ${[[-6, 12], [8, 13]].map(([x, y]) => `<path d="M${x - 3} ${y}C${x - 3.4} ${y - 3.4} ${x - 0.6} ${y - 3.6} ${x} ${y - 5.4}C${x + 0.6} ${y - 3.6} ${x + 3.4} ${y - 3.4} ${x + 3} ${y}C${x + 1.6} ${y + 1.2} ${x - 1.6} ${y + 1.2} ${x - 3} ${y}Z" fill="#f8efdc" stroke="#cdb68c" stroke-width=".5"/>`).join('')}`;
}

export const eggHalf = (x, y, s = 1, whole = false) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${s})"><ellipse cy="1.4" rx="5.6" ry="4" fill="#3a0c04" opacity=".35"/><ellipse rx="5.4" ry="4.2" fill="url(#ft-egg)"/>${whole ? '<ellipse cx="-1.6" cy="-1.5" rx="1.6" ry=".9" fill="#fff"/>' : '<ellipse cy=".2" rx="2.7" ry="2" fill="#f4b02c"/><ellipse cx="-.7" cy="-.4" rx=".9" ry=".5" fill="#ffe08e"/>'}</g>`;

export const drumstick = (x, y, rot = 0, s = 1, color = 'url(#ft-wat)') => `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${rot}) scale(${s})">
  <path d="M8 -1.4L18 -3.2C20 -5.4 22.6 -3.4 21.2 -1.6C23.4 0 21 2.6 19 1.4L8 2.4Z" fill="#f4e6ca" stroke="#c4a878" stroke-width=".5"/>
  <path d="M-11 0C-11 -6.4 -4 -8 2 -6.2C6 -5 9 -2.6 11 -1.4V2.4C8 3.4 5 5.6 1 6.4C-5 7.4 -11 6 -11 0Z" fill="${color}"/><path d="M-7 -3.4Q-2 -6 3 -4" stroke="#ff9a62" stroke-width="1.3" fill="none" opacity=".7" stroke-linecap="round"/></g>`;

export function injera(rx = 50, y = 0) {
  const r = makeRng(81);
  return `<ellipse cx="0" cy="${y + 1.4}" rx="${rx}" ry="${f1(rx * E)}" fill="#8a744e"/><ellipse cx="0" cy="${y}" rx="${rx}" ry="${f1(rx * E)}" fill="url(#ft-injera)"/>
    <g fill="#a08a64" opacity=".6">${Array.from({ length: 90 }, () => { const a = r() * 6.283, q = Math.sqrt(r()) * rx * 0.95; return `<ellipse cx="${f1(Math.cos(a) * q)}" cy="${f1(y + Math.sin(a) * q * E)}" rx="${f1(0.4 + r() * 0.6)}" ry="${f1(0.25 + r() * 0.3)}"/>`; }).join('')}</g>`;
}
const roll = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})"><rect x="-11" y="-3.4" width="22" height="6.8" rx="3.4" fill="url(#ft-injera)" stroke="#a08a64" stroke-width=".5"/><ellipse cx="11" cy="0" rx="1.8" ry="3.4" fill="#c4b08a"/><path d="${spiral(11, 0, 1.5, 2.9, 1.8)}" fill="none" stroke="#8a744e" stroke-width=".6"/></g>`;

export function dorowat(k = 4, n = 4, { stew = 1 } = {}) {
  const s = stew * (0.5 + 0.5 * (k / n));
  const eggs = [[-15, -3], [15, -4], [-1, 3], [2, -11]].slice(0, k);
  return `${plate(57, { fill: 'url(#ft-basket)', rim: '#a8322a', edge: '#6e4a1e' })}
    <g stroke-width="2.4" fill="none">${['#a8322a', '#2f7a3e', '#e0a82a'].map((c, j) => `<path stroke="${c}" d="${Array.from({ length: 12 }, (_, i) => { const a = (i + j / 3) / 12 * 6.283; return `M${f1(Math.cos(a) * 53)} ${f1(Math.sin(a) * 18)}l${f1(Math.cos(a) * 2)} ${f1(Math.sin(a) * 0.8)}`; }).join('')}"/>`).join('')}</g>
    ${injera(49, -1.6)}
    <g><ellipse cx="-34" cy="-2" rx="8.6" ry="4" fill="#3c7a30"/><path d="M-40 -3q3 -3 6 -.6t6 -1M-38 0q4 -2 8 .4" stroke="#7ab858" stroke-width="1.1" fill="none"/><ellipse cx="34" cy="-2" rx="8.4" ry="3.9" fill="#f6f0e0"/><g fill="#fff"><circle cx="31" cy="-3.6" r="1.7"/><circle cx="35" cy="-4.4" r="1.9"/><circle cx="38" cy="-2.4" r="1.5"/><circle cx="33" cy="-1" r="1.4"/></g></g>
    ${roll(-24, -13.6, -9)}${roll(24, -13.8, 9)}
    ${k > 0 ? `<g transform="translate(0 -4) scale(${f2(s)})"><path d="M-26 1C-28 -7 -16 -12 -4 -12.6C10 -14 24 -10 26 -1C27 6 14 9.6 0 9.6C-14 9.6 -25 7 -26 1Z" fill="#3c0d05" opacity=".45" transform="translate(0 1.6)"/>
      <path d="M-26 0C-28 -8 -16 -13 -4 -13.6C10 -15 24 -11 26 -2C27 5 14 8.6 0 8.6C-14 8.6 -25 6 -26 0Z" fill="url(#ft-wat)"/>${bits(83, 30, -21, 21, -10, 5, ['#e2743a', '#7a1e0c', '#f0924a'], 0.6, 1.4)}
      <path d="M-20 -4Q-10 -11 4 -11" stroke="#ff9a62" stroke-width="1.5" fill="none" opacity=".6" stroke-linecap="round"/></g>
      ${k > 1 ? drumstick(-5, -11, -28, 0.95) : ''}${k > 2 ? drumstick(7, -4, 16, 0.95) : ''}${eggs.map(([x, y]) => eggHalf(x, y - 5, 0.95)).join('')}` : `<ellipse cx="0" cy="-3" rx="20" ry="6" fill="#a03316" opacity=".45"/>`}`;
}

// --- all of them, by name ------------------------------------------------------------------------------
export const HELPINGS = { england: 4, france: 5, germany: 5, italy: 4, mexico: 5, sweden: 6, poland: 5, japan: 4, philippines: 4, australia: 4, puertorico: 5, ethiopia: 4 };
const ART = { england: pudding, france: buche, germany: stollen, italy: panettone, mexico: tamales, sweden: lussekatter, poland: barszcz, japan: shortcake, philippines: bibingka, australia: pavlova, puertorico: pernil, ethiopia: dorowat };
export const whole = (id, left = HELPINGS[id]) => ART[id](left, HELPINGS[id]);

// Dishes that come steaming, and where the steam rises from.
export const STEAMS = { england: -36, mexico: -24, poland: -20, puertorico: -42, ethiopia: -20 };

// Burning brandy round a pudding: t is the time, power 0..1.
export function brandyFlames(t, power = 1) {
  let back = '', front = '';
  for (let i = 0; i < 11; i++) {
    const x = -27 + i * 5.4, wob = Math.sin(t * 6.1 + i * 1.9) + Math.sin(t * 10.3 + i * 3.1) * 0.6;
    const h = (13 + 3.6 * wob + (5 - Math.abs(i - 5)) * 2.1) * power, y = -Math.sqrt(Math.max(0, 1 - (x / 29) ** 2)) * 26 + 5;
    const lean = Math.sin(t * 4.3 + i * 0.8) * 3.4 * power, w = 4.6;
    // A tongue that bellies out, then curls to its tip.
    const tongue = (k, r) => `M${f1(x - w * k)} ${f1(y)}C${f1(x - w * k * 1.25)} ${f1(y - h * r * 0.42)} ${f1(x - w * k * 0.2 + lean * 0.2)} ${f1(y - h * r * 0.6)} ${f1(x + lean)} ${f1(y - h * r)}C${f1(x + w * k * 0.35 + lean * 0.7)} ${f1(y - h * r * 0.62)} ${f1(x + w * k * 1.3)} ${f1(y - h * r * 0.4)} ${f1(x + w * k)} ${f1(y)}Q${f1(x)} ${f1(y + 3)} ${f1(x - w * k)} ${f1(y)}Z`;
    const art = `<path d="${tongue(1, 1.12)}" fill="url(#ft-tongue)"/><path d="${tongue(0.5, 0.66)}" fill="url(#ft-core)"/>`;
    if (i % 2) front += art; else back += art;
  }
  return `<g opacity="${f2(Math.min(1, power * 1.4))}"><ellipse cx="0" cy="-16" rx="50" ry="42" fill="url(#ft-blue)"/>${back}${front}</g>`;
}

// --- flags ----------------------------------------------------------------------------------------------
const star = (cx, cy, r, points = 5, inner = 0.4, rot = 0) => {
  let d = '';
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + rot + (i * Math.PI) / points, q = i % 2 ? r * inner : r;
    d += `${i ? 'L' : 'M'}${f2(cx + Math.cos(a) * q)} ${f2(cy + Math.sin(a) * q)}`;
  }
  return d + 'Z';
};
const upright = (a, b, c) => `<path fill="${a}" d="M0 0h10v20H0z"/><path fill="${b}" d="M10 0h10v20H10z"/><path fill="${c}" d="M20 0h10v20H20z"/>`;
const level = (a, b, c) => `<path fill="${a}" d="M0 0h30v6.7H0z"/><path fill="${b}" d="M0 6.66h30v6.7H0z"/><path fill="${c}" d="M0 13.33h30V20H0z"/>`;
const FLAGS = {
  england: '<path fill="#fff" d="M0 0h30v20H0z"/><path d="M0 10h30M15 0v20" stroke="#ce1124" stroke-width="4"/>',
  france: upright('#0b2f8f', '#fff', '#e0202f'),
  germany: level('#151515', '#d8121f', '#ffcc1f'),
  italy: upright('#0a8a42', '#fff', '#cd2230'),
  mexico: `${upright('#0a6a42', '#fff', '#c81c30')}<path d="M12.2 8.6q2.8 -2.4 5.6 0q-.6 2 -1.8 2.4l1 1.6h-4l1 -1.6q-1.4 -.6 -1.8 -2.4z" fill="#8a5a2a"/><path d="M11.8 12.4q3.2 2.6 6.4 0" stroke="#3a8a3a" stroke-width="1" fill="none"/>`,
  sweden: '<path fill="#0b5ea8" d="M0 0h30v20H0z"/><path d="M0 10h30M10.6 0v20" stroke="#fecb12" stroke-width="4"/>',
  poland: '<path fill="#fff" d="M0 0h30v10H0z"/><path fill="#d8143a" d="M0 10h30v10H0z"/>',
  japan: '<path fill="#fff" d="M0 0h30v20H0z"/><circle cx="15" cy="10" r="6" fill="#c0092f"/>',
  philippines: `<path fill="#0a3aa8" d="M0 0h30v10H0z"/><path fill="#ce1226" d="M0 10h30v10H0z"/><path fill="#fff" d="M0 0L17.3 10L0 20z"/><circle cx="5.8" cy="10" r="2" fill="#fcd016"/><path d="${star(5.8, 10, 3.8, 8, 0.4)}${star(2, 3.4, 1.2)}${star(2, 16.6, 1.2)}${star(13.8, 10, 1.2)}" fill="#fcd016"/>`,
  australia: `<path fill="#0b1f6a" d="M0 0h30v20H0z"/><path d="M0 0L15 10M15 0L0 10" stroke="#fff" stroke-width="2"/><path d="M0 0L15 10M15 0L0 10" stroke="#d8142a" stroke-width=".8"/><path d="M7.5 0v10M0 5h15" stroke="#fff" stroke-width="3.2"/><path d="M7.5 0v10M0 5h15" stroke="#d8142a" stroke-width="1.8"/><path d="${star(7.5, 15, 2.8, 7, 0.5)}${star(22.5, 16.8, 1.5, 7, 0.5)}${star(18.8, 9.4, 1.5, 7, 0.5)}${star(22.5, 3.6, 1.5, 7, 0.5)}${star(26.4, 8, 1.5, 7, 0.5)}${star(24.4, 11.6, 0.9)}" fill="#fff"/>`,
  puertorico: `<path fill="#e01428" d="M0 0h30v20H0z"/><path d="M0 6h30M0 14h30" stroke="#fff" stroke-width="4"/><path fill="#1450c0" d="M0 0L17.3 10L0 20z"/><path d="${star(5.8, 10, 3.9)}" fill="#fff"/>`,
  ethiopia: `${level('#0a8a34', '#fcdd12', '#d8141f')}<circle cx="15" cy="10" r="5.6" fill="#1546a8"/><path d="${star(15, 10, 4.3)}" fill="none" stroke="#fcdd12" stroke-width=".9"/>`,
};
export const FLAG_IDS = Object.keys(FLAGS);
export const flag = id => `<svg class="ft-flag" viewBox="0 0 30 20" aria-hidden="true" focusable="false">${FLAGS[id]}<rect x=".4" y=".4" width="29.2" height="19.2" fill="none" stroke="#000" stroke-opacity=".22" stroke-width=".8"/></svg>`;
export const goldStar = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.6l3.1 6.8l7.3 .8l-5.4 5l1.5 7.3L12 17.8l-6.5 3.7L7 14.2l-5.4 -5l7.3 -.8z" fill="#ffcf3e" stroke="#a8741a" stroke-width="1.2" stroke-linejoin="round"/><path d="M12 4.6l2 4.6" stroke="#fff6c8" stroke-width="1.4" stroke-linecap="round"/></svg>';
