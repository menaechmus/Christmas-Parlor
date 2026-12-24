// "Snowballs", out in the yard: tap anywhere to throw one there. What it does
// depends on what it hits. Each thing that can be hit (targets(), nearest
// first) has its own shape and its own answer: hats fly, snow slides off the
// cabin's roof, bells ring, skaters fall, Santa drops a present. Otherwise it
// lands on whatever is there (surfaceAt()): only snow keeps a mark, so none
// can be left in the sky, where the ball flies on and comes down behind the
// hills. A tap on something moving hits it: the ball follows it.
//
// A snowman who is hit throws one back at you. Tap it to knock it down, or it
// splats on the screen and slides off (#lens, over the picture).
//
// The first time each surprise happens it goes on the list (finds.js).

import { el, g, f1, rr, clamp, lerp, setAttr, smoothPath } from '../core/util.js';
import { S } from '../core/scene.js';
import { yardCam, view } from '../core/camera.js';
import { onFrame, tween, time, reducedMotion } from '../core/loop.js';
import { interceptTaps } from '../core/input.js';
import { offsetOf } from '../core/pano.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast } from '../core/ui.js';
import { yardTop, creekEdges, copies, BRIDGE, FIELD_PINES } from './world.js';
import { yardAction, onLeave } from './outside.js';
import { men, hitSnowman, partAt, stickSnow, throwAtYou } from './snowman.js';
import { sledders, sledderMid, sledGo, tumble } from './play.js';
import { POND, skaters, knockDown } from './pond.js';
import { POSTCLOCK, postclockApi } from './postclock.js';
import { CHURCH, churchAt, townAt, townApi } from './town.js';
import { santaAt, santaSpot, santaSoon, giveAway, presentAt, presentSpot, openPresent } from './santa.js';
import { houseHit, hitHouse } from './house.js';
import { decorTargets } from './yarddecor.js';
import { find as listFind, showPill } from './finds.js';

const FLIGHT = 0.55;       // seconds from your hand to where you tapped (the gallery's targets are led by it)
const INCOMING = 1.7;      // seconds a snowman's ball takes to reach you
const THUMB = 34;          // px: a snowman's ball can be hit from this far off, however small it still is

let throwing = false, landHook = null;
// (A miss in the Snowball game sets things off, but finds nothing.)
const find = id => !landHook && listFind(id);
let flying, marks, patches, beyond, lens;
const balls = new Set();   // in the air: { node, stop }
let coming = null;         // the snowman's ball on its way: { node, x, y, r, t0, ... }
const splats = new Set();  // on the screen: { node, stop }

export function init() {
  if (!S.world.play) return;
  marks = g(S.world.play, { class: 'snow-marks' });        // snow stuck on walls
  flying = g(S.world.play, { class: 'snowballs' });        // balls fly in front of everything
  beyond = g(S.world.santa, { class: 'snowballs-beyond' });   // ...until they drop behind the hills
  patches = g(null, { class: 'snow-patches' });            // snow on the ground, under the sledders and skaters
  S.world.sled.prepend(patches);
  lens = document.createElement('div');
  lens.id = 'lens';
  lens.setAttribute('aria-hidden', 'true');
  document.getElementById('stage').appendChild(lens);
  yardAction('throw', () => setThrowing(!throwing));
  onLeave(stopThrowing);
  // The outdoor layers shift a whole period when the view nears the far left
  // end (pano.js). What flies is placed by the camera, so it is shifted back.
  onFrame(() => {
    if (!balls.size && !coming) return;
    const off = offsetOf(S.world.play), tf = off ? `translate(${-off} 0)` : '';
    for (const n of [flying, beyond]) if ((n.getAttribute('transform') || '') !== tf) n.setAttribute('transform', tf);
  }, 95, { every: 'frame' });
}

// --- on and off -----------------------------------------------------------------------------------
// The snowball gallery (gallery.js) judges where snowballs land while it runs:
// fn(pt) returns true if it dealt with the landing.
export function setLandHook(fn) { landHook = fn; }

function setThrowing(on) {
  throwing = on;
  document.querySelector('#yardbar [data-act="throw"]')?.setAttribute('aria-pressed', String(on));
  document.body.classList.toggle('throwing', on);
  showPill(on);
  interceptTaps(on ? (pt, node) => {
    if (S.mode !== 'outside' || node?.closest?.('#ui')) return false;
    if (!S.focus) throwAt(pt);        // (not while a popup is open)
    return true;
  } : null);
  if (!on) { clearAir(); return; }
  santaSoon(20);
  toast('Tap anything to throw a snowball at it!', 2.4);
}

// Turns "Snowballs" off (going inside, or when a game starts), with nothing left in the air or on the screen.
export function stopThrowing() {
  if (throwing) setThrowing(false);
  else clearAir();
}

function clearAir() {
  for (const set of [balls, splats]) {
    for (const b of set) { b.stop?.(); b.node.remove(); }
    set.clear();
  }
  coming?.node.remove();
  coming = null;
}

// --- throwing ----------------------------------------------------------------------------------------
export function throwAt(pt) {
  const from = yardCam.toLogical(view.w * (0.4 + Math.random() * 0.2), view.h + 40);
  // Something that moves is followed, from where it was tapped (not in the gallery: there you must lead them).
  const aim = landHook ? null : targetAt(pt);
  const chase = aim?.target.pos ? aim : null;
  const p0 = chase?.target.pos();
  const at = () => {
    const p = chase?.target.pos();
    return p ? { x: p.x + pt.x - p0.x, y: p.y + pt.y - p0.y } : pt;
  };
  const node = el('circle', { r: 12, fill: '#f4f8ff', stroke: '#c9d4ea', 'stroke-width': 1.5, class: 'ball' }, flying);
  const ball = { node, from, pt };
  balls.add(ball);
  play('throw', { x: pt.x, y: pt.y });
  // One thrown to meet a snowman's ball has to get there first.
  const dur = chase?.target.quick ? Math.max(0.08, Math.min(0.3, coming.t0 + INCOMING - time.t - 0.04)) : FLIGHT;
  ball.stop = tween(dur, q => {
    const to = at();
    node.setAttribute('cx', f1(lerp(from.x, to.x, q)));
    node.setAttribute('cy', f1(lerp(from.y, to.y, q) - Math.sin(q * Math.PI) * (dur < FLIGHT ? 40 : 140)));
    node.setAttribute('r', f1(14 - q * 9));
  }, { every: 'frame', done: () => {        // thrown by you: smooth
    const end = at();
    if (chase?.target.pos()) { drop(ball); chase.target.react(end, chase.part); return; }
    land(end, ball);
  } });
}

function drop(ball) {
  ball.stop?.();
  ball.node.remove();
  balls.delete(ball);
}

function land(pt, ball) {
  if (landHook?.(pt)) { drop(ball); return; }
  const hit = targetAt(pt);
  if (hit) { drop(ball); hit.target.react(pt, hit.part); return; }
  const on = surfaceAt(pt.x, pt.y);
  if (on === 'sky') { flyOn(ball); return; }
  drop(ball);
  if (on === 'water') { splash(pt); return; }
  if (on === 'ice') { skid(pt); return; }
  const k = depthAt(pt.x, pt.y);
  play('thud', pt, { gain: 0.4 + 0.6 * k });
  emit('puff', pt.x, pt.y, on === 'far' ? 5 : Math.round(6 + 6 * k), { space: 'world', spread: 90 * k, vy: -60 * k, scale: 0.35 + 0.65 * k });
  if (on === 'snow') patch(pt, k);
}

// Nothing there but sky: the ball carries on, smaller and smaller, and comes
// down behind the hills. It leaves no mark, since there is nothing to hold one.
function flyOn(ball) {
  const { node, from, pt } = ball;
  beyond.appendChild(node);
  const vx = ((pt.x - from.x) / FLIGHT) * 0.3, vy = clamp(((pt.y - from.y) + 140 * Math.PI) / FLIGHT, -200, 160), grav = 520;
  const y1 = 462;       // well below the skyline, whatever hill is there
  const T = (-vy + Math.sqrt(vy * vy + 2 * grav * Math.max(0, y1 - pt.y))) / grav;
  ball.stop = tween(T, q => {
    const t = q * T;
    node.setAttribute('cx', f1(pt.x + vx * t));
    node.setAttribute('cy', f1(pt.y + vy * t + grav * t * t / 2));
    node.setAttribute('r', f1(5 - 3 * q));
  }, { every: 'frame', done: () => drop(ball) });
}

// --- what is there ---------------------------------------------------------------------------------------
// The ground (or not) at a point with nothing standing in it: snow, water,
// ice, 'far' (the hills' and the town's snow, too far off to show a mark) or sky.
export function surfaceAt(x, y) {
  if (y >= yardTop(x)) {
    const dx = (x - POND.x) / POND.rx, dy = (y - POND.y) / POND.ry;
    if (dx * dx + dy * dy < 0.94) return 'ice';
    // The pond's inlet, open water as it comes down from the lane.
    if (y > 546 && y < 576 && Math.abs(x - (2646 - (y - 546) * 0.95)) < 13) return 'water';
    return 'snow';
  }
  if (y > creekEdges.top(x) + 3 && y < creekEdges.bot(x) - 1) {
    const deck = Math.abs(x - BRIDGE.x) < 32 || Math.abs(x - 412) < 20;   // the stone bridge and the footbridge
    return deck ? 'snow' : 'water';
  }
  if (y >= 460) return 'snow';     // the creek's banks
  return y >= 438 || townAt(x, y) ? 'far' : 'sky';
}

// How near the snow at a point is, for the size of what lands on it (about 1 in the yard).
function depthAt(x, y) {
  const top = yardTop(x);
  return y >= top ? clamp(0.55 + (y - top) / 200, 0.55, 1) : clamp((y - 430) / 220, 0.12, 0.5);
}

// Fingers are bigger than far-off figures: this much more room round them on a small screen.
const slack = half => Math.max(0, 22 / yardCam.s - half);
const inOval = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;

// Everything a snowball can hit, each with the y of its feet (`base`): what
// stands lower on the screen is nearer. at(x, y): the part of it there, or
// null. react(pt, part): what it does. pos(), for what moves: where it is now
// (null once it's gone).
function targets() {
  const list = [];
  const add = (base, at, react, more = {}) => list.push({ base, at, react, ...more });

  if (coming) {
    const c = coming;
    add(1e6, (x, y) => (Math.hypot(x - c.x, y - c.y) < Math.max(c.r, THUMB / yardCam.s) ? 'ball' : null), burst,
      { quick: true, pos: () => (coming === c ? { x: c.x, y: c.y } : null) });
  }
  for (const m of men) add(m.y, (x, y) => partAt(m, x, y), pt => reactSnowman(m, pt));
  add(POSTCLOCK.y, (x, y) => (Math.hypot(x - POSTCLOCK.x, y - POSTCLOCK.y - POSTCLOCK.face) < 16 ||
    (Math.abs(x - POSTCLOCK.x) < 7 && y > POSTCLOCK.y + POSTCLOCK.face && y < POSTCLOCK.y + 2) ? 'clock' : null), pt => {
    knock(pt, 10);
    stuck(pt, 0.35);
    postclockApi.chime();
    find('clock');
  });

  // Pines are triangles; bare trees a round crown on a trunk; bushes a hump.
  const inPine = p => (x, y) => {
    const u = (p.y - y) / p.h;
    return u > 0 && u < 1 && Math.abs(x - p.x) < (u < 0.08 ? p.h * 0.05 : p.h * 0.29 * (1 - u) + 2) ? 'pine' : null;
  };
  for (const p of S.pines || []) add(p.y, inPine(p), pt => shakePine(p, pt));
  for (const p of FIELD_PINES) add(p.y, inPine(p), pt => shakePine(p, pt));
  for (const p of S.scenery || []) add(p.y, (x, y) => sceneryAt(p, x, y), pt => shakeScenery(p, pt));

  add(640, (x, y) => houseHit(x, y, 14 / yardCam.s), reactHouse);
  list.push(...decorTargets(16 / yardCam.s));      // what the yard is decorated with
  add(600, barnAt, reactShed);
  add(605, shedAt, reactShed);

  for (const k of skaters) {
    const w = 11 * k.scale, h = 16 * k.scale;
    add(k.y, (x, y) => (inOval(x, y, k.x, k.y - 14 * k.scale, w + slack(w), h + slack(h)) ? 'skater' : null), pt => {
      knock(pt, 10);
      if (knockDown(k)) { play('giggle', pt, { gain: 0.5, delay: 1.4 }); find('skater'); }
    }, { pos: () => ({ x: k.x, y: k.y - 14 * k.scale }) });
  }
  for (const r of sledders) {
    const mid = () => sledderMid(r);
    const c = mid();
    add(c.base, (x, y) => (inOval(x, y, c.x, c.y, 24 + slack(24), 28 + slack(28)) ? 'sledder' : null), pt => {
      knock(pt, 10);
      if (r.state === 'top') { sledGo(1, r); play('giggle', pt, { gain: 0.5 }); toast('And they’re off!', 1.6); }
      else if (tumble(r)) find('sled');
    }, { pos: mid });
  }
  add(CHURCH.base, (x, y) => (churchAt(x, y) ? 'church' : null), pt => {
    play('thud', pt, { gain: 0.3 });
    emit('puff', pt.x, pt.y, 5, { space: 'world', spread: 20, vy: -20, scale: 0.4 });
    townApi.ringBell();
    find('bell');
  });
  add(300, (x, y) => santaAt(x, y, slack(16)), pt => {
    emit('puff', pt.x, pt.y, 10, { space: 'world', spread: 40, scale: 0.6 });
    play('thud', pt, { gain: 0.4 });
    giveAway();
    find('santa');
  }, { pos: santaSpot });
  const gift = presentSpot();
  if (gift) add(gift.base, (x, y) => presentAt(x, y, slack(16)), pt => { knock(pt); openPresent(); }, { pos: presentSpot });
  return list.sort((a, b) => b.base - a.base);
}

// The nearest thing at a point: { target, part }, or null for open ground or sky.
export function targetAt(pt) {
  for (const target of targets()) {
    const part = target.at(pt.x, pt.y);
    if (part) return { target, part };
  }
  return null;
}

function sceneryAt(p, x, y) {
  if (p.at) return y < yardTop(x) && p.at(x, y) ? 'wall' : null;   // the stone wall and hedges (the hill hides some of them)
  const up = (p.y - y) / p.h, dx = x - p.x;
  if (up < 0 || up > 1) return null;
  if (!p.crown) return inOval(x, y, p.x, p.y, p.w / 2, p.h) ? 'bush' : null;
  return inOval(x, y, p.x, p.y - p.h * 0.62, p.w / 2, p.h * 0.4) || (up < 0.4 && Math.abs(dx) < p.h * 0.05 + 2) ? 'tree' : null;
}

// The barn and the woodshed (world.js draws them at x, y).
function barnAt(x, y) {
  const dx = x + 1960, up = 600 - y, a = Math.abs(dx);
  if (up < 0 || up > 94) return null;
  if (up <= 52) return dx > -46 && dx < 57 ? 'wall' : null;
  if (up <= 78) return a < 46 - (up - 52) / 26 * 10 ? 'roof' : null;
  return a < 36 * (94 - up) / 16 ? 'roof' : null;
}
function shedAt(x, y) {
  const dx = x + 1040, up = 605 - y;
  if (up < 0 || Math.abs(dx) > 47) return null;
  const eave = 45 + (dx + 47) / 94 * 12;                 // its roof slopes up to the right
  return up < eave - 6 ? 'wall' : up < eave + 3 ? 'roof' : null;
}

// --- what they do ------------------------------------------------------------------------------------------
const knock = (pt, n = 12, k = 1) => {
  play('thud', pt);
  emit('puff', pt.x, pt.y, n, { space: 'world', spread: 90 * k, vy: -60 * k });
};

function reactSnowman(m, pt) {
  knock(pt);
  const where = hitSnowman(pt.x, pt.y, m);
  if (where === 'hat') { if (!find('hat')) toast('Hats off!', 1.4); }
  else if (where === 'head') { if (!find('head')) toast('Oops! Heads up!', 1.6); }
  if (where !== 'hat') stickSnow(m, pt.x, pt.y);
  if (where !== 'head') answerBack(m);
}

function shakePine(p, pt) {
  knock(pt);
  emit('puff', p.x, p.y - p.h * 0.6, 30, { space: 'world', spread: p.h * 0.6, vy: 40, jitter: p.h * 0.2 });
  if (p.node) tween(0.7, q => p.node.setAttribute('transform', `rotate(${f1(Math.sin(q * 25) * 2 * (1 - q))} ${p.x} ${p.y})`));
  play('swoosh', pt, { gain: 0.4 });
}

function shakeScenery(p, pt) {
  knock(pt);
  p.hits = (p.hits || 0) + 1;
  emit('puff', pt.x, Math.min(pt.y, p.y - p.h * 0.4), p.shake ? 22 : 10, { space: 'world', spread: Math.min(p.w, 160) * 0.5, vy: 40, jitter: p.h * 0.2 });
  if (p.shake) tween(0.7, q => p.node.setAttribute('transform', `translate(0 ${f1(p.y)}) rotate(${f1(Math.sin(q * 25) * 2.4 * (1 - q))} ${p.x} 0)`));
  else stuck(pt, 0.4);
  play('swoosh', pt, { gain: 0.35 });
}

function reactHouse(pt, part) {
  knock(pt);
  const what = hitHouse(part, pt);     // what it set off (house.js), if anything
  if (what) find(what);
  if (!part.snowy) stuck(pt, part.on === 'window' ? 0.75 : 1, part.on === 'window');
}

// The barn and the woodshed: a knock on the boards, and snow off the roof.
function reactShed(pt, part) {
  knock(pt);
  play('knock', pt, { gain: 0.6 });
  if (part === 'wall') stuck(pt, 0.7);
  else {
    play('swoosh', pt, { gain: 0.4 });
    emit('puff', pt.x, pt.y + 8, 22, { space: 'world', spread: 30, vy: 60, jitter: 16 });
  }
}

// Into the creek: drops fly up, and rings spread.
function splash(pt) {
  const k = 0.7;
  play('splash', pt);
  emit('crumb', pt.x, pt.y - 2, 22, { space: 'world', spread: 70 * k, vy: -150 * k, color: '#a9c0ea', scale: 0.8, floor: pt.y + 3 });
  emit('puff', pt.x, pt.y, 5, { space: 'world', spread: 26, vy: -30, scale: 0.6 });
  for (const x of copies(pt.x)) {
    const ring = g(patches, { transform: `translate(${f1(x)} ${f1(pt.y)})`, fill: 'none', stroke: '#c3d4f4', class: 'ripple' }, '<ellipse/><ellipse/>');
    const [a, b] = ring.children;
    tween(1.5, q => {
      for (const [n, p] of [[a, q], [b, Math.max(0, q * 1.35 - 0.35)]]) {
        setAttr(n, 'rx', f1(3 + 21 * p)); setAttr(n, 'ry', f1(0.8 + 4.4 * p));
        setAttr(n, 'stroke-width', f1(1.6 * (1 - p) + 0.2)); setAttr(n, 'opacity', (p > 0 ? 0.85 * (1 - p) : 0).toFixed(2));
      }
    }, { done: () => ring.remove() });
  }
  find('splash');
}

// Onto the pond: it breaks up as it skids across the ice.
function skid(pt) {
  play('skate', pt, { gain: 0.6 });
  emit('puff', pt.x, pt.y, 6, { space: 'world', spread: 40, vy: -20, scale: 0.6 });
  const dir = pt.x < yardCam.cx ? -1 : 1;
  const room = POND.x + dir * POND.rx * Math.sqrt(Math.max(0, 1 - ((pt.y - POND.y) / POND.ry) ** 2)) * 0.92 - pt.x;   // to the shore
  const far = dir * Math.min(70, Math.abs(room));
  const crumbs = g(patches, { class: 'skid' }, `<path stroke="#f4f8ff" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="5 4 2 5" opacity=".75"/><ellipse rx="4" ry="2.6" fill="#fbfdff" stroke="#b9c6e2" stroke-width=".7"/>`);
  const [trail, lump] = crumbs.children;
  tween(0.9, q => {
    const x = pt.x + far * (1 - (1 - q) ** 2);
    trail.setAttribute('d', `M${f1(pt.x)} ${f1(pt.y)}L${f1(x)} ${f1(pt.y)}`);
    lump.setAttribute('cx', f1(x)); lump.setAttribute('cy', f1(pt.y - 1));
  }, { done: () => fade(crumbs, 6) });
}

// --- the marks they leave ----------------------------------------------------------------------------------
// Fades a mark out at the end of its time (written only while it fades).
function fade(node, seconds, more) {
  tween(seconds, q => {
    more?.(q);
    setAttr(node, 'opacity', (1 - Math.max(0, q - 0.7) / 0.3).toFixed(2));
  }, { done: () => node.remove() });
}

// Loose snow on the ground at pt, `k` times full size. Drawn at its copies a
// period away too, like all that lies in the yard.
function patch(pt, k) {
  for (const x of copies(pt.x)) {
    const s = g(patches, { class: 'splat', transform: `translate(${f1(x)} ${f1(pt.y)}) scale(${k.toFixed(2)})` },
      `<ellipse cx="1" cy="1.6" rx="15" ry="5" fill="#a9b6d6" opacity=".6"/><ellipse rx="14" ry="4.6" fill="#fbfdff"/><ellipse cx="-3" cy="-1.6" rx="7" ry="2.6" fill="#fff"/>
       <circle cx="-17" cy="-1" r="2.6" fill="#fbfdff"/><circle cx="18" cy="1" r="2.2" fill="#fbfdff"/><circle cx="7" cy="-5.4" r="1.8" fill="#fbfdff"/>`);
    fade(s, 10);
  }
  while (patches.childElementCount > 40) patches.firstChild.remove();
}

// A lump of snow stuck on something upright, sliding slowly down it; or,
// `quick`, slipping straight off (glass, so whoever looks out can be seen).
function stuck(pt, k, quick = false) {
  const a = rr(-20, 20);
  const s = g(marks, { class: 'splat-wall' });
  // (Drawn a period away too, like the walls it sticks to.)
  for (const x of copies(pt.x)) g(s, { transform: `translate(${f1(x - pt.x)} 0) scale(${k})` }, `<g transform="rotate(${f1(a)})">
    <path d="M-11 1C-13 -6 -6 -11 0 -10C8 -12 13 -5 11 1C13 7 6 11 0 10C-7 12 -12 7 -11 1Z" fill="#c3cfe8" transform="translate(.6 1.4)"/>
    <path d="M-11 1C-13 -6 -6 -11 0 -10C8 -12 13 -5 11 1C13 7 6 11 0 10C-7 12 -12 7 -11 1Z" fill="#f7faff"/>
    <path d="M-6 -3q3 -4 8 -3" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="-15" cy="-5" r="1.8" fill="#f7faff"/><circle cx="14" cy="-9" r="1.5" fill="#f7faff"/><circle cx="15" cy="6" r="2" fill="#f7faff"/></g>
    <path d="M-5 8q0 7 1.6 7t1.6 -7zM3 8q0 5 1.4 5t1.4 -5z" fill="#f0f5ff"/>`);
  const drop = quick ? 55 : 12 * k;
  fade(s, quick ? 0.9 : 8, q => setAttr(s, 'transform', `translate(${f1(pt.x)} ${f1(pt.y + drop * (quick ? q * q : q))}) scale(1 ${(1 + 0.15 * q).toFixed(3)})`));
  while (marks.childElementCount > 20) marks.firstChild.remove();
}

// --- snowmen throw back --------------------------------------------------------------------------------------
// A snowman you hit winds up and lets fly at you, one at a time (he waves
// instead if the visitor would rather things kept still).
function answerBack(m) {
  if (!throwing || landHook || coming) return;
  throwAtYou(m, hand => {
    if (throwing && !landHook && !coming && S.mode === 'outside' && !S.scene) sendAtYou(hand);
  });
}

// His ball, from his hand (world) to a spot on the screen: it grows as it
// comes, slowly at first and then all at once, as a thrown ball does.
function sendAtYou(hand) {
  const node = g(flying, { class: 'incoming' }, `<circle r="10" fill="url(#snowBall)" stroke="#8f9dc2" stroke-width=".8"/>
    <path d="M-5 3q2 3 5 2.6M2 -5q3 0 4 3M-6 -3q1 -2 3 -2.6" stroke="#a9b8d6" stroke-width="1" fill="none" stroke-linecap="round"/>`);
  const big = 24 + 0.13 * Math.min(view.w, view.h);        // px across the middle as it lands
  const c = coming = { node, x: hand.x, y: hand.y, r: 5, t0: time.t, sx: view.w * rr(0.32, 0.68), sy: view.h * rr(0.34, 0.52), big };
  play('throw', hand, { gain: 0.8 });
  const stop = onFrame(t => {
    if (coming !== c) { stop(); return; }
    const q = Math.min(1, (t - c.t0) / INCOMING), s = yardCam.s;
    const end = yardCam.toLogical(c.sx, c.sy), r0 = 5.6 * s;
    const near = q * q * (3 - 2 * q);
    c.x = lerp(hand.x, end.x, near);
    c.y = lerp(hand.y, end.y, near) - Math.sin(q * Math.PI) * 60 / s;
    c.r = r0 / (1 - q * (1 - r0 / big)) / s;
    node.setAttribute('transform', `translate(${f1(c.x)} ${f1(c.y)}) rotate(${f1(q * 300)}) scale(${(c.r / 10).toFixed(3)})`);
    if (q < 1) return;
    stop();
    node.remove();
    coming = null;
    splatScreen(c.sx, c.sy, big);
  }, 11, { every: 'frame' });
}

// Your ball meets his: both burst.
function burst(pt) {
  const c = coming;
  if (!c) return;
  coming = null;
  c.node.remove();
  play('thud', pt); play('pop', pt, { gain: 0.6 });
  emit('puff', c.x, c.y, 34, { space: 'world', spread: 170, vy: -30 });
  emit('sparkle', c.x, c.y, 8, { space: 'world', spread: 110 });
  if (!find('duel')) toast('Got it!', 1.2);
}

let splatId = 0;
// The snow of a splat on the glass, as SVG: a ragged round of packed snow,
// thin at the rim, with crumbs thrown out and drips started below.
function splatArt() {
  const TAU = Math.PI * 2;
  const near = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  // Streaks thrown outward, at no regular spacing; fewer upward.
  const rays = [];
  for (let i = 0, a = rr(0, 6); i < 10; i++) { a += rr(0.35, 0.95); rays.push({ a, out: rr(0.05, 0.34), wide: rr(0.07, 0.17) }); }
  const ph = Array.from({ length: 5 }, () => rr(0, 6));
  const edge = (size, rag, reach) => {
    const pts = [], n = 84;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      let k = 0.8 + 0.06 * Math.sin(2 * a + ph[0]) + 0.05 * Math.sin(3 * a + ph[1]) + 0.03 * Math.sin(7 * a + ph[2]) + rag * (Math.sin(13 * a + ph[3]) + Math.sin(19 * a + ph[4])) + rr(-rag, rag);
      for (const f of rays) k += reach * f.out * Math.exp(-((near(a, f.a) / f.wide) ** 2));
      pts.push([Math.cos(a) * size * k, Math.sin(a) * size * 0.95 * k]);
    }
    return smoothPath(pts, true);
  };
  const thin = edge(74, 0.02, 1.25), thick = edge(60, 0.016, 0.7);
  // Drips, each narrowing, then a bead at its end.
  let drips = '';
  for (const x of [rr(-36, -22), rr(-6, 8), rr(24, 38)]) {
    const l = rr(16, 44), w = rr(3, 5), y = 40 - Math.abs(x) * 0.35;
    drips += `M${f1(x - w * 1.7)} ${f1(y)}C${f1(x - w * 0.7)} ${f1(y + l * 0.4)} ${f1(x - w)} ${f1(y + l * 0.7)} ${f1(x - w)} ${f1(y + l)}a${f1(w)} ${f1(w * 1.15)} 0 0 0 ${f1(w * 2)} 0C${f1(x + w)} ${f1(y + l * 0.7)} ${f1(x + w * 0.7)} ${f1(y + l * 0.4)} ${f1(x + w * 1.7)} ${f1(y)}z`;
  }
  // Crumbs flung off, smaller the farther they went.
  let bits = '';
  for (let i = 0; i < 30; i++) {
    const f = rays[i % rays.length], a = f.a + rr(-0.22, 0.22), d = rr(68, 112), r = Math.max(0.9, rr(1.6, 5.2) * (1.45 - d / 112));
    bits += `<ellipse rx="${f1(r * rr(1, 1.7))}" ry="${f1(r)}" transform="translate(${f1(Math.cos(a) * d)} ${f1(Math.sin(a) * d)}) rotate(${f1(a * 57.3)})"/>`;
  }
  // Lumps in the packed middle, each lit from the upper left.
  let shade = '', lit = '';
  for (let i = 0; i < 17; i++) {
    const a = rr(0, TAU), d = Math.sqrt(Math.random()) * 38, x = Math.cos(a) * d, y = Math.sin(a) * d * 0.95, r = rr(4, 10.5), t = rr(-30, 30);
    const e = (dx, dy, k) => `<ellipse rx="${f1(r * 1.2 * k)}" ry="${f1(r * 0.85 * k)}" transform="translate(${f1(x + dx)} ${f1(y + dy)}) rotate(${f1(t)})"/>`;
    shade += e(1.3, 1.9, 1);
    lit += e(0, 0, 0.94);
  }
  const id = `lens${++splatId}`;
  return `<svg viewBox="-120 -120 240 240"><defs>
    <radialGradient id="${id}" cx="0.4" cy="0.36" r="0.68"><stop offset="0" stop-color="#ffffff"/><stop offset="0.6" stop-color="#f1f5fd"/><stop offset="1" stop-color="#cfdaf0"/></radialGradient></defs>
    <g fill="#dfe8f8" opacity="0.62"><path d="${thin}"/></g>
    <g fill="#b7c6e4" transform="translate(1.2 2.6)"><path d="${thick}"/><path d="${drips}"/>${bits}</g>
    <g fill="#f3f6fd"><path d="${drips}"/>${bits}</g><path d="${thick}" fill="url(#${id})"/>
    <g fill="#c9d5ec" opacity="0.75">${shade}</g><g fill="#fbfcff">${lit}</g></svg>`;
}

// It got you: snow on the screen, sliding down and off.
let told = 0;
function splatScreen(x, y, r) {
  play('thud', { gain: 1.4 });
  const size = r * 4;
  const node = document.createElement('div');
  node.className = 'lens-splat';
  Object.assign(node.style, { left: `${x - size / 2}px`, top: `${y - size / 2}px`, width: `${size}px`, height: `${size}px` });
  node.innerHTML = splatArt();
  lens.appendChild(node);
  const it = { node };
  splats.add(it);
  it.stop = tween(2.5, q => {
    const slide = Math.max(0, q - 0.14) / 0.86;
    node.style.transform = `translateY(${(slide * slide * view.h * 0.55).toFixed(1)}px) scale(${(1 - 0.12 * slide).toFixed(3)}, ${(1 + 0.3 * slide).toFixed(3)})`;
    node.style.opacity = (1 - Math.max(0, q - 0.6) / 0.4).toFixed(3);
  }, { every: 'frame', done: () => { node.remove(); splats.delete(it); } });
  if (told++ < 2) toast('Splat! Next time, tap his snowball to knock it down.', 2.8);
}

export const snowballsApi = {
  throwAt, targetAt, surfaceAt, sendAtYou, stopThrowing, FLIGHT, INCOMING,
  get throwing() { return throwing; },
  set throwing(on) { setThrowing(on); },
  get coming() { return coming; },
  // What is in the air, on the ground, on the walls and on the screen now.
  count: () => ({ balls: balls.size, drawn: flying.childElementCount + beyond.childElementCount, patches: patches.childElementCount, marks: marks.childElementCount, screen: lens.childElementCount }),
};
