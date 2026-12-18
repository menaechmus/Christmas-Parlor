// Playing in the yard. "Snowballs": tap anywhere to throw one there; it
// knocks a snowman's hat (or now and then his head) off, shakes snow off the
// pines, splats on the house's windows or in the snow. Sledding: a child on
// a red sled and an older kid on a long wooden toboggan take turns down the
// hill, each on their own now and then. They glide out across the yard to a
// stop (the toboggan much farther, past the bridge path), stand up, and pull
// their sleds back up. "Go sledding" (or a tap on a rider at the top) sends
// one off. They pass behind the snowmen, the clock and the big pines.

import { el, g, f1, rr } from '../core/util.js';
import { S } from '../core/scene.js';
import { yardCam, view } from '../core/camera.js';
import { onFrame, tween, still, reducedMotion, time } from '../core/loop.js';
import { hit, interceptTaps } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast } from '../core/ui.js';
import { hillY, HILL } from './world.js';
import { yardAction } from './outside.js';
import { hitSnowman, snowmanAt } from './snowman.js';

let layer, splats, sledLayer;

export function init() {
  layer = g(S.world.play);         // snowballs fly in front of everything
  splats = g(S.world.play);
  sledLayer = g(S.world.sled);     // the sledders pass behind the pines, snowmen and clock
  yardAction('throw', toggleThrow);
  yardAction('sled', () => {
    // Whoever is waiting at the top, the child first.
    const s = sledders.find(r => r.state === 'top');
    if (s) sledGo(rr(0.75, 1), s);
    else toast('They are on their way back up!', 1.8);
  });
  initSledders();
}

// --- snowballs ---------------------------------------------------------------------------------
let throwing = false, landHook = null;
// The snowball gallery (gallery.js) judges where snowballs land while it runs:
// fn(pt) returns true if it dealt with the landing.
export function setLandHook(fn) { landHook = fn; }
// Turns off "Snowballs" (tap to throw anywhere), e.g. when the gallery starts.
export function stopThrowing() {
  const btn = document.querySelector('#yardbar [data-act="throw"]');
  if (throwing && btn) toggleThrow(btn);
}
function toggleThrow(btn) {
  throwing = !throwing;
  btn.setAttribute('aria-pressed', String(throwing));
  document.body.classList.toggle('throwing', throwing);
  interceptTaps(throwing ? (pt, node) => { if (S.mode !== 'outside' || node?.closest?.('#ui')) return false; throwAt(pt); return true; } : null);
  if (throwing) toast('Tap anywhere to throw a snowball!', 2.4);
}

export function throwAt(pt) {
  const from = yardCam.toLogical(view.w * (0.4 + Math.random() * 0.2), view.h + 40);
  const ball = el('circle', { r: 12, fill: '#f4f8ff', stroke: '#c9d4ea', 'stroke-width': 1.5 }, layer);
  play('throw', { x: pt.x, y: pt.y });
  const dur = 0.55;
  tween(dur, q => {
    const x = from.x + (pt.x - from.x) * q;
    const y = from.y + (pt.y - from.y) * q - Math.sin(q * Math.PI) * 140;
    ball.setAttribute('cx', f1(x)); ball.setAttribute('cy', f1(y));
    ball.setAttribute('r', f1(14 - q * 9));
  }, { done: () => { ball.remove(); land(pt); } });
}

function land(pt) {
  if (landHook?.(pt)) return;
  play('thud', pt);
  emit('puff', pt.x, pt.y, 12, { space: 'world', spread: 90, vy: -60 });
  const man = snowmanAt(pt.x, pt.y);
  if (man) {
    const where = hitSnowman(pt.x, pt.y, man);
    if (where === 'hat') toast('Hats off!', 1.4);
    else if (where === 'head') toast('Oops! Heads up!', 1.6);
    splat(pt, 0.6);
    return;
  }
  for (const p of S.pines || []) {
    if (Math.abs(pt.x - p.x) < p.h * 0.28 && pt.y < p.y && pt.y > p.y - p.h) {
      // Snow tumbles off the branches.
      emit('puff', p.x, p.y - p.h * 0.6, 30, { space: 'world', spread: p.h * 0.6, vy: 40, jitter: p.h * 0.2 });
      tween(0.7, q => p.node.setAttribute('transform', `rotate(${f1(Math.sin(q * 25) * 2 * (1 - q))} ${p.x} ${p.y})`));
      play('swoosh', pt, { gain: 0.4 });
      return;
    }
  }
  // Bare trees and bushes (scenery.js), nearest first: they shake and shed snow.
  const near = (S.scenery || []).filter(p => Math.abs(pt.x - p.x) < p.w / 2 && pt.y < p.y + 4 && pt.y > p.y - p.h);
  const p = near.sort((a, b) => b.y - a.y)[0];
  if (p) {
    p.hits = (p.hits || 0) + 1;
    emit('puff', pt.x, Math.min(pt.y, p.y - p.h * 0.4), p.shake ? 22 : 10, { space: 'world', spread: Math.min(p.w, 160) * 0.5, vy: 40, jitter: p.h * 0.2 });
    if (p.shake) tween(0.7, q => p.node.setAttribute('transform', `translate(0 ${f1(p.y)}) rotate(${f1(Math.sin(q * 25) * 2.4 * (1 - q))} ${p.x} 0)`));
    play('swoosh', pt, { gain: 0.35 });
    splat(pt, 0.5);
    return;
  }
  splat(pt, 1);
}

function splat(pt, size) {
  const s = el('g', { transform: `translate(${f1(pt.x)} ${f1(pt.y)}) scale(${size})` }, splats);
  s.innerHTML = `<ellipse rx="14" ry="5" fill="#fbfdff"/><circle cx="-12" cy="-3" r="3" fill="#fbfdff"/><circle cx="13" cy="-2" r="2.4" fill="#fbfdff"/><circle cx="6" cy="-6" r="2" fill="#fbfdff"/>`;
  tween(10, q => s.setAttribute('opacity', (1 - Math.max(0, q - 0.6) / 0.4).toFixed(2)), { done: () => s.remove() });
  if (splats.childElementCount > 30) splats.firstChild.remove();
}

// --- sledding ------------------------------------------------------------------------------------
// Each rider is drawn facing right (the way they walk back up), feet or
// runners at 0,0; sliding down to the left they are mirrored, which happens
// only at the top (seated, before they set off) and at the bottom as they
// stand up, never as an animation.
const CHILD = {
  name: 'child', label: 'Child with a sled: go sledding', scale: 1.6, lane: 0, topX: HILL.crest - 20,
  push: [40, 60], slopeDrag: [14, 0.08], flatDrag: [75, 0.1], every: [12, 26], walk: 55, behind: 34,
  hand: [-6.5, -11], front: [16, -3.6],
  sled: `<path d="M-12 0h24c3 0 5 -2 5 -4" stroke="#c1272d" stroke-width="2" fill="none" stroke-linecap="round"/><rect x="-11" y="-4" width="22" height="3" rx="1" fill="#a51c26"/><path d="M-8 -1v1M8 -1v1" stroke="#c1272d" stroke-width="1.4"/>`,
  sit: `<path d="M-6 -4h10l-1 -10h-8z" fill="#2f5fa8"/><path d="M-6 -6h-4l-1 2h5z" fill="#2a2a30"/><path d="M4 -5l5 2" stroke="#2a2a30" stroke-width="3" stroke-linecap="round"/>
    <circle cx="0" cy="-18" r="5" fill="#f3cfa8"/><path d="M-5 -19C-5 -26 5 -26 5 -19Z" fill="#c1272d"/><circle cx="0" cy="-25" r="2" fill="#fbf6ea"/><rect x="-5.4" y="-20" width="10.8" height="2" fill="#fbf6ea"/>
    <path d="M-4 -13h8" stroke="#2f8a4a" stroke-width="2.4"/><path d="M-3 -13l-4 6" stroke="#2f8a4a" stroke-width="2"/><circle cx="1.6" cy="-18" r=".6" fill="#222"/>
    <path class="arms" d="M-2 -11l-6 3M3 -11l6 4" stroke="#2f5fa8" stroke-width="2.4" stroke-linecap="round"/>`,
  stand: `<path class="legB" d="M-1.2 -9v8.6h2.6" stroke="#22222a" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path class="legF" d="M1 -9v8.6h2.6" stroke="#2e2e36" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M-5 -8h10l-1.2 -11h-7.6z" fill="#2f5fa8"/><path d="M2.6 -19l2.4 11h-2.2z" fill="#000" opacity=".15"/>
    <path d="M-4 -18.4h8" stroke="#2f8a4a" stroke-width="2.4"/><path d="M-3 -18l-4.4 5" stroke="#2f8a4a" stroke-width="2"/>
    <path d="M-1 -16.5l-5.5 5.5" stroke="#284f8c" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx=".6" cy="-23.4" r="5" fill="#f3cfa8"/><path d="M-4.4 -24.4C-4.4 -31.4 5.6 -31.4 5.6 -24.4Z" fill="#c1272d"/><circle cx=".6" cy="-30.4" r="2" fill="#fbf6ea"/><rect x="-4.8" y="-25.4" width="10.8" height="2" fill="#fbf6ea"/>
    <circle cx="2.4" cy="-23.4" r=".6" fill="#222"/>`,
};
const TEEN = {
  name: 'teen', label: 'Toboggan rider: go sledding', scale: 1.75, lane: 13, topX: HILL.crest + 16,
  push: [70, 55], slopeDrag: [8, 0.05], flatDrag: [42, 0.075], every: [6, 18], walk: 60, behind: 44,
  hand: [-7, -15], front: [21, -9],
  sled: `<path d="M-22 -1H15q6 0 7 -5q.6 -4.6 -3 -5.4q-2.8 -.2 -3 2.6" fill="none" stroke="#7a4a24" stroke-width="2.8" stroke-linecap="round"/>
    <path d="M-22 -3.4H15" stroke="#b07a44" stroke-width="2.2"/><path d="M-18 -2.6v2M-10 -2.6v2M-2 -2.6v2M6 -2.6v2" stroke="#5a3418" stroke-width=".7"/>
    <path d="M-20 -6.4H12" stroke="#d9b070" stroke-width=".9"/><path d="M-20 -6.4v3M12 -6.4v3" stroke="#d9b070" stroke-width=".7"/>
    <path d="M-22 -4.4h37" stroke="#e8c890" stroke-width=".6" opacity=".7"/>`,
  sit: `<path d="M-4 -6L5 -9.5L12.6 -5.4" stroke="#2a2a34" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M12 -5.6h3.2" stroke="#4a2a18" stroke-width="3" stroke-linecap="round"/>
    <path d="M-10.5 -5l1.8 -16h8.4l1.6 16z" fill="#2f7a46" transform="rotate(-8 -4 -5)"/>
    <path d="M-2.6 -5l1.6 -16" stroke="#1f5a32" stroke-width="1.4" transform="rotate(-8 -4 -5)"/>
    <path class="scarf" d="M-9.4 -21.6h9.4l-.6 2.6h-8.8zM-9 -20.6q-6 .4 -12.6 -1.4l1.4 2.6l-1.4 2.2q6.6 .4 12.6 -1.4z" fill="#c1272d"/>
    <path d="M-19.6 -21.4l1.2 2M-17 -21.2l1.2 2.2" stroke="#f4efe2" stroke-width=".9"/>
    <path d="M-2 -17.6l7.4 6.4" stroke="#256638" stroke-width="2.8" stroke-linecap="round"/><circle cx="5.8" cy="-11" r="1.6" fill="#c1272d"/>
    <circle cx="-3.8" cy="-26.4" r="5.4" fill="#e9b88e"/><circle cx="-1.8" cy="-26.8" r=".65" fill="#222"/>
    <path d="M-9.4 -27.4a5.6 5.6 0 0 1 11.2 0z" fill="#f4efe2"/><path d="M-9.2 -28.4h10.8M-8.6 -30.4h9.6M-7.2 -32.2h6.8" stroke="#c1272d" stroke-width="1.1"/>
    <rect x="-9.8" y="-28.2" width="12" height="2.2" rx="1" fill="#c1272d"/><circle cx="-5.6" cy="-34" r="2.2" fill="#f4efe2"/>`,
  stand: `<path class="legB" d="M-1.4 -13v12.6h3" stroke="#22222c" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path class="legF" d="M1.2 -13v12.6h3" stroke="#2c2c36" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M-5.6 -11.6h11.2l-1.6 -15h-8z" fill="#2f7a46"/><path d="M2.4 -26.6l3.2 15h-2.4z" fill="#000" opacity=".15"/>
    <rect x="-5.4" y="-15" width="10.8" height="1.6" fill="#1f4a2a"/>
    <path class="scarf" d="M-4.4 -26.4h8.8l-.4 2.4h-8zM-4 -25.4q-5 1 -9.6 -.4l1 2.4l-1 2q5.4 .4 9.6 -1.6z" fill="#c1272d"/>
    <path d="M-1.4 -23l-6 8" stroke="#256638" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx=".6" cy="-31.6" r="5.4" fill="#e9b88e"/><circle cx="2.6" cy="-32" r=".65" fill="#222"/>
    <path d="M-5 -32.6a5.6 5.6 0 0 1 11.2 0z" fill="#f4efe2"/><path d="M-4.8 -33.6h10.8M-4.2 -35.6h9.6M-2.8 -37.4h6.8" stroke="#c1272d" stroke-width="1.1"/>
    <rect x="-5.4" y="-33.4" width="12" height="2.2" rx="1" fill="#c1272d"/><circle cx=".6" cy="-39.2" r="2.2" fill="#f4efe2"/>`,
};

export const sledders = [];

function makeSledder(def) {
  const r = {
    ...def, x: def.topX, state: 'top', v: 0, air: null, trail: [], next: rr(...def.every) * (def === CHILD ? 1.4 : 0.8), standT: 0, phase: 0, runs: 0, climbs: 0, last: {},
  };
  r.trailPath = el('path', { fill: 'none', stroke: '#c3cde6', 'stroke-width': def.name === 'teen' ? 4 : 3, opacity: 0.8 }, sledLayer);
  r.rope = el('path', { fill: 'none', stroke: '#6a4a2a', 'stroke-width': 0.9, display: 'none' }, sledLayer);
  r.sledNode = g(sledLayer, {}, def.sled);
  r.riderNode = g(sledLayer);
  r.riderNode.innerHTML = `<g class="sit">${def.sit}</g><g class="stand" display="none">${def.stand}</g>`;
  r.sit = r.riderNode.querySelector('.sit');
  r.standG = r.riderNode.querySelector('.stand');
  r.legF = r.riderNode.querySelector('.stand .legF');
  r.legB = r.riderNode.querySelector('.stand .legB');
  r.arms = r.riderNode.querySelector('.sit .arms');
  r.scarf = r.riderNode.querySelector('.sit .scarf');
  for (const n of [r.riderNode, r.sledNode]) hit(n, { label: def.label, size: 34, tap: () => sledGo(rr(0.8, 1), r) });
  sledders.push(r);
  return r;
}

function initSledders() {
  makeSledder(CHILD);
  makeSledder(TEEN);
  onFrame(updateSledders, 40);
}

function slopeAt(x) { return (hillY(x + 2) - hillY(x - 2)) / 4; }
const groundY = (r, x) => hillY(x) + r.lane;

export function sledGo(power = 1, r = sledders[0]) {
  if (!r || r.state !== 'top') return false;
  r.state = 'down';
  r.v = r.push[0] + r.push[1] * power;
  r.trail = [];
  r.runs++;
  play('swoosh', { x: r.x, y: groundY(r, r.x) });
  // The other waits a moment, so they seldom set off together.
  for (const o of sledders) if (o !== r && o.state === 'top') o.next = Math.max(o.next, 4);
  return true;
}

function updateSledders(t, dt) {
  if (still) { for (const r of sledders) drawSledder(r, t); return; }
  for (const r of sledders) stepSledder(r, t, dt);
}

function stepSledder(r, t, dt) {
  if (r.state === 'top') {
    r.next -= dt;
    if (r.next <= 0 && !reducedMotion) { r.next = rr(...r.every); sledGo(rr(0.6, 1), r); }
  } else if (r.state === 'down') {
    if (r.air) {
      // Flying off the bump.
      r.air.vy += 600 * dt;
      r.x -= r.air.vx * dt;
      r.air.y += r.air.vy * dt;
      if (r.air.y >= groundY(r, r.x)) {
        r.air = null;
        play('thud', { x: r.x, y: groundY(r, r.x) }, { gain: 0.6 });
        emit('puff', r.x, groundY(r, r.x), 14, { space: 'world', spread: 50, vy: -50 });
      }
    } else {
      const slope = slopeAt(r.x);      // y per x; going left, downhill means slope < 0
      const onHill = r.x > HILL.x0;
      const [d0, d1] = onHill ? r.slopeDrag : r.flatDrag;
      // Heels down near the end of the yard, so nobody slides into the house.
      const brake = r.x < 520 ? 90 : 0;
      r.v += (-slope * 320 - d0 - brake - r.v * d1) * dt;
      const prev = slope;
      r.x -= Math.max(0, r.v) * dt;
      const now = slopeAt(r.x);
      // Leaving the top of the bump at speed: take off.
      if (prev > now + 0.15 && r.v > 110) r.air = { vx: r.v, vy: -r.v * 0.5, y: groundY(r, r.x) };
      if (Math.random() < 0.6 && r.v > 20) emit('puff', r.x + 10, groundY(r, r.x), 1, { space: 'world', spread: 20, vy: -30, vx: 40 });
      if (r.v <= 2 && !onHill) { r.state = 'stand'; r.v = 0; r.standT = t; r.stopX = r.x; }
      else if (r.v <= 2) r.v = 2;   // never stuck halfway down
    }
    r.trail.push([r.x, r.air ? null : groundY(r, r.x) + 1]);
  } else if (r.state === 'stand') {
    // Up on their feet, a stretch, and turn for home.
    if (t - r.standT > 0.9) r.state = 'walk';
  } else if (r.state === 'walk') {
    r.x += r.walk * dt * (reducedMotion ? 0.8 : 1);
    r.phase += dt * 9;
    // Back at the top: a rest, then off again on their own.
    if (r.x >= r.topX) { r.x = r.topX; r.state = 'top'; r.climbs++; r.next = rr(...r.every); }
  }
  drawSledder(r, t);
}

function setT(r, key, node, value) {
  if (r.last[key] === value) return;
  r.last[key] = value;
  node.setAttribute('transform', value);
}

function drawSledder(r, t) {
  const S_ = r.scale;
  const riding = r.state === 'top' || r.state === 'down';
  const standing = !riding;
  // Seated and sliding left: mirrored. Standing and walking: facing right.
  const facing = riding ? -1 : 1;
  const y = r.air ? r.air.y : groundY(r, r.x);
  const ang = r.air ? -8 : Math.atan(slopeAt(r.x)) * 57.3;
  if (r.last.pose !== standing) {
    r.last.pose = standing;
    r.sit.setAttribute('display', standing ? 'none' : 'inline');
    r.standG.setAttribute('display', standing ? 'inline' : 'none');
    r.rope.setAttribute('display', standing ? 'inline' : 'none');
  }
  if (riding) {
    const tf = `translate(${f1(r.x)} ${f1(y)}) rotate(${f1(ang)}) scale(${-S_} ${S_})`;
    setT(r, 'rider', r.riderNode, tf);
    setT(r, 'sled', r.sledNode, tf);
    if (r.arms) r.arms.setAttribute('transform', r.air ? 'rotate(-30 0 -11)' : '');
    if (r.scarf) setT(r, 'scarf', r.scarf, r.state === 'down' && !reducedMotion ? `translate(0 ${f1(Math.sin(t * 18) * 0.6)})` : '');
  } else {
    // On foot: a little bob and swinging legs; the sled follows on its rope,
    // resting on the snow behind.
    const walking = r.state === 'walk' && !reducedMotion;
    const bob = walking ? Math.abs(Math.sin(r.phase)) * 1.6 : 0;
    setT(r, 'rider', r.riderNode, `translate(${f1(r.x)} ${f1(y - bob)}) scale(${S_} ${S_})`);
    const swing = walking ? Math.sin(r.phase) * 24 : 0;
    setT(r, 'legF', r.legF, `rotate(${f1(swing)} 0 -9)`);
    setT(r, 'legB', r.legB, `rotate(${f1(-swing)} 0 -9)`);
    const sx = r.x - r.behind * S_ / 1.6 * 1.4, sy = groundY(r, sx);
    const sa = Math.atan(slopeAt(sx)) * 57.3;
    setT(r, 'sled', r.sledNode, `translate(${f1(sx)} ${f1(sy)}) rotate(${f1(sa)}) scale(${S_} ${S_})`);
    const hx = r.x + r.hand[0] * S_, hy = y - bob + r.hand[1] * S_;
    const c = Math.cos(sa / 57.3), s = Math.sin(sa / 57.3);
    const fx = sx + (r.front[0] * c - r.front[1] * s) * S_, fy = sy + (r.front[0] * s + r.front[1] * c) * S_;
    r.rope.setAttribute('d', `M${f1(hx)} ${f1(hy)}Q${f1((hx + fx) / 2)} ${f1(Math.max(hy, fy) + 6)} ${f1(fx)} ${f1(fy)}`);
  }
  if (r.trail.length > 1 && r.state === 'down') {
    let d = '', pen = false;
    for (const [x, ty] of r.trail.slice(-220)) { d += ty == null ? '' : `${pen ? 'L' : 'M'}${f1(x)} ${f1(ty)}`; pen = ty != null; }
    r.trailPath.setAttribute('d', d);
  }
}

export const playApi = {
  throwAt, sledGo, sledders,
  get sled() { return sledders[0]; },
};
