// The one animation loop. Every module registers an update with onFrame and
// times things only by the loop's clock (never setTimeout), so the driver can
// run the whole room forward with step() and get the same result every time.

import { params } from './util.js';

export const still = params.get('still') === '1';
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// t: seconds of room time since the page opened; dt: the last step.
export const time = { t: 0, dt: 0, frame: 0 };

// For the driver's screenshots: hold room time still between frames.
export const control = { frozen: false };

const updates = [];   // { fn, order }
const timers = [];    // { at, fn }
let sorted = true;
let last = null;
let running = false;

// Registers fn(t, dt), called every frame in `order` (low first). Draw work
// uses order 100 or more so it sees the frame's settled state. Returns a
// function that removes it.
export function onFrame(fn, order = 0) {
  const entry = { fn, order };
  updates.push(entry);
  sorted = false;
  return () => {
    const i = updates.indexOf(entry);
    if (i >= 0) updates.splice(i, 1);
  };
}

// Calls fn after `seconds` of room time.
export function after(seconds, fn) {
  const timer = { at: time.t + seconds, fn };
  timers.push(timer);
  return () => {
    const i = timers.indexOf(timer);
    if (i >= 0) timers.splice(i, 1);
  };
}

// Runs fn(p) with p from 0 to 1 over `seconds`, eased, then done().
export function tween(seconds, fn, { ease = p => p, done } = {}) {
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
  }, 10);
  return stop;
}

// Resolves after `seconds` of room time, for writing sequences in order.
export const wait = seconds => new Promise(resolve => after(seconds, resolve));

function advance(dt) {
  time.dt = dt;
  time.t += dt;
  time.frame++;
  if (timers.length) {
    const due = timers.filter(timer => timer.at <= time.t);
    for (const timer of due) {
      timers.splice(timers.indexOf(timer), 1);
      try { timer.fn(); } catch (error) { console.error(error); }
    }
  }
  if (!sorted) {
    updates.sort((a, b) => a.order - b.order);
    sorted = true;
  }
  for (const entry of [...updates]) {
    try { entry.fn(time.t, dt); } catch (error) { console.error(error); }
  }
}

// Moves room time on by `seconds` in steps of 1/fps, at once. For the driver.
export function step(seconds, fps = 30) {
  const n = Math.max(1, Math.round(seconds * fps));
  for (let i = 0; i < n; i++) advance(seconds / n);
}

function frame(now) {
  if (last !== null) {
    // A long gap (a hidden tab, a breakpoint) counts as one short step.
    const dt = Math.min(0.1, (now - last) / 1000);
    advance(still || control.frozen ? 0 : dt);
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
