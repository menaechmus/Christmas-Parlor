// "Decorate", out in the yard: the view goes to the cabin and a tray opens.
// Lights and Trim: the places they can hang glow; tap one to hang what is
// chosen, tap it again to take it down. Inflatables and Path: drag one out of
// the tray onto the lawn or the roof (or tap it, and it finds itself a place),
// drag it about, or back onto the tray to put it away. Show: the big switch-on,
// a carol for the lights to dance to, and a picture to keep.
//
// The view can still be panned and pinched while the tray is open. What is hung
// and stood, and how it looks, is yarddecor.js's; the show is show.js's.

import { g, f1, clamp, lerp, ease, setAttr } from '../core/util.js';
import { S } from '../core/scene.js';
import { yardCam, view, freeArea } from '../core/camera.js';
import { onFrame, tween, every, reducedMotion } from '../core/loop.js';
import { hit, interceptTaps, onKey, setLabel } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { store } from '../core/store.js';
import { openCloseup, choiceRow, button, toast, tabs, confirmTwice, trayDrag, relabel, fitPanel, panelEl } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { bulbString, MODE_ICON, SCHEMES } from '../room/lights.js';
import { CAROLS } from '../core/carols.js';
import { yardAction, onLeave } from './outside.js';
import { stopThrowing } from './snowballs.js';
import { SPOTS, PATH } from './house.js';
import { LIGHT_KINDS, TRIM_KINDS, TRIM_COLORS, INFLATABLES, PIECES, stringArt, garlandArt, wreathArt, bowArt, trimKinds, inflatableArt } from './decorart.js';
import {
  decor, items, handlers, persist, startAgain, takeAllDown, hangLights, hangTrim, blinkNow, LIGHT_COLORS, LIMITS,
  stand, putAt, takeAway, settle, freeSpot, room, isPiece, defOf, countOf, linePath, clearPath, plug, poke,
} from './yarddecor.js';
import { lightUp, dance, stopShow, showing } from './show.js';
import { takePicture } from './snapshot.js';

const HOUSE = { x: -758, y: 176, w: 726, h: 540 };       // what the view goes to: the cabin, its chimney and its lawn
const ROAM = { x0: -1080, x1: 1010, w: 770 };            // how far it can be moved about, and how much it can take in
const REACH = 24;                                        // px: how near a glowing place a tap must be

// What is chosen in the tray (kept while the page is open).
const pick = { light: 'bulbs', lightColor: 'tree', trim: 'garland', trimColor: 'red', piece: 'caneRed', carol: 0 };
let overlay, hintLayer, dragLayer, tab = 'lights', open = false;
const hints = new Map();      // the glowing places now: spot id -> { spot, node, line }

export function init() {
  if (!S.world.play) return;
  overlay = g(S.world.play, { class: 'decor-overlay' });
  hintLayer = g(overlay, { class: 'hints' });
  dragLayer = g(overlay, { class: 'held' });
  dragLayer.setAttribute('pointer-events', 'none');
  yardAction('decorate', () => { stopThrowing(); openCloseup(closeup); });
  onLeave(stopShow);
  Object.assign(handlers, { start: lift, move: carry, end: letGo, tap: poke });
  onFrame(update, 23);
  onFrame(edgeScroll, 4, { every: 'frame' });
  onKey(keys);
}

const closeup = {
  id: 'decor',
  title: 'Decorate the house',
  panelClass: 'decor',
  rect: () => HOUSE,
  pad: 0,
  roam: ROAM,
  stay: true,
  panel(box) {
    open = handlers.on = true;
    document.body.classList.add('decorating');
    // While the tray is open, taps are for decorating: a glowing place, or something standing in the yard.
    interceptTaps((pt, node, info) => {
      if (S.focus !== closeup || showing()) return true;
      const spot = info.key ? hints.get(node?.dataset.spot)?.spot : nearest(pt.x, pt.y);
      if (spot) { toggle(spot); return true; }
      return !node?.classList.contains('decor-item');
    });
    tabs(box, [
      { id: 'lights', label: 'Lights', icon: ICON.bulb, build: lightsPane },
      { id: 'trim', label: 'Trim', icon: icon('-20 -20 40 40', wreathArt({ x: 0, y: -2, r: 12.5 })), build: trimPane },
      { id: 'inflatables', label: 'Inflatables', icon: standIcon('snowman'), build: inflatablesPane },
      { id: 'path', label: 'Path', icon: standIcon('caneRed'), build: pathPane },
      { id: 'show', label: 'Show', icon: ICON.star, build: showPane },
    ], { onShow: turnTo });
  },
  closed() {
    stopShow();
    open = handlers.on = false;
    document.body.classList.remove('decorating');
    interceptTaps(null);
    dropAll();
    drawHints(null);
  },
};

// --- the tabs -----------------------------------------------------------------------------------
function turnTo(id) {
  tab = id;
  drawHints(id === 'lights' || id === 'trim' ? id : null);
  if (!yardCam.loose && !yardCam.busy) {
    // The path runs off to the right; the house is back on the left.
    if (id === 'path') bring(-60, 700);
    else if (id === 'lights' || id === 'trim') bring(HOUSE.x + HOUSE.w / 2, HOUSE.w);
  }
}

// The stretch of the yard clear of the tray, in yard units.
function clearView() {
  const a = freeArea(), s = yardCam.s;
  return { x0: yardCam.x + a.x / s, x1: yardCam.x + (a.x + a.w) / s, mid: yardCam.x + (a.x + a.w / 2) / s };
}
// Moves the view along till x (and `span` round it, as far as it fits) can be seen.
function bring(x, span) {
  const v = clearView(), half = Math.min(span / 2, (v.x1 - v.x0) / 2);
  const by = x - half < v.x0 ? x - half - v.x0 : x + half > v.x1 ? x + half - v.x1 : 0;
  if (Math.abs(by) < 4) return;
  yardCam.moveTo(yardCam.within({ x: yardCam.x + by, y: yardCam.y, s: yardCam.s }), 0.6);
}

const tip = (box, words) => { box.insertAdjacentHTML('beforeend', `<p class="tip">${words}</p>`); return box.lastElementChild; };
// A row of picture buttons to choose from: small ones, for what is only a colour or a way of blinking.
const small = (box, title, list, now, onPick) => { const row = choiceRow(box, title, list, now, onPick); row.classList.add('small'); return row; };
const full = [1, 1, 1, 1];

function lightsPane(box) {
  tip(box, 'Tap a glowing edge to hang lights. Tap again to undo.');
  const kindIcon = kind => icon('-26 -8 52 30', `<g>${stringArt(kind, { runs: [[[-24, -3], [24, -3]]], gap: 12, k: 1 }).replace(/<g class="lamp" fill-opacity="0">/g, () => `<g fill="${SCHEMES.multi[lampNo++ % 6]}">`)}</g>`);
  let lampNo = 0;
  choiceRow(box, 'Lights', Object.entries(LIGHT_KINDS).map(([id, label]) => { lampNo = 0; return { id, label, icon: kindIcon(id) }; }), pick.light, id => { pick.light = id; play('click'); });
  small(box, 'Color', Object.entries(LIGHT_COLORS).map(([id, label]) => ({ id, label, icon: id === 'tree' ? TREE : bulbString(SCHEMES[id], full) })), pick.lightColor, id => { pick.lightColor = id; play('click'); });
  const BLINK = [['tree', 'Like the tree', TREE], ['twinkle', 'Twinkle', MODE_ICON.twinkle], ['chase', 'Chase', MODE_ICON.chase], ['fade', 'Slow fade', MODE_ICON.fade], ['steady', 'Steady', MODE_ICON.steady]];
  small(box, 'Blinking', BLINK.map(([id, label, ic]) => ({ id, label, icon: ic })), decor.blink, id => {
    decor.blink = id;
    persist();
    play('click');
    if (id === 'tree' && store.lightMode === 'off') toast('The tree’s lights are off, so these are too.', 2.6);
  });
}
const TREE = icon('0 0 48 26', `<path d="M24 1l7 8h-3.4l6.4 7.4h-3.6l6 6.6h-24.8l6 -6.6h-3.6l6.4 -7.4h-3.4z" fill="#2f7a46"/><path d="M24 1l7 8h-3.4l6.4 7.4h-3.6l6 6.6h-12.4z" fill="#22603a"/><rect x="22" y="23" width="4" height="3" fill="#6b4226"/>
  ${[[21, 9, 0], [27, 13, 1], [19, 16, 2], [25, 19, 3], [31, 20.4, 4], [17, 20.8, 5]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="${SCHEMES.multi[c]}"/>`).join('')}`);

function trimPane(box) {
  tip(box, 'Tap a glowing place to hang it. Tap again to undo.');
  const art = {
    garland: c => icon('-26 -10 52 30', garlandArt({ line: [[-24, -2, 0, -2, 6], [0, -2, 24, -2, 6]], bow: [0, -1, 0.9], width: 5 }, c)),
    wreath: c => icon('-26 -17 52 36', wreathArt({ x: 0, y: -1, r: 12 }, c)),
    bow: c => icon('-20 -11 40 32', bowArt(0, 0, 1.4, c)),
  };
  const kinds = choiceRow(box, 'Trim', Object.entries(TRIM_KINDS).map(([id, label]) => ({ id, label, icon: art[id](pick.trimColor) })), pick.trim, id => { pick.trim = id; drawHints('trim'); play('click'); });
  small(box, 'Color', Object.entries(TRIM_COLORS).map(([id, label]) => ({ id, label, icon: art.bow(id) })), pick.trimColor, id => {
    pick.trimColor = id;
    for (const b of kinds.children) b.querySelector('.ico').innerHTML = art[b.dataset.id](id);
    play('click');
  });
}

// The picture of something that stands, for its button.
function standIcon(k, c = 0) {
  const def = defOf(k), art = isPiece(k) ? null : inflatableArt(k), w = def.w + 6, h = def.h + 8;
  return icon(`${f1(-w / 2 + (def.off ?? 0))} ${f1(-h + 4)} ${f1(w)} ${f1(h)}`, art ? art.body + art.front : def.art(c));
}
// A button for each thing that can be dragged out.
function tray(box, kinds, choose) {
  const pal = document.createElement('div');
  pal.className = 'palette named';
  for (const k of kinds) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'item';
    b.dataset.kind = k;
    b.title = defOf(k).name;
    b.setAttribute('aria-label', `Add: ${defOf(k).name}`);
    b.innerHTML = `${standIcon(k)}<span class="lbl">${defOf(k).short ?? defOf(k).name}</span>`;
    trayDrag(b, {
      start(e) { choose?.(k); take(k, e); },
      move: e => carry(null, e),
      drop: e => letGo(false, e),
      cancel: () => letGo(true),
      tap() { choose?.(k); placeSomewhere(k); },
    });
    pal.appendChild(b);
  }
  box.appendChild(pal);
  return pal;
}

function inflatablesPane(box) {
  tip(box, 'Drag onto the lawn or roof, or tap to add. Drag back here to put away.');
  tray(box, Object.keys(INFLATABLES));
}

function pathPane(box) {
  tip(box, 'Drag to the path or lawn, or tap to add. Drag back here to put away.');
  let line = null;
  const choose = k => {
    pick.piece = k;
    for (const b of pal.children) b.setAttribute('aria-pressed', String(b.dataset.kind === k));
    if (line) relabel(line, `Line the path with ${PIECES[k].plural}`);
  };
  const pal = tray(box, Object.keys(PIECES), choose);
  const tools = toolsIn(box);
  line = button(tools, '', () => {
    const n = linePath(pick.piece);
    persist();
    play('jingle', { x: 200, y: 670 });
    bring(100, 700);
    if (n < 30) toast(`${n} more is all there is room for.`, 2.4);
  }, '', ICON.path);
  choose(pick.piece);
  const clear = button(tools, 'Clear the path', () => {}, 'warn', ICON.clear);
  confirmTwice(clear, 'Clear the path', 'Tap again to clear', () => { if (clearPath()) { play('pop'); persist(); } });
}
function toolsIn(box) {
  const tools = document.createElement('div');
  tools.className = 'tools';
  box.appendChild(tools);
  return tools;
}

let plugButton = null;
const syncPlug = () => { if (plugButton) { relabel(plugButton, decor.on ? 'Unplug' : 'Plug it in'); plugButton.setAttribute('aria-pressed', String(!decor.on)); } };
function showPane(box) {
  const first = toolsIn(box);
  first.classList.add('first');
  button(first, 'Light it up!', () => lightUp(), 'big', ICON.star);
  // A carol to dance to: < its name >, and go.
  const carol = document.createElement('div');
  carol.className = 'carol';
  carol.innerHTML = '<span class="name" aria-live="polite"></span>';
  const name = carol.firstElementChild;
  const turn = by => { pick.carol = (pick.carol + by + CAROLS.length) % CAROLS.length; name.textContent = CAROLS[pick.carol].title; };
  const arrow = (d, words, by) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'arrow';
    b.setAttribute('aria-label', words);
    b.title = words;
    b.innerHTML = icon('0 0 24 24', `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`);
    b.addEventListener('click', () => { play('click'); turn(by); });
    return b;
  };
  name.before(arrow('M14.5 5.5L8 12l6.5 6.5', 'The carol before', -1));
  name.after(arrow('M9.5 5.5L16 12l-6.5 6.5', 'The next carol', 1));
  turn(0);
  box.appendChild(carol);
  button(carol, 'Dance to it', () => dance(pick.carol), '', ICON.note);
  button(first, 'Take a picture', () => takePicture(), '', ICON.camera);
  const tools = toolsIn(box);
  plugButton = button(tools, '', () => { plug(!decor.on); persist(); syncPlug(); }, '', ICON.plug);
  syncPlug();
  const group = {};
  confirmTwice(button(tools, 'Start again', () => {}, 'warn', ICON.again), 'Start again', 'Back to how it was?', () => { startAgain(); play('sparkle'); syncPlug(); }, group);
  confirmTwice(button(tools, 'Take all down', () => {}, 'warn', ICON.clear), 'Take all down', 'Tap again to clear', () => { takeAllDown(); play('pop'); syncPlug(); }, group);
}

// --- the places that glow ------------------------------------------------------------------------------
// The line a spot's hint is drawn along, and the points a tap is measured from.
function outline(spot) {
  if (spot.runs) return { lines: spot.runs.map(r => r.map(([x, y]) => [x, y + (spot.dy || 0)])) };
  if (spot.line) return { lines: spot.line.map(([x0, y0, x1, y1, sag]) => Array.from({ length: 7 }, (_, i) => [lerp(x0, x1, i / 6), lerp(y0, y1, i / 6) + sag * 4 * (i / 6) * (1 - i / 6)])) };
  if (spot.wind) {
    if (!spot.post) return { lines: [spot.wind] };
    return { lines: spot.wind.reduce((out, p, i) => { if (i % 2) out[out.length - 1].push(p); else out.push([p]); return out; }, []) };
  }
  const [x, y] = spot.seen ?? [spot.x, spot.y], r = (spot.r ?? 9) + 3;
  const lines = [Array.from({ length: 17 }, (_, i) => [x + Math.cos(i / 8 * Math.PI) * r * (spot.squeeze ?? 1), y + Math.sin(i / 8 * Math.PI) * r])];
  return { lines, disc: [x, y, r] };
}

function drawHints(type) {
  hintLayer.innerHTML = '';
  hints.clear();
  if (!type || !open) return;
  for (const spot of SPOTS.values()) {
    if (spot.type !== type || (type === 'trim' && !trimKinds(spot).includes(pick.trim))) continue;
    const { lines, disc } = outline(spot);
    const d = lines.map(l => 'M' + l.map(([x, y]) => `${f1(x)} ${f1(y)}`).join('L')).join('');
    const node = g(hintLayer, { class: 'hint', 'data-spot': spot.id }, `<path d="${d}" fill="${disc ? '#ffc23c' : 'none'}" fill-opacity=".3" stroke="#ffb52e" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round" opacity=".62"/>
      <path d="${d}" fill="none" stroke="#fffbe6" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray=".1 6"/><path d="${d}" fill="${disc ? '#fff' : 'none'}" fill-opacity="0" stroke="#fff" stroke-opacity="0" stroke-width="16" stroke-linecap="round"/>`);
    hit(node, { label: '', tap: () => toggle(spot) });
    hints.set(spot.id, { spot, node, lines, disc });
    markHint(spot.id);
  }
}
// A place that has something hanging glows no longer.
function markHint(id) {
  const h = hints.get(id);
  if (!h) return;
  const { spot, node } = h, has = decor[spot.type][id];
  for (const p of [node.children[0], node.children[1]]) setAttr(p, 'visibility', has ? 'hidden' : 'inherit');
  node.setAttribute('aria-pressed', String(!!has));
  setLabel(node, `${spot.type === 'lights' ? 'Lights' : TRIM_KINDS[pick.trim]} on ${spot.label}${has ? ': tap to change or take down' : ': tap to hang'}`);
}

const toSegment = (x, y, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, q = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - ax - dx * q, y - ay - dy * q);
};
// The glowing place a tap at (x, y) is meant for, if any is near.
function nearest(x, y) {
  let best = null, least = REACH / yardCam.s;
  for (const { spot, lines, disc } of hints.values()) {
    let d = disc ? Math.max(0, Math.hypot(x - disc[0], y - disc[1]) - disc[2]) : 1e9;
    if (!disc) for (const l of lines) for (let i = 1; i < l.length; i++) d = Math.min(d, toSegment(x, y, l[i - 1], l[i]));
    // Anywhere on the bush, or in the window, will do too, if no edge is nearer.
    if (spot.area && x > spot.area[0] && x < spot.area[2] && y > spot.area[1] && y < spot.area[3]) d = Math.min(d, 8);
    if (d < least) { least = d; best = spot; }
  }
  return best;
}

let toldPlug = false;
// Hangs what is chosen there; the same again takes it down.
function toggle(spot) {
  const { type, id } = spot, what = type === 'lights' ? `${pick.light}:${pick.lightColor}` : `${pick.trim}:${pick.trimColor}`;
  const up = decor[type][id] !== what, { lines, disc } = hints.get(id), at = disc ?? lines[lines.length >> 1][lines[lines.length >> 1].length >> 1];
  (type === 'lights' ? hangLights : hangTrim)(id, up ? what : null);
  markHint(id);
  play(up ? 'place' : 'pop', { x: at[0], y: at[1] });
  if (up) {
    const pts = disc ? [at] : lines.flat();
    for (let i = 0; i < 4; i++) { const p = pts[Math.floor((i + 0.5) / 4 * pts.length)]; emit('sparkle', p[0], p[1], 2, { space: 'world', spread: 30 }); }
    if (type === 'lights' && blinkNow() === 'off') { decor.blink = 'twinkle'; toast('The tree’s lights are off, so these twinkle by themselves.', 3); refresh(); }
    else if (type === 'lights' && !decor.on && !toldPlug) { toldPlug = true; toast('It’s all unplugged. Plug it in under Show.', 3); }
  }
  persist();
}
// The Lights tab shows how they blink now.
function refresh() {
  for (const b of panelEl().querySelectorAll('.pane[data-tab="lights"] .small')[1]?.children ?? []) b.setAttribute('aria-pressed', String(b.dataset.id === decor.blink));
}

// --- carrying things about -----------------------------------------------------------------------------
// What is being carried: { k, c, it (or null: new, from the tray), dx, dy (from the pointer to its foot), sx, sy, e, ghost, mark, ready }
let held = null;

// Taken hold of in the yard; it is only lifted once it is moved.
function lift(it, pt) {
  if (held || showing()) return false;
  held = { k: it.k, c: it.c, it, dx: it.x - pt.x, dy: it.y - pt.y, sx: null, moved: false };
  return true;
}
// Taken out of the tray.
function take(k, e) {
  dropAll();
  const def = defOf(k), touch = e.pointerType === 'touch';
  // Held by its middle; under a finger, just above it.
  held = { k, c: isPiece(k) ? countOf(true) % (def.colors ?? 1) : 0, it: null, dx: -(def.off ?? 0), dy: touch ? -16 / yardCam.s : def.h * 0.45, moved: true };
  raise();
  carry(null, e);
}
function raise() {
  const { k, c, it } = held, def = defOf(k), art = isPiece(k) ? def.art(c) : null, more = art ? null : inflatableArt(k);
  held.mark = g(dragLayer, { class: 'landing' }, `<ellipse rx="${f1(def.w * 0.5 + 6)}" ry="6" fill="#ffe08a" opacity=".45"/><ellipse rx="${f1(def.w * 0.5 + 6)}" ry="6" fill="none" stroke="#fff3c4" stroke-width="1.6" stroke-dasharray="4 4"/>`);
  held.line = g(dragLayer, {}, '<path stroke="#fff3c4" stroke-width="1.4" stroke-dasharray="3 5" opacity=".7"/>').firstChild;
  held.ghost = g(dragLayer, { class: 'ghost' }, art ?? (it && it.up < 0.4 ? more.flat : more.body));
  if (it) setAttr(it.node, 'opacity', 0);
  play('pop', { gain: 0.5 });
  panelEl().classList.add('binning');
}
const overTray = e => {
  const p = panelEl(), b = p.getBoundingClientRect();
  return !p.hidden && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom;
};
function carry(pt, e) {
  if (!held) return;
  if (!held.moved) {
    held.sx ??= e.clientX; held.sy ??= e.clientY;
    if (Math.hypot(e.clientX - held.sx, e.clientY - held.sy) < 7) return;
    held.moved = true;
    raise();
  }
  held.e = { clientX: e.clientX, clientY: e.clientY };
  follow();
}
// Puts the ghost where the pointer is, and marks where it would come down.
function follow() {
  const { e, dx, dy, k } = held, p = yardCam.toLogical(e.clientX, e.clientY), x = p.x + dx, y = p.y + dy, away = overTray(e);
  Object.assign(held, { x, y, away });
  setAttr(held.ghost, 'transform', `translate(${f1(x)} ${f1(y)})`);
  setAttr(held.ghost, 'opacity', away ? 0.55 : 0.96);
  panelEl().classList.toggle('over', away && !!held.it);
  const to = held.to = settle(k, x, y);
  setAttr(held.mark, 'transform', `translate(${f1(to.x)} ${f1(to.y)})`);
  setAttr(held.mark, 'visibility', away ? 'hidden' : 'visible');
  setAttr(held.line, 'd', away || Math.hypot(to.x - x, to.y - y) < 14 ? '' : `M${f1(x)} ${f1(y)}L${f1(to.x)} ${f1(to.y)}`);
}
// Let go of: put down (falling to the snow if it was in mid-air), or put away in the tray.
function letGo(broken) {
  const h = held;
  if (!h) return;
  held = null;
  panelEl().classList.remove('binning', 'over');
  if (!h.moved) {                                   // only tapped: a glowing place behind it, or itself
    const spot = !broken && hints.size ? nearest(h.it.x - h.dx, h.it.y - h.dy) : null;
    if (spot) toggle(spot); else if (!broken) poke(h.it);
    return;
  }
  h.mark.remove(); h.line.parentNode.remove();
  const done = () => { h.ghost.remove(); h.it?.node.removeAttribute('opacity'); };
  if (broken) { done(); return; }
  if (h.away) {
    done();
    if (h.it) { takeAway(h.it); persist(); play('swoosh', { gain: 0.5 }); toast(`${defOf(h.k).name} put away.`, 1.4); }
    return;
  }
  if (!h.it && !roomFor(h.k)) { done(); return; }
  const { to } = h, drop = Math.hypot(to.x - h.x, to.y - h.y), T = reducedMotion ? 0.05 : clamp(Math.sqrt(drop / 700), 0.05, 0.7);
  // (Counted as standing from now on, so closing the tray in mid-fall loses nothing.)
  const it = h.it ?? stand(h.k, to.x, to.y, { c: h.c, up: 1 });
  if (h.it) putAt(it, to.x, to.y);
  setAttr(it.node, 'opacity', 0);
  h.it = it;
  persist();
  if (drop > 70 && to.on !== 'chimney') play('swoosh', { x: to.x, y: to.y, gain: 0.4 });
  tween(T, q => setAttr(h.ghost, 'transform', `translate(${f1(lerp(h.x, to.x, ease.out(q)))} ${f1(lerp(h.y, to.y, q * q))})`), {
    done: () => {
      done();
      landed(it, drop > 40);
    },
  });
}
function landed(it, hard = false) {
  poke(it, hard);
  play('place', { x: it.x, y: it.y });
  emit('puff', it.x, it.y - 2, hard ? 16 : 7, { space: 'world', spread: it.def.w * 0.9, vy: -20, scale: 0.7 });
  if (it.k === 'legs') toast('Santa’s stuck in the chimney!', 2.2);
}
function dropAll() { if (held) letGo(true); }

const roomFor = k => {
  if (room(k)) return true;
  play('wobble', { gain: 0.4 });
  if (defOf(k).chimney) toast('He’s already stuck in there!', 2);
  else toast(isPiece(k) ? `That’s ${LIMITS.pieces} along the path and lawn. Put some away first.` : `That’s ${LIMITS.inflatables} inflatables! Put one away first.`, 2.6);
  return false;
};

// Tapped in the tray: it finds itself a free place, and the view goes there.
function placeSomewhere(k) {
  if (!roomFor(k)) return;
  const v = clearView(), p = freeSpot(k, v.mid), def = defOf(k);
  const it = stand(k, p.x, p.y, { c: isPiece(k) ? countOf(true) % (def.colors ?? 1) : 0, up: isPiece(k) ? 1 : 0 });
  persist();
  bring(p.x, def.w + 60);
  landed(it);
}

// Carried to the edge of the clear part of the screen, the view goes along.
const EDGE = 46, SPEED = 620;      // px, and px a second
function edgeScroll(t, dt) {
  if (!held?.moved || !held.e || yardCam.busy) return;
  const a = freeArea(), { clientX: x } = held.e;
  const push = held.away ? 0 : x < a.x + EDGE ? 1 - (x - a.x) / EDGE : x > a.x + a.w - EDGE ? -(1 - (a.x + a.w - x) / EDGE) : 0;
  // (What comes out of a tray at the side crosses the edge on its way: that doesn't count.)
  if (!push) { if (!held.away) held.ready = true; return; }
  if (!held.ready && !held.it) return;
  yardCam.panBy(clamp(push, -1, 1) * SPEED * dt, 0);
  follow();
}

// With the keyboard: the arrows move what is chosen, Delete puts it away.
function keys(e) {
  if (!open || showing()) return false;
  const it = items.find(o => o.node === document.activeElement);
  if (!it) return false;
  if (e.key === 'Delete' || e.key === 'Backspace') { takeAway(it); persist(); play('pop'); return true; }
  const step = { ArrowLeft: [-14, 0], ArrowRight: [14, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key];
  if (!step || e.shiftKey) return false;
  // On the roof, up and down go along its slope; a piece lining the path goes along it.
  let to = settle(it.k, it.x + step[0], it.y + step[1]);
  if (to.on === 'path' && it.where === 'path' && step[1]) to = settle(it.k, it.x, it.y + step[1] * 2.4);
  putAt(it, to.x, to.y);
  it.node.focus();
  bring(to.x, it.def.w + 40);
  persist();
  return true;
}

// The glowing places breathe.
function update(t) {
  if (!open || !hints.size || !every(4)) return;
  setAttr(hintLayer, 'opacity', showing() ? 0 : reducedMotion ? 0.9 : (0.72 + 0.28 * Math.sin(t * 3.2)).toFixed(2));
}

export const decorateApi = {
  closeup, pick, hints, HOUSE, nearest, toggle, take, carry, letGo, placeSomewhere, clearView,
  get held() { return held; }, get tab() { return tab; }, fitPanel, PATH, view,
};
