// The outdoor picture's slow ambient motion: the stars and the town's
// lights twinkle, and chimney smoke sways. These were CSS animations, but a
// running CSS animation repaints the whole picture every frame, on screen or
// not; so the modules that draw them set them here a few times a second, on
// the shared tick, while they can be seen. Held still for screenshots and
// for reduced motion, as the CSS was.

import { still, reducedMotion } from './loop.js';
import { setAttr } from './util.js';

export const moving = !still && !reducedMotion;

// The twinkle groups, out of step: period and head start in seconds.
const GROUPS = [[3.2, 0], [4.3, 1.4], [2.7, 0.6]];

// Sets each group of nodes (groups[k] for twinkle group k) to its opacity at
// time t: full, down to 0.35 and back.
export function twinkle(groups, t) {
  if (!moving) return;
  groups.forEach((nodes, k) => {
    const [p, o] = GROUPS[k] ?? GROUPS[0];
    const u = ((t + o) / p) % 1;
    const v = (0.675 + 0.325 * Math.cos(2 * Math.PI * u)).toFixed(2);
    for (const n of nodes) setAttr(n, 'opacity', v);
  });
}

// The smoke paths under root (class "smoke"), each with the y of its foot
// (where its path starts), which it sways about.
export function smokeIn(root) {
  return [...root.querySelectorAll('.smoke')].map(node => {
    const m = /^M\s*([-\d.]+)[\s,]+([-\d.]+)/.exec(node.getAttribute('d'));
    return { node, y0: m ? Number(m[2]) : 0 };
  });
}

// Leans the smoke over and back, all together, every 6 seconds.
export function sway(smokes, t) {
  if (!moving || !smokes.length) return;
  const a = (-12 * (0.5 - 0.5 * Math.cos(2 * Math.PI * t / 6))).toFixed(1);
  for (const s of smokes) setAttr(s.node, 'transform', `translate(0 ${s.y0}) skewX(${a}) translate(0 ${-s.y0})`);
}
