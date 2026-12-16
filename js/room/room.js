// The parlor itself, as a 360° panorama (see pano.js): four walls of cream
// and sage striped paper over white wainscoting, the crown moulding and the
// shelf the train runs on, the ceiling, the honey-oak floor and rug, the two
// windows with their drapes, the door and the sconces. Furniture and toys add
// themselves to the layers made here.

import { el, g, f1 } from '../core/util.js';
import { roomDefs } from '../core/defs.js';
import { S, WINDOWS, DOOR } from '../core/scene.js';
import { P, wallX, wallPoint, wallMatrix, wallRect, wallTop, band, bandLine, floorXZ, wrap } from '../core/pano.js';

const WALLS = ['A', 'B', 'C', 'D'];
export const H = { base: 12, rail: 88, crown: 262, shelf: 246, ceil: 280 };

// A group in a layer that wraps round the panorama, centred near cx.
export function part(layer, cx, attrs = {}) {
  const outer = g(S.layers[layer]);
  wrap(outer, cx);
  return g(outer, attrs);
}

// Three hosts: the window visitors live in the outdoor SVG (beyond the glass);
// the walls, floor and shelf, which never change, in a static SVG; and
// everything that moves or can be tapped in the room SVG on top. Keeping the
// moving things apart means a twinkling bulb never makes the walls redraw.
export function buildRoom(svg, staticSvg, worldSvg) {
  const defs = roomDefs(svg);
  const layers = {};
  layers.outside = g(worldSvg, { id: 'L-outside' });
  for (const name of ['wall', 'floor', 'shelf', 'trim']) layers[name] = g(staticSvg, { id: `L-${name}` });
  for (const name of ['train', 'windows', 'back', 'mid', 'front', 'drag']) layers[name] = g(svg, { id: `L-${name}` });
  S.layers = layers;
  S.windows = WINDOWS;
  S.defs = defs;
  for (const w of WALLS) drawWall(w, defs);
  for (const w of WALLS) drawFloor(w);
  drawRug();
  drawShelf();
  for (const win of WINDOWS) drawWindow(win);
  drawDoor();
  drawSconces();
  return layers;
}

// --- walls ---------------------------------------------------------------------------
function drawWall(w, defs) {
  const cx = wallX(w);
  const x0 = cx - 750, x1 = cx + 750;
  const root = part('wall', cx);

  // Ceiling above the moulding.
  const ceil = bandLine(x0 - 2, x1 + 2, H.ceil).slice(1).split('L').reverse().join('L');
  el('path', { d: `M${x0 - 2} -800L${x1 + 2} -800L${ceil}Z`, fill: 'url(#ceiling)' }, root);

  // Openings in this wall cut through the paper and the wainscot.
  const holes = [...WINDOWS, DOOR].filter(o => o.wall === w);
  const clipId = `clip-${w}`;
  const clip = el('clipPath', { id: clipId }, defs);
  el('path', { d: wallRect(w, -301, 301, -5, H.ceil + 2) + holes.map(o => o.d).join(''), 'clip-rule': 'evenodd' }, clip);
  const paper = g(root, { 'clip-path': `url(#${clipId})` });

  el('path', { d: wallRect(w, -301, 301, H.rail, H.ceil), fill: '#efe5cb' }, paper);
  // Sage stripes with pale edges and a gold pinstripe between them.
  let stripes = '', pins = '', pale = '';
  for (let u = -300; u < 300; u += 24) {
    stripes += wallRect(w, u, u + 6.5, H.rail, H.crown);
    pale += wallRect(w, u + 8, u + 9.2, H.rail, H.crown) + wallRect(w, u - 2.7, u - 1.5, H.rail, H.crown);
    pins += wallRect(w, u + 15.2, u + 15.7, H.rail, H.crown);
  }
  el('path', { d: stripes, fill: '#b3c2a1' }, paper);
  el('path', { d: pale, fill: '#c9d4b9' }, paper);
  el('path', { d: pins, fill: '#d6c28c', opacity: 0.8 }, paper);
  el('path', { d: wallRect(w, -301, 301, H.crown - 14, H.crown), fill: '#5a4a30', opacity: 0.12 }, paper);
  el('path', { d: wallRect(w, -301, 301, H.rail, H.rail + 6), fill: '#5a4a30', opacity: 0.1 }, paper);

  // White wainscot with raised panels.
  el('path', { d: wallRect(w, -301, 301, H.base, H.rail), fill: '#f2ecdf' }, paper);
  let panels = '', lit = '', shade = '';
  const door = w === DOOR.wall;
  for (let u = -292; u + 50 <= 292; u += 58) {
    if (door && u + 50 > DOOR.u1 - 14 && u < DOOR.u2 + 14) continue;
    panels += wallRect(w, u, u + 50, 22, 78);
    lit += wallRect(w, u, u + 50, 76.4, 78) + wallRect(w, u, u + 1.6, 22, 78);
    shade += wallRect(w, u, u + 50, 22, 23.6) + wallRect(w, u + 48.4, u + 50, 22, 78);
  }
  el('path', { d: panels, fill: '#e6dfcf' }, paper);
  el('path', { d: shade, fill: '#c9bfa8' }, paper);
  el('path', { d: lit, fill: '#fffaf0' }, paper);
  // Chair rail and baseboard.
  el('path', { d: wallRect(w, -301, 301, H.rail - 2, H.rail + 4, 1.5), fill: 'url(#trim)' }, paper);
  el('path', { d: wallRect(w, -301, 301, H.rail - 3.5, H.rail - 2, 1.5), fill: '#bdb39c' }, paper);
  el('path', { d: wallRect(w, -301, 301, 0, H.base, 1), fill: '#f4eee2' }, paper);
  el('path', { d: wallRect(w, -301, 301, H.base - 1.5, H.base, 1), fill: '#fffbf2' }, paper);
  el('path', { d: wallRect(w, -301, 301, 0, 1.5, 1), fill: '#a89d86' }, paper);

  // Crown moulding.
  el('path', { d: band(x0, x1, H.crown, H.crown + 4), fill: '#cfc6b2' }, root);
  el('path', { d: band(x0, x1, H.crown + 4, H.crown + 8), fill: '#fbf7ee' }, root);
  el('path', { d: band(x0, x1, H.crown + 8, H.crown + 12), fill: '#e2dac8' }, root);
  let dentils = '';
  for (let u = -300; u < 300; u += 5) dentils += wallRect(w, u, u + 3, H.crown + 8.5, H.crown + 12);
  el('path', { d: dentils, fill: '#fbf7ee' }, root);
  el('path', { d: band(x0, x1, H.crown + 12, H.ceil), fill: 'url(#trim)' }, root);
  el('path', { d: bandLine(x0, x1, H.ceil), fill: 'none', stroke: '#b9ae97', 'stroke-width': 1.5 }, root);
}

// --- floor ---------------------------------------------------------------------------
// Boards run along X (parallel to walls A and C). Each wall's quarter of the
// floor is drawn as strips between seams, sampled through the projection.
const TONES = ['#c99a62', '#bf8f57', '#d0a26b', '#b98a52', '#c5965d'];
function drawFloor(w) {
  const cx = wallX(w);
  const root = part('floor', cx);
  const STEP = 14;
  const near = Z => Math.max(Math.abs(Z), Math.sqrt(Math.max(0, 190 * 190 - Z * Z)));
  const quarter = { A: Z => [-Z, Z], C: Z => [Z, -Z], B: Z => [near(Z), 300], D: Z => [-300, -near(Z)] }[w];
  const zs = [];
  if (w === 'A') for (let Z = 300; Z >= 140; Z -= STEP) zs.push(Z);
  else if (w === 'C') for (let Z = -300; Z <= -140; Z += STEP) zs.push(Z);
  else for (let Z = -300; Z <= 300; Z += STEP) zs.push(Z);
  const onScreen = p => `${f1(p.x)} ${f1(Math.min(p.y, 1500))}`;
  const seam = Z => {
    const [a, b] = quarter(Z);
    const n = Math.max(2, Math.ceil(Math.abs(b - a) / 8));
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const p = floorXZ(a + (b - a) * i / n, Z);
      p.x += P * Math.round((cx - p.x) / P);
      pts.push(p);
    }
    return pts;
  };
  const seams = zs.map(seam);
  let lines = '';
  for (let i = 0; i < seams.length - 1; i++) {
    const s1 = seams[i], s2 = seams[i + 1];
    const d = 'M' + s1.map(onScreen).join('L') + 'L' + s2.slice().reverse().map(onScreen).join('L') + 'Z';
    el('path', { d, fill: TONES[(((Math.round(zs[i] / STEP) * 7) % TONES.length) + TONES.length) % TONES.length] }, root);
    lines += 'M' + s1.map(onScreen).join('L');
    // Board ends, staggered.
    const [a, b] = quarter(zs[i]);
    const lo = Math.min(a, b), hi = Math.max(a, b);
    for (let X = lo + ((i * 53) % 90) + 20; X < hi - 10; X += 120 + ((i * 37) % 60)) {
      const p1 = floorXZ(X, zs[i]), p2 = floorXZ(X, zs[i + 1]);
      const o = P * Math.round((cx - p1.x) / P);
      lines += `M${f1(p1.x + o)} ${f1(Math.min(p1.y, 1500))}L${f1(p2.x + o)} ${f1(Math.min(p2.y, 1500))}`;
    }
  }
  el('path', { d: lines, fill: 'none', stroke: '#8a5f36', 'stroke-width': 1.3, opacity: 0.7 }, root);
  // A soft shade where the floor meets the wall.
  const edge = bandLine(cx - 750, cx + 750, 0).slice(1).split('L');
  const lower = edge.map(pt => { const [x, y] = pt.split(' ').map(Number); return `${x} ${f1(y + 60)}`; }).reverse();
  el('path', { d: `M${edge.join('L')}L${lower.join('L')}Z`, fill: '#3a2410', opacity: 0.14 }, root);
}

// A braided rug in front of the tree, where the cat plays.
function drawRug() {
  const root = part('floor', 750);
  const rings = [[74, '#7e1d26'], [68, '#efe3c6'], [61, '#2f5a3c'], [53, '#a8303a'], [45, '#efe3c6'], [37, '#2f5a3c'], [29, '#a8303a'], [20, '#efe3c6'], [11, '#2f5a3c']];
  const cX = 228, cZ = 228;
  for (const [r, color] of rings) {
    const pts = [];
    for (let i = 0; i < 56; i++) {
      const a = i / 56 * Math.PI * 2;
      const p = floorXZ(cX + Math.cos(a) * r, cZ + Math.sin(a) * r);
      pts.push(`${f1(p.x)} ${f1(Math.min(p.y, 1600))}`);
    }
    el('path', { d: 'M' + pts.join('L') + 'Z', fill: color }, root);
  }
}

// --- the shelf round the room, under the moulding ----------------------------------------------
function drawShelf() {
  S.trainLayer = {};
  for (const w of WALLS) {
    const cx = wallX(w);
    const x0 = cx - 750, x1 = cx + 750;
    const root = part('shelf', cx);
    // Underside (we look up at it), then the front edge, then the rail on top.
    const under = bandLine(x0, x1, H.shelf, 12).slice(1).split('L').reverse().join('L');
    el('path', { d: `M${bandLine(x0, x1, H.shelf, 0).slice(1)}L${under}Z`, fill: '#7a5230' }, root);
    el('path', { d: band(x0, x1, H.shelf, H.shelf + 6, 12), fill: 'url(#oak)' }, root);
    el('path', { d: band(x0, x1, H.shelf + 5, H.shelf + 6, 12), fill: '#e0b47e' }, root);
    el('path', { d: band(x0, x1, H.shelf + 6, H.shelf + 7.2, 6), fill: '#8f949c' }, root);
    for (let u = -260; u <= 260; u += 104) {
      g(root, { transform: wallMatrix(w, u, H.shelf, 0) },
        `<path d="M-1.2 0h2.4v1.5c0 3-2.8 4.2-2.8 7c0 1.4 1 2.1 1.8 1.9c-2.4 1-3.8-1-3.3-2.8c.5-2.4 1.9-3.3 1.9-5.6z" fill="#8a5c34"/>`);
    }
    S.trainLayer[w] = part('train', cx);
  }
}

// --- windows -----------------------------------------------------------------------------------
function drawWindow(win) {
  const { wall: w, u1, u2, h1, h2 } = win;
  const uc = (u1 + u2) / 2;
  // Beyond the glass: the outer sill, its snow, and visitors.
  const out = part('outside', win.cx);
  el('path', { d: wallRect(w, u1 - 2, u2 + 2, h1 - 1, h1 + 3, -10), fill: '#8f96a6' }, out);
  win.snow = el('path', { fill: '#eef3fb' }, out);
  win.critters = g(out, { class: 'critters' });

  win.live = part('windows', win.cx);
  const L = part('trim', win.cx);
  win.group = L;
  // The glass, with frost gathered in the corners. It is painted in the
  // static layer; an invisible copy in the live one takes the taps.
  el('path', { d: win.d, fill: 'url(#glass)' }, L);
  win.glass = el('path', { d: win.d, fill: '#000', 'fill-opacity': 0 }, win.live);
  for (const [u, h, sx, sy, size] of [[u1, h1, 1, 1, 30], [u2, h1, -1, 1, 30], [u1, h2, 1, -1, 18], [u2, h2, -1, -1, 18]]) {
    g(L, { transform: wallMatrix(w, u, h), 'pointer-events': 'none' },
      `<rect x="0" y="${-size}" width="${size}" height="${size}" fill="url(#frost)" transform="scale(${sx} ${sy})" opacity="${sy > 0 ? 1 : 0.55}"/>`);
  }
  // Two sashes of two panes, then the casing, head and sill.
  const sash = g(L, { 'pointer-events': 'none' });
  const mid = (h1 + h2) / 2;
  el('path', {
    d: [wallRect(w, u1, u2, h2 - 3.5, h2), wallRect(w, u1, u2, h1, h1 + 4), wallRect(w, u1, u2, mid - 2.5, mid + 2.5),
        wallRect(w, u1, u1 + 3, h1, h2), wallRect(w, u2 - 3, u2, h1, h2), wallRect(w, uc - 1.2, uc + 1.2, h1, h2)].join(''),
    fill: '#f4eee2', stroke: '#b5a98f', 'stroke-width': 1,
  }, sash);
  el('path', { d: wallRect(w, uc - 3, uc + 3, mid + 1, mid + 3), fill: 'url(#brass)' }, sash);
  const casing = g(L, { 'pointer-events': 'none' });
  el('path', { d: wallRect(w, u1 - 11, u1, h1, h2 + 2, 1.5) + wallRect(w, u2, u2 + 11, h1, h2 + 2, 1.5), fill: 'url(#trimH)' }, casing);
  el('path', { d: wallRect(w, u1 - 15, u2 + 15, h2 + 2, h2 + 14, 2), fill: 'url(#trim)' }, casing);
  el('path', { d: wallRect(w, u1 - 18, u2 + 18, h2 + 14, h2 + 17, 3), fill: '#fffbf2' }, casing);
  el('path', { d: wallRect(w, u1 - 18, u2 + 18, h2 + 13, h2 + 14, 3), fill: '#b9ae97' }, casing);
  // The sill (stool) sticks out into the room; we see its top.
  el('path', { d: wallTop(w, u1 - 15, u2 + 15, h1, 0, 13.3), fill: '#fbf6ea' }, casing);
  el('path', { d: wallRect(w, u1 - 15, u2 + 15, h1 - 3, h1, 13), fill: '#e8e0cf' }, casing);
  el('path', { d: wallRect(w, u1 - 9, u2 + 9, h1 - 12, h1 - 3, 1.5), fill: 'url(#trim)' }, casing);
  win.sill = { u: uc, h: h1, depth: 7 };

  // Red velvet drapes on a brass rod, tied back with gold cord.
  const drapes = g(L, { 'pointer-events': 'none' });
  const rodH = h2 + 19;
  win.rodH = rodH;
  el('path', { d: wallRect(w, u1 - 34, u2 + 34, rodH - 1.5, rodH + 1.5, 6), fill: 'url(#brass)' }, drapes);
  for (const [u, flip] of [[u1 - 22, 1], [u2 + 22, -1]]) {
    const len = rodH;
    const drape = `M-13 0L13 0C12 30 7 ${len * 0.42} 4 ${len * 0.5}C9 ${len * 0.62} 16 ${len * 0.9} 17 ${len}L-17 ${len}` +
      `C-16 ${len * 0.85} -9 ${len * 0.62} -5 ${len * 0.5}C-8 ${len * 0.4} -13 30 -13 0Z`;
    g(drapes, { transform: `${wallMatrix(w, u, rodH, 4)} scale(${flip} 1)` }, `
      <path d="${drape}" fill="url(#velvet)"/>
      <path d="${drape}" fill="none" stroke="#4a0c16" stroke-width=".5"/>
      <path d="M-17 ${len - 1.2}L17 ${len - 1.2}" stroke="#d4a94a" stroke-width="1.6"/>
      <ellipse cx="0" cy="${len * 0.5}" rx="7" ry="2.2" fill="url(#brass)" stroke="#6e4c14" stroke-width=".4"/>
      <path d="M-1.5 ${len * 0.5 + 1.5}q1.5 7 -.8 12h4.6q-2.3-5 -.8-12z" fill="#d4a94a"/>`);
  }
  for (const u of [u1 - 38, u2 + 38]) {
    const p = wallPoint(w, u, rodH, 6);
    el('circle', { cx: f1(p.x), cy: f1(p.y), r: f1(3 * p.k), fill: 'url(#brass)' }, drapes);
  }
}

// --- the door --------------------------------------------------------------------------------
function drawDoor() {
  const { wall: w, u1, u2, h2 } = DOOR;
  const root = part('trim', DOOR.cx);
  el('path', { d: wallRect(w, u1 - 12, u1, 0, h2 + 2, 1.5) + wallRect(w, u2, u2 + 12, 0, h2 + 2, 1.5), fill: 'url(#trimH)' }, root);
  el('path', { d: wallRect(w, u1 - 16, u2 + 16, h2 + 2, h2 + 14, 2), fill: 'url(#trim)' }, root);
  el('path', { d: wallRect(w, u1 - 19, u2 + 19, h2 + 14, h2 + 17, 3), fill: '#fffbf2' }, root);
  el('path', { d: wallRect(w, u1 - 19, u2 + 19, h2 + 13, h2 + 14, 3), fill: '#b9ae97' }, root);

  // The door itself, painted red, with a glass panel. door.js opens it.
  const back = part('back', DOOR.cx);
  const panel = g(back, { id: 'door-panel' });
  const gl = DOOR.glass;
  el('path', { d: wallRect(w, u1, u2, 0, h2) + gl.d, fill: '#8c1f2b', 'fill-rule': 'evenodd' }, panel);
  el('path', { d: wallRect(w, u1, u2, 0, h2), fill: 'none', stroke: '#5a121a', 'stroke-width': 1.5 }, panel);
  let raised = '';
  for (const [a, b, c, d] of [[u1 + 8, -3, 18, 70], [3, u2 - 8, 18, 70], [u1 + 8, -3, 82, 125], [3, u2 - 8, 82, 125]]) raised += wallRect(w, a, b, c, d);
  el('path', { d: raised, fill: '#a3293a' }, panel);
  el('path', { d: raised, fill: 'none', stroke: '#5f141d', 'stroke-width': 1.2 }, panel);
  el('path', { d: wallRect(w, gl.u1 - 3, gl.u2 + 3, gl.h1 - 3, gl.h2 + 3), fill: 'none', stroke: '#f2e7d0', 'stroke-width': 2.5 }, panel);
  el('path', { d: gl.d, fill: 'url(#glass)' }, panel);
  el('path', { d: wallRect(w, -1, 1, gl.h1, gl.h2) + wallRect(w, gl.u1, gl.u2, (gl.h1 + gl.h2) / 2 - 1, (gl.h1 + gl.h2) / 2 + 1), fill: '#f2e7d0' }, panel);
  const knob = wallPoint(w, u1 + 7, 98, 4);
  el('circle', { cx: f1(knob.x), cy: f1(knob.y), r: f1(3.2 * knob.k), fill: 'url(#brass)', stroke: '#6e4c14', 'stroke-width': 0.8 }, panel);
  el('path', { d: wallRect(w, -14, 14, 78, 82, 1), fill: 'url(#brass)' }, panel);
  el('path', { d: wallRect(w, u1 + 2, u2 - 2, 2, 14, 1), fill: 'url(#brass)', opacity: 0.85 }, panel);
  el('path', { d: wallRect(w, u2 - 3, u2, 30, 40) + wallRect(w, u2 - 3, u2, 170, 180), fill: '#6e4c14' }, panel);
  DOOR.panel = panel;
  S.doorPanel = panel;
}

// --- sconces ----------------------------------------------------------------------------------
function drawSconces() {
  S.sconces = [];
  for (const [w, u, h] of [['C', -84, 188], ['C', 100, 188], ['D', -78, 168], ['D', 78, 168]]) {
    const p = wallPoint(w, u, h + 8, 14);
    const s = part('trim', p.x);
    g(s, { transform: wallMatrix(w, u, h, 2) }, `
      <ellipse cx="0" cy="3" rx="3.4" ry="8" fill="url(#brass)" stroke="#6e4c14" stroke-width=".3"/>
      <path d="M0 8c0 4 -1 6 -1 8h2c0 -2 -1 -4 -1 -8z" fill="url(#brass)"/>
      <path d="M-5 16h10l-1.6 2h-6.8z" fill="url(#brass)"/>
      <path d="M-4 -1c-1 -7 1 -11 4 -13c3 2 5 6 4 13z" fill="#fff4d8" opacity=".95"/>
      <path d="M-4 -1c-1 -7 1 -11 4 -13c3 2 5 6 4 13z" fill="none" stroke="#c9a65e" stroke-width=".4"/>
      <rect x="-4.2" y="-1.5" width="8.4" height="1.8" rx=".6" fill="url(#brass)"/>`);
    S.sconces.push({ x: p.x, y: p.y, k: p.k });
  }
}
