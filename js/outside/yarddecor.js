// What the house and its yard are decorated with: strings of lights and trim on
// the places house.js marks for them (SPOTS), inflatables on the lawn and the
// roof, and what lines the path. Kept between visits (store.decor; null until
// something is changed, which is the look below). decorate.js is the tray that
// changes it all; the pictures are in decorart.js.
//
// A string is 12 groups of bulbs, each with its own level of brightness, so it
// costs a dozen things to light however long it is. The lights follow the
// parlor tree's colours and blinking unless given their own. Unplugged, they
// go dark and the inflatables sink into a heap.

import { g, f1, clamp, lerp, ease, setAttr, chance } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, tween, after, every, still, reducedMotion, time } from '../core/loop.js';
import { yardCam, nearView } from '../core/camera.js';
import { cullable, uncull } from '../core/cull.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { store, save } from '../core/store.js';
import { level, SCHEMES } from '../room/lights.js';
import { SPOTS, PATH, onRoofLayer, onRoof, roofSpot, houseApi } from './house.js';
import { intoFront, seenFromRoom } from './scenery.js';
import { decorDefs, stringArt, trimArt, trimKinds, inflatableArt, LIGHT_KINDS, TRIM_COLORS, INFLATABLES, PIECES, GROUPS } from './decorart.js';

export const LIGHT_COLORS = { tree: 'Like the tree', multi: 'Many', warm: 'Warm white', blue: 'Icy blue', redgreen: 'Red & green', candy: 'Candy cane' };
export const LIMITS = { inflatables: 14, pieces: 60 };

// The look the cabin starts with.
const all = (ids, what) => Object.fromEntries(ids.map(id => [id, what]));
const START = () => ({
  lights: all(['backRake', 'eave', 'rake', 'porch', 'gable'], 'bulbs:tree'),
  trim: {
    ...all(['leftGarland', 'rightGarland'], 'garland:red'), ...all(['postBow0', 'postBow1', 'postBow2', 'postBow3'], 'bow:red'),
    ...all(['doorWreath', 'gableWreath', 'leftWreath', 'rightWreath', 'sideWindow'], 'wreath:red'),
  },
  items: [], blink: 'tree', on: true,
});

export const decor = { lights: {}, trim: {}, blink: 'tree', on: true };   // what hangs where: spot -> 'kind:colour'
export const items = [];        // what stands in the yard: see stand()
const strings = new Map();      // the strings up now, by spot: { spot, kind, color, groups, x0, x1, scheme, delay }

// While a show runs (show.js): lights(string, group, t) -> 0..1, up(item) -> blown
// up or not, glow(item) -> 0..1 for the lamps inside, and the beat they dance to.
export const stage = { lights: null, up: null, glow: null, beat: null };
// What decorate.js does with something standing in the yard while its tray is open:
// { start(item, pt) -> false to refuse, move(pt, e), end(broken), tap(item) }.
export const handlers = { on: false };

export function init() {
  if (!S.world.house || !SPOTS.size) return;
  S.worldSvg.querySelector('defs').insertAdjacentHTML('beforeend', decorDefs());
  load(store.decor ?? START());
  onFrame(update, 22);
}

// --- keeping it ---------------------------------------------------------------------------------
const goodLights = (id, what) => { const [kind, color] = what.split(':'); return SPOTS.get(id)?.type === 'lights' && kind in LIGHT_KINDS && color in LIGHT_COLORS; };
const goodTrim = (id, what) => { const [kind, color] = what.split(':'), s = SPOTS.get(id); return s?.type === 'trim' && trimKinds(s).includes(kind) && color in TRIM_COLORS; };

function load(d) {
  for (const id of [...strings.keys()]) hangLights(id, null);
  for (const id of Object.keys(decor.trim)) hangTrim(id, null);
  for (const it of [...items]) takeAway(it);
  decor.blink = d.blink;
  decor.on = d.on;
  for (const [id, what] of Object.entries(d.lights)) if (goodLights(id, what)) hangLights(id, what);
  for (const [id, what] of Object.entries(d.trim)) if (goodTrim(id, what)) hangTrim(id, what);
  for (const o of d.items) if (isKind(o.k) && room(o.k)) stand(o.k, o.x, o.y, { c: o.c, up: d.on ? 1 : 0 });
}

export function persist() {
  store.decor = {
    lights: { ...decor.lights }, trim: { ...decor.trim },
    items: items.map(({ k, x, y, c }) => ({ k, x: f1(x), y: f1(y), c })), blink: decor.blink, on: decor.on,
  };
  save();
}

export function startAgain() { load(START()); store.decor = null; save(); }
export function takeAllDown() { load({ lights: {}, trim: {}, items: [], blink: decor.blink, on: true }); persist(); }

// --- lights and trim ------------------------------------------------------------------------------
// The colours a string shows, and how it blinks.
const schemeOf = s => (s.color === 'tree' ? store.lightColors : s.color);
export const blinkNow = () => (decor.blink === 'tree' ? store.lightMode : decor.blink);

// Hangs 'kind:colour' at a place, or takes down what is there (null).
export function hangLights(id, what) {
  const spot = SPOTS.get(id);
  spot.node.innerHTML = '';
  strings.delete(id);
  inOrder = null;
  if (!what) { delete decor.lights[id]; return; }
  decor.lights[id] = what;
  const [kind, color] = what.split(':');
  spot.node.innerHTML = stringArt(kind, spot);
  const xs = spot.runs.flat().map(p => p[0]), ys = spot.runs.flat().map(p => p[1] + (spot.dy || 0));
  const groups = [...spot.node.querySelectorAll('.lamp')].map((node, index) => ({ node, index, seed: (index * 7.31 + xs[0]) % 97, level: -1 })).filter(b => b.node.firstChild);
  const s = { id, spot, kind, color, groups, x0: Math.min(...xs) - 14, x1: Math.max(...xs) + 14, y0: Math.min(...ys), y1: Math.max(...ys) + 20, scheme: '' };
  s.inRoom = !spot.node.closest('.yard-only') && seenFromRoom(s.x0, s.x1, s.y0, s.y1);
  strings.set(id, s);
  light(s, time.t);
}

export function hangTrim(id, what) {
  const spot = SPOTS.get(id);
  if (what) decor.trim[id] = what; else delete decor.trim[id];
  spot.node.innerHTML = what ? trimArt(spot, what) : '';
}
export { strings };

// Sets a string's colours and each of its groups' brightness (in sixths, so each changes only a few times a second).
// (By fill-opacity: a group's own opacity would have the browser draw it apart first, in a layer as long as the string.)
function light(s, t) {
  const scheme = schemeOf(s), mode = blinkNow();
  if (scheme !== s.scheme) {
    s.scheme = scheme;
    const colors = SCHEMES[scheme] || SCHEMES.multi;
    for (const b of s.groups) setAttr(b.node, 'fill', colors[b.index % colors.length]);
  }
  for (const b of s.groups) {
    const v = Math.round((stage.lights ? stage.lights(s, b, t) : decor.on ? level(b, t, mode, scheme) : 0) * 6) / 6;
    if (v !== b.level) { b.level = v; b.node.setAttribute('fill-opacity', v.toFixed(2)); }
  }
}

// --- what stands in the yard ------------------------------------------------------------------------
export const isKind = k => k in INFLATABLES || k in PIECES;
export const isPiece = k => k in PIECES;
export const defOf = k => INFLATABLES[k] ?? PIECES[k];
export const countOf = piece => items.filter(it => it.piece === piece).length;
export const room = k => (isPiece(k) ? countOf(true) < LIMITS.pieces : countOf(false) < LIMITS.inflatables) && !(defOf(k).chimney && items.some(it => it.k === k));

const LAWN = { x0: -985, x1: 905, y1: 706 };
// How far back something can stand, by where along the yard: in front of the
// porch, its bushes and the foot of the steps, and beside the gable end and its chimney.
const BACK = [[-2000, 596], [-770, 596], [-738, 664], [-552, 664], [-544, 669], [-368, 669], [-360, 664], [-196, 664], [-190, 650], [-78, 618], [-36, 604], [2000, 596]];
const backAt = x => {
  const i = Math.max(1, BACK.findIndex(p => p[0] >= x)), [ax, ay] = BACK[i - 1], [bx, by] = BACK[i];
  return lerp(ay, by, (x - ax) / (bx - ax));
};
export const PIECE_SNAP = 15;      // how near the path's edge a piece must be put to line it

// Where something put down at (x, y) comes to stand: { x, y, on: 'lawn' | 'roof' | 'chimney' | 'path', side }.
// Dropped in mid-air, it falls to the snow below.
export function settle(k, x, y) {
  const def = defOf(k), hw = def.w / 2;
  if (def.chimney) { const { x: cx, y: cy } = SPOTS.get('flue'); return { x: cx, y: cy, on: 'chimney' }; }
  if (!isPiece(k)) {
    const { u, t } = roofSpot(x, y), [lx] = onRoof(0, 0), [rx] = onRoof(1, 0), edge = hw * 0.86 / (rx - lx);
    if (t > 0.04 && t < 1.08 && u > -0.03 && u < 1.03) {
      const [px, py] = onRoof(clamp(u, edge, 1 - edge), clamp(t, 0.2, 0.93));
      return { x: px, y: py, on: 'roof' };
    }
  }
  x = clamp(x, LAWN.x0 + hw, LAWN.x1 - hw);
  if (isPiece(k)) {
    for (const [side, edge] of [['far', PATH.far(x) - 1], ['near', PATH.near(x) + 5]]) {
      if (x > PATH.x0 && Math.abs(y - edge) < PIECE_SNAP) return { x, y: edge, on: 'path', side };
    }
    // In the way, in the middle of the path: over to the nearer edge.
    if (x > PATH.x0 && y > PATH.far(x) && y < PATH.near(x)) return { x, y: PATH.near(x) + 5, on: 'path', side: 'near' };
  }
  let back = 0;
  for (const q of [-0.8, -0.4, 0, 0.4, 0.8]) back = Math.max(back, backAt(x + q * hw));
  return { x, y: clamp(y, back, LAWN.y1), on: 'lawn' };
}

// Stands a new one at (x, y), where settle() put it. { c } its colour, for those that come in several; { up } how far blown up it is.
export function stand(k, x, y, { c = 0, up = 0 } = {}) {
  const def = defOf(k), piece = isPiece(k), art = piece ? { behind: '', flat: '', body: def.art(c), front: '' } : inflatableArt(k);
  const node = g(null, { class: 'decor-item' }, `${art.behind}<g class="flat">${art.flat}</g><g class="body">${art.body}</g>${art.front}`);
  const it = { k, def, piece, c, node, x, y, up, goal: up, flat: node.querySelector('.flat'), body: node.querySelector('.body'), lits: [...node.querySelectorAll('.lit')], glow: -1, seed: (x * 0.37 + y) % 50, shake: null, lean: 0 };
  hit(node, {
    label: `${def.name}${piece ? '' : ', inflatable'}`, size: Math.min(def.w, def.h),
    tap: () => (handlers.on ? handlers.tap?.(it) : poke(it)),
    drag: { start: pt => handlers.on && handlers.start?.(it, pt) !== false, move: (pt, e) => handlers.move?.(pt, e), end: (pt, broken) => handlers.end?.(broken) },
  });
  items.push(it);
  putAt(it, x, y);
  pose(it, time.t);
  return it;
}

// Moves one to (x, y): to its place among what stands in front of it and behind.
export function putAt(it, x, y) {
  const { node, def } = it, where = settle(it.k, x, y).on;
  Object.assign(it, { x, y, where });
  uncull(node);
  node.setAttribute('transform', `translate(${f1(x)} ${f1(y)})`);
  if (where === 'chimney') { SPOTS.get('flue').node.appendChild(node); setAttr(node, 'transform', `translate(${f1(x)} ${f1(y)})`); }
  else if (where === 'roof') {
    node.dataset.base = f1(y);
    onRoofLayer.insertBefore(node, [...onRoofLayer.children].find(o => Number(o.dataset.base) > y) ?? null);
  } else intoFront(node, y);
  it.inRoom = where !== 'roof' && where !== 'chimney' && seenFromRoom(x - def.w / 2, x + def.w / 2, y - def.h, y);
  node.classList.toggle('yard-only', !it.inRoom);
  if (where === 'lawn' || where === 'path') cullable([node], S.world.house);
  smokeless();
}

export function takeAway(it) {
  const i = items.indexOf(it);
  if (i < 0) return;
  items.splice(i, 1);
  uncull(it.node);
  it.node.remove();
  smokeless();
}

// No smoke from the chimney while somebody is stuck in it.
function smokeless() {
  const stuck = items.some(it => it.where === 'chimney');
  for (const p of SPOTS.get('flue').node.parentNode.querySelectorAll('.smoke')) setAttr(p, 'visibility', stuck ? 'hidden' : 'visible');
}

// A free place for one more, near the middle of the view (mid): on the roof for what belongs there, else on the lawn, or along the path.
export function freeSpot(k, mid) {
  const def = defOf(k);
  if (def.chimney) return settle(k, 0, 0);
  const clear = (p, others) => Math.min(...others.map(o => Math.hypot((o.x - p.x) / ((o.def.w + def.w) * 0.46), (o.y - p.y) / 30)), 9);
  const best = (places, others) => {
    let pick = null, most = -1e9;
    for (const p of places) {
      const score = Math.min(1, clear(p, others)) * 1000 - Math.abs(p.x - mid);
      if (score > most) { most = score; pick = p; }
    }
    return pick;
  };
  const places = [];
  if (isPiece(k)) {
    for (let x = PATH.x0 + 36; x < 880; x += def.every) places.push({ x, y: PATH.far(x) - 1 }, { x, y: PATH.near(x) + 5 });
    return best(places, items.filter(it => it.piece));
  }
  if (def.roof) for (const u of [0.2, 0.34, 0.5, 0.66, 0.8]) for (const t of [0.42, 0.66]) { const [x, y] = onRoof(u, t); places.push(settle(k, x, y)); }
  else for (let x = -900; x < 860; x += 46) for (const y of [700, 646]) { const p = settle(k, x, y); if (p.y < PATH.far(p.x) - 6 || p.y > PATH.near(p.x) + 8 || x < PATH.x0) places.push(p); }
  return best(places, items.filter(it => !it.piece));
}

// --- the path ------------------------------------------------------------------------------------------
const lining = () => items.filter(it => it.piece && it.where === 'path');
// Lines both edges of the path with one kind (instead of what lines it now), evenly spaced. Returns how many stand there.
export function linePath(k) {
  for (const it of lining()) takeAway(it);
  const def = PIECES[k], x0 = PATH.x0 + 30, x1 = 884, room2 = Math.floor((LIMITS.pieces - countOf(true)) / 2);
  const n = Math.min(Math.floor((x1 - x0) / def.every) + 1, room2);
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, n > 1 ? i / (n - 1) : 0.5);
    stand(k, x, PATH.far(x) - 1, { c: i % (def.colors ?? 1), up: 1 });
    stand(k, x, PATH.near(x) + 5, { c: (i + 1) % (def.colors ?? 1), up: 1 });
  }
  return n * 2;
}
// Takes up what lines the path.
export function clearPath() { const list = lining(); for (const it of list) takeAway(it); return list.length; }

// --- plugged in, or not -----------------------------------------------------------------------------
export function plug(on) {
  if (decor.on === on) return;
  decor.on = on;
  play('plug', { x: houseApi.PC, y: 600 });
}

// --- how they move ------------------------------------------------------------------------------------
// Somebody taps one: an inflatable wobbles, what stands along the path rocks.
export function poke(it, big = false) {
  it.shake = { t0: time.t, size: big ? 1.7 : 1 };
  const at = { x: it.x, y: it.y - it.def.h / 2 };
  if (it.piece) play('squeak', { ...at, gain: 0.35 });
  else play(it.up > 0.5 ? 'boing' : 'swoosh', { ...at, gain: big ? 1 : 0.7 });
}

// Struck by a snowball from the side: an inflatable boings, a cane is knocked crooked, and rights itself.
export function struck(it, pt) {
  if (!it.piece) { poke(it, true); return; }
  const dir = pt.x < it.x ? 1 : -1;
  const lean = 26 * dir;
  play('squeak', { x: pt.x, y: pt.y, gain: 0.5 });
  tween(0.16, q => { it.lean = lean * q; }, { ease: ease.out, done: () => after(1.5, () => tween(0.9, q => { it.lean = lean * (1 - q); }, { ease: ease.outBack })) });
}

// Blown up `p` of the way (0 a heap, 1 full), swaying a little in the air, and shaking if it was poked.
function pose(it, t) {
  const { up: p } = it, still2 = reducedMotion;
  let turn = it.lean, sx = 1, sy = 1;
  if (it.shake) {
    const e = t - it.shake.t0;
    if (e > 1.6 || e < 0) it.shake = null;
    else {
      const a = Math.exp(-3.2 * e) * it.shake.size;
      turn += Math.sin(e * 15) * (it.piece ? 6 : 5) * a;
      if (!it.piece) { sx += Math.sin(e * 19) * 0.06 * a; sy -= Math.sin(e * 19) * 0.07 * a; }
    }
  }
  if (!it.piece) {
    if (stage.beat != null) { const q = Math.sin(stage.beat * Math.PI); turn += q * 4.5; sy *= 1 - Math.abs(q) * 0.03; sx *= 1 + Math.abs(q) * 0.02; }
    else if (p > 0.98 && !still2) turn += Math.sin(t * 1.1 + it.seed) * 0.9 + Math.sin(t * 2.3 + it.seed * 2) * 0.35;
    if (p < 1) {
      // Half full, it slumps over to one side, and quivers as the air comes in.
      const e = ease.inOut(p), side = it.seed % 2 < 1 ? 1 : -1;
      sy *= lerp(0.12, 1, e); sx *= lerp(1.12, 1, e);
      turn += side * (1 - e) * 16 * Math.min(1, p * 4) + (p > 0.02 ? Math.sin(t * 17) * 1.6 * (1 - p) : 0);
    }
    setAttr(it.flat, 'opacity', clamp(1 - (p - 0.12) * 5, 0, 1).toFixed(2));
    setAttr(it.body, 'opacity', clamp(p * 6 - 0.1, 0, 1).toFixed(2));
    setAttr(it.flat, 'visibility', p > 0.33 ? 'hidden' : 'inherit');
    setAttr(it.body, 'visibility', p < 0.02 ? 'hidden' : 'inherit');
  }
  setAttr(it.body, 'transform', turn || sx !== 1 || sy !== 1 ? `rotate(${turn.toFixed(1)}) scale(${sx.toFixed(3)} ${sy.toFixed(3)})` : '');
}

// The lamps inside: on with the power, and as far as it is blown up.
function lamps(it) {
  const v = Math.round((stage.glow ? stage.glow(it) : it.goal && (it.piece ? 1 : it.up)) * 8) / 8;
  if (v === it.glow) return;
  it.glow = v;
  for (const n of it.lits) { setAttr(n, 'opacity', v); setAttr(n, 'visibility', v ? 'inherit' : 'hidden'); }
}

const BLOW = 2.4, SINK = 1.7;      // seconds to blow up, and to sink
// On every how many ticks at 60 a second lights change, and the inflatables sway: few, since any change
// has that part of the yard drawn afresh. With more than `together` strings up they take turns, those side
// by side together, so that it is never the whole house at once. (In a show they keep together.)
const PACE = { lights: 3, together: 6, show: 4, sway: 3 };
let turn = 0, inOrder = null;
function update(t, dt) {
  if (S.scene) return;
  const outside = S.mode === 'outside', a = yardCam.x, b = yardCam.x + yardCam.w;
  const seen = (x0, x1, inRoom) => (outside ? x1 > a && x0 < b : inRoom && nearView((x0 + x1) / 2, (x1 - x0) / 2 + 60));
  const now = still ? 4 : reducedMotion ? Math.floor(t / 2) * 2 : t;
  if (every(stage.lights ? PACE.show : PACE.lights)) {
    inOrder ??= [...strings.values()].sort((p, q) => p.x0 + p.x1 - q.x0 - q.x1);
    const turns = stage.lights ? 1 : Math.ceil(inOrder.length / PACE.together);
    turn = (turn + 1) % Math.max(1, turns);
    inOrder.forEach((s, i) => {
      if (Math.floor(i / inOrder.length * turns) === turn && (seen(s.x0, s.x1, s.inRoom) || schemeOf(s) !== s.scheme)) light(s, stage.lights ? t : now);
    });
  }
  const slow = every(PACE.sway);
  for (const it of items) {
    it.goal = (stage.up ? stage.up(it) : decor.on) ? 1 : 0;
    const moving = !it.piece && it.up !== it.goal;
    if (moving) {
      const from = it.up;
      it.up = it.goal ? Math.min(1, it.up + dt / BLOW) : Math.max(0, it.up - dt / SINK);
      if (!from && outside) play('inflate', { x: it.x, y: it.y });
      if (it.up === 1) it.shake = { t0: t, size: 0.6 };
    }
    if (!seen(it.x - it.def.w, it.x + it.def.w, it.inRoom) && !moving) continue;
    lamps(it);
    if (moving || it.shake || it.lean || it.leant || (stage.beat != null && !it.piece)) pose(it, t);
    else if (slow && !it.piece && it.up === 1) pose(it, still ? 4 : t);
    it.leant = it.lean !== 0;
  }
}

// Brings all of it up to date, what is off the screen too (for a picture, which may take in more than the screen does).
export function drawAll() {
  for (const s of strings.values()) light(s, time.t);
  for (const it of items) { lamps(it); pose(it, time.t); }
}

// --- for snowballs (snowballs.js) -----------------------------------------------------------------------
// What stands there that one could hit: { base, at(x, y) -> its part or null, react(pt) }.
export function decorTargets(slack = 0) {
  return items.map(it => {
    const { def, x, y } = it, high = it.piece ? def.h : lerp(12, def.h, it.up), hw = Math.max(def.w / 2, slack) * (it.piece ? 1 : 0.9);
    const base = it.where === 'roof' || it.where === 'chimney' ? 640 + y / 1000 : y;
    return {
      base,
      at: (px, py) => {
        const up = y - py, dx = Math.abs(px - x - (def.off ?? 0));
        if (up < -2 || up > high + 2 || dx > hw) return null;
        if (it.k === 'arch' && it.up > 0.5 && up < def.h * 0.62 && dx < hw * 0.62) return null;      // (through the arch)
        return 'decor';
      },
      react: pt => {
        play('thud', pt);
        emit('puff', pt.x, pt.y, 12, { space: 'world', spread: 90, vy: -60 });
        struck(it, pt);
        if (!it.piece && chance(0.25)) emit('sparkle', it.x, it.y - def.h * 0.7, 5, { space: 'world', spread: 50 });
      },
    };
  });
}

export const decorApi = {
  decor, items, strings, stage, load, persist, startAgain, takeAllDown, hangLights, hangTrim, stand, putAt, takeAway, settle, freeSpot, linePath, clearPath, plug, poke, struck, blinkNow,
  GROUPS, LIMITS, START, PACE,
  levels: () => [...strings.values()].flatMap(s => s.groups.map(b => b.level)),
};
