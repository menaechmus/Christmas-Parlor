// The time of day for the clocks and the globe: the real time, or with
// ?now=2026-12-24T23:00 (or ?time=11:59:50 for today) a set time that then
// runs on with the room's clock, so tests can step through the hour.

import { params } from './util.js';
import { time } from './loop.js';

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

export const clockNow = () => new Date(base !== null ? base + time.t * 1000 : Date.now());
export const timeIsSet = () => base !== null;
