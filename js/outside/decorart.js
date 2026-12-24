// Pictures of everything the house can be decorated with (yarddecor.js hangs
// and stands them; decorate.js shows them in its tray): strings of lights,
// garlands, wreaths and bows, the inflatables and what lines the path.
// Things that stand are drawn with their foot at 0, 0. Light comes from the
// upper left, as on the rest of the yard. What glows uses the world's lamp
// gradients (#w-lamp, #w-gas, #w-pool), which fade by day.

import { f1, makeRng } from '../core/util.js';

const dot = (x, y, r) => `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0z`;
const SNOW = '#eef3fd';

// --- colours --------------------------------------------------------------------------------------
// Each is nylon lit from the upper left: [highlight, colour, shade].
const NYLON = {
  red: ['#ff8f80', '#d8232f', '#7e0d1a'], white: ['#ffffff', '#eaf0fa', '#9fb0d0'], black: ['#656b80', '#262a35', '#0a0b10'],
  green: ['#86d694', '#2c8a46', '#0f4a24'], brown: ['#d8a06a', '#9a6234', '#52300f'], cream: ['#fff4dc', '#edcf9e', '#a97f4c'],
  skin: ['#ffeddc', '#f5c39c', '#c08058'], gold: ['#fff3b8', '#f0bf3c', '#a26c14'], ginger: ['#e2a868', '#b56e32', '#6b3812'],
  blue: ['#b4dcff', '#4a90d9', '#1c4a88'], ice: ['#ffffff', '#d6eafd', '#86aedb'], orange: ['#ffd29a', '#f28a24', '#a34a08'],
  lime: ['#c8ee9a', '#6fb23c', '#2f6414'], steel: ['#c9d2e2', '#7a859c', '#3a4256'], purple: ['#d9b4ff', '#8a4ec8', '#462070'],
};
const fill = name => `fill="url(#inf-${name})"`;
export function decorDefs() {
  return Object.entries(NYLON).map(([id, [hi, mid, lo]]) =>
    `<radialGradient id="inf-${id}" cx=".34" cy=".25" r=".88"><stop offset="0" stop-color="${hi}"/><stop offset=".36" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></radialGradient>`).join('') +
    `<pattern id="decor-plaid" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(24)"><rect width="7" height="7" fill="#b81f2c"/>
      <path d="M0 1.6h7M1.6 0v7" stroke="#1d5a34" stroke-width="2.2" opacity=".85"/><path d="M0 4.9h7M4.9 0v7" stroke="#f2cf6a" stroke-width=".7"/></pattern>
    <linearGradient id="decor-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaf5ff" stop-opacity=".75"/><stop offset=".35" stop-color="#bcd8f4" stop-opacity=".18"/><stop offset="1" stop-color="#7fa6d4" stop-opacity=".5"/></linearGradient>
    <linearGradient id="decor-night" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a4684"/><stop offset="1" stop-color="#7ea2d6"/></linearGradient>
    <radialGradient id="decor-shine" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#1a2348" stop-opacity=".3"/></radialGradient>
    <path id="decor-archway" d="M-74 -136.5Q0 -166 74 -136.5"/>`;
}

// --- strings of lights ------------------------------------------------------------------------------
// Bulbs are drawn in 12 groups, not one by one: each of a string's groups
// shares its colour and its level (yarddecor.js), so a whole string is a dozen
// things to draw however long it is.
export const GROUPS = 12;
export const LIGHT_KINDS = { bulbs: 'Big bulbs', fairy: 'Fairy lights', icicles: 'Icicles', stars: 'Stars' };

// Points every `gap` or so along polylines: { x, y, i, start } (i counts on from one run to the next).
function pointsAlong(runs, gap) {
  const out = [];
  let i = 0;
  for (const pts of runs) {
    let start = true;
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, ay] = pts[s], [bx, by] = pts[s + 1], len = Math.hypot(bx - ax, by - ay);
      // A short stretch of a curve carries on from the last without a bulb at every bend.
      const n = Math.max(1, Math.round(len / gap));
      for (let k = start ? 0 : 1; k <= n; k++) {
        out.push({ x: ax + (bx - ax) * k / n, y: ay + (by - ay) * k / n, i: i++, start });
        start = false;
      }
    }
  }
  return out;
}
// The same line, its bends taken as one length (for the curves of a tree's or a bush's strings).
function evenly(runs, gap) {
  return runs.map(pts => {
    const at = [0];
    for (let s = 1; s < pts.length; s++) at.push(at[s - 1] + Math.hypot(pts[s][0] - pts[s - 1][0], pts[s][1] - pts[s - 1][1]));
    const total = at[at.length - 1], n = Math.max(1, Math.round(total / gap)), out = [];
    for (let k = 0, s = 0; k <= n; k++) {
      const d = total * k / n;
      while (s < pts.length - 2 && at[s + 1] < d) s++;
      const q = at[s + 1] > at[s] ? (d - at[s]) / (at[s + 1] - at[s]) : 0;
      out.push([pts[s][0] + (pts[s + 1][0] - pts[s][0]) * q, pts[s][1] + (pts[s + 1][1] - pts[s][1]) * q]);
    }
    return out;
  });
}

const starPath = (x, y, r) => {
  let d = '';
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 2 * Math.PI - Math.PI / 2, q = i % 2 ? r * 0.45 : r;
    d += `${i ? 'L' : 'M'}${f1(x + Math.cos(a) * q)} ${f1(y + Math.sin(a) * q)}`;
  }
  return d + 'Z';
};

// A string of lights along a spot's runs: the wire and the unlit bulbs, then
// its groups of lit ones (class "lamp", in order), whose fill and opacity
// yarddecor.js sets.
export function stringArt(kind, { runs, gap, first = 0, k = 1, up = false }) {
  const lit = Array.from({ length: GROUPS }, () => ({ halo: '', body: '', glint: '' }));
  const s = up ? -1 : 1;
  let wire = '', sockets = '', dull = '', threads = '';
  const curved = runs.some(r => r.length > 5);
  const lay = g2 => pointsAlong(curved ? evenly(runs, g2) : runs, curved ? 1e6 : g2);
  const wireAlong = (pts, sag) => {
    pts.forEach((p, j) => {
      const q = pts[j - 1];
      wire += p.start ? `M${f1(p.x)} ${f1(p.y)}` : `Q${f1((q.x + p.x) / 2)} ${f1((q.y + p.y) / 2 + sag * s)} ${f1(p.x)} ${f1(p.y)}`;
    });
  };
  const n = v => (((v % GROUPS) + GROUPS) % GROUPS);
  if (kind === 'fairy') {
    const pts = lay(Math.max(4.6, gap * 0.42)), r = 0.95 + 0.6 * k;
    wireAlong(pts, 1);
    pts.forEach(({ x, y, i }) => {
      const o = lit[n(first + i * 5)], cy = y + (1.4 + (i % 3) * 0.7) * s;
      dull += dot(x, cy, r * 0.8);
      o.halo += dot(x, cy, r * 3); o.body += dot(x, cy, r); o.glint += dot(x - r * 0.25, cy - r * 0.25, r * 0.42);
    });
  } else if (kind === 'icicles') {
    // Strands of little lights, hanging at uneven lengths. A strand is one colour; its lights take turns.
    const pts = lay(Math.max(5.5, gap * 0.6)), step = 3.2 + 1.8 * k, r = 0.8 + 0.6 * k, LONG = [3, 5, 2, 4, 6, 3, 5, 2, 4];
    wireAlong(pts, 0.6);
    pts.forEach(({ x, y, i }) => {
      const c = n(first + i) % 6, len = up ? 2 : LONG[i % LONG.length];
      threads += `M${f1(x)} ${f1(y)}v${f1((len * step) * s)}`;
      for (let j = 1; j <= len; j++) {
        const cy = y + j * step * s, o = lit[c + (j % 2) * 6];
        dull += dot(x, cy, r * 0.8);
        o.halo += dot(x, cy, r * 2.4); o.body += dot(x, cy, r); o.glint += dot(x - r * 0.25, cy - r * 0.25, r * 0.4);
      }
    });
  } else if (kind === 'stars') {
    const pts = lay(Math.max(11, gap * 1.45)), r = 3 + 3.2 * k;
    wireAlong(pts, 2.4);
    pts.forEach(({ x, y, i }) => {
      const o = lit[n(first + i)], drop = (i % 2 ? 2.2 : 0.7) * r, cy = y + drop * s;
      threads += `M${f1(x)} ${f1(y)}V${f1(cy - r * s * 0.6)}`;
      dull += starPath(x, cy, r * 0.95);
      o.halo += dot(x, cy, r * 1.5); o.body += starPath(x, cy, r); o.glint += starPath(x - r * 0.06, cy - r * 0.06, r * 0.42);
    });
  } else {
    // C9 bulbs hanging (or on the ridge, standing) from a sagging wire.
    const pts = lay(gap);
    wireAlong(pts, 3.2 * k);
    const bulb = (x, y) => `M${f1(x)} ${f1(y + 2 * k * s)}c${f1(-2.6 * k)} ${f1(k * s)} ${f1(-2.8 * k)} ${f1(5.4 * k * s)} 0 ${f1(7 * k * s)}c${f1(2.8 * k)} ${f1(-1.6 * k * s)} ${f1(2.6 * k)} ${f1(-6 * k * s)} 0 ${f1(-7 * k * s)}z`;
    pts.forEach(({ x, y, i }) => {
      const o = lit[n(first + i)];
      sockets += `M${f1(x - 1.4 * k)} ${f1(y - 0.5 * k * s)}h${f1(2.8 * k)}v${f1(2.6 * k * s)}h${f1(-2.8 * k)}z`;
      dull += bulb(x, y);
      o.halo += dot(x, y + 5.5 * k * s, 6.5 * k); o.body += bulb(x, y); o.glint += dot(x - 0.8 * k, y + (up ? -6 : 4.6) * k, 0.8 * k);
    });
  }
  const pale = kind === 'icicles' || kind === 'stars';
  return `<path d="${wire}" fill="none" stroke="${pale ? '#d3dcee' : '#1d3324'}" stroke-width="${f1(kind === 'fairy' ? 0.7 : Math.max(0.7, 1.1 * k))}"/>` +
    (threads ? `<path d="${threads}" stroke="${kind === 'stars' ? '#c9b98a' : '#d3dcee'}" stroke-width=".6"/>` : '') +
    `<path d="${dull}" fill="${pale ? '#8d95ab' : '#4a4f62'}"/>` + (sockets ? `<path d="${sockets}" fill="#1d3324"/>` : '') +
    lit.map(o => (o.body ? `<g class="lamp" fill-opacity="0"><path d="${o.halo}" opacity="${kind === 'stars' ? 0.22 : 0.32}"/><path d="${o.body}"/><path d="${o.glint}" fill="#fff" opacity=".75"/></g>` : '<g class="lamp"/>')).join('');
}

// --- garlands, wreaths and bows ------------------------------------------------------------------------
export const TRIM_KINDS = { garland: 'Garland', wreath: 'Wreath', bow: 'Bow' };
export const TRIM_COLORS = { red: 'Red', gold: 'Gold', plaid: 'Plaid' };
const VELVET = {
  red: { loop: '#c4202e', line: '#8e1620', tail: '#a81a26', knot: '#9a1622', glint: '#ff8a8a', berry: '#c4262e', wberry: '#d0303a', dark: '#8e1620' },
  gold: { loop: '#e2ae38', line: '#93671a', tail: '#c48f26', knot: '#a87618', glint: '#fff6c8', berry: '#efc552', wberry: '#f2cc5c', dark: '#93671a' },
  plaid: { loop: 'url(#decor-plaid)', line: '#4e1018', tail: 'url(#decor-plaid)', knot: '#7e1822', glint: '#ffc0a0', berry: '#c4262e', wberry: '#d0303a', dark: '#6a121c' },
};

// A velvet bow: two loops, a knot and two tails.
export function bowArt(x, y, s = 1, color = 'red') {
  const c = VELVET[color] ?? VELVET.red;
  return `<g class="porch-bow" transform="translate(${f1(x)} ${f1(y)}) scale(${s})">
    <path d="M0 0C-5 -7 -12 -6 -11 -1C-10 3 -4 2 0 0ZM0 0C5 -7 12 -6 11 -1C10 3 4 2 0 0Z" fill="${c.loop}"/>
    <path d="M0 0C-4 -4 -8 -4 -8 -1.5M0 0C4 -4 8 -4 8 -1.5" fill="none" stroke="${c.line}" stroke-width="1.1"/>
    <path d="M-1 1L-5 13L-2.5 11.5L-1 14L1 2ZM1 1L5 12L2.5 10.5L1.5 13L-0.5 2Z" fill="${c.tail}"/>
    <circle r="2.4" fill="${c.knot}"/><circle cx="-.7" cy="-.7" r=".8" fill="${c.glint}" opacity=".8"/>
  </g>`;
}

// Fir rope along a path, with its berries.
const rope = (d, width, berries, color) => `<path d="${d}" fill="none" stroke="#1d4628" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#2f6b3c" stroke-width="${f1(width * 0.5)}" stroke-dasharray="1.5 2.5" stroke-linecap="round"/>
    <path d="${berries}" fill="${VELVET[color].berry}"/>`;

// A garland on a spot: swagged between its ends (`line`), or wound round a post or up and over the door (`wind`).
export function garlandArt(spot, color = 'red') {
  const { width = 5 } = spot;
  let out = '';
  if (spot.line) {
    spot.line.forEach(([x0, y0, x1, y1, sag], n) => {
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + sag * 2;
      let berries = '';
      [0.15, 0.37, 0.59, 0.81].forEach((t, i) => {
        const j = spot.berries ? spot.berries.slice(n * 8 + i * 2, n * 8 + i * 2 + 2) : [i % 2 ? 0.8 : -0.7, i % 3 ? -0.6 : 0.7];
        berries += dot((1 - t) ** 2 * x0 + 2 * t * (1 - t) * mx + t * t * x1 + j[0], (1 - t) ** 2 * y0 + 2 * t * (1 - t) * my + t * t * y1 + j[1], width * 0.28);
      });
      out += rope(`M${f1(x0)} ${f1(y0)}Q${f1(mx)} ${f1(my)} ${f1(x1)} ${f1(y1)}`, width, berries, color);
    });
    if (spot.bow) out += bowArt(...spot.bow, color);
    else spot.line.slice(1).forEach(([x, y]) => { out += bowArt(x, y + 1, 0.8, color); });
    return out;
  }
  // Wound round a post: only the runs across its front show. Round the door: one rope, with bows at its corners.
  const pts = spot.wind;
  let d = '', berries = '';
  pts.forEach(([x, y], i) => { d += `${i === 0 || (spot.post && i % 2 === 0) ? 'M' : 'L'}${f1(x)} ${f1(y)}`; });
  const each = spot.post ? 14 : 15;
  let k = 0;
  for (let i = 1; i < pts.length; i += spot.post ? 2 : 1) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], len = Math.hypot(bx - ax, by - ay);
    for (let q = each / 2; q < len; q += each, k++) berries += dot(ax + (bx - ax) * q / len + (k % 2 ? 1.1 : -1), ay + (by - ay) * q / len + (k % 3 ? -1 : 1), width * 0.28);
  }
  out = rope(d, width, berries, color);
  if (!spot.post) { const [a, b] = [pts[1], pts[2]]; out += bowArt(a[0], a[1], 1.1, color) + bowArt(b[0], b[1], 1.1, color) + bowArt((a[0] + b[0]) / 2, a[1] - 1, 1.3, color); }
  return out;
}

// A wreath of radius r with a bow at the bottom; hung on a `ribbon` that long, if it has one.
export function wreathArt({ x: cx, y: cy, r, ribbon = 0, squeeze = 1 }, color = 'red') {
  const c = VELVET[color] ?? VELVET.red;
  if (squeeze < 1) {      // the side window's, seen edge on
    return `<ellipse cx="${cx}" cy="${cy}" rx="${f1(r * squeeze)}" ry="${r}" fill="none" stroke="#245b30" stroke-width="3.4"/>
      <path d="M${cx} ${cy - r - ribbon}v${ribbon}M${f1(cx - 2.2)} ${cy + 11}l2.2 -2l2.2 2l-1 4l-1.2 -2l-1.2 2z" stroke="${c.line}" stroke-width="1" fill="${c.loop}"/>`;
  }
  let berries = '';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.4;
    berries += dot(cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.max(0.9, r * 0.1));
  }
  const b = r * 0.45;
  return (ribbon ? `<path d="M${cx} ${f1(cy - r - ribbon)}v${f1(ribbon - 3)}" stroke="${c.loop}" stroke-width="1.6"/>` : '') +
    `<circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="none" stroke="#1f4f2b" stroke-width="${f1(r * 0.5)}"/>
    <circle cx="${f1(cx)}" cy="${f1(cy)}" r="${f1(r)}" fill="none" stroke="#3a7a45" stroke-width="${f1(r * 0.22)}" stroke-dasharray="${f1(r * 0.25)} ${f1(r * 0.3)}"/>
    <path d="${berries}" fill="${c.wberry}"/>
    <path d="M${f1(cx)} ${f1(cy + r)}l${f1(-b)} ${f1(-b * 0.55)}v${f1(b * 1.1)}zM${f1(cx)} ${f1(cy + r)}l${f1(b)} ${f1(-b * 0.55)}v${f1(b * 1.1)}z" fill="${c.loop}"/>
    <path d="M${f1(cx - 1)} ${f1(cy + r)}l${f1(-b * 0.5)} ${f1(b * 1.3)}M${f1(cx + 1)} ${f1(cy + r)}l${f1(b * 0.5)} ${f1(b * 1.3)}" stroke="${color === 'plaid' ? c.dark : c.tail}" stroke-width="${f1(Math.max(1, r * 0.14))}" stroke-linecap="round"/>
    <circle cx="${f1(cx)}" cy="${f1(cy + r)}" r="${f1(Math.max(1, r * 0.13))}" fill="${c.dark}"/>`;
}

// What hangs on a trim spot: 'kind:color'.
export function trimArt(spot, value) {
  const [kind, color] = value.split(':');
  if (kind === 'garland') return garlandArt(spot, color);
  if (kind === 'wreath') return wreathArt(spot, color);
  const up = spot.ribbon ? `<path d="M${spot.x} ${f1(spot.y - spot.r - spot.ribbon)}V${spot.y}" stroke="${VELVET[color].dark}" stroke-width="1.6"/>` : '';
  if (spot.squeeze) return `${up}<g transform="translate(${spot.x} ${spot.y}) scale(${spot.squeeze} 1)">${bowArt(0, 0, 1, color)}</g>`;
  return up + bowArt(spot.x, spot.y - (spot.r ? spot.r * 0.4 : 0), spot.k ?? 1, color);
}
export const trimKinds = spot => (spot.line || spot.wind ? ['garland'] : spot.r ? ['wreath', 'bow'] : ['bow']);

// --- the inflatables -----------------------------------------------------------------------------------------
// Big nylon balloons: round, shaded parts with seams, sitting on the snow,
// held by guy lines and blown up by a fan. w and h are their size; `puddle` is
// what they look like unplugged; `lit` where the lamp inside them sits [x, y, r].
const part = (d, color, more = '') => `<path d="${d}" ${fill(color)} ${more}/>`;
const seam = (d, dark = '#000') => `<path d="${d}" fill="none" stroke="${dark}" stroke-width=".8" opacity=".32"/><path d="${d}" fill="none" stroke="#fff" stroke-width=".7" stroke-dasharray="1.6 2.6" opacity=".34" transform="translate(-.9 -.3)"/>`;
const shine = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>`;
const oval = (cx, cy, rx, ry, color, turn = 0) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${fill(color)}${turn ? ` transform="rotate(${turn} ${cx} ${cy})"` : ''}/>`;
const eye = (x, y, r = 2.6) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f1(r * 1.2)}" fill="#1a1c24"/><circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.45)}" r="${f1(r * 0.36)}" fill="#fff"/>`;
// A Santa hat on a head whose top is at (0, 0), the brim w wide, its point flopping over to the right.
const santaHat = (w, h) => part(`M${-w * 0.42} -2C${-w * 0.36} ${-h * 0.62} ${-w * 0.06} ${-h * 1.02} ${w * 0.2} ${-h * 0.96}C${w * 0.46} ${-h * 0.9} ${w * 0.62} ${-h * 0.6} ${w * 0.66} ${-h * 0.36}C${w * 0.5} ${-h * 0.56} ${w * 0.4} ${-h * 0.5} ${w * 0.42} -2Z`, 'red') +
  seam(`M${-w * 0.02} -3C${-w * 0.02} ${-h * 0.4} ${w * 0.06} ${-h * 0.7} ${w * 0.24} ${-h * 0.88}`, '#5a0812') +
  oval(f1(w * 0.66), f1(-h * 0.28), f1(w * 0.13), f1(w * 0.13), 'white') +
  part(`M${-w * 0.48} -4C${-w * 0.56} -10 ${-w * 0.4} -${h * 0.2} 0 -${h * 0.2}C${w * 0.4} -${h * 0.2} ${w * 0.56} -10 ${w * 0.48} -4C${w * 0.52} 4 ${w * 0.3} 3 0 3C${-w * 0.3} 3 ${-w * 0.52} 4 ${-w * 0.48} -4Z`, 'white') +
  seam(`M${-w * 0.24} -${h * 0.19}q-3 ${h * 0.1} 0 ${h * 0.22}M0 -${h * 0.2}v${h * 0.23}M${w * 0.24} -${h * 0.19}q3 ${h * 0.1} 0 ${h * 0.22}`, '#5a6a90');
const pudding = (w, colors) => {      // a heap of collapsed nylon, w wide
  const [a, b, c = a] = colors, h = w * 0.17;
  return `<path d="M${-w / 2} 0C${-w * 0.52} ${-h * 0.7} ${-w * 0.36} ${-h * 0.55} ${-w * 0.27} ${-h * 0.8}C${-w * 0.16} ${-h * 1.25} ${-w * 0.05} ${-h * 0.75} ${w * 0.05} ${-h}C${w * 0.18} ${-h * 1.3} ${w * 0.24} ${-h * 0.6} ${w * 0.36} ${-h * 0.62}C${w * 0.5} ${-h * 0.6} ${w * 0.53} ${-h * 0.1} ${w / 2} 0C${w * 0.3} ${h * 0.24} ${-w * 0.3} ${h * 0.24} ${-w / 2} 0Z" ${fill(a)}/>
    <path d="M${-w * 0.3} ${-h * 0.74}C${-w * 0.2} ${-h * 1.1} ${-w * 0.08} ${-h * 0.7} ${-w * 0.03} ${-h * 0.4}C${-w * 0.12} ${-h * 0.15} ${-w * 0.3} ${-h * 0.2} ${-w * 0.3} ${-h * 0.74}Z" ${fill(b)}/>
    <path d="M${w * 0.12} ${-h * 0.98}C${w * 0.24} ${-h * 1.05} ${w * 0.28} ${-h * 0.4} ${w * 0.22} ${-h * 0.18}C${w * 0.1} ${-h * 0.1} ${w * 0.04} ${-h * 0.6} ${w * 0.12} ${-h * 0.98}Z" ${fill(c)}/>
    <path d="M${-w * 0.42} ${-h * 0.2}q${w * 0.1} ${-h * 0.3} ${w * 0.17} ${h * 0.12}M${-w * 0.02} ${-h * 0.12}q${w * 0.05} ${-h * 0.5} ${w * 0.03} ${-h * 0.72}M${w * 0.28} ${-h * 0.12}q${w * 0.07} ${-h * 0.34} ${w * 0.15} ${-h * 0.2}" fill="none" stroke="#10131f" stroke-width="1.1" stroke-linecap="round" opacity=".35"/>
    <path d="M${-w * 0.4} ${-h * 0.42}q${w * 0.05} ${-h * 0.18} ${w * 0.1} ${-h * 0.14}M${w * 0.3} ${-h * 0.46}q${w * 0.05} ${-h * 0.08} ${w * 0.1} ${h * 0.04}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".5"/>`;
};

export const INFLATABLES = {
  santa: {
    name: 'Santa', w: 100, h: 142, lit: [0, -52, 34], puddle: ['red', 'white', 'black'],
    art: () => part('M-33 0C-40 -1 -40 -13 -30 -17C-20 -20 -6 -16 -5 -8C-4 -1 -8 1 -14 1ZM33 0C40 -1 40 -13 30 -17C20 -20 6 -16 5 -8C4 -1 8 1 14 1Z', 'black') + shine('M-31 -11q5 -4 11 -3') +
      // The arm that hangs, the body, and the arm that waves.
      part('M31 -78C44 -78 52 -64 50 -50C49 -42 40 -40 36 -46C30 -54 24 -68 31 -78Z', 'red') + oval(45, -42, 9, 8, 'green') + oval(43.5, -49, 9, 4.4, 'white', -16) +
      part('M-38 -26C-46 -62 -32 -92 0 -92C32 -92 46 -62 38 -26C36 -14 20 -11 0 -11C-20 -11 -36 -14 -38 -26Z', 'red') +
      seam('M-21 -86C-32 -64 -32 -36 -25 -13M21 -86C32 -64 32 -36 25 -13', '#5a0812') +
      part('M-39 -27C-41 -16 -24 -9 0 -9C24 -9 41 -16 39 -27C28 -19 14 -18 0 -18C-14 -18 -28 -19 -39 -27Z', 'white') +
      part('M-5 -90C-6 -66 -6 -40 -5 -18H5C6 -40 6 -66 5 -90Z', 'white') +
      part('M-42 -53C-28 -43 28 -43 42 -53L41.6 -41C28 -31 -28 -31 -41.6 -41Z', 'black') +
      `<rect x="-9" y="-48.5" width="18" height="14.5" rx="3" ${fill('gold')}/><rect x="-5" y="-45" width="10" height="7.6" rx="1.4" fill="#262a35"/>` +
      shine('M-32 -66q1 -10 7 -15') +
      // Head, beard and hat.
      oval(0, -100, 22, 21, 'skin') + `<circle cx="-11" cy="-97" r="4.4" fill="#ef7d6c" opacity=".55"/><circle cx="11" cy="-97" r="4.4" fill="#ef7d6c" opacity=".55"/>` +
      part('M-22 -101C-29 -96 -28 -84 -20 -82C-20 -73 -9 -70 -4 -74C-2 -70 2 -70 4 -74C9 -70 20 -73 20 -82C28 -84 29 -96 22 -101C16 -92 8 -91 0 -92C-8 -91 -16 -92 -22 -101Z', 'white') +
      seam('M-12 -90q-3 8 1 14M0 -90v15M12 -90q3 8 -1 14', '#5a6a90') +
      part('M0 -95C-5 -99 -14 -97 -16 -90C-10 -89 -4 -89 0 -92C4 -89 10 -89 16 -90C14 -97 5 -99 0 -95Z', 'white') +
      `<path d="M-4 -87q4 4 8 0" fill="#a02a30"/>` + oval(0, -97, 4.6, 4, 'skin') + eye(-7.6, -103) + eye(7.6, -103) +
      `<path d="M-11.4 -109q3.6 -3 7 -1M11.4 -109q-3.6 -3 -7 -1" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>` +
      `<g transform="translate(0 -111)">${santaHat(46, 31)}</g>` +
      part('M-31 -80C-43 -82 -54 -94 -56 -108C-56 -116 -47 -117 -43 -110C-38 -102 -28 -92 -25 -84C-24 -79 -27 -78 -31 -80Z', 'red') + oval(-52, -110, 10, 4.6, 'white', 24) +
      part('M-61 -114C-66 -122 -62 -131 -55 -130C-49 -132 -44 -124 -46 -116C-48 -110 -57 -109 -61 -114Z', 'green') + part('M-48 -121C-43 -127 -39 -122 -42 -118C-44 -115 -48 -115 -48 -121Z', 'green'),
  },
  snowman: {
    name: 'Snowman', w: 100, h: 136, lit: [0, -40, 32], puddle: ['white', 'red', 'black'],
    art: () => part('M-28 -70C-44 -70 -54 -80 -56 -88C-56 -94 -50 -94 -46 -90C-40 -84 -32 -80 -25 -78ZM28 -70C44 -72 52 -62 56 -54C58 -48 52 -46 48 -50C42 -56 34 -60 25 -62Z', 'brown') +
      oval(-55, -92, 8, 8.6, 'red', -20) + oval(-49, -96, 3.4, 4.4, 'red', 40) + oval(55, -48, 8, 8.6, 'red', 20) +
      oval(0, -30, 38, 31, 'white') + seam('M-16 -58C-25 -40 -25 -18 -15 -2M16 -58C25 -40 25 -18 15 -2', '#50628c') + shine('M-29 -38q2 -9 9 -14') +
      oval(0, -73, 28, 24, 'white') + seam('M-10 -95C-16 -82 -16 -66 -10 -51M10 -95C16 -82 16 -66 10 -51', '#50628c') +
      [-80, -68, -56].map(y => `<circle cx="0" cy="${y + 4}" r="3.3" ${fill('black')}/>`).join('') +
      oval(0, -107, 21, 19, 'white') + shine('M-15 -112q1 -5 5 -8') +
      part('M-20 -96C-23 -92 -22 -87 -17 -86C-6 -82 6 -82 17 -86C22 -87 23 -92 20 -96C8 -90 -8 -90 -20 -96Z', 'red') +
      part('M9 -88C16 -89 20 -84 20 -76L21 -62L10 -61L10 -74C10 -80 6 -84 9 -88Z', 'red') + `<path d="M12.4 -61v5M15.6 -61v5M18.8 -61v5" stroke="#b81f2c" stroke-width="1.6"/><path d="M10 -71l10.6 -1M10 -66.5l10.8 -1" stroke="#fff" stroke-width="1.4" opacity=".8"/>` +
      eye(-7.5, -111, 2.8) + eye(7.5, -111, 2.8) + part('M-2 -107C0 -110 5 -108 19 -101C8 -101 0 -101 -2 -104Z', 'orange') +
      `<path d="M-9 -99.6h.01M-4.8 -97.8h.01M0 -97.2h.01M4.8 -97.8h.01M9 -99.6h.01" stroke="#1a1c24" stroke-width="2.6" stroke-linecap="round"/>` +
      part('M-15 -124C-15 -136 -14 -146 -13 -150C-6 -153 6 -153 13 -150C14 -146 15 -136 15 -124Z', 'black') + part('M-15 -131C-6 -128 6 -128 15 -131L15 -123H-15Z', 'red') +
      part('M-25 -123C-25 -128 -14 -127 0 -127C14 -127 25 -128 25 -123C25 -118 12 -118 0 -118C-12 -118 -25 -118 -25 -123Z', 'black') + shine('M-10 -146v9'),
  },
  reindeer: {
    name: 'Reindeer', w: 92, h: 140, lit: [0, -42, 30], puddle: ['brown', 'cream', 'green'],
    art: () => part('M-30 0C-36 -2 -34 -12 -26 -13C-18 -14 -10 -10 -10 -4C-10 1 -14 1 -18 1ZM30 0C36 -2 34 -12 26 -13C18 -14 10 -10 10 -4C10 1 14 1 18 1Z', 'black') +
      part('M-30 -26C-36 -58 -28 -80 0 -80C28 -80 36 -58 30 -26C28 -10 20 -6 0 -6C-20 -6 -28 -10 -30 -26Z', 'brown') + seam('M-17 -76C-26 -56 -26 -30 -20 -9M17 -76C26 -56 26 -30 20 -9', '#2e1806') +
      part('M-15 -28C-18 -48 -12 -62 0 -62C12 -62 18 -48 15 -28C14 -12 8 -8 0 -8C-8 -8 -14 -12 -15 -28Z', 'cream') + shine('M-26 -50q0 -9 4 -15') +
      part('M-27 -66C-36 -60 -40 -46 -37 -36C-35 -30 -27 -31 -26 -38C-25 -48 -22 -56 -20 -62Z', 'brown') + part('M27 -66C36 -60 40 -46 37 -36C35 -30 27 -31 26 -38C25 -48 22 -56 20 -62Z', 'brown') +
      oval(-32.4, -34, 6.4, 5, 'black') + oval(32.4, -34, 6.4, 5, 'black') +
      // Antlers: fat tubes, branching.
      `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M-10 -116C-14 -128 -24 -130 -28 -141M-19 -129C-26 -127 -32 -128 -36 -133M10 -116C14 -128 24 -130 28 -141M19 -129C26 -127 32 -128 36 -133" stroke="#8f6733" stroke-width="7.4"/><path d="M-10.6 -116C-14.6 -128 -24.6 -130 -28.6 -141M-19.6 -129.4C-26 -127.6 -32 -128.6 -36 -133.6M9.4 -116C13.4 -128 23.4 -130 27.4 -141M18.4 -129.4C25 -127.6 31 -128.6 35 -133.6" stroke="#e3bd84" stroke-width="4.4"/></g>` +
      part('M-19 -108C-30 -118 -40 -114 -42 -109C-36 -102 -26 -99 -18 -101Z', 'brown') + part('M19 -108C30 -118 40 -114 42 -109C36 -102 26 -99 18 -101Z', 'brown') + `<path d="M-23 -106q-8 -4 -14 -3q5 4 13 5zM23 -106q8 -4 14 -3q-5 4 -13 5z" fill="#e8b48c" opacity=".8"/>` +
      part('M-22 -100C-24 -116 -12 -122 0 -122C12 -122 24 -116 22 -100C21 -84 14 -76 0 -76C-14 -76 -21 -84 -22 -100Z', 'brown') + seam('M0 -121v14', '#2e1806') + shine('M-15 -108q1 -5 5 -7') +
      part('M-18 -88C-18 -97 -10 -100 0 -100C10 -100 18 -97 18 -88C18 -79 10 -75 0 -75C-10 -75 -18 -79 -18 -88Z', 'cream') +
      eye(-8, -106, 3) + eye(8, -106, 3) + `<path d="M-12.4 -113q4 -3 7 -1M12.4 -113q-4 -3 -7 -1" stroke="#52300f" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M-6 -83q6 5 12 0" stroke="#8a5a34" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
      `<circle cx="0" cy="-94" r="15" fill="url(#w-gas)" opacity=".8"/>` + oval(0, -94, 7.6, 6.6, 'red') + '<ellipse cx="-2.4" cy="-96.4" rx="2" ry="1.4" fill="#fff" opacity=".8"/>' +
      part('M-22 -74C-24 -68 -22 -64 -16 -62C-6 -59 6 -59 16 -62C22 -64 24 -68 22 -74C12 -68 -12 -68 -22 -74Z', 'green') +
      [-12, 0, 12].map(x => `<circle cx="${x}" cy="${x ? -61 : -59.6}" r="4" ${fill('gold')}/><path d="M${x} ${x ? -60.4 : -59}v2.8" stroke="#7a5210" stroke-width="1"/>`).join(''),
  },
  penguin: {
    name: 'Penguin', w: 78, h: 112, lit: [0, -40, 27], puddle: ['black', 'white', 'red'],
    art: () => part('M-26 0C-32 -3 -28 -11 -18 -11C-8 -11 -4 -6 -5 -2C-6 1 -20 2 -26 0ZM26 0C32 -3 28 -11 18 -11C8 -11 4 -6 5 -2C6 1 20 2 26 0Z', 'orange') +
      part('M-28 -58C-38 -52 -44 -38 -42 -26C-41 -20 -34 -20 -32 -26C-29 -36 -24 -44 -22 -50Z', 'black') + part('M28 -58C38 -52 44 -38 42 -26C41 -20 34 -20 32 -26C29 -36 24 -44 22 -50Z', 'black') +
      part('M-32 -36C-34 -66 -24 -92 0 -92C24 -92 34 -66 32 -36C30 -14 20 -7 0 -7C-20 -7 -30 -14 -32 -36Z', 'black') + shine('M-25 -56q2 -12 7 -19') +
      part('M-22 -34C-24 -52 -17 -60 -13 -64C-20 -72 -15 -83 -7 -82C-3 -82 -1 -79 0 -77C1 -79 3 -82 7 -82C15 -83 20 -72 13 -64C17 -60 24 -52 22 -34C20 -16 12 -9 0 -9C-12 -9 -20 -16 -22 -34Z', 'white') + seam('M0 -60v50', '#50628c') +
      eye(-7, -74, 2.7) + eye(7, -74, 2.7) + part('M-7 -70C-4 -73 4 -73 7 -70C5 -65 2 -62 0 -62C-2 -62 -5 -65 -7 -70Z', 'orange') + '<path d="M-6 -69q6 2.4 12 0" stroke="#8a3e06" stroke-width=".9" fill="none"/>' +
      `<circle cx="-13" cy="-67" r="3" fill="#ef8d84" opacity=".5"/><circle cx="13" cy="-67" r="3" fill="#ef8d84" opacity=".5"/>` +
      part('M-24 -62C-27 -57 -25 -52 -19 -51C-7 -48 7 -48 19 -51C25 -52 27 -57 24 -62C12 -56 -12 -56 -24 -62Z', 'blue') + part('M-17 -54C-11 -55 -7 -51 -8 -44L-10 -30L-20 -31L-18 -44Z', 'blue') +
      `<path d="M-18.6 -40l10 1M-19.4 -35.6l10 1" stroke="#fff" stroke-width="1.6" opacity=".85"/><path d="M-18.8 -31v4.6M-15.4 -30.6v4.6M-12 -30.2v4.6" stroke="#2f6fb4" stroke-width="1.6"/>` +
      part('M-20 -84C-21 -99 -12 -107 0 -107C12 -107 21 -99 20 -84Z', 'red') + seam('M-9 -104q-4 9 -4 18M9 -104q4 9 4 18', '#5a0812') + oval(0, -109, 6, 6, 'white') +
      part('M-23 -85C-24 -91 -12 -92 0 -92C12 -92 24 -91 23 -85C23 -80 12 -79 0 -79C-12 -79 -23 -80 -23 -85Z', 'white') + seam('M-12 -91.4q-1.6 6 0 12M0 -92v13M12 -91.4q1.6 6 0 12', '#50628c'),
  },
  bear: {
    name: 'Polar bear', w: 98, h: 114, lit: [0, -36, 30], puddle: ['white', 'red', 'blue'],
    art: () => oval(-27, -10, 15, 11, 'white', -10) + oval(27, -10, 15, 11, 'white', 10) +
      part('M-36 -30C-40 -58 -28 -74 0 -74C28 -74 40 -58 36 -30C34 -10 24 -4 0 -4C-24 -4 -34 -10 -36 -30Z', 'white') + seam('M-18 -70C-28 -50 -28 -24 -20 -6M18 -70C28 -50 28 -24 20 -6', '#50628c') + shine('M-31 -42q1 -10 6 -17') +
      oval(-30, -8, 10.4, 8.6, 'ice', -8) + oval(30, -8, 10.4, 8.6, 'ice', 8) + '<path d="M-34 -9h.01M-29.6 -11.6h.01M-25.4 -9h.01M34 -9h.01M29.6 -11.6h.01M25.4 -9h.01" stroke="#7d92b8" stroke-width="2.8" stroke-linecap="round"/>' +
      // The present in its paws.
      `<rect x="-16" y="-40" width="32" height="27" rx="4" ${fill('red')}/><path d="M0 -40v27M-16 -27h32" stroke="#f0bf3c" stroke-width="5"/><path d="M0 -40C-6 -51 -15 -48 -13 -43C-11 -39 -4 -39 0 -40C4 -39 11 -39 13 -43C15 -48 6 -51 0 -40Z" ${fill('gold')}/>` +
      part('M-34 -58C-46 -50 -46 -34 -36 -27C-28 -23 -16 -24 -15 -30C-15 -35 -22 -36 -26 -38C-30 -43 -28 -50 -24 -56Z', 'white') + part('M34 -58C46 -50 46 -34 36 -27C28 -23 16 -24 15 -30C15 -35 22 -36 26 -38C30 -43 28 -50 24 -56Z', 'white') +
      oval(-19, -105, 9, 8.6, 'white') + oval(19, -105, 9, 8.6, 'white') + `<circle cx="-19" cy="-104" r="4.4" fill="#f0b9bd"/><circle cx="19" cy="-104" r="4.4" fill="#f0b9bd"/>` +
      oval(0, -88, 28, 23, 'white') + seam('M0 -110v12', '#50628c') + shine('M-20 -94q2 -7 7 -10') + oval(0, -80, 13, 10, 'white') + '<ellipse cx="0" cy="-85" rx="5" ry="3.6" fill="#1a1c24"/><ellipse cx="-1.6" cy="-86.2" rx="1.6" ry=".9" fill="#8f98ac"/><path d="M0 -81.6v3.4M-5 -77q5 4 10 0" stroke="#3a4258" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
      eye(-11, -91, 2.8) + eye(11, -91, 2.8) +
      part('M-25 -70C-28 -64 -26 -59 -20 -58C-7 -54 7 -54 20 -58C26 -59 28 -64 25 -70C12 -63 -12 -63 -25 -70Z', 'green') + '<path d="M-20 -66.6l-2 7.4M-10 -63.4l-1 7.4M0 -62.6v7.4M10 -63.4l1 7.4M20 -66.6l2 7.4" stroke="#fff" stroke-width="2.2" opacity=".85"/>',
  },
  ginger: {
    name: 'Gingerbread man', short: 'Gingerbread', w: 96, h: 122, lit: [0, -52, 30], puddle: ['ginger', 'white', 'red'],
    art: () => part('M-6 -40C-10 -28 -10 -14 -12 -6C-14 1 -32 2 -36 -4C-40 -12 -32 -30 -28 -44C-27 -52 -27 -56 -30 -58C-36 -58 -44 -54 -48 -58C-54 -66 -48 -78 -40 -78C-32 -78 -26 -78 -20 -80H20C26 -78 32 -78 40 -78C48 -78 54 -66 48 -58C44 -54 36 -58 30 -58C27 -56 27 -52 28 -44C32 -30 40 -12 36 -4C32 2 14 1 12 -6C10 -14 10 -28 6 -40Z', 'ginger') +
      seam('M-18 -78C-22 -64 -21 -48 -16 -38M18 -78C22 -64 21 -48 16 -38', '#3e1e08') + shine('M-26 -50q-1 -8 0 -14') +
      '<g fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M-36 -14q3 -5 6 0t6 0t6 0t5 -1M36 -14q-3 -5 -6 0t-6 0t-6 0t-5 -1"/><path d="M-41 -75q5 3 0 6t0 6t-1 5M41 -75q-5 3 0 6t0 6t1 5"/></g>' +
      oval(0, -97, 26, 23, 'ginger') + shine('M-18 -102q1 -7 6 -10') +
      '<path d="M-20 -108C-14 -118 14 -118 20 -108" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray=".1 6.4" stroke-linecap="round"/>' +
      eye(-9, -101, 3.4) + eye(9, -101, 3.4) + '<path d="M-12 -91C-7 -83 7 -83 12 -91" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="-15.6" cy="-92" r="3.6" fill="#f08a78" opacity=".7"/><circle cx="15.6" cy="-92" r="3.6" fill="#f08a78" opacity=".7"/>' +
      part('M0 -72C-6 -80 -16 -79 -15 -72C-15 -65 -6 -65 0 -70C6 -65 15 -65 15 -72C16 -79 6 -80 0 -72Z', 'red') + `<circle cx="0" cy="-71.6" r="3.4" ${fill('red')}/>` +
      `<circle cx="0" cy="-58" r="4.4" ${fill('green')}/><circle cx="0" cy="-45.4" r="4.4" ${fill('red')}/>`,
  },
  globe: {
    name: 'Snow globe', w: 104, h: 128, lit: [0, -72, 40], puddle: ['red', 'ice', 'gold'],
    art: () => {
      const r = makeRng(8);
      let flakes = '';
      for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 38; flakes += dot(Math.cos(a) * d, -78 + Math.sin(a) * d, 0.8 + r() * 1.1); }
      return part('M-44 0C-50 -4 -46 -16 -42 -24C-38 -34 38 -34 42 -24C46 -16 50 -4 44 0C30 4 -30 4 -44 0Z', 'red') + seam('M-24 -30C-28 -20 -29 -8 -27 1M24 -30C28 -20 29 -8 27 1', '#5a0812') +
        part('M-41 -27C-41 -35 41 -35 41 -27C41 -20 -41 -20 -41 -27Z', 'gold') + part('M-47 -4C-47 -10 47 -10 47 -4C47 3 -47 3 -47 -4Z', 'gold') + '<path d="M-22 -14l4 -4l4 4l-4 4zM-4 -13l4 -4l4 4l-4 4zM14 -14l4 -4l4 4l-4 4z" fill="#ffe59a"/>' +
        // Inside the dome: night, a tree, a cottage and the snow.
        '<circle cx="0" cy="-76" r="46" fill="url(#decor-night)"/><path d="M-38 -50C-26 -60 -12 -56 0 -54C14 -58 28 -58 38 -50C28 -34 -28 -34 -38 -50Z" fill="#f4f8ff"/><path d="M-38 -50C-26 -60 -12 -56 0 -54C14 -58 28 -58 38 -50" fill="none" stroke="#c4d4f0" stroke-width="1"/>' +
        '<path d="M9 -56v-17l12 -10l12 10v17z" fill="#8a4a2a"/><path d="M6 -72l15 -14l15 14l-3 2l-12 -11l-12 11z" fill="#fff"/><path d="M18 -56v-9h6v9z" fill="#5a2a14"/><rect x="11.4" y="-70" width="5" height="5" fill="#ffdf8a"/><rect x="25.6" y="-70" width="5" height="5" fill="#ffdf8a"/>' +
        '<path d="M-17 -108L-7 -91H-11L-2 -76H-8L3 -58H-37L-26 -76H-32L-23 -91H-27Z" fill="#2c7a46"/><path d="M-17 -108L-7 -91H-11L-2 -76H-8L3 -58H-17Z" fill="#1d5a32"/><path d="M-26 -90q9 5 18 0M-31 -75q14 7 27 0" stroke="#f4f8ff" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="-21" cy="-82" r="1.8" fill="#ff5a5a"/><circle cx="-12" cy="-68" r="1.8" fill="#ffd43b"/><circle cx="-26" cy="-66" r="1.8" fill="#6fc3ff"/><path d="M-17 -114l1.8 4l4.2 .4l-3.2 2.8l1 4.2l-3.8 -2.2l-3.8 2.2l1 -4.2l-3.2 -2.8l4.2 -.4z" fill="#ffd54a"/>' +
        `<path class="globe-snow" d="${flakes}" fill="#fff"/>` +
        '<circle cx="0" cy="-76" r="46" fill="url(#decor-glass)"/><circle cx="0" cy="-76" r="46" fill="none" stroke="#dcecff" stroke-width="1.4" opacity=".8"/><path d="M-34 -98C-30 -108 -22 -114 -13 -116" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/><path d="M-39 -86q.4 -3 1.4 -6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".6"/><path d="M32 -46q6 -7 8 -16" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".4"/>';
    },
  },
  train: {
    name: 'Toy train', w: 188, h: 92, lit: [-34, -40, 30], puddle: ['green', 'red', 'gold'],
    art: () => {
      const wheel = (x, r, hub = 'gold') => `<circle cx="${x}" cy="${-r}" r="${r}" ${fill('red')}/><circle cx="${x}" cy="${-r}" r="${f1(r * 0.62)}" fill="none" stroke="#fff" stroke-width="2" opacity=".85"/><circle cx="${x}" cy="${-r}" r="${f1(r * 0.3)}" ${fill(hub)}/>`;
      return '<path d="M8 -20h20" stroke="#3a4256" stroke-width="5" stroke-linecap="round"/>' +
        // The wagon, heaped with presents.
        `<rect x="34" y="-68" width="26" height="24" rx="4" ${fill('blue')}/><path d="M47 -68v24M34 -57h26" stroke="#fff" stroke-width="3.6"/><path d="M47 -68c-4 -8 -11 -6 -9 -2q3 3 9 2c4 -8 11 -6 9 -2q-3 3 -9 2" fill="#fff"/>` +
        `<rect x="58" y="-61" width="24" height="20" rx="4" ${fill('gold')}/><path d="M70 -61v20" stroke="#c4202e" stroke-width="4"/><path d="M70 -61c-4 -7 -10 -5 -8 -2q3 3 8 2c4 -7 10 -5 8 -2q-3 3 -8 2" fill="#c4202e"/>` +
        part('M24 -46C24 -50 28 -50 30 -50H84C88 -50 92 -50 92 -46L88 -20C87 -15 84 -14 80 -14H36C32 -14 29 -15 28 -20Z', 'red') + seam('M44 -49l2 34M58 -49v34M72 -49l-2 34', '#5a0812') + '<path d="M26 -43h64" stroke="#f0bf3c" stroke-width="3.4"/>' + wheel(42, 11) + wheel(74, 11) +
        // The engine: cab, boiler, chimney, dome and cowcatcher.
        part('M-94 0L-78 -18H-64L-66 0Z', 'steel') + '<path d="M-88 -3l12 -13M-81 -2l8 -14M-74 -1l4 -15" stroke="#2c3448" stroke-width="1.4"/>' +
        part('M-20 -70H10C13 -70 14 -68 14 -65V-18C14 -14 12 -13 8 -13H-20Z', 'green') + `<rect x="-13" y="-62" width="19" height="19" rx="4" fill="#ffe3a0"/><circle cx="-3.4" cy="-48" r="7" ${fill('brown')}/><circle cx="-9" cy="-54" r="2.6" ${fill('brown')}/><circle cx="2" cy="-54" r="2.6" ${fill('brown')}/><circle cx="-5.6" cy="-49.4" r="1" fill="#1a1c24"/><circle cx="-1.2" cy="-49.4" r="1" fill="#1a1c24"/><ellipse cx="-3.4" cy="-46.4" rx="1.7" ry="1.2" fill="#1a1c24"/><rect x="-13" y="-62" width="19" height="19" rx="4" fill="none" stroke="#f0bf3c" stroke-width="2.4"/>` +
        part('M-26 -76C-26 -82 18 -82 20 -76C20 -70 -26 -70 -26 -76Z', 'red') +
        part('M-74 -52C-74 -58 -70 -59 -66 -59H-18V-18H-66C-72 -18 -75 -20 -75 -26Z', 'green') + shine('M-66 -51h38') + '<path d="M-54 -59v41M-34 -59v41" stroke="#f0bf3c" stroke-width="3.4"/>' +
        oval(-75, -39, 6, 19, 'black') + `<circle cx="-79" cy="-40" r="14" fill="url(#w-lamp)" opacity=".9"/>` + oval(-78, -40, 4, 6.6, 'gold') +
        part('M-66 -58L-69 -78H-49L-52 -58Z', 'black') + part('M-73 -79C-73 -86 -45 -86 -45 -79C-45 -73 -73 -73 -73 -79Z', 'red') + part('M-42 -58C-42 -70 -28 -70 -28 -58Z', 'gold') +
        part('M-78 -20H16V-11H-78Z', 'black') + wheel(-62, 11) + wheel(-37, 11) + wheel(-5, 15) + '<path d="M-62 -11L-37 -11L-5 -13" stroke="#dfe6f2" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>';
    },
  },
  dino: {
    name: 'Dinosaur in a Santa hat', short: 'Dinosaur', w: 146, h: 142, lit: [8, -50, 30], puddle: ['lime', 'cream', 'red'],
    art: () =>
      // The far leg and arm, the tail and body, then the near ones and the head.
      part('M26 -30C36 -30 40 -18 38 -8C38 0 28 1 20 0C14 -1 14 -7 20 -8C24 -14 20 -24 26 -30Z', 'lime') +
      part('M14 -24C34 -18 54 -14 72 -26C78 -31 74 -38 68 -36C52 -32 46 -46 40 -58C34 -72 22 -84 4 -86C-14 -88 -22 -74 -22 -58C-23 -36 -12 -18 14 -24Z', 'lime') +
      '<path d="M6 -87l5 -10l5 13zM20 -81l8 -8l2 13zM31 -70l10 -6l-1 13zM40 -57l11 -4l-3 13zM50 -44l10 -2l-4 10z" fill="#f28a24"/><path d="M6 -87l5 -10l1 12zM20 -81l8 -8l-2 11zM31 -70l10 -6l-4 10zM40 -57l11 -4l-5 10z" fill="#ffc27a"/>' +
      part('M-21 -56C-22 -36 -14 -22 6 -22C-2 -32 -4 -48 -2 -62C-6 -72 -18 -72 -21 -56Z', 'cream') + '<path d="M-21 -52q9 3 18 0M-20 -44q9 3 18 0M-17 -36q8 3 16 0M-12 -29q6 2.6 13 0" stroke="#a97f4c" stroke-width="1.3" fill="none" opacity=".7"/>' +
      seam('M8 -84C18 -66 20 -42 14 -24', '#1c400a') + shine('M22 -70q8 7 12 17') +
      part('M4 -36C18 -40 26 -28 22 -16C20 -10 14 -8 8 -8C12 -2 4 1 -8 0C-16 0 -18 -7 -12 -9C-6 -11 -4 -14 -6 -20C-8 -28 -4 -34 4 -36Z', 'lime') + '<path d="M-14 -3h.01M-9 -2h.01M-4 -2h.01" stroke="#fff4dc" stroke-width="4" stroke-linecap="round"/>' +
      // Head, jaws and teeth.
      part('M-18 -84C-26 -80 -44 -78 -58 -82C-64 -84 -62 -91 -56 -92C-42 -94 -28 -94 -16 -96Z', 'lime') + '<path d="M-56 -90C-40 -92 -28 -92 -18 -94C-20 -88 -28 -86 -36 -86C-46 -85 -54 -86 -56 -90Z" fill="#8e2a34"/><path d="M-52 -88l2.4 -4.6l2.4 4.2zM-44 -87l2.4 -5l2.4 4.6zM-36 -87l2.4 -5l2.4 4.4z" fill="#fff"/>' +
      part('M12 -84C18 -104 12 -126 -12 -128C-26 -129 -34 -122 -44 -118C-60 -114 -68 -108 -66 -100C-65 -93 -56 -94 -46 -94C-34 -94 -24 -96 -20 -90C-16 -82 4 -76 12 -84Z', 'lime') +
      '<path d="M-60 -96l3 6l3 -5.6zM-51 -95l3 6l3 -5.6zM-42 -95l3 6l3 -5.6zM-33 -95.4l3 5.6l3 -5z" fill="#fff"/><ellipse cx="-58" cy="-105" rx="2" ry="1.5" fill="#2f6414"/>' + shine('M-34 -114q10 -8 20 -8') +
      `<ellipse cx="-20" cy="-111" rx="6.4" ry="7" fill="#fff"/>${eye(-22, -110.4, 3.6)}<path d="M-28 -119q7 -4 13 0" stroke="#2f6414" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="-10" cy="-98" r="4.6" fill="#f28a74" opacity=".45"/>` +
      // A present in its tiny hands.
      `<rect x="-42" y="-66" width="19" height="17" rx="3" ${fill('red')}/><path d="M-32.5 -66v17M-42 -58h19" stroke="#fff" stroke-width="3"/><path d="M-32.5 -66c-3 -7 -9 -5 -8 -2q3 3 8 2c3 -7 9 -5 8 -2q-3 3 -8 2" fill="#fff"/>` +
      part('M-12 -72C-18 -74 -24 -68 -26 -62C-30 -61 -31 -56 -27 -55C-20 -54 -10 -58 -7 -64C-5 -68 -8 -71 -12 -72Z', 'lime') +
      `<g transform="translate(-6 -125) rotate(9)">${santaHat(40, 30)}</g>`,
  },
  arch: {
    name: 'Merry Christmas arch', short: 'Arch', w: 196, h: 176, lit: [0, -132, 38], puddle: ['white', 'red', 'green'],
    art: () => {
      const d = 'M-78 -8V-84C-78 -152 78 -152 78 -84V-8';
      return part('M-96 0C-100 -8 -92 -16 -78 -16C-64 -16 -56 -8 -60 0C-66 4 -90 4 -96 0Z', 'green') + part('M96 0C100 -8 92 -16 78 -16C64 -16 56 -8 60 0C66 4 90 4 96 0Z', 'green') +
        `<g fill="none"><path d="${d}" stroke="#8e9dbd" stroke-width="25"/><path d="${d}" stroke="#eef3fb" stroke-width="22"/><path d="${d}" stroke="#d22430" stroke-width="22" stroke-dasharray="15 15"/>
          <path d="M-70 -8V-84C-70 -142 70 -142 70 -84V-8" stroke="#10131f" stroke-width="5" opacity=".18"/><path d="M-84.5 -10V-84C-84.5 -160 84.5 -160 84.5 -84" stroke="#fff" stroke-width="4" opacity=".55" stroke-linecap="round"/></g>` +
        `<path d="M-72 -128Q0 -157 72 -128L68 -146L78 -160Q0 -190 -78 -160L-68 -146Z" ${fill('green')}/><path d="M-69 -132Q0 -160 69 -132M-73 -156Q0 -184 73 -156" fill="none" stroke="#f0bf3c" stroke-width="2.4"/>` +
        `<text font-family="Georgia, 'Times New Roman', serif" font-weight="bold" font-size="16.4" fill="#fff8e4" stroke="#0f4a24" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round" text-anchor="middle"><textPath href="#decor-archway" startOffset="50%">Merry Christmas</textPath></text>` +
        [-78, 78].map(x => `<g transform="translate(${x} -92)">${bowArt(0, 0, 2.1)}</g>`).join('') +
        // Bells hanging under the middle.
        '<path d="M0 -127v8" stroke="#a26c14" stroke-width="1.6"/>' + [[-9, 14], [9, -14]].map(([x, a]) => `<g transform="translate(${x} -121) rotate(${a})"><path d="M-10 18C-10 6 -7 0 0 0C7 0 10 6 10 18L12.6 21H-12.6Z" ${fill('gold')}/><circle cx="0" cy="23" r="3.2" fill="#a26c14"/></g>`).join('') + bowArt(0, -122, 1.3);
    },
  },
  sleigh: {
    name: 'Sleigh for the roof', short: 'Sleigh', w: 140, h: 86, lit: [4, -34, 26], puddle: ['red', 'gold', 'green'], roof: true,
    art: () => '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M58 -8C64 -2 56 0 50 0H-46C-64 0 -72 -12 -66 -22C-62 -28 -54 -24 -57 -18" stroke="#8f5e10" stroke-width="6.4"/><path d="M57 -9C62 -3 56 -1.4 50 -1.4H-46C-63 -1.4 -70 -12.6 -65 -22C-61.6 -27 -55 -23.6 -57.6 -18.6" stroke="#f3c95a" stroke-width="3.4"/><path d="M-34 -2V-14M6 -2V-14M38 -2V-14" stroke="#b98018" stroke-width="4.4"/></g>' +
      // The sack and the presents behind the seat.
      part('M8 -40C2 -58 8 -72 20 -76C16 -84 24 -88 32 -84C40 -88 46 -82 42 -75C56 -70 62 -52 54 -36Z', 'brown') + seam('M20 -74C16 -62 16 -50 20 -40M40 -74C46 -62 46 -50 42 -40', '#2e1806') + '<path d="M19 -76q12 6 24 0" stroke="#f0bf3c" stroke-width="3" fill="none"/>' +
      `<rect x="-14" y="-56" width="22" height="20" rx="3" ${fill('green')}/><path d="M-3 -56v20M-14 -47h22" stroke="#fff" stroke-width="3"/><path d="M-3 -56c-4 -8 -11 -6 -9 -2q3 3 9 2c4 -8 11 -6 9 -2q-3 3 -9 2" fill="#fff"/><rect x="-34" y="-50" width="18" height="16" rx="3" ${fill('blue')}/><path d="M-25 -50v16" stroke="#f0bf3c" stroke-width="3"/>` +
      part('M-56 -46C-64 -52 -58 -62 -50 -56C-44 -50 -44 -40 -34 -38C-14 -34 18 -34 34 -40C42 -44 40 -60 54 -64C64 -66 66 -54 60 -48C58 -34 56 -14 40 -12C14 -9 -22 -9 -40 -12C-54 -16 -52 -36 -56 -46Z', 'red') +
      seam('M-20 -35C-23 -26 -23 -18 -20 -10M12 -35C15 -26 15 -18 12 -10', '#5a0812') + shine('M-44 -34q2 6 10 8') +
      '<path d="M-54 -44C-48 -34 -36 -31 -20 -29C4 -27 26 -29 38 -34C48 -40 48 -52 58 -54" fill="none" stroke="#f3c95a" stroke-width="3.4" stroke-linecap="round"/><path d="M-34 -20q8 -8 14 0t14 0t14 0t14 0" fill="none" stroke="#f3c95a" stroke-width="2.2" stroke-linecap="round"/>',
  },
  legs: {
    name: 'Santa stuck in the chimney', short: 'Stuck Santa', w: 48, h: 42, lit: null, puddle: ['red', 'black', 'white'], roof: true, chimney: true,
    art: () => part('M-13 2C-14 -8 -18 -13 -17 -21L-5 -22C-4 -14 -2 -8 -1 2Z', 'red') + part('M1 2C2 -8 6 -11 9 -18L20 -13C17 -5 14 -4 13 2Z', 'red') +
      part('M-19 -20C-20 -25 -4 -27 -3 -22C-2 -17 -18 -15 -19 -20Z', 'white') + part('M7 -17C6 -22 21 -17 22 -12C22 -8 7 -12 7 -17Z', 'white') +
      part('M-18 -24C-18 -30 -20 -34 -26 -35C-32 -37 -30 -44 -22 -43C-12 -43 -5 -38 -5 -25Z', 'black') + part('M10 -19C12 -26 14 -30 12 -34C10 -40 18 -42 23 -36C28 -30 26 -22 21 -14Z', 'black') + shine('M-22 -39.4q6 0 9 5') +
      part('M-22 4C-24 -2 -10 -4 0 -3C10 -4 24 -2 22 4C20 7 -20 7 -22 4Z', 'white'),
  },
};
export const INFLATABLE_KINDS = Object.keys(INFLATABLES);

// An inflatable's parts: the shadow and light on the snow, the fan and guy
// lines, the heap of nylon it is when unplugged, and the figure.
export function inflatableArt(kind) {
  const f = INFLATABLES[kind], { w, h, lit } = f, hw = w / 2;
  if (f.chimney) return { behind: '', flat: `<g transform="translate(0 2) scale(.9 .7)">${pudding(40, f.puddle)}</g>`, body: f.art(), front: '' };
  const guys = Math.min(h * 0.55, 74), out = hw + 15, snowy = !f.roof;
  const behind = `<ellipse cx="7" cy="1" rx="${f1(hw * 1.02)}" ry="${f1(3 + w * 0.045)}" fill="#7f8cb6" opacity=".45"/>
    <g class="lit"><ellipse cx="0" cy="${f1(-h * 0.44)}" rx="${f1(hw * 1.7)}" ry="${f1(h * 0.78)}" fill="url(#w-lamp)" opacity="${f.roof ? 0.14 : 0.3}"/><ellipse cx="0" cy="3" rx="${f1(hw * 1.35)}" ry="9" fill="url(#w-pool)"/></g>
    <path class="guys" d="M${f1(-hw * 0.6)} ${f1(-guys)}L${f1(-out)} 0M${f1(hw * 0.6)} ${f1(-guys)}L${f1(out)} 0" stroke="#e8eefb" stroke-width=".8" opacity=".75"/>
    <g class="rig"><path d="M${f1(-out - 1.6)} -4l2.4 6M${f1(out + 1.6)} -4l-2.4 6" stroke="#c4a02c" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="${f1(hw * 0.62)}" y="-13" width="14" height="13" rx="2.4" fill="#3a4050"/><circle cx="${f1(hw * 0.62 + 7)}" cy="-6.6" r="4.4" fill="#1a1d27"/><path d="M${f1(hw * 0.62 + 2.6)} -6.6h8.8M${f1(hw * 0.62 + 7)} -11v8.8" stroke="#6d768c" stroke-width=".9"/></g>`;
  const front = snowy ? `<path d="M${f1(-hw * 0.72)} 3q${f1(hw * 0.2)} -5 ${f1(hw * 0.42)} -1.4t${f1(hw * 0.5)} -.6t${f1(hw * 0.52)} 2q${f1(-hw * 0.7)} 4 ${f1(-hw * 1.44)} 0z" fill="${SNOW}"/>`
    : `<path d="M${f1(-hw * 0.6)} 2q${f1(hw * 0.3)} -4 ${f1(hw * 0.6)} -1t${f1(hw * 0.6)} 1q${f1(-hw * 0.6)} 3 ${f1(-hw * 1.2)} 0z" fill="${SNOW}"/>`;
  // The lamp inside, warming the nylon in front of it.
  const inside = lit ? `<g class="lit"><circle cx="${lit[0]}" cy="${lit[1]}" r="${lit[2]}" fill="url(#w-lamp)" opacity=".34"/></g>` : '';
  return { behind, flat: pudding(w * 0.86, f.puddle), body: f.art() + inside, front };
}

// --- along the path ---------------------------------------------------------------------------------------------
// w, h: size; every: how far apart they stand when they line the path; colors: how many it comes in (`c`).
const mound = w => `<path d="M${f1(-w)} 1.6q${f1(w * 0.4)} -5.4 ${f1(w)} -4.2t${f1(w)} 4.2q${f1(-w)} 2.6 ${f1(-2 * w)} 0z" fill="${SNOW}"/>`;
const cast = (rx, ry = 2.4) => `<ellipse cx="4" cy="1" rx="${rx}" ry="${ry}" fill="#7f8cb6" opacity=".45"/>`;
const cane = color => {
  const d = 'M0 0V-36C0 -50 18 -50 18 -36V-30';
  return `${cast(9)}<g fill="none" stroke-linecap="round"><path d="${d}" stroke="#93a0c0" stroke-width="7.6"/><path d="${d}" stroke="#f8faff" stroke-width="6.4"/>
    <path d="${d}" stroke="${color}" stroke-width="6.4" stroke-linecap="butt" stroke-dasharray="5 6"/><path d="M1.9 0V-36C1.9 -46.6 16 -46.6 16 -36V-31" stroke="#10131f" stroke-width="2.2" opacity=".16"/>
    <path d="M-1.7 -2V-36C-1.7 -45 4 -49.6 9.6 -49" stroke="#fff" stroke-width="1.5" opacity=".8"/></g>${mound(7)}`;
};
const DROPS = [['#ff9a92', '#d8232f', '#8a0f1c'], ['#a6eaa8', '#2f9a4c', '#125228'], ['#fff0a4', '#efb42c', '#9a6410'], ['#e4c4ff', '#9455d0', '#4c2478'], ['#ffd0a0', '#f0862a', '#9a4208'], ['#b8e0ff', '#3f8bdc', '#1a4a8c']];
export const PIECES = {
  caneRed: { name: 'Red candy cane', short: 'Red cane', plural: 'red candy canes', w: 26, h: 48, every: 54, art: () => cane('#d22430') },
  caneGreen: { name: 'Green candy cane', short: 'Green cane', plural: 'green candy canes', w: 26, h: 48, every: 54, art: () => cane('#23874a') },
  lolly: {
    name: 'Lollipop', plural: 'lollipops', w: 28, h: 52, every: 54, colors: 3,
    art: c => {
      const col = ['#e0303c', '#2f9a4c', '#4a90d9'][c % 3];
      let arms = '';
      for (let i = 0; i < 5; i++) { const a = i * 72; arms += `<path d="M0 0C5 -3 9 -2 12.6 2.4A13 13 0 0 1 9 9.2C8 4.6 4 2 0 0Z" transform="rotate(${a})"/>`; }
      return `${cast(8)}<path d="M0 0V-28" stroke="#b9c2d6" stroke-width="3.6"/><path d="M-.7 0V-28" stroke="#fff" stroke-width="1.8"/>
        <circle cy="-39" r="13.6" fill="#a9b6d2"/><circle cy="-39" r="12.8" fill="#fdfdff"/><g transform="translate(0 -39)" fill="${col}">${arms}</g><circle cy="-39" r="12.8" fill="url(#decor-shine)" opacity=".7"/><path d="M-8.6 -45q3 -4.6 8 -5" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>
        ${bowArt(0, -25, 0.62, 'red')}${mound(7)}`;
    },
  },
  gumdrop: {
    name: 'Gumdrop light', short: 'Gumdrop', plural: 'gumdrop lights', w: 24, h: 20, every: 44, colors: 6,
    art: c => {
      const [hi, mid, lo] = DROPS[c % 6];
      return `${cast(12)}<g class="lit"><circle cy="-8" r="26" fill="url(#w-gas)" opacity=".5"/><ellipse cy="2" rx="24" ry="5" fill="url(#w-pool)"/></g>
        <path d="M-11 1C-12 -9 -7 -18 0 -18C7 -18 12 -9 11 1C6 3.4 -6 3.4 -11 1Z" fill="${mid}"/><path d="M3 -17.4C8.6 -15 12 -8 11 1C7 2.8 3 3 0 2.8C7 -2 7.6 -11 3 -17.4Z" fill="${lo}" opacity=".6"/><path d="M-7.6 -5C-7.4 -11 -4.4 -15 -1 -15.4" stroke="${hi}" stroke-width="3" fill="none" stroke-linecap="round"/>
        <path d="M-6 -1h.01M-2 -7h.01M2.6 -2h.01M5.6 -8h.01M1.4 -12.6h.01M-8 .4h.01M8 -2.6h.01M-3.6 -3.6h.01M4 1h.01" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".85"/><g class="lit"><circle cy="-7" r="9" fill="url(#w-lamp)" opacity=".7"/></g>`;
    },
  },
  lantern: {
    name: 'Paper lantern', short: 'Lantern', plural: 'paper lanterns', w: 30, h: 60, every: 66, colors: 4,
    art: c => {
      const [hi, mid, lo] = [DROPS[0], DROPS[2], DROPS[1], ['#ffffff', '#f3ead2', '#b9a578']][c % 4];
      return `${cast(8)}<path d="M-6 1V-50C-6 -60 9 -60 9 -52" fill="none" stroke="#1b1d26" stroke-width="2.6" stroke-linecap="round"/><path d="M-6.8 0V-48" stroke="#5c6478" stroke-width=".8"/><path d="M9 -52v4" stroke="#1b1d26" stroke-width="1"/>
        <g class="lit"><circle cx="9" cy="-36" r="34" fill="url(#w-gas)" opacity=".55"/><ellipse cx="9" cy="2" rx="26" ry="5.4" fill="url(#w-pool)"/></g>
        <path d="M9 -48C17 -48 21 -42 21 -36C21 -30 17 -24 9 -24C1 -24 -3 -30 -3 -36C-3 -42 1 -48 9 -48Z" fill="${mid}"/><path d="M11 -48C18 -47 21 -42 21 -36C21 -30 18 -25 11 -24C17 -30 17 -42 11 -48Z" fill="${lo}" opacity=".55"/>
        <path d="M0 -43.6q9 2.6 18 0M-2.4 -39.4q11.4 2.8 22.8 0M-2.8 -35q11.8 2.8 23.6 0M-1.6 -30.6q10.6 2.6 21.2 0M1.6 -26.8q7.4 1.8 14.8 0" stroke="${lo}" stroke-width=".8" fill="none" opacity=".7"/><path d="M2 -38q1.4 -5 4.6 -6.6" stroke="${hi}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>
        <g class="lit"><circle cx="9" cy="-35" r="13" fill="url(#w-lamp)" opacity=".75"/></g>
        <path d="M4.4 -48.6h9.2v2.2h-9.2zM4.4 -25.6h9.2v2.2h-9.2z" fill="#2a2430"/><path d="M9 -23.4v3" stroke="#d8a838" stroke-width="1.2"/><path d="M7.4 -20.6h3.2l.8 6h-4.8z" fill="#e8b93a"/>${`<g transform="translate(-6 0)">${mound(7)}</g>`}`;
    },
  },
};
export const PIECE_KINDS = Object.keys(PIECES);
