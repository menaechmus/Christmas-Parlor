// Small helpers shared by every module: maths, easing, seeded randomness and
// building SVG.

export const SVGNS = 'http://www.w3.org/2000/svg';
export const TAU = Math.PI * 2;
export const params = new URLSearchParams(location.search);

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = t => t * t * (3 - 2 * t);
export const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export const ease = {
  inOut: t => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2),
  out: t => 1 - (1 - t) ** 3,
  in: t => t * t * t,
  outBack: t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  // A bounce that settles, for things that land.
  outBounce: t => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

// mulberry32: small, fast and good enough for scenery and timing.
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Behaviour (critter visits, surprises) follows ?seed= when given, so test
// runs repeat; scenery always uses its own fixed seed so it never changes.
export const rand = makeRng(params.has('seed') ? Number(params.get('seed')) : (Math.random() * 2 ** 32) >>> 0);
export const rr = (a, b) => a + rand() * (b - a);
export const pick = list => list[Math.floor(rand() * list.length)];
export const chance = p => rand() < p;

// Smooth 1-D value noise in [-1, 1], for flicker and gusts.
export function noise1(seed = 1) {
  const r = makeRng(seed);
  const table = Array.from({ length: 256 }, () => r() * 2 - 1);
  return x => {
    const i = Math.floor(x), f = x - i;
    const a = table[i & 255], b = table[(i + 1) & 255];
    return lerp(a, b, smooth(f));
  };
}

// Builds an SVG element. `attrs` become attributes; `html`, if given, is
// parsed as SVG markup inside it.
export function el(tag, attrs = {}, parent = null, html = '') {
  const node = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  if (html) node.innerHTML = html;
  if (parent) parent.appendChild(node);
  return node;
}

export const g = (parent, attrs = {}, html = '') => el('g', attrs, parent, html);

// Sets an attribute only if it changes. Writing an attribute, even to the
// value it already has, makes the browser repaint that part of the picture;
// on a phone, repainting something every frame for nothing can flicker.
export function setAttr(node, name, value) {
  const v = String(value);
  if (node.getAttribute(name) !== v) node.setAttribute(name, v);
}

// Sets a transform quickly: translate, then rotate (degrees) and scale.
export function place(node, x, y, rot = 0, sx = 1, sy = sx) {
  let t = `translate(${x.toFixed(2)} ${y.toFixed(2)})`;
  if (rot) t += ` rotate(${rot.toFixed(2)})`;
  if (sx !== 1 || sy !== 1) t += ` scale(${sx.toFixed(3)} ${sy.toFixed(3)})`;
  node.setAttribute('transform', t);
}

// Rounds coordinates inside generated path strings.
export const f1 = n => Math.round(n * 10) / 10;

// A path through points with smooth curves (Catmull-Rom as cubic Béziers).
export function smoothPath(points, closed = false) {
  const p = points;
  if (p.length < 2) return '';
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  const n = p.length;
  const at = i => (closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C${f1(c1x)} ${f1(c1y)} ${f1(c2x)} ${f1(c2y)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return closed ? d + 'Z' : d;
}

// Colour helpers for "#rrggbb".
export function mix(c1, c2, t) {
  const a = parseInt(c1.slice(1), 16), b = parseInt(c2.slice(1), 16);
  const ch = s => Math.round(lerp((a >> s) & 255, (b >> s) & 255, t));
  return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
}
