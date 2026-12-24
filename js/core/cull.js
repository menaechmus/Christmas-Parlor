// Hiding what can't be seen outdoors. The browser repaints and re-layers the
// whole of a picture whenever anything in it changes, on screen or not, so
// parts of the outdoor picture well out of sight are hidden: in the yard,
// those off screen; in the parlor, those not behind a window or the door in
// view. (pano.js does the same for the room's own groups.) Hidden by
// visibility, not display, so they can still be measured: each part's extent
// is measured every few seconds, at the start of a frame (measureParts), while
// the layout is still settled from the last; they hardly move.

import { offsetOf } from './pano.js';

const items = [];   // { node, layer, x0, x1, known, hidden }
let turn = 0, last = '', moved = true;

// Registers parts of the wrapped group `layer`: still, or moving only a
// little (things that fly or slide about stay in layers that aren't culled).
export function cullable(nodes, layer) {
  for (const node of nodes) {
    if (items.some(it => it.node === node)) continue;
    const it = { node, layer, x0: 0, x1: 0, known: false, hidden: false };
    items.push(it);
    measure(it);
  }
}

// Leaves a part out again: it is gone, or being moved about. It shows meanwhile.
export function uncull(node) {
  const i = items.findIndex(it => it.node === node);
  if (i < 0) return;
  if (items[i].hidden) node.style.visibility = '';
  items.splice(i, 1);
}

// Measures a part: its left and right in its layer's own x (before the
// layer's wrapping), whatever transforms lie between.
function measure(it) {
  const b = it.node.getBBox();
  if (!b.width && !b.height) return;   // not drawn (display: none), or empty
  const m = it.layer.getCTM().inverse().multiply(it.node.getCTM());
  const xs = [b.x, b.x + b.width].flatMap(x => [b.y, b.y + b.height].map(y => m.a * x + m.c * y + m.e));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 !== it.x0 || x1 !== it.x1 || !it.known) moved = true;
  Object.assign(it, { x0, x1, known: true });
}

// Measures the next n parts.
export function measureParts(n) {
  for (n = Math.min(n, items.length); n > 0; n--) measure(items[turn = (turn + 1) % items.length]);
}

// Shows only the parts overlapping one of `spans` ([left, right] in the
// picture's x, as drawn); everything when spans is null. A part already
// shown is hidden only past `slack` more (see pano.js).
export function cullTo(spans, slack = 0) {
  // Nothing to do while the view and the parts stay put.
  const key = spans ? spans.map(([l, r]) => `${Math.round(l)},${Math.round(r)}`).join(' ') + ` ${slack}` : 'all';
  if (key === last && !moved) return;
  last = key;
  moved = false;
  for (const it of items) {
    let out = false;
    if (spans && it.known) {
      const off = offsetOf(it.layer), a = it.x0 + off, b = it.x1 + off;
      const s = it.hidden ? 0 : slack;
      out = !spans.some(([l, r]) => b >= l - s && a <= r + s);
    }
    if (out !== it.hidden) {
      it.hidden = out;
      it.node.style.visibility = out ? 'hidden' : '';
    }
  }
}

export const cullApi = { items };
