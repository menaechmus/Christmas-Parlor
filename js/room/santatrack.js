// Where Santa is. On Christmas Eve his sleigh flies west round the world,
// reaching each city about midnight local time. Before then he is at the
// North Pole getting ready (with a countdown); afterwards he is resting there.
// Both globes follow him: the one in the parlor (globe.js) and the big one
// (atlas.js), where a practice flight can be watched at any time.

import { clamp } from '../core/util.js';
import { time } from '../core/loop.js';
import { clockNow } from '../core/clock.js';

// [name, lat, lon, UTC offset in December]
const CITIES = [
  ['Kiritimati', 1.9, -157.4, 14], ['Apia, Samoa', -13.8, -171.8, 13], ["Nuku'alofa, Tonga", -21.1, -175.2, 13],
  ['Auckland, New Zealand', -36.8, 174.8, 13], ['Wellington, New Zealand', -41.3, 174.8, 13], ['Suva, Fiji', -18.1, 178.4, 12],
  ['Nouméa, New Caledonia', -22.3, 166.5, 11], ['Sydney, Australia', -33.9, 151.2, 11], ['Hobart, Australia', -42.9, 147.3, 11],
  ['Melbourne, Australia', -37.8, 145.0, 11], ['Adelaide, Australia', -34.9, 138.6, 10.5], ['Brisbane, Australia', -27.5, 153.0, 10],
  ['Port Moresby, Papua New Guinea', -9.4, 147.2, 10], ['Guam', 13.4, 144.8, 10], ['Darwin, Australia', -12.5, 130.8, 9.5],
  ['Tokyo, Japan', 35.7, 139.7, 9], ['Seoul, South Korea', 37.6, 127.0, 9], ['Manila, Philippines', 14.6, 121.0, 8],
  ['Taipei, Taiwan', 25.0, 121.6, 8], ['Beijing, China', 39.9, 116.4, 8], ['Hong Kong', 22.3, 114.2, 8],
  ['Perth, Australia', -32.0, 115.9, 8], ['Singapore', 1.4, 103.8, 8], ['Hanoi, Vietnam', 21.0, 105.9, 7],
  ['Jakarta, Indonesia', -6.2, 106.8, 7], ['Bangkok, Thailand', 13.8, 100.5, 7], ['Dhaka, Bangladesh', 23.8, 90.4, 6],
  ['Kathmandu, Nepal', 27.7, 85.3, 5.75], ['New Delhi, India', 28.6, 77.2, 5.5], ['Mumbai, India', 19.1, 72.9, 5.5],
  ['Karachi, Pakistan', 24.9, 67.0, 5], ['Dubai, UAE', 25.2, 55.3, 4], ['Moscow, Russia', 55.8, 37.6, 3],
  ['Nairobi, Kenya', -1.3, 36.8, 3], ['Istanbul, Türkiye', 41.0, 29.0, 3], ['Jerusalem', 31.8, 35.2, 2],
  ['Cairo, Egypt', 30.0, 31.2, 2], ['Helsinki, Finland', 60.2, 24.9, 2], ['Athens, Greece', 38.0, 23.7, 2],
  ['Cape Town, South Africa', -33.9, 18.4, 2], ['Stockholm, Sweden', 59.3, 18.1, 1], ['Berlin, Germany', 52.5, 13.4, 1],
  ['Rome, Italy', 41.9, 12.5, 1], ['Paris, France', 48.9, 2.4, 1], ['Lagos, Nigeria', 6.5, 3.4, 1],
  ['Madrid, Spain', 40.4, -3.7, 1], ['London, England', 51.5, -0.1, 0], ['Accra, Ghana', 5.6, -0.2, 0],
  ['Dublin, Ireland', 53.3, -6.3, 0], ['Lisbon, Portugal', 38.7, -9.1, 0], ['Reykjavík, Iceland', 64.1, -21.9, 0],
  ['the Azores', 37.7, -25.7, -1], ['Fernando de Noronha, Brazil', -3.9, -32.4, -2], ['Nuuk, Greenland', 64.2, -51.7, -2],
  ['Rio de Janeiro, Brazil', -22.9, -43.2, -3], ['São Paulo, Brazil', -23.6, -46.6, -3], ['Buenos Aires, Argentina', -34.6, -58.4, -3],
  ['Santiago, Chile', -33.4, -70.7, -3], ["St. John's, Newfoundland", 47.6, -52.7, -3.5], ['Halifax, Canada', 44.6, -63.6, -4],
  ['San Juan, Puerto Rico', 18.5, -66.1, -4], ['Caracas, Venezuela', 10.5, -66.9, -4], ['La Paz, Bolivia', -16.5, -68.2, -4],
  ['New York, USA', 40.7, -74.0, -5], ['Washington, D.C., USA', 38.9, -77.0, -5], ['Toronto, Canada', 43.7, -79.4, -5],
  ['Miami, USA', 25.8, -80.2, -5], ['Bogotá, Colombia', 4.7, -74.1, -5], ['Lima, Peru', -12.0, -77.0, -5],
  ['Chicago, USA', 41.9, -87.6, -6], ['Winnipeg, Canada', 49.9, -97.1, -6], ['Dallas, USA', 32.8, -96.8, -6],
  ['Mexico City, Mexico', 19.4, -99.1, -6], ['Denver, USA', 39.7, -105.0, -7], ['Calgary, Canada', 51.0, -114.1, -7],
  ['Phoenix, USA', 33.4, -112.1, -7], ['Seattle, USA', 47.6, -122.3, -8], ['Vancouver, Canada', 49.3, -123.1, -8],
  ['San Francisco, USA', 37.8, -122.4, -8], ['Los Angeles, USA', 34.1, -118.2, -8], ['Anchorage, USA', 61.2, -149.9, -9],
  ['Tahiti', -17.5, -149.6, -10], ['Honolulu, USA', 21.3, -157.9, -10], ['Pago Pago, American Samoa', -14.3, -170.7, -11],
];
const POLE = ['the North Pole', 90, 0];

// The route for the Christmas of `year`: [{ name, lat, lon, t (ms) }].
export function route(year) {
  const midnight = Date.UTC(year, 11, 25, 0, 0);
  const stops = [];
  let lastOffset = null, n = 0;
  for (const [name, lat, lon, off] of CITIES) {
    n = off === lastOffset ? n + 1 : 0;
    lastOffset = off;
    stops.push({ name, lat, lon, t: midnight - off * 3600e3 + n * 7 * 60e3 });
  }
  stops.unshift({ name: POLE[0], lat: 89.9, lon: -150, t: stops[0].t - 45 * 60e3 });
  stops.push({ name: POLE[0], lat: 89.9, lon: 150, t: stops[stops.length - 1].t + 60 * 60e3 });
  return stops;
}

const toVec = (lat, lon) => {
  const a = (lat * Math.PI) / 180, b = (lon * Math.PI) / 180;
  return [Math.cos(a) * Math.cos(b), Math.cos(a) * Math.sin(b), Math.sin(a)];
};
const toLL = ([x, y, z]) => [(Math.asin(clamp(z, -1, 1)) * 180) / Math.PI, (Math.atan2(y, x) * 180) / Math.PI];
function slerp(p, q, t) {
  const a = toVec(p.lat, p.lon), b = toVec(q.lat, q.lon);
  const d = Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
  if (d < 1e-6) return [p.lat, p.lon];
  const s1 = Math.sin((1 - t) * d) / Math.sin(d), s2 = Math.sin(t * d) / Math.sin(d);
  return toLL([a[0] * s1 + b[0] * s2, a[1] * s1 + b[1] * s2, a[2] * s1 + b[2] * s2]);
}

// Where Santa is at time `ms`: { lat, lon, phase: 'before'|'flying'|'after', text, delivered }.
export function santaAt(ms) {
  const d = new Date(ms);
  let year = d.getUTCFullYear();
  if (d.getUTCMonth() === 11 && d.getUTCDate() >= 27) year += 1;
  const r = route(year);
  if (ms < r[0].t) {
    const eve = new Date(year, 11, 24);
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const days = Math.round((eve - today) / 86400e3);
    const text = days > 1 ? `${days} days until Christmas Eve.` : days === 1 ? 'Christmas Eve is tomorrow!' : 'He sets off tonight!';
    return { lat: 89.9, lon: 0, phase: 'before', text: `Santa is at the North Pole, getting ready. ${text}`, delivered: 0 };
  }
  if (ms >= r[r.length - 1].t) {
    return { lat: 89.9, lon: 0, phase: 'after', text: 'Santa has delivered every present and is home at the North Pole, resting.', delivered: 1 };
  }
  let i = 0;
  while (r[i + 1].t <= ms) i++;
  const a = r[i], b = r[i + 1];
  const f = (ms - a.t) / (b.t - a.t);
  const [lat, lon] = slerp(a, b, f);
  const near = ms - a.t < 4 * 60e3 && i > 0 ? `Santa is over ${a.name}!` : i === 0 ? 'Santa has just left the North Pole!' : `Santa is flying to ${b.name}.`;
  return { lat, lon, phase: 'flying', text: near, delivered: i / (r.length - 1) };
}

// --- a practice flight ------------------------------------------------------------------------
// The whole night in half a minute: an hour of it to each second of room time.
export const flight = { on: false, start: 0, t0: 0 };
export function startPractice() {
  Object.assign(flight, { on: true, start: route(clockNow().getFullYear())[0].t - 10 * 60e3, t0: time.t });
}
export function endPractice() { flight.on = false; }

// Santa now: on the practice flight while there is one (it ends by itself).
export function santaNow() {
  const at = santaAt(flight.on ? flight.start + (time.t - flight.t0) * 3600e3 : clockNow().getTime());
  if (flight.on && at.phase === 'after') endPractice();
  return at;
}
