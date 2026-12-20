// The skater in the pond game, drawn as a turntable. The body is a simple
// figure in three dimensions (centimetres; y up, z the way they face, x to
// their left), turned to one of 16 facing angles and drawn side-on. Going
// round, the face, the coat's buttons and the scarf's knot slide round and
// hide, and the back of the hair, the hat and the coat's back seam and
// half-belt come into view; arms and legs pass in front of or behind the
// body. Nothing is squashed flat or flipped. Poses (glide, push, crouch, the
// tricks, a fall) are joint positions, blended into one another.

import { g, el, f1, setAttr, smoothPath, clamp, mix } from '../core/util.js';

export const VIEWS = 16;
const STEP = (Math.PI * 2) / VIEWS;
// The view (0..15) nearest a facing angle (0 faces you; a quarter turn faces right).
export const viewOf = th => ((Math.round(th / STEP) % VIEWS) + VIEWS) % VIEWS;

const HIP_Y = 80, HIP_X = 8.5;
const SHOULDER = [18, 127, 0];
const NECK = [124, 141];            // the neck, bottom and top
const HEAD_Y = 151, R = 13;         // the head's middle and radius
// The coat's cross-sections, hem to shoulders: [y, half-width, half-depth].
const COAT = [[63, 21.5, 15.5], [76, 17.5, 12.5], [90, 15, 11], [111, 17, 12], [125, 18.5, 10.5]];
const SCARF_Y = 131;

// --- poses ----------------------------------------------------------------------------------------
// A pose: { drop (how far the hips sink), pitch (lean forward, radians),
// legs: [[knee, ankle, foot direction] for x > 0, then x < 0], arms: [[elbow, hand], ...] }.
// Arms and the scarf are given as if standing upright; drop and pitch then move them with the body.
const neg = ([x, y, z]) => [-x, y, z];
const sym = ({ drop = 0, pitch = 0, knee, ankle, dir = [0, 0, 1], elbow, hand }) => ({
  drop, pitch,
  legs: [[knee, ankle, dir], [neg(knee), neg(ankle), neg(dir)]],
  arms: [[elbow, hand], [neg(elbow), neg(hand)]],
});
// The same pose the other way about (left for right).
const mirror = p => ({
  drop: p.drop, pitch: p.pitch,
  legs: [p.legs[1].map(neg), p.legs[0].map(neg)],
  arms: [p.arms[1].map(neg), p.arms[0].map(neg)],
});

const pushL = {
  drop: 5, pitch: 0.24,
  legs: [[[24, 42, -6], [36, 9, -22], [0.55, 0, 0.83]], [[-8, 40, 13], [-8.5, 10, 2], [0, 0, 1]]],
  arms: [[[29, 104, -10], [37, 89, -25]], [[-24, 108, 14], [-18, 97, 30]]],
};

export const POSES = {
  glide: sym({ pitch: 0.14, knee: [9, 43, 6], ankle: [9.5, 10, 0], elbow: [30, 107, 2], hand: [40, 91, 9] }),
  pushL,
  pushR: mirror(pushL),
  crouch: sym({ drop: 15, pitch: 0.32, knee: [10, 39, 17], ankle: [9.5, 10, 0], elbow: [27, 101, -8], hand: [32, 86, -22] }),
  air: sym({ pitch: 0.06, knee: [8.5, 45, 8], ankle: [8, 13, -2], elbow: [33, 121, 0], hand: [52, 133, 4] }),
  star: sym({ knee: [24, 46, 0], ankle: [38, 15, 0], elbow: [31, 146, 0], hand: [44, 168, 2] }),
  tuck: sym({ pitch: 0.35, knee: [10, 88, 30], ankle: [9, 60, 8], elbow: [22, 104, 22], hand: [12, 88, 36] }),
  spin: sym({ knee: [5, 45, 3], ankle: [3.5, 12, 0], elbow: [20, 112, 14], hand: [-3, 119, 21] }),
  split: {
    drop: 0, pitch: 0.06,
    legs: [[[9, 74, 36], [9, 60, 70], [0, 0.25, 1]], [[-9, 56, -30], [-9, 50, -66], [0, 0.5, 0.85]]],
    arms: [[[33, 123, 0], [58, 128, 0]], [[-33, 123, 0], [-58, 128, 0]]],
  },
  sit: sym({ drop: 66, pitch: -0.25, knee: [12, 22, 36], ankle: [16, 10, 66], dir: [0, 0.55, 0.83], elbow: [27, 104, -16], hand: [30, 72, -24] }),
};

// A blend of two poses (w from 0, all a, to 1, all b).
export function mixPose(a, b, w) {
  if (w <= 0) return a;
  if (w >= 1) return b;
  const m = (p, q) => (Array.isArray(p) ? p.map((v, i) => m(v, q[i])) : p + (q - p) * w);
  return { drop: m(a.drop, b.drop), pitch: m(a.pitch, b.pitch), legs: m(a.legs, b.legs), arms: m(a.arms, b.arms) };
}

// Wobbling, about to fall (or bumped): knees bent, rocking, arms going round like windmills.
export function wobblePose(t) {
  const base = mixPose(POSES.glide, POSES.crouch, 0.45);
  const arm = (side, ph) => {
    const a = ph, sh = SHOULDER;
    const elbow = [side * (sh[0] + Math.cos(a) * 24), sh[1] + Math.sin(a) * 24, 4];
    const hand = [elbow[0] + side * Math.cos(a + 0.5) * 22, elbow[1] + Math.sin(a + 0.5) * 22, 8];
    return [elbow, hand];
  };
  return { ...base, pitch: 0.1 + Math.sin(t * 9) * 0.18, arms: [arm(1, t * 15), arm(-1, t * 15 + 2.2)] };
}

// --- vectors ---------------------------------------------------------------------------------------
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => add(a, mul(sub(b, a), t));
const pt = p => `${f1(p[0])} ${f1(p[1])}`;

// --- the figure -------------------------------------------------------------------------------------
// look: { coat, coatDark, trim, tights, boots, skin, hat: 'bobble' | 'muffs', hatColor, hatBand, scarf: [a, b], hair }
export function makeFigure(parent, look) {
  const root = g(parent, { class: 'skater' });
  const outline = mix(look.boots, '#3a3f52', 0.55);
  const P = {};

  // Legs: tights, then the boot (outlined) and its blade.
  P.legs = [0, 1].map(() => {
    const n = g(root, { class: 'leg' });
    return {
      n,
      thigh: el('path', { stroke: look.tights, 'stroke-width': 11.5, 'stroke-linecap': 'round', fill: 'none' }, n),
      shin: el('path', { stroke: look.tights, 'stroke-width': 9.5, 'stroke-linecap': 'round', fill: 'none' }, n),
      bootLine: el('path', { stroke: outline, 'stroke-width': 11.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, n),
      boot: el('path', { stroke: look.boots, 'stroke-width': 9.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, n),
      laces: el('path', { stroke: mix(look.boots, '#7a8296', 0.45), 'stroke-width': 1.3, 'stroke-linecap': 'round', fill: 'none' }, n),
      // No blades (look.blades === false): plain boots, as on the sledders.
      posts: look.blades === false ? null : el('path', { stroke: '#8e97ac', 'stroke-width': 1.8, fill: 'none' }, n),
      blade: look.blades === false ? null : el('path', { fill: '#dfe6f4', stroke: '#9aa4b8', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }, n),
    };
  });
  // Arms: a sleeve (outlined), a cuff and a mitten.
  P.arms = [0, 1].map(() => {
    const n = g(root, { class: 'arm' });
    return {
      n,
      line: el('path', { stroke: look.coatDark, 'stroke-width': 11, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, n),
      sleeve: el('path', { stroke: look.coat, 'stroke-width': 8.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, n),
      cuff: el('path', { stroke: look.trim, 'stroke-width': 9.4, 'stroke-linecap': 'butt', fill: 'none' }, n),
      mitten: el('circle', { r: 4.8, fill: look.scarf[0], stroke: mix(look.scarf[0], '#000000', 0.3), 'stroke-width': 0.8 }, n),
    };
  });
  // The scarf's loose end.
  {
    const n = g(root, { class: 'tail' });
    P.tail = {
      n,
      band: el('path', { stroke: look.scarf[0], 'stroke-width': 6.6, 'stroke-linecap': 'round', fill: 'none' }, n),
      stripe: el('path', { stroke: look.scarf[1], 'stroke-width': 6.6, 'stroke-dasharray': '2 5', fill: 'none' }, n),
    };
  }
  // The coat, with the neck and scarf above it.
  {
    const n = g(root, { class: 'torso' });
    P.torso = {
      n,
      neck: el('path', { stroke: look.skin, 'stroke-width': 9, 'stroke-linecap': 'round', fill: 'none' }, n),
      coat: el('path', { fill: look.coat, stroke: look.coatDark, 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, n),
      light: el('path', { fill: '#ffffff', opacity: 0.08 }, n),
      shade: el('path', { fill: '#000000', opacity: 0.15 }, n),
      pockets: el('path', { stroke: look.coatDark, 'stroke-width': 2.6, 'stroke-linecap': 'round', fill: 'none' }, n),
      front: el('path', { stroke: look.coatDark, 'stroke-width': 1.2, opacity: 0.75, fill: 'none' }, n),
      seam: el('path', { stroke: look.coatDark, 'stroke-width': 1.2, opacity: 0.7, fill: 'none' }, n),
      belt: el('path', { stroke: look.coatDark, 'stroke-width': 3.6, 'stroke-linecap': 'round', fill: 'none' }, n),
      beltDots: el('path', { stroke: look.trim, 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }, n),
      buttons: [0, 1, 2].map(() => el('ellipse', { ry: 1.6, fill: look.trim }, n)),
      hem: el('path', { stroke: look.trim, 'stroke-width': 4.6, 'stroke-linecap': 'round', fill: 'none' }, n),
      wrap: el('rect', { height: 9, rx: 3.6, fill: look.scarf[0] }, n),
      wrapStripes: el('path', { stroke: look.scarf[1], 'stroke-width': 1.7, fill: 'none' }, n),
      knot: el('ellipse', { rx: 4, ry: 4.4, fill: look.scarf[0], stroke: mix(look.scarf[0], '#000000', 0.25), 'stroke-width': 0.7 }, n),
    };
  }
  // The head: what lies behind it, the face, the hair, the hat or earmuffs, and what lies in front.
  {
    const n = g(root, { class: 'head' });
    const H = P.head = { n };
    H.back = g(n);
    el('circle', { r: R, fill: look.skin }, n);
    el('path', { d: `M${R * 0.45} ${-R * 0.75}A${R} ${R} 0 0 1 ${R * 0.45} ${R * 0.75}A${R * 0.8} ${R} 0 0 0 ${R * 0.45} ${-R * 0.75}Z`, fill: '#000000', opacity: 0.08 }, n);
    const face = g(n, { class: 'face' });
    H.eyes = [0, 1].map(() => el('ellipse', { cy: -1, ry: 1.7, fill: '#2a2226' }, face));
    H.cheeks = [0, 1].map(() => el('ellipse', { cy: 3.6, ry: 2.2, fill: '#e88a8a', opacity: 0.45 }, face));
    H.nose = el('circle', { cy: 1.6, r: 1.8, fill: mix(look.skin, '#b0603a', 0.3) }, face);
    H.mouth = el('path', { stroke: '#8a3a3a', 'stroke-width': 0.9, 'stroke-linecap': 'round', fill: 'none' }, face);
    H.oh = el('ellipse', { cy: 6.4, rx: 1.3, ry: 1.8, fill: '#7a2a2a', display: 'none' }, face);
    H.hair = el('path', { fill: look.hair }, n);
    if (look.hat === 'bobble') {
      el('path', { d: `M${-f1(Math.sqrt(14.2 ** 2 - 36))} -6A14.2 14.2 0 0 1 ${f1(Math.sqrt(14.2 ** 2 - 36))} -6Z`, fill: look.hatColor }, n);
      H.knit = el('path', { stroke: mix(look.hatColor, '#5a4a3a', 0.35), 'stroke-width': 0.9, opacity: 0.7, fill: 'none' }, n);
      el('rect', { x: -9.6, y: -13, width: 19.2, height: 2.2, fill: look.hatBand, opacity: 0.9 }, n);
      el('rect', { x: -14.4, y: -9.2, width: 28.8, height: 5.8, rx: 2.9, fill: look.hatBand }, n);
      H.ribs = el('path', { stroke: mix(look.hatBand, '#000000', 0.3), 'stroke-width': 1, fill: 'none' }, n);
      el('circle', { cy: -17.4, r: 4.4, fill: look.hatColor }, n);
      el('circle', { cx: 1.2, cy: -16.4, r: 2.6, fill: mix(look.hatColor, '#8a7a6a', 0.3), opacity: 0.6 }, n);
    } else {
      // Hair parted and pulled back, with a ponytail; earmuffs on a band over the top.
      H.part = el('path', { stroke: mix(look.hair, '#ffffff', 0.18), 'stroke-width': 0.9, fill: 'none' }, n);
      H.pony = g(H.back);
      H.ponyHair = el('ellipse', { rx: 4.4, ry: 7.6, fill: look.hair }, H.pony);
      H.ponyTie = el('circle', { r: 2.2, fill: look.hatColor }, H.pony);
      H.band = el('path', { stroke: '#3a3a44', 'stroke-width': 2.4, 'stroke-linecap': 'round', fill: 'none' }, n);
      H.muffs = [0, 1].map(() => el('ellipse', { ry: 5, fill: look.hatColor, stroke: mix(look.hatColor, '#000000', 0.35), 'stroke-width': 1 }, H.back));
    }
    H.front = g(n);
  }

  const last = { order: '' };
  const body = [P.legs[0].n, P.legs[1].n, P.arms[0].n, P.arms[1].n, P.tail.n];

  // st: { th (facing), pose, X, Y, k (scale), lift (px), lean (degrees), wind (0..1), oh (mouth open),
  // exact (turn to th itself, not the nearest of the 16 views: the sledder, who turns a little at a time) }
  function update(st) {
    const v = viewOf(st.th), a = st.exact ? st.th : v * STEP, c = Math.cos(a), s = Math.sin(a);
    const pose = st.pose, cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
    // Projected: [screen x, screen y, depth towards you].
    const pr = ([x, y, z]) => [x * c + z * s, -y, z * c - x * s];
    // The upper body: pitched forward about the hips, and sunk with them.
    const up = ([x, y, z]) => { const dy = y - HIP_Y; return [x, HIP_Y + dy * cp - z * sp - pose.drop, dy * sp + z * cp]; };
    const items = [];

    // Legs.
    const T = 0.9 * Math.hypot(15.5 * c, 21.5 * s);
    pose.legs.forEach(([knee, ankle, dir0], i) => {
      const L = P.legs[i], side = i ? -1 : 1;
      const hip = [side * HIP_X, HIP_Y - pose.drop, 0];
      const dir = norm(dir0);
      let down = sub([0, -1, 0], mul(dir, -dir[1]));
      down = norm(down);
      const kp = pr(knee), ap = pr(ankle), hp = pr(hip);
      setAttr(L.thigh, 'd', `M${pt(hp)}L${pt(kp)}`);
      setAttr(L.shin, 'd', `M${pt(kp)}L${pt(ap)}`);
      const top = pr(lerp3(ankle, knee, 0.34));
      const toe = pr(add(add(ankle, mul(dir, 11)), mul(down, 2.5)));
      const heel = pr(add(add(ankle, mul(dir, -3)), mul(down, 3)));
      const boot = `M${pt(top)}L${pt(heel)}L${pt(toe)}`;
      setAttr(L.bootLine, 'd', boot);
      setAttr(L.boot, 'd', boot);
      // The blade: a thin steel plate under the boot, its toe curled up.
      const b0 = add(add(ankle, mul(dir, -7)), mul(down, 9.8)), b1 = add(add(ankle, mul(dir, 15)), mul(down, 9.8));
      const curlC = add(b1, mul(dir, 4.6)), curlE = add(add(b1, mul(dir, 3.2)), mul(down, -4.4));
      const t0 = add(b0, mul(down, -2.6)), t1 = add(b1, mul(down, -2.6));
      if (L.blade) setAttr(L.blade, 'd', `M${pt(pr(b0))}L${pt(pr(b1))}Q${pt(pr(curlC))} ${pt(pr(curlE))}L${pt(pr(t1))}L${pt(pr(t0))}Z`);
      // Laces up the front of the boot (they turn edge-on from the side).
      const across = mul(norm([dir[2], 0, -dir[0]]), 2.6);
      let laces = '';
      for (const f of [0.2, 0.5, 0.8]) {
        const m = add(lerp3(ankle, lerp3(ankle, knee, 0.34), f), mul(dir, 4.4));
        laces += `M${pt(pr(add(m, across)))}L${pt(pr(sub(m, across)))}`;
      }
      setAttr(L.laces, 'd', laces);
      setAttr(L.laces, 'display', pr(add(ankle, dir))[2] - ap[2] > 0.2 ? 'inline' : 'none');
      const p0 = add(add(ankle, mul(dir, -3)), mul(down, 5)), p1 = add(add(ankle, mul(dir, 9)), mul(down, 4.6));
      if (L.posts) setAttr(L.posts, 'd', `M${pt(pr(p0))}L${pt(pr(add(p0, mul(down, 4.8))))}M${pt(pr(p1))}L${pt(pr(add(p1, mul(down, 5))))}`);
      items.push({ n: L.n, d: kp[2], front: kp[2] > T });
    });

    // Arms.
    pose.arms.forEach(([elbow0, hand0], i) => {
      const A = P.arms[i], side = i ? -1 : 1;
      const sh = up([side * SHOULDER[0], SHOULDER[1], SHOULDER[2]]), el0 = up(elbow0), ha = up(hand0);
      const sp_ = pr(sh), ep = pr(el0), hp = pr(ha);
      const d = `M${pt(sp_)}L${pt(ep)}L${pt(hp)}`;
      setAttr(A.line, 'd', d);
      setAttr(A.sleeve, 'd', d);
      setAttr(A.cuff, 'd', `M${pt(pr(lerp3(ha, el0, 0.3)))}L${pt(pr(lerp3(ha, el0, 0.16)))}`);
      setAttr(A.mitten, 'cx', f1(hp[0]));
      setAttr(A.mitten, 'cy', f1(hp[1]));
      const depth = Math.max(sp_[2], ep[2], hp[2]);
      items.push({ n: A.n, d: depth, front: depth > 11 });
    });

    // The scarf's end: hanging down the front, or streaming out behind.
    {
      const w = clamp(st.wind ?? 0, 0, 1);
      const anchor = up([-4.4, SCARF_Y - 1, 8.6]);
      const mid = up(lerp3([-5.5, 117, 12.5], [-6, 126, -8], w)), end = up(lerp3([-6, 103, 13], [-7, 122, -32], w));
      const d = `M${pt(pr(anchor))}Q${pt(pr(mid))} ${pt(pr(end))}`;
      setAttr(P.tail.band, 'd', d);
      setAttr(P.tail.stripe, 'd', d);
      const depth = (pr(anchor)[2] + pr(mid)[2]) / 2;
      items.push({ n: P.tail.n, d: depth, front: depth > 0 });
    }

    // The coat.
    {
      const B = P.torso;
      const secs = COAT.map(([y, ha, hb]) => {
        const [cx, cy] = pr(up([0, y, 0]));
        return { y, a: ha, b: hb, cx, cy, w: Math.hypot(ha * c, hb * s), front: pr(up([0, y, hb])), back: pr(up([0, y, -hb])) };
      });
      const nb = pr(up([0, NECK[0] + 8, 0])), nt = pr(up([0, NECK[1], 0]));
      setAttr(B.neck, 'd', `M${pt(nb)}L${pt(nt)}`);
      const lefts = secs.map(q => [q.cx - q.w, q.cy]), rights = secs.map(q => [q.cx + q.w, q.cy]);
      const neckW = Math.hypot(8.5 * c, 7.5 * s), ns = pr(up([0, NECK[0] + 9, 0]));
      const hem = secs[0];
      const loop = [...lefts, [ns[0] - neckW, ns[1]], [ns[0] + neckW, ns[1]], ...rights.slice().reverse(), [hem.cx, hem.cy + 3]];
      setAttr(B.coat, 'd', smoothPath(loop, true));
      const inner = secs.map(q => [q.cx + q.w * 0.4, q.cy]);
      setAttr(B.shade, 'd', smoothPath(inner) + 'L' + smoothPath(rights.slice().reverse()).slice(1) + 'Z');
      const lit = secs.map(q => [q.cx - q.w * 0.55, q.cy]);
      setAttr(B.light, 'd', smoothPath(lefts) + 'L' + smoothPath(lit.slice().reverse()).slice(1) + 'Z');
      setAttr(B.hem, 'd', `M${f1(hem.cx - hem.w)} ${f1(hem.cy)}Q${f1(hem.cx)} ${f1(hem.cy + 6)} ${f1(hem.cx + hem.w)} ${f1(hem.cy)}`);
      // Down the front: the opening and three buttons, while the front is towards you.
      const showFront = c > 0.12;
      setAttr(B.front, 'display', showFront ? 'inline' : 'none');
      if (showFront) setAttr(B.front, 'd', smoothPath(secs.slice(1).map(q => q.front.slice(0, 2))));
      const bAt = y => { // the front's middle at height y
        const i = COAT.findIndex(([yy]) => yy >= y);
        const [y0, , b0] = COAT[i - 1], [y1, , b1] = COAT[i];
        return pr(up([0, y, b0 + (b1 - b0) * (y - y0) / (y1 - y0)]));
      };
      [119, 105, 92].forEach((y, i) => {
        const b = B.buttons[i];
        setAttr(b, 'display', c > 0.15 ? 'inline' : 'none');
        if (c > 0.15) { const p = bAt(y); setAttr(b, 'cx', f1(p[0])); setAttr(b, 'cy', f1(p[1])); setAttr(b, 'rx', f1(1.6 * clamp(c, 0.35, 1))); }
      });
      // Pockets on the front, low down at either side.
      let pk = '';
      for (const sd of [1, -1]) {
        const ph = sd * 1.05, ha = 16.5, hb = 12;
        const p = [ha * Math.sin(ph), 80, hb * Math.cos(ph)];
        const n0 = norm([Math.sin(ph) / ha, 0, Math.cos(ph) / hb]);
        if (n0[2] * c - n0[0] * s < 0.2) continue;
        const t = mul(norm([Math.cos(ph) * ha, 0, -Math.sin(ph) * hb]), 5);
        pk += `M${pt(pr(up(add(p, t))))}L${pt(pr(up(sub(p, t))))}`;
      }
      setAttr(B.pockets, 'd', pk || 'M0 0');
      setAttr(B.pockets, 'display', pk ? 'inline' : 'none');
      // Down the back: the seam and a half-belt with two buttons.
      const showBack = c < -0.12;
      setAttr(B.seam, 'display', showBack ? 'inline' : 'none');
      setAttr(B.belt, 'display', showBack ? 'inline' : 'none');
      setAttr(B.beltDots, 'display', showBack ? 'inline' : 'none');
      if (showBack) {
        setAttr(B.seam, 'd', smoothPath(secs.slice(0, 4).map(q => q.back.slice(0, 2))));
        const e0 = pr(up([15 * Math.sin(0.95), 92, -11 * Math.cos(0.95)])), e1 = pr(up([-15 * Math.sin(0.95), 92, -11 * Math.cos(0.95)]));
        const mid = pr(up([0, 92, -11.6]));
        setAttr(B.belt, 'd', `M${pt(e0)}Q${pt(mid)} ${pt(e1)}`);
        const dot = p => `M${f1(p[0])} ${f1(p[1])}h.01`;
        setAttr(B.beltDots, 'd', dot(lerp3(e0, e1, 0.12)) + dot(lerp3(e0, e1, 0.88)));
      }
      // The scarf, wound round the neck, its stripes going round with it, and the knot.
      const sc = pr(up([0, SCARF_Y, 0])), sw = Math.hypot(10.5 * c, 9.5 * s);
      setAttr(B.wrap, 'x', f1(sc[0] - sw));
      setAttr(B.wrap, 'y', f1(sc[1] - 4.5));
      setAttr(B.wrap, 'width', f1(sw * 2));
      let stripes = '';
      for (let k = 0; k < 8; k++) {
        const ph = (k / 8) * Math.PI * 2 + 0.2;
        if (Math.cos(ph + a) < 0.15) continue;
        const x = sc[0] + sw * Math.sin(ph + a);
        stripes += `M${f1(x)} ${f1(sc[1] - 4)}v8`;
      }
      setAttr(B.wrapStripes, 'd', stripes || 'M0 0');
      const kn = pr(up([-4.4, SCARF_Y, 9]));
      setAttr(B.knot, 'display', kn[2] > 1 ? 'inline' : 'none');
      setAttr(B.knot, 'cx', f1(kn[0]));
      setAttr(B.knot, 'cy', f1(kn[1] + 1));
    }

    // The head.
    {
      const H = P.head;
      const hc = pr(up([0, HEAD_Y, 0]));
      setAttr(H.n, 'transform', `translate(${f1(hc[0])} ${f1(hc[1])})`);
      // The face: a feature at angle ph round from the front is at x = r sin(ph + a), seen while cos(ph + a) > 0.
      const feat = (node, ph, r, show, rx0) => {
        const cc = Math.cos(ph + a), on = cc > show;
        setAttr(node, 'display', on ? 'inline' : 'none');
        if (!on) return;
        setAttr(node, 'cx', f1(r * Math.sin(ph + a)));
        if (rx0) setAttr(node, 'rx', f1(rx0 * clamp(cc, 0.3, 1)));
      };
      feat(H.eyes[0], 0.52, R * 0.98, 0.1, 1.3);
      feat(H.eyes[1], -0.52, R * 0.98, 0.1, 1.3);
      feat(H.cheeks[0], 0.74, R * 0.95, 0.2, 2.2);
      feat(H.cheeks[1], -0.74, R * 0.95, 0.2, 2.2);
      feat(H.nose, 0, R + 0.6, -0.15);
      const mc = Math.cos(a), mx = R * 0.93 * Math.sin(a), mw = 2.8 * clamp(mc, 0.2, 1);
      setAttr(H.mouth, 'display', !st.oh && mc > 0.25 ? 'inline' : 'none');
      setAttr(H.mouth, 'd', `M${f1(mx - mw)} 6q${f1(mw)} ${f1(1.8)} ${f1(mw * 2)} 0`);
      setAttr(H.oh, 'display', st.oh && mc > 0.25 ? 'inline' : 'none');
      setAttr(H.oh, 'cx', f1(mx));
      // The hair, round the back and over the top.
      setAttr(H.hair, 'd', hairPath(R + 0.4, a, look.hat === 'bobble' ? 0.45 : 0.9));
      if (H.knit) {
        let knit = '', ribs = '';
        for (let k = 0; k < 12; k++) {
          const ph = (k / 12) * Math.PI * 2;
          if (Math.cos(ph + a) < 0.2) continue;
          const sx = Math.sin(ph + a);
          knit += `M${f1(13.2 * sx)} -9.4Q${f1(10 * sx)} -13.6 ${f1(4.2 * sx)} -15.4`;
          ribs += `M${f1(14.2 * sx)} -8.4v4.2`;
        }
        setAttr(H.knit, 'd', knit || 'M0 0');
        setAttr(H.ribs, 'd', ribs || 'M0 0');
      }
      if (H.band) {
        // The earmuffs' band over the top, from ear to ear.
        const e = Math.abs(14 * c);
        setAttr(H.band, 'd', `M${f1(-e)} -1A${f1(Math.max(0.4, e))} 14.6 0 0 1 ${f1(e)} -1`);
        [1, -1].forEach((sd, i) => {
          const m = H.muffs[i], x = sd * 14 * c, d = -sd * 14 * s;
          setAttr(m, 'cx', f1(x));
          setAttr(m, 'cy', 0.6);
          setAttr(m, 'rx', f1(1.8 + 3.4 * Math.abs(s)));
          const slot = d > 0 ? H.front : H.back;
          if (m.parentNode !== slot) slot.appendChild(m);
        });
        // A parting on the near side of the top, and the ponytail behind.
        const px = 6 * Math.sin(0.5 + a);
        setAttr(H.part, 'display', Math.cos(0.5 + a) > 0 ? 'inline' : 'none');
        setAttr(H.part, 'd', `M${f1(px * 0.4)} -13.4Q${f1(px)} -10 ${f1(px * 1.6)} -6.2`);
        const ponyX = -15 * s, ponyD = -15 * c;
        setAttr(H.ponyHair, 'cx', f1(ponyX));
        setAttr(H.ponyHair, 'cy', 3);
        setAttr(H.ponyTie, 'cx', f1(ponyX * 0.92));
        setAttr(H.ponyTie, 'cy', -3);
        const slot = ponyD > 2 ? H.front : H.back;
        if (H.pony.parentNode !== slot) slot.prepend(H.pony);
      }
    }

    // Draw order: what is behind the coat, the coat, what is in front of it, then the head.
    const backs = items.filter(i => !i.front).sort((p, q) => p.d - q.d);
    const fronts = items.filter(i => i.front).sort((p, q) => p.d - q.d);
    const order = [...backs.map(i => i.n), P.torso.n, ...fronts.map(i => i.n), P.head.n];
    const key = order.map(n => (n === P.torso.n ? 't' : n === P.head.n ? 'h' : body.indexOf(n))).join('');
    if (key !== last.order) {
      last.order = key;
      for (const n of order) root.appendChild(n);
    }

    setAttr(root, 'transform', `translate(${f1(st.X)} ${f1(st.Y - (st.lift || 0))}) scale(${st.k.toFixed(3)})${st.lean ? ` rotate(${f1(st.lean)})` : ''}`);
    return v;
  }

  return { root, update, look };
}

// The hair on a head of radius r facing angle a: the part of the head on
// the far side of a plane through its middle, tipped back (`tip`, radians
// from upright), so the hair covers the back and the top, down to a hairline
// across the forehead and to the nape behind. Seen from any angle, it is the
// visible half of the circle where that plane cuts the head, closed by the
// head's outline on the hair's side.
function hairPath(r, a, tip) {
  const c = Math.cos(a), s = Math.sin(a);
  const n = [0, Math.sin(tip), -Math.cos(tip)];          // the hair is where p . n > 0
  const u = [1, 0, 0], v = [0, -Math.cos(tip), -Math.sin(tip)];
  // The cut, and the part of it towards you.
  const N = 48, pts = [];
  let start = -1;
  const vis = [];
  for (let i = 0; i < N; i++) {
    const ph = (i / N) * Math.PI * 2, cp = Math.cos(ph), sp = Math.sin(ph);
    const p = [r * (cp * u[0] + sp * v[0]), r * (cp * u[1] + sp * v[1]), r * (cp * u[2] + sp * v[2])];
    pts.push([p[0] * c + p[2] * s, -p[1]]);
    vis.push(p[2] * c - p[0] * s >= 0);
  }
  for (let i = 0; i < N; i++) if (vis[i] && !vis[(i + N - 1) % N]) { start = i; break; }
  if (start < 0) return 'M0 0';
  const arc = [];
  for (let k = 0; k < N && vis[(start + k) % N]; k++) arc.push(pts[(start + k) % N]);
  // Round the outline from the arc's end back to its start, on the hair's side.
  const ang = ([x, y]) => Math.atan2(y, x);
  const a0 = ang(arc[arc.length - 1]), a1 = ang(arc[0]);
  const onHair = t => { // the outline point at screen angle t, in the head's own terms
    const X = r * Math.cos(t), Y = r * Math.sin(t);
    const q = [X * c, -Y, X * s];
    return q[0] * n[0] + q[1] * n[1] + q[2] * n[2] > 0;
  };
  let span = ((a1 - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  let dir = 1;
  if (!onHair(a0 + span / 2)) { dir = -1; span = Math.PI * 2 - span; }
  const steps = Math.max(2, Math.ceil(span / 0.2));
  const rim = [];
  for (let k = 1; k < steps; k++) { const t = a0 + dir * span * k / steps; rim.push([r * Math.cos(t), r * Math.sin(t)]); }
  return 'M' + [...arc, ...rim].map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L') + 'Z';
}
