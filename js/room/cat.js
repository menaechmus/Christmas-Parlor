// A tabby cat on the rug by the tree, playing with three balls of yarn from
// a basket: it watches, crouches and wiggles, pounces, bats a ball so it
// rolls off unwinding its strand, chases it, sometimes gets tangled, grooms,
// swishes its tail and naps. Flick a ball and the cat goes after it. Tap the
// cat for a meow; tap again to pet it.

import { el, g, f1, rr, pick, lerp, clamp, setAttr } from '../core/util.js';
import { floorXZ, floorAt, wrapNear } from '../core/pano.js';
import { onFrame, time, still, reducedMotion } from '../core/loop.js';
import { nearView } from '../core/camera.js';
import { hit, setLabel } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { part } from './room.js';
import { dogLook } from './dog.js';

// Where they play (room cm): the open floor left of the presents, by the basket.
const AREA = { X: 150, Z: 236, r: 58 };
const BASKET = { X: 182, Z: 292 };
const FUR = '#9c8a74', STRIPE = '#5e4e3e', WHITE = '#f4efe6';
let root, cat, balls = [], strandLayer, basketNode;

export function init() {
  root = part('mid', 750);
  strandLayer = g(root);
  drawBasket();
  const colors = [['#c1272d', '#8a1a1e'], ['#2f7a46', '#1f5a32'], ['#efe3c6', '#c9b994']];
  balls = colors.map(([c, d], i) => makeBall(i, c, d));
  cat = makeCat();
  onFrame(update, 40);
}

// --- the basket and the balls --------------------------------------------------------------
function drawBasket() {
  const p = floorXZ(BASKET.X, BASKET.Z);
  basketNode = g(root, { transform: `translate(${f1(p.x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})` });
  basketNode.innerHTML = `<ellipse cx="0" cy="1" rx="15" ry="3" fill="#000" opacity=".2"/>
    <path d="M-13 -12L13 -12L10 0L-10 0Z" fill="#b08850"/><path d="M-12 -8h24M-11 -4h22" stroke="#7a5a30" stroke-width="1"/>
    <path d="M-9 -12v12M-3 -12v12M3 -12v12M9 -12v12" stroke="#d0a868" stroke-width=".7" opacity=".7"/>
    <ellipse cx="0" cy="-12" rx="13" ry="2.6" fill="#7a5a30"/><ellipse cx="-4" cy="-13" rx="5" ry="3.6" fill="#7a3a8a"/><ellipse cx="4" cy="-13.4" rx="4.4" ry="3.2" fill="#e0b040"/>`;
  BASKET.p = p;
}

function makeBall(i, color, dark) {
  const start = [[BASKET.X - 6, BASKET.Z - 6], [BASKET.X + 4, BASKET.Z - 8], [AREA.X + 18, AREA.Z - 8]][i];
  const node = g(root);
  node.innerHTML = `<ellipse cx="0" cy="1" rx="5.5" ry="1.4" fill="#000" opacity=".22"/><g class="spin"><circle cy="-5" r="5" fill="${color}"/>
    <path d="M-4.6 -6.6q4.6 -2.4 9.2 0M-4.8 -4.4q4.8 2.6 9.6 -.4M-3 -9q2 3 1 8M1.6 -9.6q2.6 4 .6 9" stroke="${dark}" stroke-width=".7" fill="none"/>
    <circle cx="-1.6" cy="-6.6" r="1.4" fill="#fff" opacity=".25"/></g>`;
  const strand = el('path', { fill: 'none', stroke: color, 'stroke-width': 1.6, 'stroke-linecap': 'round', opacity: 0 }, strandLayer);
  const b = { i, color, node, spin: node.querySelector('.spin'), strand, X: start[0], Z: start[1], vx: 0, vz: 0, rot: 0, still: 0 };
  let last = null;
  hit(node, {
    label: 'Ball of yarn: flick it for the cat',
    size: 14,
    tap: () => kick(b, rr(-1, 1) * 90, rr(-1, 1) * 90),
    drag: {
      start: () => { last = null; return true; },
      move: pt => {
        const f = floorAt(wrapNear(pt.x, 750), pt.y);
        const now = time.t;
        if (last && now > last.t) { b.vx = (f.X - last.X) / (now - last.t); b.vz = (f.Z - last.Z) / (now - last.t); }
        last = { X: f.X, Z: f.Z, t: now };
        b.X = f.X; b.Z = f.Z;
        confine(b);
      },
      end: () => {
        const sp = Math.hypot(b.vx, b.vz);
        if (sp > 220) { b.vx *= 220 / sp; b.vz *= 220 / sp; }
        if (sp > 30) { cat.target = b; go('chase'); }
        if (sp > 120) dogLook();
      },
    },
  });
  return b;
}

// Keeps a ball in the play area, and near enough to be seen (the floor
// closer than about 2.5 m is below the bottom of the screen).
function confine(b) {
  const near = Math.hypot(b.X, b.Z);
  if (near < 258) { b.X *= 258 / near; b.Z *= 258 / near; }
  const dx = b.X - AREA.X, dz = b.Z - AREA.Z, d = Math.hypot(dx, dz);
  if (d > AREA.r) {
    b.X = AREA.X + (dx / d) * AREA.r; b.Z = AREA.Z + (dz / d) * AREA.r;
    // Bounce off the edge of the play area.
    const nx = dx / d, nz = dz / d, dot = b.vx * nx + b.vz * nz;
    if (dot > 0) { b.vx -= 1.6 * dot * nx; b.vz -= 1.6 * dot * nz; }
  }
}

function kick(b, vx, vz) {
  b.vx += vx; b.vz += vz;
  play('throw', screenOf(b.X, b.Z), { gain: 0.4 });
  if (Math.hypot(b.vx, b.vz) > 120) dogLook();
}

function screenOf(X, Z) {
  const p = floorXZ(X, Z);
  return { x: wrapNear(p.x, 750), y: p.y, k: p.k, d: p.d };
}

// --- the cat ------------------------------------------------------------------------------------
function makeCat() {
  const node = g(root);
  node.innerHTML = `<ellipse class="shadow" cx="0" cy="1" rx="17" ry="3" fill="#000" opacity=".22"/>
    <g class="flip">
      <path class="legsFar" fill="none" stroke="#7a6a56" stroke-width="3.2" stroke-linecap="round"/>
      <path class="tail" fill="none" stroke="${FUR}" stroke-width="3.4" stroke-linecap="round"/>
      <path class="tailTip" fill="none" stroke="${STRIPE}" stroke-width="3.4" stroke-linecap="round"/>
      <g class="body">
        <ellipse cx="0" cy="-13" rx="15" ry="6.8" fill="${FUR}"/>
        <path d="M-9 -19c0 4 1 8 0 11M-4 -19.6c1 4 1 8 0 12M1 -19.6c1 4 1 8 0 12M6 -19c.6 3 .6 6 0 9" stroke="${STRIPE}" stroke-width="1.3" fill="none"/>
        <ellipse cx="9" cy="-10" rx="5" ry="4" fill="${WHITE}"/>
        <ellipse class="haunch" cx="-9" cy="-11" rx="6.4" ry="5.6" fill="${FUR}"/>
        <path d="M-12 -14c2 -2 5 -2 7 0" stroke="${STRIPE}" stroke-width="1" fill="none"/>
        <path d="M7 -12C7 -17 9 -21 13 -22.5C16 -23 18.5 -21 18 -17C17 -13.5 13 -10.5 9 -10Z" fill="${FUR}"/>
        <path d="M10.5 -19.5c1.5 -1 3 -1 4.5 0" stroke="${STRIPE}" stroke-width=".8" fill="none"/>
        <g class="head">
          <path d="M11 -27L12.4 -33L16 -28.4ZM18.8 -28L22 -32.6L22.6 -26.8Z" fill="${FUR}"/>
          <path d="M12.2 -28.2L12.9 -31.4L14.8 -28.8ZM19.8 -28.3L21.4 -30.8L21.8 -27.6Z" fill="#e8a8a8"/>
          <circle cx="17" cy="-23" r="6.4" fill="${FUR}"/>
          <path d="M15 -29.2v2.4M17 -29.4v2.6M19 -29v2.2" stroke="${STRIPE}" stroke-width=".9"/>
          <ellipse cx="18.6" cy="-20.4" rx="3.4" ry="2.4" fill="${WHITE}"/>
          <g class="eyes"><ellipse cx="15.2" cy="-24" rx="1.3" ry="1.5" fill="#9ac84a"/><ellipse cx="20" cy="-24" rx="1.3" ry="1.5" fill="#9ac84a"/>
            <ellipse class="pupil" cx="15.4" cy="-24" rx=".45" ry="1.2" fill="#1a1a10"/><ellipse class="pupil" cx="20.2" cy="-24" rx=".45" ry="1.2" fill="#1a1a10"/></g>
          <path class="shut" d="M14 -24q1.2 1 2.4 0M18.8 -24q1.2 1 2.4 0" stroke="#3a2a1a" stroke-width=".6" fill="none" opacity="0"/>
          <path d="M18 -21.6l1.2 0l-.6 .8z" fill="#d8707a"/>
          <path class="mouth" d="M17.6 -20.4q1 1.6 2 0" fill="#9a3a4a" opacity="0"/>
          <path d="M20 -21.2l6 -1M20 -20.6l6 .4M17 -21l-5 -1M17 -20.6l-5 .4" stroke="#fff" stroke-width=".3" opacity=".8"/>
        </g>
      </g>
      <path class="legsNear" fill="none" stroke="${FUR}" stroke-width="3.4" stroke-linecap="round"/>
      <g class="paws" fill="${WHITE}"><ellipse rx="2" ry="1.1"/><ellipse rx="2" ry="1.1"/></g>
      <path class="loop" fill="none" stroke="#c1272d" stroke-width="1.2" opacity="0"/>
    </g>`;
  const q = s => node.querySelector(s);
  const c = {
    node, flip: q('.flip'), body: q('.body'), head: q('.head'), tail: q('.tail'), tailTip: q('.tailTip'), legsNear: q('.legsNear'), legsFar: q('.legsFar'),
    paws: q('.paws'), pawEls: [...node.querySelectorAll('.paws ellipse')], eyes: q('.eyes'), shut: q('.shut'), mouth: q('.mouth'), haunch: q('.haunch'), loop: q('.loop'), pupils: [...node.querySelectorAll('.pupil')],
    X: AREA.X - 10, Z: AREA.Z - 14, dir: 1, state: 'sit', t0: 0, dur: 3, target: null, hop: null, petT: -10, meowT: -10, blink: 2,
  };
  hit(node, {
    label: 'The cat: say hello',
    size: 20,
    tap: () => {
      const p = screenOf(c.X, c.Z);
      if (time.t - c.meowT < 4) {
        go('pet');
        play('purr', p);
        emit('heart', p.x, p.y - 30 * p.k, 4, { spread: 30 });
      } else {
        c.meowT = time.t;
        go('meow');
        play('meow', p);
      }
    },
  });
  return c;
}

function go(state, dur) {
  cat.state = state;
  cat.t0 = time.t;
  cat.dur = dur ?? { sit: rr(2, 4.5), stalk: 1.5, pounce: 0.5, bat: 1.1, chase: 6, groom: 3.2, nap: rr(8, 14), tangle: 2.2, meow: 1.2, pet: 3.4 }[state] ?? 2;
  if (state === 'pounce') cat.hop = { X0: cat.X, Z0: cat.Z, X1: cat.target.X - cat.dir * 8, Z1: cat.target.Z + 2 };
  setLabel(cat.node, state === 'nap' ? 'The cat, napping' : 'The cat: say hello');
}

function nearestBall() {
  let best = null, bd = Infinity;
  for (const b of balls) { const d = Math.hypot(b.X - cat.X, b.Z - cat.Z); if (d < bd) { bd = d; best = b; } }
  return best;
}

function decide() {
  const moving = balls.find(b => Math.hypot(b.vx, b.vz) > 25);
  if (moving) { cat.target = moving; go('chase'); return; }
  const r = Math.random();
  if (r < 0.55) { cat.target = pick(balls); go(Math.hypot(cat.target.X - cat.X, cat.target.Z - cat.Z) > 40 ? 'chase' : 'stalk'); }
  else if (r < 0.75) go('groom');
  else if (r < 0.85) go('nap');
  else go('sit');
}

// --- posing ---------------------------------------------------------------------------------------
function legPath(pairs) {
  return pairs.map(([a, b, c]) => c ? `M${f1(a[0])} ${f1(a[1])}Q${f1(c[0])} ${f1(c[1])} ${f1(b[0])} ${f1(b[1])}` : `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`).join('');
}
const rot = (x, y, a, cx, cy) => {
  const s = Math.sin(a), c = Math.cos(a);
  return [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c];
};

function drawCat(t, P) {
  const c = cat;
  const a = (P.tilt * Math.PI) / 180;
  const pivot = [-8, -8];
  const T = (x, y) => { const r = rot(x, y, a, ...pivot); return [r[0], r[1] + P.dy]; };
  setAttr(c.body, 'transform', `translate(0 ${f1(P.dy)}) rotate(${f1(P.tilt)} ${pivot[0]} ${pivot[1]})${P.roll ? ` rotate(${f1(P.roll)} 0 -12)` : ''}`);
  setAttr(c.head, 'transform', `rotate(${f1(P.head)} 12 -18)`);
  const sh = T(9, -9), hp = T(-10, -9);
  const step = P.walk ? Math.sin(P.walk) * 4 : 0;
  const fNear = P.paw ?? [sh[0] + 1 + step, 0], fFar = [sh[0] - 2 - step, 0];
  const bNear = P.tuck ? [hp[0] + 3, hp[1] + 4] : [hp[0] - 1 - step * (P.sit ? 0 : 1), 0];
  const bFar = P.tuck ? [hp[0] + 1, hp[1] + 4] : [hp[0] + 2 + step * (P.sit ? 0 : 1), 0];
  const knee = (s, p, out) => [(s[0] + p[0]) / 2 + out, (s[1] + p[1]) / 2];
  setAttr(c.legsNear, 'd', P.tuck ? '' : legPath([[sh, fNear, knee(sh, fNear, 1)], [hp, bNear, knee(hp, bNear, P.sit ? 6 : -3)]]));
  setAttr(c.legsFar, 'd', P.tuck ? '' : legPath([[T(7, -9), fFar, knee(T(7, -9), fFar, 1)], [T(-8, -9), bFar, knee(T(-8, -9), bFar, -3)]]));
  setAttr(c.paws, 'display', P.tuck ? 'none' : 'inline');
  [fNear, bNear].forEach((p, i) => { setAttr(c.pawEls[i], 'cx', f1(p[0] + 0.8)); setAttr(c.pawEls[i], 'cy', f1(p[1] - 0.6)); });
  // The tail: up and swishing, or curled round the paws when sitting.
  const rump = T(-14, -13);
  const sw = Math.sin(P.swish);
  const up = [[rump[0] - 7, rump[1] - 3], [rump[0] - 11 + sw * 3, rump[1] - 12], [rump[0] - 8 + sw * 7, rump[1] - 20]];
  const down = [[rump[0] - 4, -1], [rump[0] + 6, 0.5], [rump[0] + 14 + sw * 2, -1]];
  const s = P.sit;
  const pts = up.map((u, i) => [lerp(u[0], down[i][0], s), lerp(u[1], down[i][1], s)]);
  const d = `M${f1(rump[0])} ${f1(rump[1])}C${f1(pts[0][0])} ${f1(pts[0][1])} ${f1(pts[1][0])} ${f1(pts[1][1])} ${f1(pts[2][0])} ${f1(pts[2][1])}`;
  setAttr(c.tail, 'd', d);
  setAttr(c.tailTip, 'd', `M${f1(lerp(pts[1][0], pts[2][0], 0.7))} ${f1(lerp(pts[1][1], pts[2][1], 0.7))}L${f1(pts[2][0])} ${f1(pts[2][1])}`);
  setAttr(c.shut, 'opacity', P.shut ? '1' : '0');
  setAttr(c.eyes, 'opacity', P.shut ? '0' : '1');
  setAttr(c.mouth, 'opacity', P.mouth ? '1' : '0');
  c.pupils.forEach(p => setAttr(p, 'rx', P.wide ? '1' : '.45'));
}

function update(t, dt) {
  if (still) return;
  const c = cat;
  // Balls roll, slow down, spin, and rewind slowly to the basket when left alone.
  for (const b of balls) {
    const fr = Math.exp(-1.6 * dt);
    b.X += b.vx * dt; b.Z += b.vz * dt;
    b.vx *= fr; b.vz *= fr;
    confine(b);
    const sp = Math.hypot(b.vx, b.vz);
    b.rot += (b.vx >= 0 ? 1 : -1) * sp * dt * 11;
    b.still = sp < 4 ? b.still + dt : 0;
    if (b.still > 25 && Math.hypot(b.X - BASKET.X, b.Z - BASKET.Z) > 20) {
      b.X += (BASKET.X - 6 * (b.i - 1) - b.X) * dt * 0.15;
      b.Z += (BASKET.Z - 8 - b.Z) * dt * 0.15;
    }
  }
  // The cat's state.
  const e = t - c.t0;
  // A slightly lowered body keeps the legs from looking long.
  const P = { dy: 1.4, tilt: 0, head: 0, sit: 0, walk: 0, swish: t * 1.6, shut: false, mouth: false, tuck: false, wide: false };
  const tgt = c.target;
  const face = X => { const s = screenOf(X, c.Z).x - screenOf(c.X, c.Z).x; if (Math.abs(s) > 2) c.dir = s > 0 ? 1 : -1; };
  switch (c.state) {
    case 'sit':
      P.sit = 1; P.tilt = -22; P.head = 14 + Math.sin(t * 0.8) * 8; P.tuck = false;
      if (e > c.dur) decide();
      break;
    case 'stalk': {
      face(tgt.X);
      P.dy = 4; P.tilt = 4 + Math.sin(e * 22) * (e > 0.6 ? 2.5 : 0); P.head = -6; P.wide = true; P.swish = t * 5;
      if (e > c.dur) go('pounce');
      break;
    }
    case 'pounce': {
      const q = clamp(e / c.dur, 0, 1);
      c.X = lerp(c.hop.X0, c.hop.X1, q); c.Z = lerp(c.hop.Z0, c.hop.Z1, q);
      P.dy = -Math.sin(q * Math.PI) * 14; P.tilt = q < 0.5 ? -14 : 10; P.wide = true;
      const sh = rot(9, -9, (P.tilt * Math.PI) / 180, -8, -8);
      P.paw = [sh[0] + 9, sh[1] + P.dy + 4];
      if (e > c.dur) {
        go(Math.random() < 0.25 ? 'tangle' : 'bat');
        if (cat.state === 'tangle') play('meow', screenOf(c.X, c.Z), { gain: 0.6 });
      }
      break;
    }
    case 'bat': {
      face(tgt.X);
      P.sit = 0.6; P.tilt = -18; P.head = 6; P.wide = true;
      const swipe = Math.sin(e * 14);
      const sh = rot(9, -9, (P.tilt * Math.PI) / 180, -8, -8);
      P.paw = [sh[0] + 7 + swipe * 3, -2 - Math.max(0, swipe) * 5];
      if (!c.batted && e > 0.3) {
        c.batted = true;
        const ang = Math.atan2(tgt.Z - c.Z, tgt.X - c.X) + rr(-0.8, 0.8);
        kick(tgt, Math.cos(ang) * rr(70, 150), Math.sin(ang) * rr(70, 150));
      }
      if (e > c.dur) { c.batted = false; go(Math.random() < 0.6 ? 'chase' : 'sit'); }
      break;
    }
    case 'chase': {
      if (!tgt) { go('sit'); break; }
      const dx = tgt.X - c.X, dz = tgt.Z - c.Z, d = Math.hypot(dx, dz);
      face(tgt.X);
      if (d > 14) {
        const sp = Math.min(70, d * 2);
        c.X += (dx / d) * sp * dt; c.Z += (dz / d) * sp * dt;
        P.walk = t * 14; P.dy = 1.4 - Math.abs(Math.sin(t * 14)) * 0.8;
      } else if (Math.hypot(tgt.vx, tgt.vz) < 20) go('stalk');
      if (e > c.dur) go('sit');
      break;
    }
    case 'groom':
      P.sit = 1; P.tilt = -22; P.head = 32 + Math.sin(e * 9) * 6; P.shut = true;
      { const sh = rot(9, -9, (P.tilt * Math.PI) / 180, -8, -8); P.paw = [sh[0] + 6, sh[1] + P.dy - 5]; }
      if (e > c.dur) go('sit');
      break;
    case 'nap':
      P.dy = 5; P.tuck = true; P.head = 18; P.shut = true; P.swish = t * 0.4;
      if (e > c.dur) go('sit');
      break;
    case 'tangle':
      P.dy = 2; P.roll = Math.sin(e * 10) * 25; P.wide = true; P.swish = t * 8;
      c.loop.setAttribute('opacity', e < c.dur - 0.4 ? '1' : '0');
      c.loop.setAttribute('d', `M-12 -16c6 6 18 6 24 0c-6 -5 -18 -5 -24 0M-4 -19c4 6 10 6 12 0`);
      c.loop.setAttribute('stroke', tgt?.color || '#c1272d');
      if (e > c.dur) { c.loop.setAttribute('opacity', '0'); go('sit'); }
      break;
    case 'meow':
      P.sit = 1; P.tilt = -22; P.head = 4; P.mouth = e < 0.7;
      if (e > c.dur) go('sit');
      break;
    case 'pet':
      P.sit = 1; P.tilt = -22; P.head = 8 + Math.sin(e * 3) * 6; P.shut = true; P.swish = t * 0.8;
      if (e > c.dur) go('sit');
      break;
  }
  // Blinks.
  c.blink -= dt;
  if (c.blink < 0) { P.shut = true; if (c.blink < -0.12) c.blink = rr(2.5, 5); }
  if (reducedMotion) P.swish = 0;
  // Keep the cat in the play area, and in sight.
  const dx = c.X - AREA.X, dz = c.Z - AREA.Z, d = Math.hypot(dx, dz);
  if (d > AREA.r - 6) { c.X = AREA.X + (dx / d) * (AREA.r - 6); c.Z = AREA.Z + (dz / d) * (AREA.r - 6); }
  const near = Math.hypot(c.X, c.Z);
  if (near < 262) { c.X *= 262 / near; c.Z *= 262 / near; }
  if (!nearView(560, 300)) return;
  drawCat(t, P);
  // Place everything on the floor, nearest last.
  const things = [...balls.map(b => ({ b, d: Math.hypot(b.X, b.Z) })), { c, d: Math.hypot(c.X, c.Z) }].sort((a, b) => b.d - a.d);
  const order = things.map(th => (th.b ? th.b.i : 'c')).join('');
  const reorder = order !== lastOrder;
  lastOrder = order;
  for (const th of things) {
    if (th.b) {
      const b = th.b, p = floorXZ(b.X, b.Z), x = wrapNear(p.x, 750);
      setAttr(b.node, 'transform', `translate(${f1(x)} ${f1(p.y)}) scale(${p.k.toFixed(4)})`);
      setAttr(b.spin, 'transform', `rotate(${(b.rot % 360).toFixed(1)} 0 -5)`);
      if (reorder) root.appendChild(b.node);
      // The strand back to the basket, lying loosely on the floor.
      const far = Math.hypot(b.X - BASKET.X, b.Z - BASKET.Z);
      if (far > 22) {
        const bp = BASKET.p;
        const mx = (x + bp.x) / 2 + Math.sin(b.i * 2 + b.X * 0.05) * 18, my = (p.y + bp.y - 12 * bp.k) / 2 + 10;
        setAttr(b.strand, 'd', `M${f1(bp.x)} ${f1(bp.y - 12 * bp.k)}Q${f1(mx)} ${f1(my)} ${f1(x)} ${f1(p.y - 3 * p.k)}`);
        setAttr(b.strand, 'opacity', '0.9');
        setAttr(b.strand, 'stroke-width', (0.5 * p.k).toFixed(2));
      } else setAttr(b.strand, 'opacity', '0');
    } else {
      const p = floorXZ(c.X, c.Z), x = wrapNear(p.x, 750);
      setAttr(c.node, 'transform', `translate(${f1(x)} ${f1(p.y)}) scale(${(p.k * 0.95).toFixed(4)})`);
      setAttr(c.flip, 'transform', `scale(${c.dir} 1)`);
      if (reorder) root.appendChild(c.node);
    }
  }
}
let lastOrder = '';

export const catApi = { get cat() { return cat; }, balls: () => balls, kick, go };
