// Cameras: which part of the room (or the yard) is on screen, at what scale.
// The room is scaled to fill the window's height; where the window is
// narrower than the room it pans sideways. A close-up zooms smoothly onto an
// object and leaves room for its tool panel.

import { clamp, lerp, ease } from './util.js';
import { onFrame, tween, reducedMotion } from './loop.js';
import { S, RW, RH } from './scene.js';
import { P, CORNERS } from './pano.js';

export const view = { w: innerWidth, h: innerHeight };

class Camera {
  constructor(bounds, maxZoom = 3, wrap = false) {
    this.b = bounds;
    this.wrap = wrap;              // x has no ends: turning all the way round
    this.maxZoom = maxZoom;
    this.x = 0; this.y = 0; this.s = 1;
    this.vx = 0; this.vy = 0;      // pan speed after a fling, logical units/s
    this.busy = null;              // a running move
    this.home = null;              // where a close-up returns to
    this.loose = false;            // during a close-up: no bounds
    // While a panel stands over a view that still moves (a close-up that
    // `roams`, ui.js): the px it and the top bar cover ({ top, right, bottom }),
    // the part to keep to ({ x0, x1 }) and the width that must fit (w).
    this.edges = null;
  }
  get minS() {
    const e = this.edges, h = this.b.y1 - this.b.y0;
    return e ? Math.min((view.h - e.top - e.bottom) / h, (view.w - e.right) / e.w) : view.h / h;
  }
  get maxS() { return this.maxZoom * (this.edges ? view.h / (this.b.y1 - this.b.y0) : this.minS); }
  get w() { return view.w / this.s; }
  get h() { return view.h / this.s; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }

  toLogical(sx, sy) { return { x: this.x + sx / this.s, y: this.y + sy / this.s }; }
  toScreen(x, y) { return { x: (x - this.x) * this.s, y: (y - this.y) * this.s }; }

  clampToBounds() {
    if (this.loose) return;
    this.s = clamp(this.s, this.minS, this.maxS);
    let { x0, x1, y0, y1 } = this.b;
    if (this.edges) {
      // Far enough past the ends for all of it to come clear of what covers the view.
      const e = this.edges;
      x0 = e.x0; x1 = e.x1 + e.right / this.s;
      y0 -= e.top / this.s; y1 += e.bottom / this.s;
    }
    if (this.wrap) {
      // Keep the centre between corner DA and the next time round.
      if (!this.busy) {
        const c = this.x + this.w / 2;
        if (c >= 5250) this.x -= P;
        else if (c < -750) this.x += P;
      }
    } else {
      this.x = this.w >= x1 - x0 ? (x0 + x1 - this.w) / 2 : clamp(this.x, x0, x1 - this.w);
    }
    this.y = this.h >= y1 - y0 ? (y0 + y1 - this.h) / 2 : clamp(this.y, y0, y1 - this.h);
  }

  // `target` ({ x, y, s }) moved to the nearest the bounds allow.
  within(target) {
    const probe = Object.assign(Object.create(Object.getPrototypeOf(this)), this, target, { loose: false, busy: null });
    probe.clampToBounds();
    return { x: probe.x, y: probe.y, s: probe.s };
  }

  fit(cx = this.cx) {
    this.s = this.minS;
    this.x = cx - this.w / 2;
    this.y = this.b.y0;
    this.clampToBounds();
  }

  panBy(dx, dy) {
    if (this.busy || this.loose) return;
    this.x -= dx / this.s;
    this.y -= dy / this.s;
    this.clampToBounds();
  }

  zoomAt(factor, sx, sy) {
    if (this.busy || this.loose) return;
    const before = this.toLogical(sx, sy);
    this.s *= factor;
    this.clampToBounds();
    this.x = before.x - sx / this.s;
    this.y = before.y - sy / this.s;
    this.clampToBounds();
  }

  fling(vx, vy) {
    if (reducedMotion) return;
    this.vx = vx; this.vy = vy;
  }

  update(dt) {
    if (this.busy || this.loose || (!this.vx && !this.vy)) return;
    this.x -= this.vx * dt;
    this.y -= this.vy * dt;
    const decay = Math.exp(-4.5 * dt);
    this.vx *= decay; this.vy *= decay;
    if (Math.hypot(this.vx, this.vy) < 8) this.vx = this.vy = 0;
    const px = this.x;
    this.clampToBounds();
    if (!this.wrap && this.x !== px) this.vx = 0;
  }

  // Turns to the next corner to the left (dir -1) or right (+1).
  turn(dir) {
    if (this.busy) return;
    const k = (this.cx - 750) / 1500;
    const n = dir > 0 ? Math.floor(k + 0.02) + 1 : Math.ceil(k - 0.02) - 1;
    const target = 750 + 1500 * n;
    this.moveTo({ x: target - this.w / 2, y: this.y, s: this.s }, 0.9, () => this.clampToBounds());
  }

  // Animates to x, y, s over `seconds`.
  moveTo(target, seconds = 0.7, done) {
    this.busy?.();
    this.vx = this.vy = 0;
    const from = { x: this.x, y: this.y, s: this.s };
    if (reducedMotion) seconds = Math.min(seconds, 0.25);
    // Interpolate the screen centre in logical units and the scale in log
    // space, so the zoom feels even rather than lurching at one end.
    const fc = { x: from.x + view.w / 2 / from.s, y: from.y + view.h / 2 / from.s };
    const tc = { x: target.x + view.w / 2 / target.s, y: target.y + view.h / 2 / target.s };
    this.busy = tween(seconds, p => {
      this.s = Math.exp(lerp(Math.log(from.s), Math.log(target.s), p));
      this.x = lerp(fc.x, tc.x, p) - view.w / 2 / this.s;
      this.y = lerp(fc.y, tc.y, p) - view.h / 2 / this.s;
    }, {
      ease: ease.inOut,
      every: 'frame',
      done: () => {
        this.busy = null;
        done?.();
      },
    });
  }

  // The camera that shows `rect` (logical) as large as fits in `free`
  // (screen px), with `pad` as a fraction to spare round it.
  framing(rect, free, pad = 0.08) {
    const s = Math.min(free.w / (rect.w * (1 + pad * 2)), free.h / (rect.h * (1 + pad * 2)));
    return {
      s,
      x: rect.x + rect.w / 2 - (free.x + free.w / 2) / s,
      y: rect.y + rect.h / 2 - (free.y + free.h / 2) / s,
    };
  }
}

export const roomCam = new Camera({ x0: 0, x1: RW, y0: 0, y1: RH }, 3, true);
// The yard outside: from the barn and the woodshed past the cabin, across
// to the skating pond past the sledding hill.
export const yardCam = new Camera({ x0: -2300, x1: 2950, y0: 150, y1: 720 }, 2.5);

export const activeCam = () => (S.mode === 'outside' ? yardCam : roomCam);

// Is panorama x (room) on or near the screen? Toys skip drawing when not.
export function nearView(x, margin = 300) {
  if (S.mode !== 'room' || S.scene) return false;
  const d = ((x - roomCam.cx) % P + P * 1.5) % P - P / 2;
  return Math.abs(d) < roomCam.w / 2 + margin;
}

// The part of the screen not covered by the top bar or an open tool panel.
export function freeArea() {
  const area = { x: 0, y: 0, w: view.w, h: view.h };
  const bar = document.getElementById('topbar');
  if (bar) {
    const top = bar.getBoundingClientRect().bottom;
    area.y = top; area.h -= top;
  }
  const panel = document.getElementById('panel');
  if (panel && !panel.hidden) {
    const box = panel.getBoundingClientRect();
    if (box.left > view.w * 0.45 && box.top < view.h * 0.5) area.w = box.left; // panel at the side
    else area.h = box.top - area.y;                                            // panel at the bottom
  }
  return area;
}

// --- the world outside the windows -------------------------------------------
// Turning on the spot has no parallax, so in the room the outdoor world is
// seen with the room's own camera; outside, the yard camera shows it.
export function worldView() {
  const c = S.mode === 'outside' ? yardCam : roomCam;
  return { x: c.x, y: c.y, s: c.s };
}

const listeners = [];
export function onResize(fn) { listeners.push(fn); }

function resize() {
  const oldCx = roomCam.cx, oldYard = yardCam.cx;
  view.w = innerWidth;
  view.h = innerHeight;
  for (const cam of [roomCam, yardCam]) {
    if (cam.loose) continue;
    cam.fit(cam === roomCam ? oldCx : oldYard);
  }
  listeners.forEach(fn => fn());
}

export function initCameras() {
  view.w = innerWidth; view.h = innerHeight;
  roomCam.fit(CORNERS[0]);
  yardCam.fit(1100);
  addEventListener('resize', resize);
  onFrame((t, dt) => {
    roomCam.update(dt);
    yardCam.update(dt);
  }, 5, { every: 'frame' });
}
