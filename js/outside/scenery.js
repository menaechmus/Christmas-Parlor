// Scenery that gives the outdoors variety: bare winter trees (spreading oaks,
// maples, birch clumps and a weeping willow by the pond), snowy bushes
// (boxwood, holly, red-twig dogwood and winterberry), and a lane along the
// creek behind the pond, lined with a dry-stone wall and clipped hedges,
// that crosses the pond's inlet on a little stone culvert.
//
// It is all drawn once. Depth: whatever stands behind the sledders and
// skaters (feet above y 556) goes in the yard layer; whatever stands in front
// (feet below y 600) goes among the yard's pines (#W-pines, after the sled
// layer), in order of where its feet are. Like the rest of the world it is
// drawn at its copies a period apart (world.js copies()). A snowball that
// lands in a tree or bush shakes the snow off it (play.js).

import { g, f1, makeRng, smoothPath, clamp } from '../core/util.js';
import { S, WINDOWS, DOOR } from '../core/scene.js';
import { copies, hillY, creekEdges, PERIOD } from './world.js';

const SNOW = '#eef3fd';

// --- bare trees ----------------------------------------------------------------------------------
// Grown as a branching skeleton (a leader carrying on, with side shoots
// forking off it), then drawn as strokes grouped by width, with snow lying
// along the upper side of the bigger limbs and in the forks.
const TREES = {
  oak: { trunk: 0.3, lead: 0.72, side: 0.66, spread: [0.55, 1.05], up: 0.28, bend: 0.7, two: 0.35, w0: 0.085, fork: [-0.8, 0.05, 0.75],
    bark: '#3e3330', shade: '#29211f', twig: '#54463f' },
  maple: { trunk: 0.26, lead: 0.76, side: 0.72, spread: [0.5, 0.9], up: 0.34, bend: 0.4, two: 0.6, w0: 0.075, fork: [-0.6, -0.05, 0.55],
    bark: '#4a3d37', shade: '#322827', twig: '#5e4d46' },
  birch: { trunk: 0.46, lead: 0.78, side: 0.56, spread: [0.45, 0.85], up: 0.5, bend: 0.25, two: 0.3, w0: 0.1, fork: null, droop: 0.42, droopFrom: 2,
    bark: '#ebe7de', shade: '#bdb7ac', twig: '#6a5049' },
  willow: { trunk: 0.36, lead: 0.72, side: 0.74, spread: [0.5, 0.95], up: 0.1, bend: 0.35, two: 0.5, w0: 0.09, fork: [-1, -0.3, 0.35, 0.95],
    bark: '#514434', shade: '#382e25', twig: '#5d4e3a', weep: ['#c8aa5a', '#a98c44', '#dcc078'] },
};
const WIDTHS = [0.55, 0.8, 1.1, 1.5, 2, 2.7, 3.6, 4.8, 6.4, 8.5, 11, 14, 18, 24];
const nearest = (list, w) => list.reduce((best, b) => (Math.abs(Math.log(b / w)) < Math.abs(Math.log(best / w)) ? b : best));

function grow(r, k, depth, lean) {
  const segs = [];
  const branch = (x, y, a, len, w, d) => {
    const a2 = a + (r() - 0.5) * k.bend * 0.6;
    const x2 = x + Math.sin(a2) * len, y2 = y - Math.cos(a2) * len;
    const bow = (r() - 0.5) * len * 0.3;
    segs.push({ x, y, x2, y2, mx: (x + x2) / 2 + Math.cos(a2) * bow, my: (y + y2) / 2 + Math.sin(a2) * bow, w, d, a: a2, len });
    if (d === 0) {
      // A fine twig at the tip (big trees only; small ones are too far off to show it).
      if (depth >= 5) {
        const s = r() < 0.5 ? -1 : 1;
        let ta = a2 + s * (0.35 + r() * 0.5);
        if (k.droop) ta += Math.sign(ta || s) * k.droop * 1.6;    // a birch's fine twigs hang down
        const tl = len * (0.4 + r() * 0.3);
        segs.push({ x: x2, y: y2, x2: x2 + Math.sin(ta) * tl, y2: y2 - Math.cos(ta) * tl, mx: x2 + Math.sin(ta) * tl / 2, my: y2 - Math.cos(ta) * tl / 2, w: 0, d: -1, a: ta, len: tl });
      }
      return;
    }
    if (d === depth && k.fork) {
      // The trunk divides into a few big limbs.
      for (const fa of k.fork) branch(x2, y2, fa + (r() - 0.5) * 0.3, len * (0.85 + r() * 0.2), w * 0.62, d - 1);
      return;
    }
    const along = a2 * (1 - k.up);
    // Thin branches of a weeping kind arch over and down.
    const sag = a => (k.droop && d - 1 <= k.droopFrom ? a + Math.sign(a || 1) * k.droop : a);
    branch(x2, y2, along + (r() - 0.5) * 0.35, len * (k.lead + (r() - 0.5) * 0.12), w * 0.68, d - 1);
    let side = r() < 0.5 ? -1 : 1;
    const n = r() < k.two ? 2 : 1;
    for (let i = 0; i < n; i++, side = -side) {
      branch(x2, y2, sag(along + side * (k.spread[0] + r() * (k.spread[1] - k.spread[0]))), len * (k.side + (r() - 0.5) * 0.16), w * 0.5, d - 1);
    }
  };
  branch(0, 0, lean, k.trunk, k.w0, depth);
  return segs;
}

// One trunk's markup: base at x0, y0, crown top h above it.
function trunkMarkup(r, kind, x0, y0, h, lean = 0) {
  const k = TREES[kind];
  const depth = kind === 'willow' ? 3 : h >= 220 ? (kind === 'birch' ? 5 : 6) : h >= 120 ? 5 : 3;
  const segs = grow(r, k, depth, lean);
  let top = 0;
  for (const s of segs) top = Math.min(top, s.y2, s.my);
  const sc = h / -top;
  const X = v => f1(x0 + v * sc), Y = v => f1(y0 + v * sc);
  const wood = new Map(), snow = new Map();
  const add = (map, w, d) => { const b = nearest(WIDTHS, w); map.set(b, (map.get(b) || '') + d); };
  let blobs = '', marks = '';
  for (const s of segs.slice(1)) {
    const w = s.d < 0 ? 0.55 : Math.max(0.55, s.w * sc);
    add(wood, w, `M${X(s.x)} ${Y(s.y)}Q${X(s.mx)} ${Y(s.my)} ${X(s.x2)} ${Y(s.y2)}`);
    // Snow along the top of the leaning limbs, and a little in the forks.
    if (w >= 1.3 && Math.abs(Math.sin(s.a)) > 0.3) {
      const lift = w * 0.42 / sc;
      const p = t => [s.x + (s.x2 - s.x) * t, s.y + (s.y2 - s.y) * t - lift];
      const [ax, ay] = p(0.12), [bx, by] = p(0.9);
      add(snow, clamp(w * 0.45, 0.8, 6), `M${X(ax)} ${Y(ay)}Q${X(s.mx)} ${Y(s.my - lift)} ${X(bx)} ${Y(by)}`);
    }
    if (w >= 3 && s.d > 0 && r() < 0.3) {
      const rx = w * 0.38, ry = w * 0.2, cx = x0 + s.x * sc, cy = y0 + s.y * sc - w * 0.3;
      blobs += `M${f1(cx - rx)} ${f1(cy)}a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(2 * rx)} 0a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-2 * rx)} 0z`;
    }
    // Birch bark: dark marks across the white limbs.
    if (kind === 'birch' && w >= 2.2) {
      for (let i = 0; i < (r() < 0.6 ? 1 : 0); i++) {
        const t = 0.15 + r() * 0.7, cx = x0 + (s.x + (s.x2 - s.x) * t) * sc, cy = y0 + (s.y + (s.y2 - s.y) * t) * sc;
        const c = Math.cos(s.a) * w * 0.5, sn = Math.sin(s.a) * w * 0.5;
        marks += `M${f1(cx - c * 0.9)} ${f1(cy - sn * 0.9)}L${f1(cx + c * 0.5)} ${f1(cy + sn * 0.5)}`;
      }
    }
  }
  // The trunk: tapered, flaring at the roots, shaded on the side away from the moon.
  const t0 = segs[0];
  const hw0 = t0.w * sc / 2, hw1 = hw0 * 0.7;
  const tx = x0 + t0.x2 * sc, ty = y0 + t0.y2 * sc;
  const L = `M${f1(x0 - hw0 * 1.7)} ${f1(y0)}Q${f1(x0 - hw0)} ${f1(y0 - hw0 * 0.4)} ${f1(x0 - hw0)} ${f1(y0 - hw0 * 1.6)}L${f1(tx - hw1)} ${f1(ty)}`;
  const trunk = `${L}L${f1(tx + hw1)} ${f1(ty)}L${f1(x0 + hw0)} ${f1(y0 - hw0 * 1.6)}Q${f1(x0 + hw0)} ${f1(y0 - hw0 * 0.4)} ${f1(x0 + hw0 * 1.7)} ${f1(y0)}Z`;
  const shade = `M${f1(x0 + hw0 * 0.15)} ${f1(y0)}L${f1(tx + hw1 * 0.15)} ${f1(ty)}L${f1(tx + hw1)} ${f1(ty)}L${f1(x0 + hw0)} ${f1(y0 - hw0 * 1.6)}Q${f1(x0 + hw0)} ${f1(y0 - hw0 * 0.4)} ${f1(x0 + hw0 * 1.7)} ${f1(y0)}Z`;
  if (kind === 'birch') {
    for (let i = 0; i < 6; i++) {
      const t = 0.12 + r() * 0.8, cx = x0 + (tx - x0) * t, cy = y0 + (ty - y0) * t, hw = hw0 + (hw1 - hw0) * t;
      marks += `M${f1(cx - hw)} ${f1(cy)}l${f1(hw * (0.6 + r() * 0.8))} ${f1(-hw * 0.1)}`;
    }
  }
  let out = '';
  const thinColour = kind === 'birch' ? 1.6 : 1.1;
  for (const [w, d] of [...wood].sort((a, b) => a[0] - b[0])) {
    const twiggy = w <= thinColour;
    out += `<path d="${d}" stroke="${twiggy ? k.twig : k.bark}" stroke-width="${w}"${twiggy ? ' opacity=".85"' : ''}/>`;
  }
  out += `<path d="${trunk}" fill="${k.bark}" stroke="none"/><path d="${shade}" fill="${k.shade}" stroke="none" opacity=".55"/>`;
  if (kind === 'birch') {
    out += `<path d="M${f1(x0 - hw0 * 1.7)} ${f1(y0)}Q${f1(x0 - hw0)} ${f1(y0 - hw0 * 0.4)} ${f1(x0 - hw0)} ${f1(y0 - hw0 * 2.4)}L${f1(x0 + hw0)} ${f1(y0 - hw0 * 2.4)}Q${f1(x0 + hw0)} ${f1(y0 - hw0 * 0.4)} ${f1(x0 + hw0 * 1.7)} ${f1(y0)}Z" fill="#3a3230" stroke="none"/>`;
  }
  if (marks) out += `<path d="${marks}" stroke="#2c2624" stroke-width="${f1(Math.max(0.6, hw0 * 0.22))}"/>`;
  if (kind === 'willow') out += weeping(r, k, segs, sc, x0, y0);
  for (const [w, d] of snow) out += `<path d="${d}" stroke="${SNOW}" stroke-width="${w}"/>`;
  if (blobs) out += `<path d="${blobs}" fill="${SNOW}" stroke="none"/>`;
  return { out, hw0, sc, segs };
}

// A willow's long golden twigs hanging from its limbs.
function weeping(r, k, segs, sc, x0, y0) {
  const strands = k.weep.map(() => '');
  for (const s of segs) {
    if (s.d > 1) continue;
    const n = s.d < 0 ? 1 : 3;
    for (let i = 0; i < n; i++) {
      const t = s.d < 0 ? 1 : 0.3 + i * 0.3;
      const px = x0 + (s.x + (s.x2 - s.x) * t) * sc, py = y0 + (s.y + (s.y2 - s.y) * t) * sc;
      const out = Math.sign(s.x2 - s.x) || 1;
      const dx = (out * (0.02 + r() * 0.05) + (r() - 0.5) * 0.03) * sc;
      const drop = Math.min((0.28 + r() * 0.3) * sc, y0 - 10 - py);
      if (drop < 8) continue;
      strands[Math.floor(r() * strands.length)] += `M${f1(px)} ${f1(py)}C${f1(px + dx * 0.5)} ${f1(py - drop * 0.06)} ${f1(px + dx)} ${f1(py + drop * 0.2)} ${f1(px + dx * 1.15)} ${f1(py + drop)}`;
    }
  }
  return strands.map((d, i) => `<path d="${d}" stroke="${k.weep[i]}" stroke-width=".8" opacity=".85"/>`).join('');
}

// A bare tree (or a clump of birches) standing at x, y, about h tall.
export function bareTree(x, y, h, kind = 'oak', seed = 1) {
  const r = makeRng(seed);
  let body = '', hw = 0, spread = 0;
  const limbs = [];
  const trunks = kind === 'birch' ? [[-0.13, 1, -0.03], [0.05, 0.84, 0.01], [0.2, 0.7, 0.045]] : [[0, 1, 0]];
  for (const [lean, k, dx] of trunks) {
    const t = trunkMarkup(r, kind, x + dx * h, y, h * k, lean);
    body += t.out;
    hw = Math.max(hw, t.hw0);
    for (const s of t.segs) spread = Math.max(spread, Math.abs(dx * h + s.x2 * t.sc));
    limbs.push(leader(t, x + dx * h, y));
  }
  const shadow = Math.max(hw * 4, spread * 0.45);
  return {
    markup: `<ellipse cx="${f1(x + 4)}" cy="${f1(y + 1)}" rx="${f1(shadow)}" ry="${f1(clamp(h * 0.025, 2.5, 7))}" fill="#8e9ac0" opacity=".42"/>` +
      `<g fill="none" stroke-linecap="round">${body}</g>` +
      `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(hw * 2.2 + 2)}" ry="${f1(clamp(h * 0.012, 1.5, 4))}" fill="${SNOW}"/>`,
    w: spread * 2,
    limbs,
  };
}

// The thickest way up a tree from its foot at x0, y0: its points, and how wide it is from each to the next.
function leader({ segs, sc }, x0, y0) {
  const pts = [[x0, y0]], w = [];
  for (let s = segs[0]; s && s.d > 1; ) {
    pts.push([x0 + s.x2 * sc, y0 + s.y2 * sc]);
    w.push(s.w * sc);
    s = segs.filter(o => o.d === s.d - 1 && o.x === s.x2 && o.y === s.y2).sort((a, b) => b.w - a.w)[0];
  }
  return { pts, w };
}

// --- bushes ----------------------------------------------------------------------------------------
// A snowy bush w wide with its foot at x, y.
export function bush(x, y, w, kind = 'boxwood', seed = 1) {
  const r = makeRng(seed);
  const h = w * (kind === 'dogwood' || kind === 'winterberry' ? 0.85 : 0.58);
  let out = `<ellipse cx="${f1(x + w * 0.06)}" cy="${f1(y + 1)}" rx="${f1(w * 0.62)}" ry="${f1(Math.max(2, w * 0.07))}" fill="#8e9ac0" opacity=".45"/>`;
  if (kind === 'boxwood' || kind === 'holly') {
    const spiky = kind === 'holly';
    const n = spiky ? 16 : 9;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, ang = Math.PI * (1 - t);
      const rad = (spiky ? (i % 2 ? 1.07 : 0.95) : 1) + (r() - 0.5) * 0.16;
      pts.push([x + Math.cos(ang) * (w / 2) * rad, y - Math.sin(ang) * h * rad]);
    }
    pts[0][1] = y; pts[n][1] = y;
    const outline = smoothPath(pts) + `Q${f1(x)} ${f1(y + 2)} ${f1(pts[0][0])} ${f1(y)}Z`;
    const body = spiky ? '#1c3a2d' : '#25473a', dark = spiky ? '#132a20' : '#1a3529', lit = spiky ? '#2c5440' : '#356250';
    out += `<path d="${outline}" fill="${body}"/>`;
    // Darker leafy clumps low down on the right, lighter ones up on the left.
    let shade = '', light = '';
    for (let i = 0; i < 7; i++) {
      const cx = x + (r() * 0.7 - 0.1) * w / 2, cy = y - r() * h * 0.5, s = w * (0.08 + r() * 0.06);
      shade += `M${f1(cx - s)} ${f1(cy)}q${f1(s)} ${f1(-s * 1.2)} ${f1(2 * s)} 0z`;
    }
    for (let i = 0; i < 6; i++) {
      const cx = x - (r() * 0.6) * w / 2, cy = y - h * (0.35 + r() * 0.35), s = w * (0.05 + r() * 0.04);
      light += `M${f1(cx - s)} ${f1(cy)}q${f1(s)} ${f1(-s)} ${f1(2 * s)} 0z`;
    }
    out += `<path d="${shade}" fill="${dark}" opacity=".8"/><path d="${light}" fill="${lit}" opacity=".7"/>`;
    if (spiky) {
      let berries = '', glints = '';
      for (let c = 0; c < 3; c++) {
        const cx = x + (r() - 0.5) * w * 0.6, cy = y - h * (0.3 + r() * 0.35);
        for (let b = 0; b < 3; b++) {
          const bx = cx + (r() - 0.5) * w * 0.08, by = cy + (r() - 0.5) * w * 0.06, br = Math.max(1, w * 0.035);
          berries += `M${f1(bx - br)} ${f1(by)}a${f1(br)} ${f1(br)} 0 1 0 ${f1(2 * br)} 0a${f1(br)} ${f1(br)} 0 1 0 ${f1(-2 * br)} 0z`;
          glints += `M${f1(bx - br * 0.35)} ${f1(by - br * 0.35)}h.01`;
        }
      }
      out += `<path d="${berries}" fill="#c4262e"/><path d="${glints}" stroke="#ff9a90" stroke-width="${f1(Math.max(0.7, w * 0.02))}" stroke-linecap="round"/>`;
    }
    // The snow cap, thickest in the middle, with drips.
    const top = [], under = [];
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (t < 0.12 || t > 0.88) continue;
      const [px, py] = pts[i];
      top.push([px, py - 1.2]);
      const thick = h * (0.2 + 0.22 * Math.sin(Math.PI * (t - 0.12) / 0.76)) * (0.85 + r() * 0.3);
      under.push([px, py + thick]);
    }
    out += `<path d="${smoothPath(top)}L${smoothPath(under.reverse()).slice(1)}Z" fill="${SNOW}"/>`;
  } else {
    // Bare stems fanning up from the ground: red-twig dogwood, or grey
    // winterberry with clusters of red berries.
    const red = kind === 'dogwood';
    const cols = red ? ['#b3343b', '#8f2a31', '#c8524a'] : ['#5b4b45', '#6d5b52', '#4a3d38'];
    const stems = cols.map(() => '');
    let fine = '', berries = '', tipsSnow = '';
    const n = red ? 13 : 11;
    for (let i = 0; i < n; i++) {
      const bx = x + (r() - 0.5) * w * 0.4, a = (i / (n - 1) - 0.5) * 1.5 + (r() - 0.5) * 0.25;
      const len = h * (0.7 + r() * 0.35) * (1 - Math.abs(a) * 0.25);
      const ex = bx + Math.sin(a) * len, ey = y - Math.cos(a) * len;
      const cx = bx + Math.sin(a) * len * 0.3, cy = y - len * 0.6;
      stems[i % cols.length] += `M${f1(bx)} ${f1(y)}Q${f1(cx)} ${f1(cy)} ${f1(ex)} ${f1(ey)}`;
      for (let j = 0; j < (red ? 1 : 3); j++) {
        const t = 0.55 + r() * 0.35, px = bx + (ex - bx) * t, py = y + (ey - y) * t;
        const s = r() < 0.5 ? -1 : 1, fl = len * (0.18 + r() * 0.15);
        fine += `M${f1(px)} ${f1(py)}l${f1(s * fl * 0.6)} ${f1(-fl)}`;
        if (!red) {
          for (let b = 0; b < 3; b++) {
            const qx = px + s * fl * 0.6 * (0.4 + b * 0.3) + (r() - 0.5) * 2, qy = py - fl * (0.4 + b * 0.3), br = Math.max(0.9, w * 0.028);
            berries += `M${f1(qx - br)} ${f1(qy)}a${f1(br)} ${f1(br)} 0 1 0 ${f1(2 * br)} 0a${f1(br)} ${f1(br)} 0 1 0 ${f1(-2 * br)} 0z`;
          }
        }
      }
      if (r() < 0.5) tipsSnow += `M${f1(ex - 1.2)} ${f1(ey + 0.6)}h2.4`;
    }
    const sw = Math.max(0.8, w * 0.03);
    out += `<g fill="none" stroke-linecap="round">${stems.map((d, i) => `<path d="${d}" stroke="${cols[i]}" stroke-width="${f1(sw * 1.25)}"/>`).join('')}` +
      `<path d="${fine}" stroke="${cols[0]}" stroke-width="${f1(sw * 0.7)}"/><path d="${tipsSnow}" stroke="${SNOW}" stroke-width="${f1(sw * 1.3)}"/></g>`;
    if (berries) out += `<path d="${berries}" fill="#cf2b33"/>`;
    // Snow drifted round the foot.
    out += `<path d="M${f1(x - w * 0.42)} ${f1(y + 1)}q${f1(w * 0.18)} ${f1(-h * 0.2)} ${f1(w * 0.42)} ${f1(-h * 0.17)}t${f1(w * 0.42)} ${f1(h * 0.17)}z" fill="${SNOW}"/>`;
  }
  return { markup: out, w, h };
}

// --- the lane behind the pond, its wall and hedges -----------------------------------------------------
const { bot } = creekEdges;
const LANE = { x0: 1025, x1: 3150, fade: 110 };
const laneTop = x => bot(x) + 10;
const laneBot = x => {
  const k = clamp((LANE.x1 - x) / LANE.fade, 0, 1);    // it narrows away to nothing at its far end
  return laneTop(x) + 16 * k;
};
const WALL = { x0: 2262, x1: 3120, h: 15 };
const HEDGES = [[2392, 2548, 8, 18, 52], [2716, 2900, 8, 19, 53], [2960, 3060, 7, 17, 54]];   // [x0, x1, foot below the lane's near edge, height, seed]
const INLET = 2662;

function lanePath(x0, x1) {
  const top = [], under = [];
  for (let x = x0; x <= x1; x += 20) { top.push([x, laneTop(x)]); under.push([x, laneBot(x)]); }
  if (top[top.length - 1][0] !== x1) { top.push([x1, laneTop(x1)]); under.push([x1, laneBot(x1)]); }
  const at = t => top.map(([x], i) => [x, top[i][1] + (under[i][1] - top[i][1]) * t]);
  return {
    surface: smoothPath(top) + 'L' + smoothPath(under.slice().reverse()).slice(1) + 'Z',
    ruts: smoothPath(at(0.36)) + smoothPath(at(0.7)),
    near: smoothPath(under),
    far: smoothPath(top),
  };
}

function laneMarkup(x0, x1, shadowed = true) {
  const p = lanePath(x0, x1);
  return `<path d="${p.surface}" fill="#cfd7ee"/>
    <path d="${p.ruts}" fill="none" stroke="#a7b2d1" stroke-width="1.5" stroke-linecap="round" opacity=".85"/>
    ${shadowed ? `<path d="${p.far}" fill="none" stroke="#8f9bbd" stroke-width="2.2" opacity=".55"/>` : ''}
    <path d="${p.near}" fill="none" stroke="${SNOW}" stroke-width="1.8" opacity=".85"/>`;
}

// A dry-stone wall standing on base(x), h tall, from x0 to x1: two courses
// of rough stones, a row of coping stones set on edge, and snow on top.
export function stoneWall(x0, x1, base, h, seed = 1) {
  const r = makeRng(seed);
  const tones = ['#7c8196', '#6c7286', '#8a8fa2', '#62687c'];
  const stones = tones.map(() => '');
  // Small at this distance: a stone is a quad with its corners knocked off.
  const round = (x, y, w, hh) => {
    const c = Math.min(w, hh) * 0.3;
    return `M${f1(x + c)} ${f1(y)}h${f1(w - 2 * c)}l${f1(c)} ${f1(c)}v${f1(hh - 2 * c)}l${f1(-c)} ${f1(c)}h${f1(-(w - 2 * c))}l${f1(-c)} ${f1(-c)}v${f1(-(hh - 2 * c))}z`;
  };
  const course = h * 0.34;
  for (let row = 0; row < 2; row++) {
    for (let x = x0 + (row ? -r() * h * 0.5 : 0); x < x1; ) {
      const w = h * (0.45 + r() * 0.7), cx = Math.max(x0, x), ex = Math.min(x1, x + w);
      if (ex - cx > 1.5) {
        const b = base((cx + ex) / 2) - row * course;
        stones[Math.floor(r() * tones.length)] += round(cx + 0.4, b - course + 0.4 + (r() - 0.5) * 0.6, ex - cx - 0.8, course - 0.8);
      }
      x += w;
    }
  }
  // Coping stones set on edge along the top: one jagged strip.
  let coping = '';
  {
    const up = [], down = [];
    for (let x = x0; x < x1; ) {
      const w = h * (0.2 + r() * 0.14), hh = h * (0.28 + r() * 0.08), ex = Math.min(x1, x + w), b = base((x + ex) / 2) - 2 * course;
      up.push(`${f1(x + 0.4)} ${f1(b - hh)}`, `${f1(ex - 0.4)} ${f1(b - hh)}`, `${f1(ex)} ${f1(b - hh * 0.6)}`);
      down.unshift(`${f1(ex)} ${f1(b)}`);
      x = ex;
    }
    coping = `M${f1(x0)} ${f1(base(x0) - 2 * course)}L${up.join('L')}L${down.join('L')}Z`;
  }
  // The wall's dark body shows as the gaps between the stones.
  const body = [], foot = [], cap = [], capUnder = [];
  for (let x = x0; x <= x1 + 0.1; x += Math.min(12, (x1 - x0) / 2)) {
    const b = base(x);
    body.push([x, b - h * 0.98]); foot.push([x, b]);
    cap.push([x, b - h - 1.2 - r() * 0.6]); capUnder.push([x, b - h * 0.72 + r() * 1.2]);
  }
  const shape = (a, b) => smoothPath(a) + 'L' + smoothPath(b.slice().reverse()).slice(1) + 'Z';
  let drips = '';
  for (let x = x0 + 4; x < x1 - 3; x += 6 + r() * 14) drips += `M${f1(x - 1.2)} ${f1(base(x) - h * 0.74)}q1.2 ${f1(2 + r() * 2.5)} 2.4 0z`;
  return `<path d="${shape(body, foot)}" fill="#3d4356"/>
    ${stones.map((d, i) => `<path d="${d}" fill="${tones[i]}"/>`).join('')}
    <path d="${coping}" fill="#737a8e"/>
    <path d="${shape(cap, capUnder)}" fill="${SNOW}"/><path d="${drips}" fill="${SNOW}"/>`;
}

// A clipped hedge from x0 to x1 standing on base(x), h tall.
export function hedge(x0, x1, base, h, seed = 1) {
  const r = makeRng(seed);
  const topPts = [], footPts = [];
  const n = Math.max(4, Math.round((x1 - x0) / 14));
  for (let i = 0; i <= n; i++) {
    const x = x0 + (x1 - x0) * i / n, end = Math.min(i, n - i);
    const round = end === 0 ? h * 0.45 : end === 1 ? h * 0.08 : 0;
    topPts.push([x, base(x) - h + round + (r() - 0.5) * 1.6]);
    footPts.push([x, base(x)]);
  }
  const shape = (a, b) => smoothPath(a) + 'L' + smoothPath(b.slice().reverse()).slice(1) + 'Z';
  // Leafy texture: rows of small scallops, darker low down.
  let dark = '', light = '';
  for (let row = 0; row < 3; row++) {
    for (let x = x0 + 3 + row * 2.5; x < x1 - 3; x += 5 + r() * 2) {
      const y = base(x) - h * (0.18 + row * 0.26) + (r() - 0.5) * 2, s = 2.2 + r() * 1.2;
      if (row === 0 || r() < 0.5) dark += `M${f1(x - s)} ${f1(y)}q${f1(s)} ${f1(-s * 1.1)} ${f1(2 * s)} 0z`;
      else light += `M${f1(x - s)} ${f1(y)}q${f1(s)} ${f1(-s)} ${f1(2 * s)} 0z`;
    }
  }
  const capTop = topPts.map(([x, y]) => [x, y - 1.4]);
  const capUnder = topPts.map(([x, y], i) => [x, y + h * (0.22 + r() * 0.14) * (Math.min(i, n - i) === 0 ? 0.3 : 1)]);
  let drips = '';
  for (let x = x0 + 5; x < x1 - 5; x += 7 + r() * 12) {
    const y = topPts[Math.round((x - x0) / (x1 - x0) * n)][1] + h * 0.24;
    drips += `M${f1(x - 1.6)} ${f1(y)}q1.6 ${f1(2.5 + r() * 3)} 3.2 0z`;
  }
  const shadow = footPts.map(([x, y]) => [x, y + 3]);
  return `<path d="${shape(footPts.map(([x, y]) => [x, y - 1]), shadow)}" fill="#7f8bb2" opacity=".5"/>
    <path d="${shape(topPts, footPts)}" fill="#24443a"/>
    <path d="${dark}" fill="#18302a" opacity=".85"/><path d="${light}" fill="#30584a" opacity=".75"/>
    <path d="${shape(capTop, capUnder)}" fill="${SNOW}"/><path d="${drips}" fill="${SNOW}"/>`;
}

// The lane, wall and hedges, drawn at the end of the creek layer, so the
// yard and the sledding hill hide them wherever the land rises in front.
// (Like the yard's pines it is drawn once: no window looks out on it a
// period away.)
function drawLane(layer) {
  g(layer, { class: 'lane' }, laneMarkup(LANE.x0, LANE.x1));
  {
    const lane = g(layer, { class: 'lane-wall' });
    lane.innerHTML = stoneWall(WALL.x0, WALL.x1, laneTop, WALL.h, 51) +
      // Hedges along the near side of the lane, with a gap where the inlet
      // comes through and another by the willow.
      HEDGES.map(([x0, x1, dy, h, s]) => hedge(x0, x1, x => laneBot(x) + dy, h, s)).join('');
    S.scenery.push({
      name: 'stone wall and hedges', x: (WALL.x0 + WALL.x1) / 2, y: laneTop(2600), w: WALL.x1 - WALL.x0, h: WALL.h + 4, node: lane, shake: false,
      // The wall along the lane's far side, and the hedges along the near one: is there any of them at (x, y)?
      at: (x, y) => (x > WALL.x0 && x < WALL.x1 && y < laneTop(x) + 2 && y > laneTop(x) - WALL.h - 3) ||
        HEDGES.some(([x0, x1, dy, h]) => x > x0 && x < x1 && y < laneBot(x) + dy && y > laneBot(x) + dy - h),
    });
  }
}

// Where the lane crosses the pond's inlet: the lane and the wall run over
// a little stone culvert, and the water comes out of its arch on this side.
function culvert(layer) {
  const x0 = INLET - 26, x1 = INLET + 24;
  const ax = INLET - 13, ay = laneBot(INLET) + 11;    // the arch, over the inlet's water
  const face = `M${x0} ${f1(laneBot(x0))}L${x1} ${f1(laneBot(x1))}L${x1 - 2} ${f1(laneBot(x1) + 11)}L${x0 + 2} ${f1(laneBot(x0) + 11)}Z`;
  let stones = '';
  const r = makeRng(55);
  for (let row = 0; row < 2; row++) {
    for (let x = x0 + 1 + row * 3; x < x1 - 2; x += 5 + r() * 3) {
      const y = laneBot(x) + 1 + row * 5;
      stones += `M${f1(x)} ${f1(y)}h${f1(4 + r() * 2)}v3.8h${f1(-(4 + r() * 2))}z`;
    }
  }
  for (const sh of copies(INLET)) {
    const node = g(layer, { class: 'culvert yard-only', transform: sh !== INLET ? `translate(${sh - INLET} 0)` : null });
    node.innerHTML = `
      <path d="${face}" fill="#5c6276"/>
      <path d="${stones}" fill="#767c90"/>
      <path d="M${ax - 11} ${f1(ay + 1)}V${f1(ay - 3)}a11 6.5 0 0 1 22 0V${f1(ay + 1)}Z" fill="#0d1428"/>
      <path d="M${ax - 11} ${f1(ay - 3)}a11 6.5 0 0 1 22 0" fill="none" stroke="#9196a8" stroke-width="1.6"/>
      ${laneMarkup(x0, x1, false)}
      ${stoneWall(x0 - 2, x1 + 2, laneTop, WALL.h + 1, 56)}
      <path d="M${x0} ${f1(laneBot(x0) + 0.5)}L${x1} ${f1(laneBot(x1) + 0.5)}" stroke="${SNOW}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
}

// --- placing it all -------------------------------------------------------------------------------------
// Slots a node into the front group in order of base y.
export function intoFront(node, base) {
  const front = S.world.pinesFront;
  node.dataset.base = base;
  const next = [...front.children].find(c => Number(c.dataset.base) > base);
  front.insertBefore(node, next || null);
}

// Can this stretch of the world be seen from the parlor, through a window,
// the door's glass or the open doorway? Most of the yard can't: from inside
// it is hidden (style.css, .yard-only), which spares painting it as you turn.
export function seenFromRoom(x0, x1, y0, y1) {
  return [...WINDOWS, DOOR].some(({ box: o }) => [-PERIOD, 0, PERIOD].some(k =>
    x1 + k > o.x && x0 + k < o.x + o.w && y1 > o.y && y0 < o.y + o.h));
}

let seed = 300;
// Draws a tree or bush (from `make`, which returns { markup, w, h }) at x's
// copies, putting each copy where `put` says; the copy at x itself is the
// one snowballs can hit.
function place(name, x, y, make, put, shake = true) {
  const s = seed++;
  let main = null;
  for (const cx of copies(x)) {
    const it = make(cx, s);
    const node = g(null, { class: 'scenery' }, it.markup);
    if (!seenFromRoom(cx - it.w / 2, cx + it.w / 2, y - it.h, y)) node.classList.add('yard-only');
    put(node, y);
    if (cx === x) {
      main = { name, x, y, w: it.w, h: it.h, node, shake, crown: it.crown, limbs: it.limbs };
      S.scenery.push(main);
    }
  }
  return main;
}
const tree = (kind, h) => (x, s) => ({ ...bareTree(x, 0, h, kind, s), h, crown: true });
const shrub = (kind, w) => (x, s) => bush(x, 0, w, kind, s);
// The markup is drawn with its foot at y 0; `at` moves it to its place.
const at = (put) => (node, y) => { node.setAttribute('transform', `translate(0 ${f1(y)})`); put(node, y); };
const front = at(intoFront);
const inGroup = group => at(node => group.appendChild(node));

export function init() {
  if (!S.world.creek || !S.world.pinesFront) return;
  S.scenery = [];

  drawLane(S.world.creek);

  // Small bare trees on the far bank among the pines (clear of the town and the moon).
  for (const [x, h, kind] of [[300, 62, 'oak'], [760, 70, 'maple'], [1335, 66, 'oak'], [1500, 58, 'birch'], [2210, 72, 'maple'],
                              [2480, 64, 'oak'], [2770, 76, 'oak'], [2920, 58, 'birch'], [-260, 70, 'maple'], [-430, 60, 'oak'],
                              [-2300, 72, 'oak'], [-2140, 60, 'maple'], [-1250, 66, 'oak'], [-880, 58, 'birch']]) {
    const y = 453 + ((x * 7) % 5);
    place(`far tree at ${x}`, x, y, tree(kind, h), inGroup(S.world.mid), false);
  }
  S.scenery = S.scenery.filter(p => !p.name.startsWith('far'));   // too far off for snowballs

  // Behind the fence, and flanking the bridge's near end (yard layer, behind the sledders).
  const back = inGroup(S.world.yardBack);
  place('boxwood behind the fence', 604, 547, shrub('boxwood', 36), back);
  place('winterberry behind the fence', 738, 548, shrub('winterberry', 40), back);
  place('holly behind the fence', 872, 546, shrub('holly', 34), back);
  place('holly by the bridge', 942, 549, shrub('holly', 30), back);
  place('boxwood by the bridge', 1072, 549, shrub('boxwood', 32), back);
  place('dogwood by the lane', 420, 548, shrub('dogwood', 34), back);

  // Behind the barn and the woodshed, seen from the windows by the buffet.
  const fields = inGroup(S.world.fieldsBack);
  place('oak behind the barn', -2034, 592, tree('oak', 190), fields);
  place('birches behind the woodshed', -1002, 598, tree('birch', 150), fields);

  // The culvert, the willow by the pond and an oak on the hill's far side:
  // after the pond's inlet in the yard layer.
  culvert(S.world.yard);
  const yardEnd = inGroup(S.world.yard);
  place('oak on the hill', 2178, hillY(2178) + 5, tree('oak', 150), yardEnd);
  place('willow by the pond', 2612, 553, tree('willow', 170), yardEnd);

  // In front of the sledders and skaters, among the yard's pines.
  place('birches in the yard', 330, 700, tree('birch', 230), front);
  place('oak in the yard', 640, 716, tree('oak', 290), front);
  place('maple at the foot of the hill', 1560, 718, tree('maple', 200), front);
  place('holly by the clock', 905, 626, shrub('holly', 40), front);
  // In the field between the barn and the woodshed, by the ends of the fence (clear of the snowball gallery).
  place('holly by the barn fence', -1902, 650, shrub('holly', 38), front);
  place('boxwood by the woodshed fence', -1068, 652, shrub('boxwood', 40), front);
  place('holly by the pond', 2288, 642, shrub('holly', 44), front);
  place('winterberry by the pond', 2702, 642, shrub('winterberry', 46), front);
  for (const [x, w, kind] of [[1405, 46, 'boxwood'], [1452, 34, 'boxwood'], [1690, 52, 'boxwood'], [1745, 36, 'holly'], [1880, 44, 'boxwood'], [1922, 30, 'dogwood']]) {
    place(`${kind} at the foot of the hill`, x, 692 + (x % 9), shrub(kind, w), front);
  }
}

export const sceneryApi = { bareTree, bush, LANE, WALL, INLET, laneTop, laneBot };

// For the house (house.js): plants a tree or bush (as above, a hit shakes
// it) in the front group, e.g. plantIn('holly by the porch', x, y, 'holly', 40).
// Returns its entry in S.scenery.
export function plantIn(name, x, y, kind, size) {
  return place(name, x, y, TREES[kind] ? tree(kind, size) : shrub(kind, size), front);
}
