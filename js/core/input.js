// Pointer and keyboard handling for the room and the yard.
//
// Anything that can be played with is registered with hit(element, options).
// A press that barely moves is a tap; one that moves pans the camera, unless
// the thing pressed is draggable, in which case it takes the pointer at once.
// Two fingers pinch to zoom. Every hit gets a role, a label and a tab stop,
// and Enter or Space taps it.

import { activeCam, view } from './camera.js';
import { S } from './scene.js';
import { time } from './loop.js';

const handlers = new WeakMap();
const pointers = new Map();
let gesture = null;
let pinch = null;
let hovered = null;
let interceptor = null;
const tapListeners = [];

// options: {
//   label,                 text for screen readers and the tooltip
//   tap(pt, info),         a tap (pt in logical units of the active camera)
//   drag: { start(pt) -> false to refuse, move(pt), end(pt) },
//   hold(pt),              a long press (0.45 s) without moving
//   closeup,               a close-up (see ui.js) that a tiny target zooms to first
//   size,                  typical size of its targets, logical units (default 40)
// }
export function hit(element, options) {
  element.dataset.hit = '1';
  element.setAttribute('role', 'button');
  element.setAttribute('tabindex', '0');
  if (options.label) element.setAttribute('aria-label', options.label);
  handlers.set(element, options);
  return element;
}

export const optionsOf = element => handlers.get(element);

export function setLabel(element, label) {
  element.setAttribute('aria-label', label);
  const options = handlers.get(element);
  if (options) options.label = label;
}

// While set, fn(pt, target) sees every tap first and returns true to keep it.
export function interceptTaps(fn) { interceptor = fn; }

// fn() on every tap or key press: unlocking sound, hiding hints.
export function onAnyInput(fn) { tapListeners.push(fn); }

let zoomFirst = null;
// fn(options) -> true if it zoomed in instead of tapping.
export function setZoomFirst(fn) { zoomFirst = fn; }

const findHit = target => {
  const node = target?.closest?.('[data-hit]');
  return node && handlers.has(node) ? node : null;
};

function logical(e) {
  return activeCam().toLogical(e.clientX, e.clientY);
}

function tapOn(node, pt, info = {}) {
  if (interceptor && interceptor(pt, node, info)) return;
  if (!node) return;
  const options = handlers.get(node);
  if (zoomFirst && zoomFirst(options, node)) return;
  options.tap?.(pt, info);
}

function onDown(e) {
  S.tabbing = false;
  if (!e.isPrimary && pointers.size === 0) return;
  tapListeners.forEach(fn => fn());
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) {
    // A second finger: end whatever the first was doing and pinch.
    if (gesture?.type === 'drag') gesture.options.drag.end?.(logical(e), true);
    gesture = null;
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) };
    return;
  }
  if (pointers.size > 2) return;
  const node = findHit(e.target);
  const options = node && handlers.get(node);
  const pt = logical(e);
  const cam = activeCam();
  if (options?.drag && !cam.busy && !(zoomFirst && zoomFirst(options, node, true)) && options.drag.start(pt, e) !== false) {
    gesture = { type: 'drag', node, options };
    try { e.target.setPointerCapture?.(e.pointerId); } catch {}
    e.preventDefault();
    return;
  }
  gesture = {
    type: 'press', node, options, sx: e.clientX, sy: e.clientY, lx: e.clientX, ly: e.clientY,
    t0: time.t, at: performance.now(), vx: 0, vy: 0, held: false, button: e.button,
  };
}

function onMove(e) {
  const p = pointers.get(e.pointerId);
  if (p) { p.x = e.clientX; p.y = e.clientY; }
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch.d > 0) activeCam().zoomAt(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch.d = d;
    return;
  }
  if (!gesture) {
    hover(e);
    return;
  }
  if (gesture.type === 'drag') {
    gesture.options.drag.move?.(logical(e), e);
    return;
  }
  const moved = Math.hypot(e.clientX - gesture.sx, e.clientY - gesture.sy);
  if (gesture.type === 'press' && moved > 8 && !gesture.held) gesture.type = 'pan';
  if (gesture.type === 'pan') {
    const now = performance.now();
    const dx = e.clientX - gesture.lx, dy = e.clientY - gesture.ly;
    const cam = activeCam();
    cam.panBy(dx, dy);
    const dtm = Math.max(1, now - gesture.at) / 1000;
    gesture.vx = 0.7 * gesture.vx + 0.3 * (dx / cam.s / dtm);
    gesture.vy = 0.7 * gesture.vy + 0.3 * (dy / cam.s / dtm);
    gesture.lx = e.clientX; gesture.ly = e.clientY; gesture.at = now;
  }
}

function onUp(e) {
  pointers.delete(e.pointerId);
  if (pinch) {
    if (pointers.size < 2) pinch = null;
    return;
  }
  if (!gesture) return;
  const g = gesture;
  gesture = null;
  if (g.type === 'drag') {
    g.options.drag.end?.(logical(e));
  } else if (g.type === 'press' && !g.held && e.type === 'pointerup') {
    tapOn(g.node, logical(e), { pointer: true });
  } else if (g.type === 'pan') {
    if (performance.now() - g.at < 80) activeCam().fling(g.vx, g.vy);
  }
}

function hover(e) {
  if (e.pointerType !== 'mouse') return;
  const node = findHit(e.target);
  if (node === hovered) return;
  hovered?.classList.remove('hover');
  hovered = node;
  hovered?.classList.add('hover');
}

// Long presses are checked on the loop so they follow room time.
export function checkHold() {
  if (gesture?.type === 'press' && !gesture.held && gesture.options?.hold && performance.now() - gesture.at > 450 &&
      Math.hypot(gesture.lx - gesture.sx, gesture.ly - gesture.sy) < 8) {
    gesture.held = true;
    const cam = activeCam();
    gesture.options.hold(cam.toLogical(gesture.sx, gesture.sy));
  }
}

const keyListeners = [];
export function onKey(fn) { keyListeners.push(fn); }

function onKeyDown(e) {
  if (e.key === 'Tab') S.tabbing = true;
  // The book reader, the pond game (skate.js), the sledding race (sled.js), the piano (recital.js), the Christmas table (feast.js) and the big globe (atlas.js) take the keys for themselves.
  if (['reading', 'skating', 'sledding', 'recital', 'feasting', 'touring'].some(c => document.body.classList.contains(c))) return;
  if (e.target.closest?.('input, textarea, select, dialog')) return;
  tapListeners.forEach(fn => fn());
  for (const fn of keyListeners) if (fn(e)) { e.preventDefault(); return; }
  const cam = activeCam();
  const step = 60;
  const pans = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
  if (pans[e.key] && !e.target.closest?.('#ui')) {
    cam.panBy(...pans[e.key]);
    e.preventDefault();
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.hit) {
    const box = e.target.getBoundingClientRect();
    tapOn(e.target, cam.toLogical(box.left + box.width / 2, box.top + box.height / 2), { key: true });
    e.preventDefault();
  }
}

// Keeps whatever has keyboard focus on screen.
function onFocusIn(e) {
  const node = findHit(e.target);
  if (!node || !e.target.matches(':focus-visible')) return;
  const cam = activeCam();
  if (cam.busy || cam.loose) return;
  const box = node.getBoundingClientRect();
  if (box.left < 0) cam.panBy(-box.left + 40, 0);
  else if (box.right > view.w) cam.panBy(view.w - box.right - 40, 0);
}

export function initInput(stage) {
  stage.addEventListener('pointerdown', onDown);
  addEventListener('pointermove', onMove);
  addEventListener('pointerup', onUp);
  addEventListener('pointercancel', onUp);
  stage.addEventListener('wheel', e => {
    e.preventDefault();
    const cam = activeCam();
    if (e.ctrlKey) cam.zoomAt(Math.exp(-e.deltaY * 0.01), e.clientX, e.clientY);
    else cam.panBy(-(e.deltaX || e.deltaY), 0);
  }, { passive: false });
  addEventListener('keydown', onKeyDown);
  stage.addEventListener('focusin', onFocusIn);
  stage.addEventListener('contextmenu', e => e.preventDefault());
}

export const isDragging = () => gesture?.type === 'drag';
export const modeIs = mode => S.mode === mode;
