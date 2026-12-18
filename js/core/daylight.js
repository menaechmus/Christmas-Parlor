// Day and night by the game's clock: sunrise and sunset for the date (worked
// out for a middling northern latitude, so nothing is asked of the device),
// how light it is, and where the sun and the moon are on their way across the
// outdoor sky. The moon is the storybook kind: full every night, up from about
// sunset to sunrise. The world refreshes this once a minute, and at once when
// the time is set at the bridge clock.

import { clockNow } from './clock.js';

const LAT = (45 * Math.PI) / 180;
const EASE = 0.7;          // hours either side of sunrise and sunset over which the light comes and goes
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = t => t * t * (3 - 2 * t);

// Sunrise and sunset, in hours after midnight, for the date.
export function sunTimes(date = clockNow()) {
  const day = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 864e5);
  const decl = ((-23.44 * Math.PI) / 180) * Math.cos((2 * Math.PI * (day + 10)) / 365);
  const half = (Math.acos(clamp(-Math.tan(LAT) * Math.tan(decl), -1, 1)) * 180) / Math.PI / 15;
  return { rise: 12 - half, set: 12 + half };
}

// The way the sun goes across the sky by day, and the moon by night: up from
// behind the far hills, along a low winter arc, and down behind them again.
export const PATH = { x0: -400, x1: 1700, horizon: 432, top: 268 };
export function onPath(p) {
  const q = clamp(p, -0.12, 1.12);
  return { x: PATH.x0 + (PATH.x1 - PATH.x0) * q, y: PATH.horizon - (PATH.horizon - PATH.top) * Math.sin(Math.PI * q) };
}

// How it is now: L, the daylight (0 at night, 1 by day); twilight (1 at
// sunrise and sunset); the sun and moon, each up or not, and how far along (p).
export const sky = { L: 0, twilight: 0, hour: 0, rise: 7.6, set: 16.4, sun: { up: false, p: 0 }, moon: { up: true, p: 0.5 } };

export function refreshSky(date = clockNow()) {
  const h = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
  const { rise, set } = sunTimes(date);
  const ramp = c => smooth(clamp((h - (c - EASE)) / (2 * EASE), 0, 1));
  const L = Math.min(ramp(rise), 1 - ramp(set));
  const twilight = Math.max(Math.exp(-(((h - rise) / 0.55) ** 2)), Math.exp(-(((h - set) / 0.55) ** 2)));
  const sunP = (h - rise) / (set - rise);
  const night = 24 - (set - rise);
  let moonP = ((((h - set) % 24) + 24) % 24) / night;
  if (moonP > 1.5) moonP -= 24 / night;   // just before sunset, it is about to rise
  Object.assign(sky, {
    L, twilight, hour: h, rise, set,
    sun: { up: sunP > -0.06 && sunP < 1.06, p: sunP },
    moon: { up: moonP > -0.06 && moonP < 1.06, p: moonP },
  });
  return sky;
}

// "4:35 pm" for hours after midnight.
export function clockText(hours) {
  const m = Math.round(((hours % 24) + 24) % 24 * 60) % 1440, h = Math.floor(m / 60), mm = String(m % 60).padStart(2, '0');
  return `${h % 12 || 12}:${mm} ${h < 12 ? 'am' : 'pm'}`;
}
