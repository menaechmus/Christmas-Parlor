// An antique globe on a floor stand by the bookcase, turning slowly, with
// Santa on it: at the North Pole until Christmas Eve, when his sleigh flies
// round the world and the globe turns to follow him (santatrack.js). Tap it
// for the big globe (atlas.js), a scene of its own: spin it, choose a country
// and read how Christmas is kept there, or follow Santa.

import { g, f1, clamp } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, at } from '../core/pano.js';
import { onFrame, still, every } from '../core/loop.js';
import { hit } from '../core/input.js';
import { roomCam } from '../core/camera.js';
import { santaAt, santaNow, route } from './santatrack.js';
import { open as openAtlas } from './atlas.js';
import { part } from './room.js';
import { LAND } from './land.js';

// --- drawing ---------------------------------------------------------------------------------
// It is drawn in its own units, SIZE cm each: the sphere's radius RG, its
// middle H0 up. U keeps it midway between the nutcracker and the gingerbread table.
const U = 145, H0 = 80, RG = 22, SIZE = 1.35;
let landPath, grid, marker, trail, node, trailPts = [], idle = 0;
const view = { lon: 0, lat: 40 };

export function init() {
  const w = wallPoint('C', U, 0, 40);
  const p = at(w.x, Math.hypot(U, 300 - 40));
  const root = part('mid', p.x);
  node = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${(p.k * SIZE).toFixed(4)})` });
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
    <path d="M-19 0C-21.5 -20 -27 -46 -27 -74M19 0C21.5 -20 27 -46 27 -74" stroke="#4a2a16" stroke-width="3.2" fill="none" stroke-linecap="round"/>
    <path d="M-18.2 -3C-20.4 -20 -25.6 -46 -25.8 -71M19.8 -3C22.1 -20 27.4 -46 27.6 -71" stroke="#8a5a34" stroke-width=".9" fill="none" opacity=".7"/>
    <path d="M-19 0c-2 0 -4 1 -4 3M19 0c2 0 4 1 4 3" stroke="#4a2a16" stroke-width="2.4" fill="none"/>
    <path d="M-22.6 -26h45.2" stroke="#4a2a16" stroke-width="2"/><path d="M-22 -26.7h44" stroke="#8a5a34" stroke-width=".5" opacity=".7"/>
    <path d="M0 -26l1.4 2.6q.4 2 -1.4 3.8q-1.8 -1.8 -1.4 -3.8z" fill="url(#globeWood)"/>
    <path d="M2.6 -26.4L1.5 -29.2L2.9 -31.8L1.6 -34.4L1.2 -40.6L2.6 -43.6L1.4 -46.6L2.0 -49.6L1.2 -52.4L2.4 -54.6L-2.4 -54.6L-1.2 -52.4L-2.0 -49.6L-1.4 -46.6L-2.6 -43.6L-1.2 -40.6L-1.6 -34.4L-2.9 -31.8L-1.5 -29.2L-2.6 -26.4Z" fill="url(#globeWood)"/>
    <path d="M-1.6 -31.8h3.2M-1.8 -43.6h3.6M-1.2 -49.6h2.4" stroke="#2a1608" stroke-width=".35" opacity=".6"/>
    <ellipse cx="0" cy="-26.4" rx="3.4" ry="1.4" fill="#5a3420"/>
    <path d="M-3.4 -54.4h6.8l-1 -2.4h-4.8z" fill="url(#brass)"/><path d="M0 -56.8v-1.8" stroke="url(#brass)" stroke-width="1.3"/>
    <rect x="-29.2" y="-77.6" width="4.4" height="3.2" rx="1.1" fill="#6e4428"/><rect x="24.8" y="-77.6" width="4.4" height="3.2" rx="1.1" fill="#6e4428"/>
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
  landPath = node.querySelector('.land');
  grid = node.querySelector('.grid');
  trail = node.querySelector('.trail');
  marker = node.querySelector('.marker');
  hit(node, { label: 'Globe: Christmas around the world, and where Santa is', size: 60, tap: () => openAtlas() });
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

const drawn = { lon: Infinity, lat: 0 };   // where it was last drawn turned to
function update(t, dt) {
  const santa = santaNow();
  // Turn the globe: follow Santa in flight, else spin gently with the pole tipped towards you.
  if (santa.phase === 'flying') {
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
  // Redraw only when the globe is near the view, in the room, and has turned
  // enough to show (a degree is under a pixel at its size by the bookcase, and
  // it rebuilds a long coastline path).
  const x = Number(node.dataset.x);
  const near = S.mode === 'room' && !S.scene && Math.abs(((x - roomCam.cx + 9000) % 6000) - 3000) < roomCam.w;
  if (!near || !every(2) || Math.abs(view.lon - drawn.lon) + Math.abs(view.lat - drawn.lat) < 1) return;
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
}

export const globeApi = { santaAt, route, view, node: () => node };
