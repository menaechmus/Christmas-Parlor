// The one animation loop. Every module registers an update with onFrame and
// times things only by the loop's clock (never setTimeout), so the driver can
// run the whole room forward with step() and get the same result every time.
//
// Updates that move the SVG pictures run on the animation tick, not every
// frame: every change to the SVGs makes the browser repaint and re-layer the
// whole picture, which costs the same however small the change. The tick runs
// at 60 a second, and drops to 30 when the device can't keep up (see RATE).
// The camera, the canvases and the games run every frame (`every: 'frame'`).

import { params } from './util.js';

export const still = params.get('still') === '1';
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// The tick's rate, adapted to the device.
export const RATE = {
  fast: 60, slow: 30,     // ticks a second
  dropFps: 50,            // frames a second, over `window` seconds, under which ticks slow down
  window: 1.5,
  raiseBudget: 9,         // ms of main-thread work a tick frame takes (smoothed), under which...
  raiseAfter: 4,          // ...for this many seconds, ticks speed up again
  maxWait: 64,            // a drop soon after speeding up doubles the wait, up to this
};
const forced = { 30: 30, 60: 60 }[params.get('rate')] ?? null;

// t: seconds of room time since the page opened; dt: the last frame's step.
// tick counts animation ticks; rate is the ticks a second now.
export const time = { t: 0, dt: 0, frame: 0, tick: 0, rate: forced ?? RATE.fast };

// True on every nth tick at 60 ticks a second (every n/2th at 30, so the same
// number of times a second), and on the same ticks for everyone: things that
// update now and then change on the same frames rather than spread over them.
export const every = n => time.tick % Math.max(1, Math.round(n * time.rate / RATE.fast)) === 0;

// For the driver's screenshots: hold room time still between frames.
export const control = { frozen: false };

const updates = [];   // { fn, order, frame }
const timers = [];    // { at, fn }
let sorted = true;
let last = null;
let running = false;
let sinceTick = 0;    // seconds of real time since the last tick
let tickDt = 0;       // room time since the last tick

// Registers fn(t, dt), called on each animation tick in `order` (low first),
// with dt the room time since the last tick. With { every: 'frame' } it is
// called every frame instead (the camera, canvases, games). Draw work uses
// order 100 or more so it sees the frame's settled state. Returns a function
// that removes it.
export function onFrame(fn, order = 0, { every: rate = 'tick' } = {}) {
  const entry = { fn, order, frame: rate === 'frame' };
  updates.push(entry);
  sorted = false;
  return () => {
    const i = updates.indexOf(entry);
    if (i >= 0) updates.splice(i, 1);
  };
}

// Calls fn after `seconds` of room time (on the next tick after that).
export function after(seconds, fn) {
  const timer = { at: time.t + seconds, fn };
  timers.push(timer);
  return () => {
    const i = timers.indexOf(timer);
    if (i >= 0) timers.splice(i, 1);
  };
}

// Runs fn(p) with p from 0 to 1 over `seconds`, eased, then done().
// { every: 'frame' } for moves that must be smooth every frame (the camera).
export function tween(seconds, fn, { ease = p => p, done, every: rate } = {}) {
  const start = time.t;
  fn(ease(0));
  let stop;
  stop = onFrame(t => {
    const p = Math.min(1, (t - start) / seconds);
    fn(ease(p));
    if (p >= 1) {
      stop();
      done?.();
    }
  }, 10, { every: rate });
  return stop;
}

// Resolves after `seconds` of room time, for writing sequences in order.
export const wait = seconds => new Promise(resolve => after(seconds, resolve));

function advance(dt, tick = true) {
  time.dt = dt;
  time.t += dt;
  time.frame++;
  tickDt += dt;
  const tdt = tickDt;
  if (tick) {
    time.tick++;
    tickDt = 0;
    if (timers.length) {
      const due = timers.filter(timer => timer.at <= time.t);
      for (const timer of due) {
        timers.splice(timers.indexOf(timer), 1);
        try { timer.fn(); } catch (error) { console.error(error); }
      }
    }
  }
  if (!sorted) {
    updates.sort((a, b) => a.order - b.order);
    sorted = true;
  }
  for (const entry of [...updates]) {
    if (!entry.frame && !tick) continue;
    try { entry.fn(time.t, entry.frame ? dt : tdt); } catch (error) { console.error(error); }
  }
}

// Moves room time on by `seconds` in steps of 1/fps, at once. For the driver.
// Every step is a tick.
export function step(seconds, fps = 30) {
  const n = Math.max(1, Math.round(seconds * fps));
  for (let i = 0; i < n; i++) advance(seconds / n);
}

// --- the adaptive rate ---------------------------------------------------------
// Frames are counted over a window, as the sledding run does: under dropFps,
// ticks slow to 30. At 30, each tick frame's main-thread work is timed, from
// the start of the frame to a message posted then, which runs once the frame's
// style, layout, paint and layering are done; while that stays small, ticks go
// back up to 60.
const watch = { t0: 0, n: 0, prev: 0, cost: 0, calm: 0, wait: RATE.raiseAfter, raisedAt: -1e9, start: 0 };
const channel = new MessageChannel();
channel.port1.onmessage = () => {
  if (!watch.start) return;
  const cost = performance.now() - watch.start;
  watch.start = 0;
  watch.cost = watch.cost ? watch.cost * 0.85 + cost * 0.15 : cost;
};

function adapt(now) {
  if (forced) return;
  // A pause (a hidden tab, a long task) starts the count afresh.
  if (!watch.t0 || now - watch.prev > 250) {
    watch.t0 = watch.prev = now;
    watch.n = 0;
    watch.calm = now;
    return;
  }
  watch.n++;
  watch.prev = now;
  if (time.rate === RATE.slow) {
    if (watch.cost > RATE.raiseBudget) watch.calm = now;
    if (now - watch.calm > watch.wait * 1000) {
      time.rate = RATE.fast;
      watch.raisedAt = now;
      watch.t0 = now; watch.n = 0;
    }
    return;
  }
  const span = (now - watch.t0) / 1000;
  if (span < RATE.window) return;
  const fps = watch.n / span;
  watch.t0 = now; watch.n = 0;
  if (fps < RATE.dropFps) {
    time.rate = RATE.slow;
    watch.cost = 0;
    watch.calm = now;
    // Dropping again soon after speeding up: wait longer before the next try.
    watch.wait = now - watch.raisedAt < (watch.wait + RATE.window * 2) * 1000 ? Math.min(RATE.maxWait, watch.wait * 2) : RATE.raiseAfter;
  }
}

function frame(now) {
  if (last !== null) {
    const raw = (now - last) / 1000;
    // A long gap (a hidden tab, a breakpoint) counts as one short step.
    const dt = Math.min(0.1, raw);
    adapt(now);
    // A tick when its time is nearer than the next frame would be.
    const period = 1 / time.rate;
    sinceTick = Math.min(sinceTick + raw, period);
    const tick = sinceTick + raw / 2 >= period;
    if (tick) {
      sinceTick = Math.max(-period, sinceTick - period);
      if (time.rate === RATE.slow && !forced) { watch.start = performance.now(); channel.port2.postMessage(0); }
    }
    advance(still || control.frozen ? 0 : dt, tick);
  }
  last = now;
  requestAnimationFrame(frame);
}

export function startLoop() {
  if (running) return;
  running = true;
  advance(0);
  requestAnimationFrame(frame);
}

document.addEventListener('visibilitychange', () => {
  last = null;
});
