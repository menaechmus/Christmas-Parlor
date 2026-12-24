// The two shows the decorations put on (from the tray's Show tab, decorate.js):
//   lightUp()   everything goes dark and sinks; 3, 2, 1, and the lights race
//               round the house, the path lights up, the inflatables fill, and
//               a crowd you can't see cheers.
//   dance(i)    the lights dance to a carol: each note lights bulbs of its own,
//               low notes down by the path and high ones up on the roof, over a
//               soft pulse on the beat. Never the whole house at once.
// While one runs, the tray is out of the way and a button stops it. It has the
// lights and the inflatables through yarddecor.js's `stage`.

import { clamp } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, time, reducedMotion } from '../core/loop.js';
import { play, playBell } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast, reframe, panelEl, relabel, fitPanel } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { playSong, stopSong, songBeat, music } from '../core/music.js';
import { level } from '../room/lights.js';
import { decor, items, strings, stage, plug, persist, blinkNow } from './yarddecor.js';
import { houseApi, onRoof } from './house.js';

let now = null;       // the show running: { kind, step(t), end() }
export const showing = () => !!now;

// --- the words on the screen: the count, and the button that stops it ---------------------------------
let call = null, pill = null;
function screen() {
  if (call) return;
  call = document.createElement('div');
  call.id = 'showcall';
  call.setAttribute('aria-live', 'assertive');
  pill = document.createElement('div');
  pill.id = 'showpill';
  pill.innerHTML = `<span class="ico" aria-hidden="true">${ICON.note}</span><span class="lbl"></span><button type="button" class="tool">Stop</button>`;
  pill.querySelector('button').addEventListener('click', () => { play('click'); stopShow(); });
  document.getElementById('ui').append(call, pill);
}
function say(words, big = true) {
  call.textContent = words;
  call.className = '';
  void call.offsetWidth;          // so that each word pops afresh
  call.className = words ? (big ? 'on count' : 'on') : '';
}

function begin(kind, words, icon, stopWord) {
  stopShow();
  screen();
  panelEl().hidden = true;
  document.body.classList.add('showtime');
  pill.querySelector('.ico').innerHTML = icon;
  relabel(pill, words);
  pill.querySelector('button').textContent = stopWord;
  pill.hidden = false;
  if (S.focus) reframe(0.8);
  const show = now = { kind, t0: time.t };
  show.stop = onFrame(t => {
    if (S.scene || S.mode !== 'outside') { stopShow(); return; }
    if (now === show) show.step?.(t - show.t0, t);
  }, 21);           // before yarddecor.js draws
  return show;
}

export function stopShow() {
  const show = now;
  if (!show) return;
  now = null;
  show.stop();
  stage.lights = stage.up = stage.glow = stage.beat = null;
  if (music.playing && music.from === 'yard') stopSong();
  document.body.classList.remove('showtime');
  pill.hidden = true;
  say('');
  if (S.focus?.id === 'decor') { panelEl().hidden = false; fitPanel(); reframe(0.6); }
}

// --- the big switch-on --------------------------------------------------------------------------------------
const DARK = 1, COUNT = 0.85;             // seconds before the count starts, and between its numbers
const RACE = 2.6, FILL = 1.6;             // how long the lights take round the house; when the inflatables start to fill
// The strings in the order the lights race: round the house from the foot of the steps, by their direction from its middle.
const inTurn = () => {
  const from = s => { const x = (s.x0 + s.x1) / 2 + 456, y = (s.y0 + s.y1) / 2 - 500; return (Math.atan2(-x, y) + 2 * Math.PI) % (2 * Math.PI); };
  return [...strings.values()].sort((a, b) => from(a) - from(b));
};

export function lightUp() {
  if (!strings.size && !items.length) { toast('Hang something first, then light it up!', 2.4); return; }
  const order = inTurn(), at = new Map(order.map((s, i) => [s, order.length > 1 ? i / (order.length - 1) * RACE : 0]));
  const puffs = items.filter(it => !it.piece).sort((a, b) => a.x - b.x), rows = items.filter(it => it.piece).sort((a, b) => a.x - b.x);
  const fills = new Map(puffs.map((it, i) => [it, FILL + i * Math.min(0.3, 2.6 / puffs.length)]));
  const glows = new Map(rows.map((it, i) => [it, 0.5 + i / rows.length * 1.8]));
  const go = DARK + 3 * COUNT, last = go + Math.max(RACE + 1.4, puffs.length ? Math.max(...fills.values()) + 2.4 : 0) + 1.4;
  const show = begin('lightUp', 'The big switch-on', ICON.star, 'Skip');
  play('plug', { x: houseApi.PC, y: 600 });
  let e = 0, said = 0, rung = 0, cheered = false;
  stage.lights = (s, b, t) => {
    const lit = e - go - at.get(s) - b.index * 0.035;
    if (!(lit > 0)) return 0;
    if (e - go > RACE + 1.2) return level(b, t, blinkNow(), s.scheme);
    if (reducedMotion) return 1;
    if (e - go > RACE + 0.5) return 1;
    return lit < 0.22 || ((b.index - t * 15) % 4 + 4) % 4 < 1.7 ? 1 : 0.35;     // racing
  };
  stage.up = it => e - go > fills.get(it);
  stage.glow = it => (it.piece ? (e - go > glows.get(it) ? 1 : 0) : e - go > fills.get(it) ? it.up : 0);
  const words = ['3', '2', '1'];
  show.step = secs => {
    e = secs;
    while (said < 3 && e >= DARK + said * COUNT) { say(words[said]); play('tock', { gain: 1.4 }); playBell(392, { gain: 0.5, length: 0.7 }); said++; }
    if (said === 3 && e >= go) {
      said++;
      say('Merry Christmas!', false);
      play('plug', { x: houseApi.PC, y: 600 });
      play('sparkle');
      if (!decor.on) { decor.on = true; persist(); }
    }
    // A bell for each string (or for every other one), climbing.
    const SCALE = [0, 2, 4, 7, 9], every2 = Math.max(1, Math.ceil(order.length / 14));
    while (rung < order.length && e - go >= at.get(order[rung])) {
      const s = order[rung], k = Math.floor(rung / every2);
      if (rung % every2 === 0) playBell(523.25 * 2 ** ((SCALE[k % 5] + 12 * Math.floor(k / 5)) / 12), { gain: 0.35, length: 1.1, x: (s.x0 + s.x1) / 2, y: 450 });
      emit('sparkle', (s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, 5, { space: 'world', spread: 70, jitter: (s.x1 - s.x0) * 0.4 });
      rung++;
    }
    if (!cheered && e - go > RACE) {
      cheered = true;
      play('cheer');
      play('jingle', { gain: 0.7 });
      for (const u of [0.15, 0.5, 0.85]) { const [x, y] = onRoof(u, 0.9); emit('confetti', x, y, 34, { space: 'world', spread: 260, vy: -170 }); }
    }
    if (e > go + RACE + 0.4 && call.textContent) say('');
    if (e > last) stopShow();
  };
}

// --- dancing to a carol ---------------------------------------------------------------------------------------
export function dance(index) {
  if (!strings.size && !items.length) { toast('Hang some lights first, and they’ll dance!', 2.4); return; }
  if (!decor.on) { plug(true); persist(); }
  const show = begin('dance', '', ICON.note, 'Stop');
  const song = playSong(index, { x: houseApi.PC, y: 450 }, { voice: 'box' });
  music.from = 'yard';
  relabel(pill, song.title);
  // Each string takes the low, the middle or the high notes: the lowest hung, the lowest notes. With only one or two up, its bulbs share them out.
  const byHeight = [...strings.values()].sort((a, b) => (b.y0 + b.y1) - (a.y0 + a.y1));
  const third = new Map(byHeight.map((s, i) => [s, Math.floor(i / byHeight.length * 3)]));
  const bandOf = (s, b) => (byHeight.length < 3 ? Math.floor(b.index / 4) : third.get(s));
  const pitches = [...new Set(music.notes.map(n => n.f))].sort((a, b) => a - b);
  const notes = music.notes.map((n, i) => ({ at: n.at, len: n.len, band: Math.min(2, Math.floor(pitches.indexOf(n.f) / pitches.length * 3)), turn: i % 3 })).sort((a, b) => a.at - b.at);
  let beat = 0, first = 0, floated = 0;
  const low = reducedMotion ? 0.55 : 0.17, high = reducedMotion ? 0.3 : 0.83, pulse = reducedMotion ? 0 : 0.16;
  // How brightly a third (`turn`) of a band shines: a note's own bulbs, dying away, or a ripple of its neighbours'.
  const shine = (band, turn) => {
    let v = 0;
    for (let i = first; i < notes.length && notes[i].at <= beat; i++) {
      const n = notes[i];
      if (n.band !== band) continue;
      const gone = beat - n.at, held = Math.max(0.7, n.len);
      const k = clamp(1 - (gone - held * 0.5) / (held * 0.9), 0, 1);
      v = Math.max(v, k * ((n.turn - turn + 3) % 3 === 0 ? 1 : 0.28));
    }
    return v;
  };
  let shines = [];
  stage.lights = (s, b) => {
    const soft = pulse * Math.max(0, 1 - (beat % 1) * 1.6);
    return clamp(low + soft + high * (shines[bandOf(s, b)]?.[b.index % 3] ?? 0), 0, 1);
  };
  stage.up = () => true;
  stage.glow = it => (it.piece ? 0.45 + 0.55 * (shines[0]?.[Math.round(it.x / 40) % 3 >>> 0] ?? 0) : it.up);
  show.step = () => {
    beat = songBeat();
    if (beat < 0 || music.from !== 'yard') { stopShow(); return; }
    while (first < notes.length && notes[first].at + Math.max(0.7, notes[first].len) * 1.5 < beat) first++;
    shines = [0, 1, 2].map(band => [0, 1, 2].map(turn => shine(band, turn)));
    stage.beat = reducedMotion ? null : beat;
    if (beat > floated) {
      floated += 2;
      const s = byHeight[Math.floor(Math.random() * byHeight.length)];
      if (s) emit('note', (s.x0 + s.x1) / 2, Math.min(s.y0, 400), 1, { space: 'world', spread: 40, vy: -40, jitter: (s.x1 - s.x0) * 0.4 });
    }
  };
}

export const showApi = { lightUp, dance, stopShow, get now() { return now; } };
