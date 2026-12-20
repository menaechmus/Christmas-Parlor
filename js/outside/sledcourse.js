// The two sledding runs, as data. Distances are metres: z down the hill from
// the start line, x across it (right is +). Each run's middle line is given
// every `seg` metres, with its width; everything on the run is placed by how
// far down it is and how far off the middle line (`off`), or, beside the run,
// by which side and how far out from the edge. The trees and bushes along the
// edges are scattered from a fixed seed, so a run is the same every time and
// a best time means the same thing.

import { makeRng, clamp } from '../core/util.js';

export const COURSES = {
  easy: {
    key: 'easy', name: 'Candy Cane Lane', blurb: 'Wide and gentle, 10 gates',
    seed: 4101, slope: 3.0, finish: 600, gateW: 5,
    seg: 50, z0: -100,
    x: [0, 0, 0, 3, 12, 20, 20, 10, -2, -12, -15, -8, 2, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6],
    w: [20, 18, 18, 17, 16, 16, 16, 16, 16, 16, 16, 16, 16, 18, 26, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    gates: [[60, 3], [110, -3], [160, 3], [210, -3], [260, 3], [300, -3], [390, 3], [440, -3], [490, 3], [535, -3]],
    obstacles: [[85, 0, 'snowman'], [135, -5, 'rock'], [185, 4, 'hay'], [235, -2, 'log'], [282, 5, 'rock'], [365, -4, 'crates'], [415, 3, 'snowman'], [465, -5, 'hay'], [515, 1, 'rock']],
    ramps: [[338, 0]],
    creek: null,
    gifts: [[72, -4], [148, 6], [228, 3], [322, -5], [360, 0], [405, -6], [455, 4], [500, -2], [548, 5]],
    crossings: [{ z: 196, kind: 'hare', n: 2, from: -1, speed: 3.4 }, { z: 426, kind: 'hare', n: 1, from: 1, speed: 3.8 }],
    watchers: [[120, -1, 'cardinals'], [270, 1, 'owl'], [380, 1, 'cardinals'], [480, -1, 'hare']],
    arches: [150, 450],
    lanterns: 70,
    pieces: [[318, 1, 'gingerbread', 9], [252, -1, 'snowman', 3], [470, 1, 'snowman', 3.5]],
  },
  hard: {
    key: 'hard', name: 'Reindeer Ridge', blurb: 'Narrow and twisting, 16 gates, a creek to jump',
    seed: 5202, slope: 3.6, finish: 940, gateW: 4.2,
    seg: 40, z0: -80,
    x: [0, 0, 0, 6, 18, 22, 12, -4, -16, -20, -10, 6, 18, 20, 10, 4, 4, 4, -8, -20, -24, -14, 0, 12, 16, 10, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
    w: [18, 15, 14, 13, 13, 12, 12, 13, 12, 12, 13, 12, 12, 13, 13, 14, 14, 14, 13, 12, 12, 12, 13, 12, 12, 16, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    gates: [[45, 2.5], [85, -2.5], [125, 3], [205, 2.5], [245, -3], [290, 2.5], [330, -2.5], [375, 2.5], [455, 2.5], [500, -2], [590, 2.5], [630, -2.5], [670, 3], [760, 2.5], [805, -2.5], [895, -2]],
    obstacles: [[65, 0, 'snowman'], [105, -4, 'rock'], [148, 2, 'log'], [185, -2, 'hay'], [225, 4, 'rock'], [268, -1, 'crates'], [310, 3, 'snowman'], [352, -4, 'rock'], [395, 2, 'log'], [435, -3, 'hay'], [475, 4, 'rock'], [515, -4, 'snowman'], [610, 0, 'rock'], [650, 4, 'hay'], [692, -3, 'log'], [735, 2, 'crates'], [780, -4, 'rock'], [828, 3, 'snowman'], [870, -2, 'hay'], [915, 4, 'rock']],
    ramps: [[532, 0], [788, 1]],
    creek: [540, 548],
    gifts: [[55, -5], [115, 5], [162, -3], [240, 1], [300, -5], [345, 4], [425, -1], [492, 5], [566, 0], [640, -5], [702, 4], [808, 1], [860, -4], [905, 3]],
    crossings: [{ z: 262, kind: 'reindeer', n: 3, from: 1, speed: 3.6 }, { z: 402, kind: 'fox', n: 1, from: -1, speed: 5.2 }, { z: 656, kind: 'deer', n: 1, from: 1, speed: 4.6 }, { z: 842, kind: 'hare', n: 2, from: -1, speed: 3.6 }],
    watchers: [[100, -1, 'cardinals'], [232, 1, 'owl'], [370, 1, 'cardinals'], [480, -1, 'hare'], [620, -1, 'owl'], [760, 1, 'cardinals'], [880, -1, 'cardinals']],
    arches: [180, 460, 720],
    lanterns: 80,
    pieces: [[330, -1, 'gingerbread', 9], [600, 1, 'cabin', 11], [440, 1, 'snowman', 3], [700, -1, 'snowman', 3]],
  },
};

// Sizes of what can be hit (metres): r the reach, h how high (a sled flying higher clears it).
export const BODIES = {
  rock: { r: 0.75, h: 0.7 }, snowman: { r: 0.7, h: 1.7 }, hay: { r: 0.75, h: 0.9, box: [1.3, 0.8, 0.85] },
  crates: { r: 0.85, h: 1.2, box: [1.4, 1.1, 0.75] }, log: { r: 0.32, h: 0.45, half: 1.6 },
  pine: { r: 0.55, h: 9 }, bare: { r: 0.4, h: 9 }, shrub: { r: 0.85, h: 1.2, soft: true },
  lantern: { r: 0.25, h: 2.6 }, archPost: { r: 0.3, h: 4.2 }, finishPost: { r: 0.45, h: 4.4 },
  bigTree: { r: 2.4, h: 11 }, sleigh: { r: 1.5, h: 1.8 }, fence: { r: 0.4, h: 1.1, half: 1.5 },
};
export const RAMP = { len: 3.2, w: 3.6, h: 0.85 };
export const GIFT_R = 0.95;

// Turns a run's data into what the game uses: the middle line and width at
// any z, and every object, sorted down the hill.
export function buildCourse(key) {
  const D = COURSES[key];
  const r = makeRng(D.seed);
  const rr = (a, b) => a + r() * (b - a);
  const rf = makeRng(D.seed + 99), fr = (a, b) => a + rf() * (b - a);   // the far forest's own
  const n = D.x.length, zEnd = D.z0 + D.seg * (n - 1);
  const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  const rawX = z => {
    const u = clamp((z - D.z0) / D.seg, 0, n - 1.0001), i = Math.floor(u), t = u - i;
    const at = k => D.x[clamp(k, 0, n - 1)];
    return cr(at(i - 1), at(i), at(i + 1), at(i + 2), t);
  };
  const rawW = z => {
    const u = clamp((z - D.z0) / D.seg, 0, n - 1.0001), i = Math.floor(u), t = u - i, s = t * t * (3 - 2 * t);
    return D.w[i] + (D.w[Math.min(n - 1, i + 1)] - D.w[i]) * s;
  };
  // Tabulated every half metre.
  const T0 = D.z0, STEP = 0.5, N = Math.ceil((zEnd - T0) / STEP) + 1;
  const TX = new Float32Array(N), TW = new Float32Array(N);
  for (let i = 0; i < N; i++) { TX[i] = rawX(T0 + i * STEP); TW[i] = rawW(T0 + i * STEP); }
  const look = (tab, z) => {
    const u = clamp((z - T0) / STEP, 0, N - 1.001), i = Math.floor(u), t = u - i;
    return tab[i] + (tab[i + 1] - tab[i]) * t;
  };
  const cx = z => look(TX, z), w = z => look(TW, z);
  const dxdz = z => (cx(z + 1) - cx(z - 1)) / 2;   // how fast the line moves across, per metre down
  const edgeX = (z, side, out) => cx(z) + side * (w(z) / 2 + out);

  const C = { ...D, cx, w, dxdz, ang: z => Math.atan(dxdz(z)), edgeX, zEnd, items: [], solids: [], gatesList: [], giftsList: [], rampsList: [], crossingsList: [], watchersList: [] };
  const put = (item, body) => {
    C.items.push(item);
    if (body) C.solids.push({ ...BODIES[body], ...item.solid, item, z: item.z, x: item.x, kind: body });
    return item;
  };
  // Keep the edge scenery clear of the set pieces.
  const clear = [];
  const isClear = (z, x, rad) => clear.every(c => Math.hypot(c.z - z, c.x - x) > c.r + rad);

  // The start: a hut, the start banner and its wand; the finish: arch, tree, workshop, sleigh, cheering snowmen.
  put({ type: 'house', kind: 'hut', z: -2, x: edgeX(-2, -1, 3.2), rot: 0 }, null);
  clear.push({ z: -2, x: edgeX(-2, -1, 3.2), r: 3.5 });
  const startW = w(0) + 1.4;
  put({ type: 'banner', text: 'START', z: 0, x: cx(0), span: startW, y: 3.2, wand: true }, null);
  for (const s of [-1, 1]) put({ type: 'box', kind: 'post', z: 0, x: cx(0) + s * startW / 2, size: [0.36, 3.4, 0.36], colors: ['#2f7a46', '#225a34', '#3a8a54'] }, 'finishPost');
  const F = D.finish, finW = w(F) + 1.6;
  put({ type: 'banner', text: 'FINISH', z: F, x: cx(F), span: finW, y: 3.6, bells: 5 }, null);
  for (const s of [-1, 1]) put({ type: 'box', kind: 'post', z: F, x: cx(F) + s * finW / 2, size: [0.45, 3.8, 0.45], colors: ['#c1272d', '#8a1a1e', '#f4efe2'], stripes: true }, 'finishPost');
  const finale = [
    [F + 14, 1, 'bigTree', 5], [F + 28, -1, 'cabin', 7], [F + 12, -1, 'sleigh', 3.2],
    [F - 3, 1, 'cheer', 2.2], [F + 3, -1, 'cheer', 2.2], [F + 36, 1, 'cheer', 3], [F - 40, -1, 'cheer', 2.5],
  ];
  for (const [z, side, kind, out] of finale) placePiece(z, side, kind, out);
  for (const [z, side, kind, out] of D.pieces) placePiece(z, side, kind, out);
  function placePiece(z, side, kind, out) {
    const x = edgeX(z, side, out);
    if (kind === 'gingerbread' || kind === 'cabin') {
      put({ type: 'house', kind, z, x, rot: 0 }, null);
      const H = kind === 'cabin' ? [6, 4.8] : [4.2, 3.6];
      C.solids.push({ kind: 'house', z: z + H[1] / 2, x, r: 0, half: H[0] / 2 + 0.3, depth: H[1] / 2 + 0.3, h: 5 });
      clear.push({ z: z + H[1] / 2, x, r: H[0] / 2 + 2 });
    } else if (kind === 'cheer' || kind === 'snowman') {
      put({ type: 'sprite', art: kind === 'cheer' ? 'cheer' : 'snowman2', z, x, cheer: kind === 'cheer', phase: rr(0, 6) }, 'snowman');
      clear.push({ z, x, r: 1.2 });
    } else {
      put({ type: 'sprite', art: kind, z, x }, kind);
      clear.push({ z, x, r: kind === 'bigTree' ? 4 : 2.2 });
    }
  }
  // Garland arches over the run.
  for (const z of D.arches) {
    const span = w(z) + 1.2;
    put({ type: 'garland', z, x: cx(z), span, y: 4.0 }, null);
    for (const s of [-1, 1]) {
      put({ type: 'sprite', art: 'archPost', z, x: cx(z) + s * span / 2 }, 'archPost');
      clear.push({ z, x: cx(z) + s * span / 2, r: 1 });
    }
  }
  // Lantern posts in pairs along the edges.
  for (let z = 30; z < F - 10; z += D.lanterns) {
    if (D.arches.some(a => Math.abs(a - z) < 10)) continue;
    for (const s of [-1, 1]) {
      const x = edgeX(z, s, 1.1);
      put({ type: 'sprite', art: 'lantern', z, x }, 'lantern');
      clear.push({ z, x, r: 1 });
    }
  }
  // Gates: two candy-cane poles, red or green in turn.
  D.gates.forEach(([z, off], i) => {
    const gx = cx(z) + off, color = i % 2 ? 'green' : 'red';
    const gate = { n: i + 1, z, x: gx, half: D.gateW / 2, poles: [], passed: null };
    for (const s of [-1, 1]) {
      const p = put({ type: 'sprite', art: `pole-${color}`, z, x: gx + s * D.gateW / 2, pole: true, bend: 0, bendV: 0 }, null);
      gate.poles.push(p);
    }
    C.gatesList.push(gate);
  });
  // Obstacles on the run.
  D.obstacles.forEach(([z, off, kind], i) => {
    const x = cx(z) + off;
    if (kind === 'hay' || kind === 'crates') {
      const B = BODIES[kind].box;
      put({ type: 'box', kind, z, x, size: B, rot: (r() - 0.5) * 0.5 }, kind);
    } else put({ type: 'sprite', art: kind === 'rock' ? `rock${i % 3}` : kind === 'snowman' ? `snowman${i % 2}` : 'log', z, x }, kind);
  });
  // Ramps (the creek's own ramp just before it), and the frozen creek.
  for (const [z, off] of D.ramps) {
    const ramp = put({ type: 'ramp', z, x: cx(z) + off, ...RAMP }, null);
    C.rampsList.push(ramp);
  }
  if (D.creek) C.creekZ = D.creek;
  // Presents to grab.
  D.gifts.forEach(([z, off], i) => {
    const g = put({ type: 'gift', z, x: cx(z) + off, colors: GIFTS[i % GIFTS.length], size: 0.5 + (i % 3) * 0.08, got: false }, null);
    C.giftsList.push(g);
  });
  // Animals crossing: each waits at the side until the sled comes near.
  for (const c of D.crossings) {
    const group = [];
    for (let k = 0; k < c.n; k++) {
      const z = c.z + (k - (c.n - 1) / 2) * (c.kind === 'reindeer' ? 2.2 : 1.6);
      const a = put({ type: 'animal', kind: c.kind, z, x: edgeX(z, c.from, 7 + k * 2.4), from: c.from, speed: c.speed, state: 'wait', phase: k * 0.37, y: 0, delay: k * 0.35 }, null);
      group.push(a);
    }
    C.crossingsList.push({ ...c, animals: group, trigger: 0, started: false });
  }
  // Watchers beside the run.
  for (const [z, side, kind] of D.watchers) {
    if (kind === 'cardinals') {
      const x = edgeX(z, side, 2.2);
      put({ type: 'sprite', art: 'fence', z, x }, 'fence');
      clear.push({ z, x, r: 2.2 });
      for (const dx of [-1.4, 0, 1.4]) {
        const b = put({ type: 'bird', z: z - 0.05, x: x + dx, y: 1.12, x0: x + dx, state: 'perch', t: 0, dir: side, flap: r() * 6 }, null);
        C.watchersList.push(b);
      }
    } else if (kind === 'owl') {
      const x = edgeX(z, side, 4.5);
      put({ type: 'sprite', art: 'bare-oak-owl', z, x }, 'bare');
      clear.push({ z, x, r: 3 });
      const o = put({ type: 'owl', z: z - 0.1, x: x + 0.15, y: 4.4, blinkT: rr(1, 4), t: 0 }, null);
      C.watchersList.push(o);
    } else {
      const x = edgeX(z, side, 1.5);
      put({ type: 'sprite', art: 'shrub-holly', z: z + 0.3, x: x + side * 1.2 }, 'shrub');
      const h = put({ type: 'animal', kind: 'hare', z, x, from: -side, speed: 3.6, state: 'sit', watcher: true, phase: 0, y: 0, delay: 0 }, null);
      C.watchersList.push(h);
    }
  }
  // Trees and bushes along both edges, and a forest farther out.
  for (const side of [-1, 1]) {
    for (let z = -30; z < zEnd - 20; z += rr(5, 10)) {
      const out = rr(2.6, 9);
      const x = edgeX(z, side, out);
      const roll = r();
      const kind = roll < 0.55 ? 'pine' : roll < 0.72 ? 'bare' : 'shrub';
      const rad = kind === 'shrub' ? 1.2 : 1.6;
      if (!isClear(z, x, rad)) continue;
      if (kind === 'pine') put({ type: 'sprite', art: `pine${Math.floor(r() * 3)}${r() < 0.28 ? 'L' : ''}`, z, x, s: rr(0.75, 1.15) }, 'pine');
      else if (kind === 'bare') put({ type: 'sprite', art: `bare-${['oak', 'maple', 'birch'][Math.floor(r() * 3)]}`, z, x, s: rr(0.8, 1.1) }, 'bare');
      else put({ type: 'sprite', art: `shrub-${['boxwood', 'holly', 'dogwood', 'winterberry'][Math.floor(r() * 4)]}`, z, x, s: rr(0.8, 1.2) }, 'shrub');
    }
    // (From its own seed, so thinning it leaves the edge trees where they were.)
    for (let z = -40; z < zEnd; z += fr(11, 18)) {
      const x = edgeX(z, side, fr(14, 34));
      if (!isClear(z, x, 2)) continue;
      put({ type: 'sprite', art: rf() < 0.82 ? `pine${Math.floor(rf() * 3)}` : `bare-${['oak', 'maple'][Math.floor(rf() * 2)]}`, z, x, s: fr(0.9, 1.4), far: true }, null);
    }
  }
  C.items.sort((a, b) => a.z - b.z);
  C.solids.sort((a, b) => a.z - b.z);
  return C;
}

const GIFTS = [['#c1272d', '#e8c46a'], ['#2f7a46', '#f4efe2'], ['#2f5fa8', '#e8c46a'], ['#e8c46a', '#c1272d'], ['#8a3ab0', '#f4efe2']];
