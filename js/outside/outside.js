// Stepping outside and back in. Tap the front door: it swings open, the view
// moves into the doorway, and you are out in the yard, where the snowman,
// snowballs and sledding are. "Go inside" brings you back.

import { S, DOOR } from '../core/scene.js';
import { roomCam, yardCam } from '../core/camera.js';
import { tween, after } from '../core/loop.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { setBackAction, showBack, closeCloseup, toast } from '../core/ui.js';
import { wallPoint } from '../core/pano.js';
import { ICON } from '../core/icons.js';

const $ = id => document.getElementById(id);
let home = null, busy = false;
const actions = {};

// Other outdoor modules add what the yard buttons do.
export function yardAction(name, fn) { actions[name] = fn; }
// Does what a yard button does (the pond's ice goes skating too).
export const doYardAction = name => actions[name]?.();
// fn() as you leave the yard: what is going on out there stops.
const leaving = [];
export function onLeave(fn) { leaving.push(fn); }

export function init() {
  hit(S.doorPanel, { label: 'Front door: step outside', size: 60, tap: goOutside });
  // A picture on each of the yard's buttons. The label keeps its markup (narrow
  // screens drop some of the words), and the full words stay its spoken name.
  for (const [act, ic] of [['dress', ICON.snowman], ['decorate', ICON.house], ['throw', ICON.snowball], ['sled', ICON.sled], ['game', ICON.target], ['skate', ICON.skate]]) {
    const b = $('yardbar').querySelector(`[data-act="${act}"]`);
    if (!b) continue;
    b.classList.add('with-icon');
    b.setAttribute('aria-label', b.textContent);
    b.innerHTML = `<span class="ico" aria-hidden="true">${ic}</span><span class="lbl">${b.innerHTML}</span>`;
  }
  $('yardbar').addEventListener('click', e => {
    const b = e.target.closest('button[data-act]');
    if (b) actions[b.dataset.act]?.(b);
  });
  setBackAction(goInside, 'Go inside');
}

function swing(p) {
  // The door swings in on its right-hand hinges.
  const hinge = wallPoint(DOOR.wall, DOOR.u2, 100).x;
  S.doorPanel.setAttribute('transform', `translate(${hinge.toFixed(1)} 0) scale(${(1 - p * 0.82).toFixed(3)} 1) translate(${(-hinge).toFixed(1)} 0)`);
  S.doorPanel.setAttribute('opacity', (1 - p * 0.25).toFixed(2));
  S.doorOpen = p;
}

export function goOutside() {
  if (busy || S.mode !== 'room') return;
  busy = true;
  closeCloseup();
  home = { x: roomCam.x, y: roomCam.y, s: roomCam.s };
  play('door', { x: DOOR.cx, y: 500 });
  tween(0.6, swing, {
    done: () => {
      roomCam.loose = true;
      const box = DOOR.box;
      const target = roomCam.framing({ x: box.x + box.w * 0.15, y: box.y + box.h * 0.1, w: box.w * 0.7, h: box.h * 0.8 }, { x: 0, y: 0, w: innerWidth, h: innerHeight }, 0);
      // Keep the copy of the door nearest the camera.
      target.x += roomCam.cx - DOOR.cx > 3000 ? 6000 : roomCam.cx - DOOR.cx < -3000 ? -6000 : 0;
      roomCam.moveTo(target, 0.7);
      after(0.45, () => $('fade').classList.add('on'));
      after(0.85, () => {
        S.mode = 'outside';
        document.body.classList.add('outside');
        $('room').classList.add('away');
        roomCam.loose = false;
        Object.assign(roomCam, home);
        roomCam.clampToBounds();
        yardCam.fit(1010);
        $('yardbar').hidden = false;
        showBack(true);
        $('fade').classList.remove('on');
        play('swoosh', { gain: 0.4 });
        after(0.6, () => { busy = false; toast('Brrr! Dress the snowmen, decorate the house, throw snowballs, go sledding or skating.', 3.5); });
      });
    },
  });
}

export function goInside() {
  if (busy || S.mode !== 'outside') return;
  busy = true;
  for (const fn of leaving) fn();
  $('fade').classList.add('on');
  after(0.4, () => {
    S.mode = 'room';
    document.body.classList.remove('outside');
    $('room').classList.remove('away');
    $('yardbar').hidden = true;
    showBack(false);
    $('fade').classList.remove('on');
    play('door', { x: DOOR.cx, y: 500 });
    tween(0.6, p => swing(1 - p), { done: () => { S.doorPanel.removeAttribute('transform'); S.doorOpen = 0; busy = false; } });
  });
}

export const outsideApi = { goOutside, goInside, get busy() { return busy; } };
