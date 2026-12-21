// The weather outdoors. Left to itself ('cycle') it goes round: clouds roll
// in, it snows a while, the snow tapers off as the clouds roll out, a clear
// spell, and again. The weather button in the top bar can hold it snowing
// ('snow') or clear ('clear') instead (store.weather). world.js draws the
// clouds from wx.cover and snow.js lets the flakes fall from wx.snow.
//
// Timed by the loop's clock (room time), so the driver's step() runs it the
// same every time.

import { clamp, smooth, noise1, params } from '../core/util.js';
import { onFrame } from '../core/loop.js';
import { store } from '../core/store.js';
import { sky } from '../core/daylight.js';

// Seconds for each part of the cycle: clouds rolling in, snowing, rolling out
// (the snow tapering off), clear.
export const CYCLE = { in: 30, snow: 120, out: 30, clear: 60 };
const TOTAL = CYCLE.in + CYCLE.snow + CYCLE.out + CYCLE.clear;
const START = CYCLE.in + 15;   // where in the cycle the page opens: snowing
const EASE = 8;                // seconds for the cover or the snow to go all the way over after a change of mode
export const MODES = ['cycle', 'snow', 'clear'];

const forcedMode = MODES.includes(params.get('weather')) ? params.get('weather') : null;
const offset = params.has('wt') ? Number(params.get('wt')) || 0 : START;

// cover: how much of the sky the clouds cover (0 to 1); snow: how hard it
// snows (0 to 1); phase: in | snow | out | clear; hurry: 0 to 1 while the
// clouds are rolling in or out (they drift faster).
export const wx = { cover: 0, snow: 0, phase: 'snow', mode: 'cycle', hurry: 0 };

// How hard it snows within a spell: about 0.45 to 1, wandering over the minutes.
const slow = noise1(5);
const spell = t => 0.45 + 0.55 * (0.5 + 0.5 * slow(t / 40 + 3.3));
const ramp = (u, a, b) => smooth(clamp((u - a) / (b - a), 0, 1));

// What the weather is heading for at room time t in this mode.
export function weatherAt(t, mode) {
  if (mode === 'snow') return { phase: 'snow', cover: 1, snow: spell(t) };
  if (mode === 'clear') return { phase: 'clear', cover: 0, snow: 0 };
  let u = (((t + offset) % TOTAL) + TOTAL) % TOTAL;
  // The first flakes once the clouds are mostly in.
  if (u < CYCLE.in) return { phase: 'in', cover: smooth(u / CYCLE.in), snow: spell(t) * 0.5 * ramp(u, CYCLE.in * 0.6, CYCLE.in) };
  u -= CYCLE.in;
  if (u < CYCLE.snow) return { phase: 'snow', cover: 1, snow: spell(t) * (0.5 + 0.5 * ramp(u, 0, 8)) };
  u -= CYCLE.snow;
  // The snow stops before the last clouds have gone.
  if (u < CYCLE.out) return { phase: 'out', cover: 1 - smooth(u / CYCLE.out), snow: spell(t) * (1 - ramp(u, 0, CYCLE.out * 0.6)) };
  return { phase: 'clear', cover: 0, snow: 0 };
}

export const weatherMode = () => forcedMode ?? store.weather;

let first = true;
function update(t, dt) {
  wx.mode = weatherMode();
  const aim = weatherAt(t, wx.mode);
  wx.phase = aim.phase;
  const before = wx.cover;
  if (first) {
    // At the start, as it is (no rolling in from nothing).
    Object.assign(wx, { cover: aim.cover, snow: aim.snow });
    first = false;
    return;
  }
  const max = dt / EASE;
  wx.cover += clamp(aim.cover - wx.cover, -max, max);
  wx.snow += clamp(aim.snow - wx.snow, -max, max);
  // The fastest roll in the cycle (about 0.05 a second) counts as a full hurry.
  const h = dt > 0 ? clamp((Math.abs(wx.cover - before) / dt) * 20, 0, 1) : wx.hurry;
  wx.hurry += (h - wx.hurry) * clamp(dt * 2, 0, 1);
}

// The daylight, dimmed a little under cloud (for the parlor's tint).
export const dayLight = () => sky.L * (1 - 0.3 * wx.cover);

export function initWeather() {
  onFrame(update, 15);
  update(0, 0);
}
