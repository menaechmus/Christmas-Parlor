// An antique globe on a floor stand by the bookcase, showing where Santa is.
// On Christmas Eve his sleigh flies west round the world, reaching each city
// about midnight local time, and the globe turns to follow him. Before then
// he is at the North Pole getting ready (with a countdown); afterwards he is
// resting there. Tap the globe for the close-up: spin it, read where Santa
// is, or watch a practice flight.

import { g, f1, clamp } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, at } from '../core/pano.js';
import { onFrame, time, still, every } from '../core/loop.js';
import { hit } from '../core/input.js';
import { roomCam } from '../core/camera.js';
import { play } from '../core/sound.js';
import { clockNow } from '../core/clock.js';
import { openCloseup, button } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { part } from './room.js';
import { LAND } from './land.js';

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

// --- drawing ---------------------------------------------------------------------------------
const U = 156, H0 = 98, RG = 22;
let sphere, landPath, grid, marker, trail, node, view = { lon: 0, lat: 40 }, spinV = 0, drag = null, practice = null;
let statusEl = null, lastStatus = 0, trailPts = [], idle = 0;

export function init() {
  const w = wallPoint('C', U, 0, 40);
  const p = at(w.x, Math.hypot(U, 300 - 40));
  const root = part('mid', p.x);
  node = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  node.innerHTML = `
    <defs>
      <radialGradient id="ocean" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#5d8aa6"/><stop offset=".6" stop-color="#2f5a76"/><stop offset="1" stop-color="#1a344a"/></radialGradient>
      <radialGradient id="globeShade" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".75" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
      <clipPath id="globeClip"><circle cx="0" cy="${-H0}" r="${RG}"/></clipPath>
      <linearGradient id="globeWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2010"/><stop offset=".45" stop-color="#8a5a34"/><stop offset="1" stop-color="#3a2010"/></linearGradient>
    </defs>
    <ellipse cx="0" cy="1" rx="30" ry="4.4" fill="url(#shadow)"/>
    <!-- Two legs sweep up to hold the horizon ring; a turned column from the
         cross-brace carries the brass cradle that holds the meridian's foot. -->
    <path d="M-18 0C-21 -24 -27 -58 -27 -92M18 0C21 -24 27 -58 27 -92" stroke="#4a2a16" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <path d="M-17.2 -3C-19.8 -24 -25.6 -58 -25.8 -89M18.8 -3C21.6 -24 27.4 -58 27.6 -89" stroke="#8a5a34" stroke-width=".9" fill="none" opacity=".7"/>
    <path d="M-18 0c-2 0 -4 1 -4 3M18 0c2 0 4 1 4 3" stroke="#4a2a16" stroke-width="2.4" fill="none"/>
    <path d="M-22.6 -36h45.2" stroke="#4a2a16" stroke-width="2"/><path d="M-22 -36.7h44" stroke="#8a5a34" stroke-width=".5" opacity=".7"/>
    <path d="M0 -36l1.4 2.6q.4 2 -1.4 3.8q-1.8 -1.8 -1.4 -3.8z" fill="url(#globeWood)"/>
    <path d="M2.6 -36.4L1.5 -39.4L2.9 -42.2L1.6 -45.2L1.2 -57.6L2.6 -61L1.4 -64.4L2.0 -67.6L1.2 -70.4L2.4 -72.6L-2.4 -72.6L-1.2 -70.4L-2.0 -67.6L-1.4 -64.4L-2.6 -61L-1.2 -57.6L-1.6 -45.2L-2.9 -42.2L-1.5 -39.4L-2.6 -36.4Z" fill="url(#globeWood)"/>
    <path d="M-1.6 -42.2h3.2M-1.8 -61h3.6M-1.2 -67.6h2.4" stroke="#2a1608" stroke-width=".35" opacity=".6"/>
    <ellipse cx="0" cy="-36.4" rx="3.4" ry="1.4" fill="#5a3420"/>
    <path d="M-3.4 -72.4h6.8l-1 -2.4h-4.8z" fill="url(#brass)"/><path d="M0 -74.8v-1.8" stroke="url(#brass)" stroke-width="1.3"/>
    <rect x="-29.2" y="-95.6" width="4.4" height="3.2" rx="1.1" fill="#6e4428"/><rect x="24.8" y="-95.6" width="4.4" height="3.2" rx="1.1" fill="#6e4428"/>
    <path d="M-28 ${-H0 + 2}a28 6 0 0 1 56 0" fill="none" stroke="#6e4428" stroke-width="3"/>
    <circle cx="0" cy="${-H0}" r="${RG}" fill="url(#ocean)"/>
    <g clip-path="url(#globeClip)"><path class="grid" fill="none" stroke="#e8d79a" stroke-width=".25" opacity=".55"/><path class="land" fill="#e9dcae" stroke="#8a6a3a" stroke-width=".3"/>
      <path class="trail" fill="none" stroke="#ffde7a" stroke-width=".8" stroke-dasharray="1 1" opacity=".9"/></g>
    <g class="marker"><circle r="2.6" fill="#ffd27a" opacity=".45"/><path d="M-2 .6h3.4l1 -1.6h1.2l-1 2.6h-4.6z" fill="#c1272d"/><path d="M-2.4 1.6h5.4" stroke="#e0b040" stroke-width=".5"/><circle cx="0" cy="-.6" r=".8" fill="#fff"/></g>
    <circle cx="0" cy="${-H0}" r="${RG}" fill="url(#globeShade)"/>
    <!-- The brass half-meridian, pinned at the poles: down into the cradle. -->
    <path d="M0 ${-H0 - 24.4}A24.4 24.4 0 0 1 0 ${-H0 + 24.4}" fill="none" stroke="#8a6420" stroke-width="2.2"/>
    <path d="M0 ${-H0 - 24.4}A24.4 24.4 0 0 1 0 ${-H0 + 24.4}" fill="none" stroke="url(#brass)" stroke-width="1.5"/>
    <path d="M3 ${-H0 - 23.6}A24 24 0 0 1 21 ${-H0 - 10}" fill="none" stroke="#fff3c0" stroke-width=".45" opacity=".8"/>
    <path d="M0 ${-H0 - 22}v-2.6M0 ${-H0 + 22}v2.6" stroke="url(#brass)" stroke-width="1.1"/>
    <circle cx="0" cy="${-H0 - 24.6}" r="1.5" fill="url(#brass)"/><circle cx="0" cy="${-H0 - 26.4}" r=".9" fill="url(#brass)"/>
    <circle cx="0" cy="${-H0 + 24.4}" r="1.2" fill="url(#brass)"/>
    <path d="M-28 ${-H0 + 2}a28 6 0 0 0 56 0" fill="none" stroke="#8a5a34" stroke-width="3.4"/>
    <path d="M-28 ${-H0 + 2}a28 6 0 0 0 56 0" fill="none" stroke="#e0c070" stroke-width=".5" stroke-dasharray="1.4 1.4"/>`;
  sphere = node;
  landPath = node.querySelector('.land');
  grid = node.querySelector('.grid');
  trail = node.querySelector('.trail');
  marker = node.querySelector('.marker');
  hit(node, {
    label: 'Globe: where is Santa?',
    size: 40,
    tap: () => openCloseup(closeup),
    drag: {
      start: () => { if (S.focus?.id !== 'globe') return false; drag = { last: null }; return true; },
      move: pt => { idle = 0; if (drag.last) { spinV = 0; view.lon -= (pt.x - drag.last.x) / (p.k * RG) * 57; view.lat = clamp(view.lat + (pt.y - drag.last.y) / (p.k * RG) * 57, -60, 85); } drag.last = pt; drag.at = time.t; },
      end: () => { drag = null; closeup.touched = time.t; play('spin', { x: p.x, y: p.y }); },
    },
  });
  node.dataset.x = p.x;
  onFrame(update, 50);
}

function project(lat, lon) {
  const φ = (lat * Math.PI) / 180, λ = ((lon - view.lon) * Math.PI) / 180, φ0 = (view.lat * Math.PI) / 180;
  const cosc = Math.sin(φ0) * Math.sin(φ) + Math.cos(φ0) * Math.cos(φ) * Math.cos(λ);
  let x = RG * Math.cos(φ) * Math.sin(λ);
  let y = -RG * (Math.cos(φ0) * Math.sin(φ) - Math.sin(φ0) * Math.cos(φ) * Math.cos(λ));
  if (cosc < 0) { const m = Math.hypot(x, y) || 1; x = (x / m) * RG; y = (y / m) * RG; }
  return [x, y - H0, cosc >= 0];
}

function drawGlobe() {
  let d = '';
  for (const ring of LAND) {
    let any = false, s = '';
    for (let i = 0; i < ring.length; i++) {
      const [x, y, vis] = project(ring[i][1], ring[i][0]);
      if (vis) any = true;
      s += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    if (any) d += s + 'Z';
  }
  landPath.setAttribute('d', d);
  let gd = '';
  for (let lat = -60; lat <= 60; lat += 30) {
    let s = '', pen = false;
    for (let lon = -180; lon <= 180; lon += 10) {
      const [x, y, vis] = project(lat, lon);
      s += vis ? `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` : '';
      pen = vis;
    }
    gd += s;
  }
  for (let lon = -180; lon < 180; lon += 30) {
    let s = '', pen = false;
    for (let lat = -80; lat <= 80; lat += 10) {
      const [x, y, vis] = project(lat, lon);
      s += vis ? `${pen ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}` : '';
      pen = vis;
    }
    gd += s;
  }
  grid.setAttribute('d', gd);
}

const nowMs = () => (practice ? practice.start + (time.t - practice.t0) * 3600e3 : clockNow().getTime());

const drawn = { lon: Infinity, lat: 0 };   // where it was last drawn turned to
function update(t, dt) {
  const santa = santaAt(nowMs());
  if (practice && santa.phase === 'after') practice = null;
  // Turn the globe: follow Santa in flight, else spin gently with the pole tipped towards you.
  if (!drag || time.t - drag.at > 0.2) {
    if (drag === null && S.focus?.id === 'globe' && time.t - (closeup.touched || 0) < 5) {
      // Let a spin the visitor gave it coast to a stop.
    } else if (santa.phase === 'flying') {
      idle = 0;
      view.lon += (((santa.lon - view.lon + 540) % 360) - 180) * Math.min(1, dt * 2);
      view.lat += (clamp(santa.lat * 0.6, -35, 55) - view.lat) * Math.min(1, dt * 2);
    } else if (!still) {
      // A very slow turn of its own (a full turn in two minutes), eased in;
      // gentle enough to keep even when motion is reduced.
      idle = Math.min(1, idle + dt * 0.5);
      view.lon += dt * 3 * idle;
      view.lat += (42 - view.lat) * Math.min(1, dt);
    }
  }
  // Redraw only when the globe is near the view, in the room, and has turned
  // enough to show (a degree is about half a pixel at its size on the shelf;
  // it rebuilds a long coastline path); in close-up on every tick.
  const x = Number(node.dataset.x);
  const near = S.mode === 'room' && !S.scene && Math.abs(((x - roomCam.cx + 9000) % 6000) - 3000) < roomCam.w;
  const shown = S.focus?.id === 'globe';
  if (!near && !shown) return;
  if (!shown && (!every(2) || Math.abs(view.lon - drawn.lon) + Math.abs(view.lat - drawn.lat) < 1)) return;
  drawn.lon = view.lon; drawn.lat = view.lat;
  drawGlobe();
  const [mx, my, vis] = project(santa.lat, santa.lon);
  marker.setAttribute('transform', `translate(${mx.toFixed(2)} ${my.toFixed(2)}) scale(${vis ? 1 : 0.0001})`);
  if (santa.phase === 'flying') {
    const last = trailPts[trailPts.length - 1];
    if (!last || Math.hypot(last[0] - santa.lat, last[1] - santa.lon) > 1.5) trailPts.push([santa.lat, santa.lon]);
    if (trailPts.length > 40) trailPts.shift();
    let d = '', pen = false;
    for (const [la, lo] of trailPts) { const [tx, ty, v] = project(la, lo); d += v ? `${pen ? 'L' : 'M'}${tx.toFixed(1)} ${ty.toFixed(1)}` : ''; pen = v; }
    trail.setAttribute('d', d);
  } else if (trailPts.length) { trailPts = []; trail.setAttribute('d', ''); }
  if (statusEl && t - lastStatus > 0.5) {
    lastStatus = t;
    const delivered = santa.phase === 'flying' ? `<br><small>Presents delivered: ${Math.round(santa.delivered * 2.4e9).toLocaleString()}</small>` : '';
    statusEl.innerHTML = `${practice ? '<b>Practice flight:</b> ' : ''}${santa.text}${delivered}`;
  }
}

const closeup = {
  id: 'globe',
  title: 'Where is Santa?',
  rect: () => {
    const x = Number(node.dataset.x);
    const p = at(x, Math.hypot(U, 300 - 40));
    return { x: x - 40 * p.k, y: p.y - (H0 + 34) * p.k, w: 80 * p.k, h: 70 * p.k };
  },
  pad: 0.04,
  panel(box) {
    statusEl = document.createElement('p');
    statusEl.className = 'status';
    box.appendChild(statusEl);
    box.insertAdjacentHTML('beforeend', '<p>Drag the globe to spin it. On Christmas Eve it follows Santa round the world.</p>');
    const tools = document.createElement('div');
    tools.className = 'tools';
    box.appendChild(tools);
    button(tools, 'Watch a practice flight', () => {
      const year = new Date(clockNow()).getFullYear();
      practice = { start: route(year)[0].t - 10 * 60e3, t0: time.t };
      trailPts = [];
      play('sleigh');
    }, '', ICON.sleigh);
    return () => { statusEl = null; practice = null; };
  },
};

export const globeApi = { santaAt, route, view, closeup };
