// The game's time of day: the real time on this phone or computer, or a time
// set at the bridge clock outdoors (kept as an offset from the real time, so
// it runs on), or for tests ?now=2026-12-24T23:00 (or ?time=11:59:50 for
// today), a set time that then runs on with the room's clock. The clocks, the
// calendar, the globe and the sun and moon outdoors all go by it.

import { params } from './util.js';
import { time } from './loop.js';
import { store, save } from './store.js';

let base = null;
if (params.has('now')) {
  const d = new Date(params.get('now'));
  if (!Number.isNaN(d.getTime())) base = d.getTime();
} else if (params.has('time')) {
  const [h, m, s] = params.get('time').split(':').map(Number);
  const d = new Date();
  d.setHours(h || 0, m || 0, s || 0, 0);
  base = d.getTime();
}

// The real time (or the test's).
export const realNow = () => new Date(base !== null ? base + time.t * 1000 : Date.now());
export const clockNow = () => new Date(realNow().getTime() + store.timeOffset * 60000);
export const timeIsSet = () => base !== null;
export const timeChanged = () => store.timeOffset !== 0;

// Whole days from today to Christmas Day: 0 on the day itself, then next year's.
export function daysToChristmas(date = clockNow()) {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let xmas = new Date(date.getFullYear(), 11, 25);
  if (today > xmas) xmas = new Date(date.getFullYear() + 1, 11, 25);
  return Math.round((xmas - today) / 864e5);
}

const listeners = [];
// fn() whenever the game's time is set or put back.
export function onTimeChange(fn) { listeners.push(fn); }
function changed() {
  save();
  for (const fn of listeners) { try { fn(); } catch (error) { console.error(error); } }
}

// Sets the game's time of day (minutes after midnight) on today's date, so the
// calendar and Santa's Christmas Eve keep their day. Whole minutes: the clock
// then reads just what was picked.
export function setTimeOfDay(minutes) {
  const now = realNow();
  const real = now.getHours() * 60 + now.getMinutes();
  store.timeOffset = Math.round(Math.min(1439, Math.max(0, minutes))) - real;
  changed();
}

export function resetTime() {
  store.timeOffset = 0;
  changed();
}
