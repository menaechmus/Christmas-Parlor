// Sound effects, made on the spot with the Web Audio API so the site ships no
// audio files. As in the other games, every effect is built from a few
// ingredients: a burst of filtered noise, a short tone, and here a bell (a
// tone with inharmonic partials). Sounds made by things in the room are
// panned to where they are and quieter when they are off screen.

import { clamp } from './util.js';
import { S } from './scene.js';
import { roomCam, yardCam } from './camera.js';

let ctx = null;
let master = null;
let muted = false;
let waking = false;

// How many times each effect has played (the driver's sound scene reads it).
export const played = {};

const noiseByContext = new WeakMap();
function noiseFor(c) {
  let buffer = noiseByContext.get(c);
  if (!buffer) {
    buffer = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noiseByContext.set(c, buffer);
  }
  return buffer;
}

// Fades a gain node in fast and out by `at + length`.
function shape(level, at, length, gain, attack = 0.004) {
  level.gain.setValueAtTime(0.0001, at);
  level.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), at + Math.min(attack, length / 3));
  level.gain.exponentialRampToValueAtTime(0.0001, at + length);
}

// A burst of filtered noise. `sweep` slides the filter over the burst.
function burst(c, out, at, { length, pitch, sweep = 1, gain, q = 1, type = 'bandpass', attack }) {
  const source = c.createBufferSource();
  source.buffer = noiseFor(c);
  const filter = c.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(pitch, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, pitch * sweep), at + length);
  const level = c.createGain();
  shape(level, at, length, gain, attack);
  source.connect(filter).connect(level).connect(out);
  source.start(at, Math.random() * 1.5, length + 0.02);
}

// A tone. `glide` slides the pitch; `vibrato` wobbles it (Hz, depth fraction).
function tone(c, out, at, { length, pitch, glide = 1, gain, wave = 'sine', attack, vibrato }) {
  const osc = c.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(pitch, at);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, pitch * glide), at + length);
  if (vibrato) {
    const lfo = c.createOscillator();
    const depth = c.createGain();
    lfo.frequency.value = vibrato[0];
    depth.gain.value = pitch * vibrato[1];
    lfo.connect(depth).connect(osc.frequency);
    lfo.start(at); lfo.stop(at + length + 0.02);
  }
  const level = c.createGain();
  shape(level, at, length, gain, attack);
  osc.connect(level).connect(out);
  osc.start(at);
  osc.stop(at + length + 0.02);
}

// A struck bell: a few inharmonic partials, the high ones dying first.
export function bell(c, out, at, pitch, { length = 2.5, gain = 0.12, bright = 1 } = {}) {
  const partials = [[1, 1, 1], [2.0, 0.5, 0.6], [2.76, 0.35 * bright, 0.4], [5.4, 0.18 * bright, 0.2], [0.5, 0.25, 1.2]];
  for (const [ratio, amp, decay] of partials) {
    tone(c, out, at, { length: length * decay, pitch: pitch * ratio, gain: gain * amp, attack: 0.002 });
  }
}

// A piano string struck by a felt hammer: a warm fundamental with harmonics
// that die away, the high ones first, and a soft knock as the hammer lands.
export function piano(c, out, at, pitch, { length = 1.6, gain = 0.1 } = {}) {
  const partials = [[1, 1, 1, 'triangle'], [2, 0.36, 0.62, 'sine'], [3, 0.16, 0.42, 'sine'], [4, 0.08, 0.3, 'sine'], [5, 0.035, 0.22, 'sine']];
  for (const [r, amp, decay, wave] of partials) {
    tone(c, out, at, { length: length * decay, pitch: pitch * r * (1 + (r - 1) * 0.0007), gain: gain * amp, attack: 0.003, wave });
  }
  burst(c, out, at, { length: 0.05, pitch: Math.min(2400, pitch * 3), gain: gain * 0.18, q: 0.8, type: 'lowpass' });
}

// A slurp: air drawn through tea at the lips. Noise through a narrow band
// that climbs and wobbles, chopped into wet bubbles, with little bubbles
// popping as it goes; `dregs` ends it rattling at the bottom of the cup.
function slurp(c, out, at, { length = 0.6, f0 = 480, f1 = 1700, gain = 0.1, blips = 3, dregs = false } = {}) {
  const N = 72;
  const freqs = new Float32Array(N), amps = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    freqs[i] = f0 * (f1 / f0) ** t * (1 + 0.2 * Math.sin(i * 1.9) + 0.12 * (Math.random() - 0.5));
    const swell = Math.min(1, t / 0.1) * Math.min(1, (1 - t) / 0.18);
    const bubbling = 0.35 + 0.65 * Math.abs(Math.sin(i * 2.6 + Math.random() * 0.8));
    amps[i] = Math.max(0.0001, gain * swell * bubbling);
  }
  const src = c.createBufferSource();
  src.buffer = noiseFor(c);
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 7;
  band.frequency.setValueCurveAtTime(freqs, at, length);
  const level = c.createGain();
  level.gain.value = 0;
  level.gain.setValueCurveAtTime(amps, at, length);
  src.connect(band).connect(level).connect(out);
  src.start(at, Math.random() * 1.5, length + 0.05);
  for (let i = 0; i < blips; i++) {
    const bt = at + length * (0.12 + 0.78 * Math.random());
    tone(c, out, bt, { length: 0.045, pitch: 260 + Math.random() * 300, glide: 2.4, gain: gain * 0.3, attack: 0.003 });
  }
  if (dregs) {
    for (let k = 0; k < 5; k++) {
      burst(c, out, at + length - 0.3 + k * 0.055, { length: 0.05, pitch: 1150 + k * 110 + Math.random() * 80, gain: gain * (0.7 - k * 0.1), q: 9, attack: 0.002 });
    }
  }
}

// A small crowd outdoors: people calling "yay!" (each a voice through the two
// resonances of an open mouth, rising and then falling off), a roar of breath
// under them, a patter of mittened clapping and a whistle or two.
function cheer(c, out, at, level) {
  for (let i = 0; i < 11; i++) {
    const t = at + Math.random() * 0.35, length = 1.3 + Math.random() * 0.9, f = (i % 3 ? 210 : 130) * (0.85 + Math.random() * 0.75);
    const osc = c.createOscillator(), env = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.linearRampToValueAtTime(f * 1.5, t + length * 0.3);
    osc.frequency.linearRampToValueAtTime(f * 1.05, t + length);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(level * (0.5 + Math.random() * 0.5), t + 0.12);
    env.gain.setValueAtTime(level * 0.6, t + length * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, t + length);
    for (const [from, to, amp] of [[480, 740, 1], [2100, 1500, 0.4]]) {        // "yeah": the mouth opening
      const mouth = c.createBiquadFilter(), part = c.createGain();
      mouth.type = 'bandpass';
      mouth.Q.value = 5;
      mouth.frequency.setValueAtTime(from, t);
      mouth.frequency.linearRampToValueAtTime(to, t + length * 0.35);
      part.gain.value = amp;
      osc.connect(mouth).connect(part).connect(env);
    }
    env.connect(out);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }
  burst(c, out, at, { length: 2.4, pitch: 900, sweep: 0.8, gain: level * 0.5, q: 0.5, attack: 0.4 });
  for (let i = 0; i < 46; i++) burst(c, out, at + 0.3 + Math.random() * 2.3, { length: 0.03, pitch: 900 + Math.random() * 700, gain: level * (0.25 + Math.random() * 0.35), q: 1.4, attack: 0.002 });
  for (const t of [0.5, 1.15]) {
    tone(c, out, at + t, { length: 0.26, pitch: 1500, glide: 1.7, gain: level * 0.22, attack: 0.03 });
    tone(c, out, at + t + 0.26, { length: 0.34, pitch: 2500, glide: 0.62, gain: level * 0.22, attack: 0.02 });
  }
}

// --- the one recorded sound: sleigh bells ----------------------------------------
// "Bells of Santa Claus #2" by Joseph Sardin (BigSoundBank.com, CC0), six
// seconds cut from its steady trot (dev/mp3cut.py). It plays a little slower
// than it was recorded, which lowers the pitch and eases the ring; each use
// takes a window from a different place, faded in and out.
export const BELLS = { url: 'audio/sleighbells.mp3', rate: 0.86, window: 2.4, long: 3.8, gain: 0.8, buffer: null, loading: null, failed: false, plays: 0 };

function loadBells() {
  if (BELLS.buffer || BELLS.loading || !ctx) return;
  BELLS.loading = fetch(BELLS.url)
    .then(r => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
    .then(ab => new Promise((resolve, reject) => ctx.decodeAudioData(ab, resolve, reject)))
    .then(buffer => { BELLS.buffer = buffer; })
    .catch(() => { BELLS.failed = true; });   // the synthesized bells stand in
}

function bellsFrom(c, out, at, { length, gain = BELLS.gain, swell = false }) {
  const buf = BELLS.buffer;
  const used = length * BELLS.rate;                     // seconds of the recording heard
  const offset = 0.12 + Math.random() * Math.max(0, buf.duration - used - 0.2);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = BELLS.rate;
  const level = c.createGain();
  level.gain.setValueAtTime(0.0001, at);
  if (swell) {
    level.gain.linearRampToValueAtTime(gain, at + length * 0.4);
    level.gain.setValueAtTime(gain, at + length * 0.6);
  } else {
    const fade = Math.min(0.35, length / 4);
    level.gain.linearRampToValueAtTime(gain, at + fade);
    level.gain.setValueAtTime(gain, at + length - fade);
  }
  level.gain.linearRampToValueAtTime(0.0001, at + length);
  src.connect(level).connect(out);
  src.start(at, offset, used + 0.05);
  BELLS.plays++;
}

// The skate blade's push (skate.js sets how loud each one is): its length (s), pitch (Hz) and level.
const BLADE = { length: 0.2, pitch: 4200, gain: 0.05 };

// The kitchen at the Christmas table (feast.js): how loud each one is, and the oven timer's note (Hz).
// How loud each of the decorating sounds is.
export const DECOR = { plug: 0.11, inflate: 0.05, cheer: 0.09, shutter: 0.12 };
const KITCHEN = { stir: 0.09, knock: 0.05, sizzle: 0.035, spit: 0.05, ding: 0.07, note: 2093 };

const EFFECTS = {
  // The fire: one crackle, a log settling, a flare when wood goes on.
  crackle(c, o, at) {
    burst(c, o, at, { length: 0.02 + Math.random() * 0.03, pitch: 1800 + Math.random() * 3000, gain: 0.08 + Math.random() * 0.1, q: 2 });
    if (Math.random() < 0.3) burst(c, o, at + 0.03, { length: 0.012, pitch: 4000, gain: 0.06, q: 3 });
  },
  flare(c, o, at) {
    burst(c, o, at, { length: 0.9, pitch: 300, sweep: 4, gain: 0.25, type: 'lowpass', attack: 0.15 });
    for (let i = 0; i < 6; i++) EFFECTS.crackle(c, o, at + 0.1 + Math.random() * 0.7);
  },
  thunk(c, o, at) {
    tone(c, o, at, { length: 0.18, pitch: 120, glide: 0.6, gain: 0.3 });
    burst(c, o, at, { length: 0.08, pitch: 600, sweep: 0.5, gain: 0.2 });
  },
  poke(c, o, at) {
    burst(c, o, at, { length: 0.25, pitch: 900, sweep: 0.6, gain: 0.12 });
    for (let i = 0; i < 4; i++) EFFECTS.crackle(c, o, at + 0.05 + Math.random() * 0.3);
  },

  // Clocks.
  tick(c, o, at) {
    burst(c, o, at, { length: 0.018, pitch: 3200, gain: 0.07, q: 6 });
    tone(c, o, at, { length: 0.03, pitch: 1900, gain: 0.02 });
  },
  tock(c, o, at) {
    burst(c, o, at, { length: 0.022, pitch: 2300, gain: 0.07, q: 6 });
    tone(c, o, at, { length: 0.035, pitch: 1400, gain: 0.02 });
  },
  cuckoo(c, o, at) {
    // Two pipes a minor third apart, breathy.
    for (const [dt, pitch] of [[0, 698], [0.32, 587]]) {
      tone(c, o, at + dt, { length: 0.26, pitch, gain: 0.16, attack: 0.03 });
      tone(c, o, at + dt, { length: 0.26, pitch: pitch * 2, gain: 0.03, attack: 0.03 });
      burst(c, o, at + dt, { length: 0.22, pitch: pitch * 2, gain: 0.03, q: 4, attack: 0.03 });
    }
  },
  wind(c, o, at) {
    for (let i = 0; i < 5; i++) burst(c, o, at + i * 0.07, { length: 0.03, pitch: 2600, gain: 0.06, q: 5 });
  },

  // The train.
  chuff(c, o, at) {
    burst(c, o, at, { length: 0.16, pitch: 500, sweep: 0.5, gain: 0.07, type: 'lowpass' });
  },
  whistle(c, o, at) {
    const length = 0.9;
    for (const pitch of [587, 740, 880]) tone(c, o, at, { length, pitch, gain: 0.05, attack: 0.08, vibrato: [5, 0.006] });
    burst(c, o, at, { length, pitch: 1500, gain: 0.05, q: 2, attack: 0.08 });
  },

  // Tea.
  kettle(c, o, at) {
    tone(c, o, at, { length: 1.6, pitch: 1700, glide: 1.25, gain: 0.05, attack: 0.5, vibrato: [7, 0.01] });
    burst(c, o, at, { length: 1.6, pitch: 2500, gain: 0.04, q: 3, attack: 0.5 });
  },
  pour(c, o, at) {
    burst(c, o, at, { length: 1.4, pitch: 900, sweep: 1.8, gain: 0.12, q: 1.5, attack: 0.1 });
    burst(c, o, at, { length: 1.4, pitch: 2500, sweep: 1.3, gain: 0.04, q: 4, attack: 0.1 });
  },
  // A sip from a teacup is a little slurp; the last one, emptying it, a long
  // slurp that rattles at the bottom.
  sip(c, o, at) {
    slurp(c, o, at, { length: 0.55, f0: 500, f1: 1600, gain: 0.22, blips: 3 });
  },
  slurp(c, o, at) {
    slurp(c, o, at, { length: 0.95, f0: 420, f1: 2300, gain: 0.26, blips: 6, dregs: true });
  },
  clink(c, o, at) {
    bell(c, o, at, 2400, { length: 0.5, gain: 0.04 });
  },

  // Presents and things in them.
  rattle(c, o, at) {
    for (let i = 0; i < 6; i++) burst(c, o, at + i * 0.06 + Math.random() * 0.02, { length: 0.03, pitch: 1500 + Math.random() * 1500, gain: 0.1, q: 3 });
  },
  rip(c, o, at) {
    for (let i = 0; i < 9; i++) burst(c, o, at + i * 0.035, { length: 0.05, pitch: 2500 + Math.random() * 2500, gain: 0.08, q: 0.8, type: 'highpass' });
  },
  pop(c, o, at) {
    tone(c, o, at, { length: 0.12, pitch: 900, glide: 0.4, gain: 0.15 });
    burst(c, o, at, { length: 0.05, pitch: 2000, gain: 0.1 });
  },
  boing(c, o, at) {
    tone(c, o, at, { length: 0.6, pitch: 180, glide: 2.2, gain: 0.14, wave: 'triangle', vibrato: [14, 0.08] });
  },
  yip(c, o, at) {
    tone(c, o, at, { length: 0.11, pitch: 900, glide: 0.65, gain: 0.12, wave: 'triangle' });
    tone(c, o, at + 0.16, { length: 0.11, pitch: 950, glide: 0.6, gain: 0.1, wave: 'triangle' });
  },
  sparkle(c, o, at) {
    for (let i = 0; i < 6; i++) bell(c, o, at + i * 0.07, 2000 + Math.random() * 2500, { length: 0.4, gain: 0.025 });
  },
  jingle(c, o, at) {
    for (let i = 0; i < 8; i++) {
      const t = at + i * 0.05 + Math.random() * 0.03;
      bell(c, o, t, 3000 + Math.random() * 1500, { length: 0.25, gain: 0.03 });
      burst(c, o, t, { length: 0.04, pitch: 7000, gain: 0.03, q: 2 });
    }
  },
  tada(c, o, at) {
    [523, 659, 784, 1047].forEach((p, i) => bell(c, o, at + i * 0.08, p, { length: 0.9, gain: 0.05 }));
  },

  // Food.
  crunch(c, o, at) {
    for (let i = 0; i < 4; i++) burst(c, o, at + i * 0.03 + Math.random() * 0.02, { length: 0.05, pitch: 1200 + Math.random() * 1500, gain: 0.12, q: 0.9 });
  },
  slice(c, o, at) {
    burst(c, o, at, { length: 0.25, pitch: 3000, sweep: 0.7, gain: 0.05, q: 2 });
  },
  wobble(c, o, at) {
    tone(c, o, at, { length: 0.5, pitch: 140, gain: 0.12, vibrato: [9, 0.12] });
  },
  // A wooden spoon going round a bowl: soft scrapes, and a tap on the side now and then.
  stir(c, o, at) {
    for (let i = 0; i < 6; i++) {
      const t = at + i * 0.21 + Math.random() * 0.02;
      burst(c, o, t, { length: 0.19, pitch: 620 + (i % 2) * 260, sweep: i % 2 ? 0.75 : 1.35, gain: KITCHEN.stir * (0.75 + Math.random() * 0.25), q: 1.3, attack: 0.07 });
      if (i % 2) tone(c, o, t + 0.1, { length: 0.05, pitch: 410 + Math.random() * 60, glide: 0.8, gain: KITCHEN.knock, wave: 'triangle' });
    }
  },
  // Something in a hot pan: a hiss that settles, with little spits of fat.
  sizzle(c, o, at) {
    burst(c, o, at, { length: 1.5, pitch: 5200, sweep: 0.8, gain: KITCHEN.sizzle, q: 0.6, type: 'highpass', attack: 0.05 });
    for (let i = 0; i < 9; i++) burst(c, o, at + 0.05 + Math.random() * 1.2, { length: 0.02 + Math.random() * 0.02, pitch: 2600 + Math.random() * 3200, gain: KITCHEN.spit, q: 2.5 });
  },
  // The oven timer.
  ding(c, o, at) {
    bell(c, o, at, KITCHEN.note, { length: 1.1, gain: KITCHEN.ding });
  },
  whoomp(c, o, at) {
    burst(c, o, at, { length: 0.6, pitch: 200, sweep: 5, gain: 0.2, type: 'lowpass', attack: 0.05 });
  },

  // Gingerbread folk, critters.
  giggle(c, o, at) {
    for (let i = 0; i < 4; i++) tone(c, o, at + i * 0.08, { length: 0.07, pitch: 1300 + i * 90 + Math.random() * 60, glide: 1.15, gain: 0.05, wave: 'triangle' });
  },
  knock(c, o, at) {
    for (const dt of [0, 0.16]) {
      tone(c, o, at + dt, { length: 0.08, pitch: 220, glide: 0.7, gain: 0.18 });
      burst(c, o, at + dt, { length: 0.04, pitch: 900, gain: 0.12 });
    }
  },
  cardinal(c, o, at) {
    for (let i = 0; i < 3; i++) tone(c, o, at + i * 0.22, { length: 0.16, pitch: 4200, glide: 0.5, gain: 0.05 });
  },
  jay(c, o, at) {
    for (let i = 0; i < 2; i++) {
      tone(c, o, at + i * 0.26, { length: 0.18, pitch: 2200, glide: 0.75, gain: 0.04, wave: 'sawtooth' });
      burst(c, o, at + i * 0.26, { length: 0.18, pitch: 2600, gain: 0.04, q: 3 });
    }
  },
  chatter(c, o, at) {
    for (let i = 0; i < 10; i++) burst(c, o, at + i * 0.045, { length: 0.02, pitch: 3000 + Math.random() * 800, gain: 0.06, q: 5 });
  },
  squeak(c, o, at) {
    tone(c, o, at, { length: 0.09, pitch: 3600, glide: 1.3, gain: 0.04 });
    tone(c, o, at + 0.13, { length: 0.07, pitch: 3800, glide: 1.2, gain: 0.03 });
  },
  glass(c, o, at) {
    tone(c, o, at, { length: 0.05, pitch: 2600, gain: 0.06 });
    burst(c, o, at, { length: 0.02, pitch: 4000, gain: 0.05, q: 4 });
  },

  // Outside.
  thud(c, o, at) {
    burst(c, o, at, { length: 0.14, pitch: 500, sweep: 0.5, gain: 0.22, type: 'lowpass' });
  },
  // A snowball into the creek: a plop, the splash, and drops falling back.
  splash(c, o, at) {
    tone(c, o, at, { length: 0.12, pitch: 210, glide: 2.4, gain: 0.12, attack: 0.004 });
    burst(c, o, at, { length: 0.45, pitch: 1500, sweep: 0.45, gain: 0.16, q: 0.7, attack: 0.012 });
    for (let i = 0; i < 6; i++) tone(c, o, at + 0.2 + i * 0.07 + Math.random() * 0.05, { length: 0.05, pitch: 700 + Math.random() * 900, glide: 1.7, gain: 0.028 });
  },
  // Snow sliding off a roof: a crack as it lets go, a soft rush that deepens, and a flump.
  slide(c, o, at) {
    burst(c, o, at, { length: 0.05, pitch: 1300, sweep: 0.6, gain: 0.12, q: 1 });
    burst(c, o, at + 0.05, { length: 1.7, pitch: 420, sweep: 2.2, gain: 0.15, q: 0.6, attack: 0.9 });
    burst(c, o, at + 0.2, { length: 1.5, pitch: 160, sweep: 0.7, gain: 0.16, type: 'lowpass', attack: 0.7 });
    burst(c, o, at + 1.85, { length: 0.5, pitch: 260, sweep: 0.35, gain: 0.3, type: 'lowpass', attack: 0.01 });
  },
  // Icicles snapping off: little cold bells, tumbling down.
  icicles(c, o, at) {
    burst(c, o, at, { length: 0.03, pitch: 3200, gain: 0.12, q: 1.5 });
    for (let i = 0; i < 7; i++) bell(c, o, at + 0.02 + i * 0.05 + Math.random() * 0.03, 3100 - i * 190 + Math.random() * 400, { length: 0.35, gain: 0.03, bright: 0.5 });
  },
  // Decorating the house: the switch thrown, a blower filling an inflatable, the crowd at the switch-on, a camera.
  plug(c, o, at) {
    burst(c, o, at, { length: 0.05, pitch: 1500, sweep: 0.5, gain: DECOR.plug, q: 1 });
    tone(c, o, at, { length: 0.16, pitch: 150, glide: 0.5, gain: DECOR.plug * 1.3, wave: 'triangle', attack: 0.003 });
    tone(c, o, at + 0.05, { length: 0.5, pitch: 120, gain: DECOR.plug * 0.25, wave: 'sawtooth', attack: 0.04 });
  },
  inflate(c, o, at) {
    burst(c, o, at, { length: 2.3, pitch: 520, sweep: 1.9, gain: DECOR.inflate, q: 0.8, attack: 0.5 });
    tone(c, o, at, { length: 2.2, pitch: 88, glide: 1.6, gain: DECOR.inflate * 0.55, wave: 'sawtooth', attack: 0.5, vibrato: [23, 0.02] });
  },
  cheer(c, o, at) { cheer(c, o, at, DECOR.cheer); },
  shutter(c, o, at) {
    burst(c, o, at, { length: 0.03, pitch: 3400, sweep: 0.6, gain: DECOR.shutter, q: 1.2, attack: 0.001 });
    burst(c, o, at + 0.09, { length: 0.05, pitch: 2100, sweep: 0.5, gain: DECOR.shutter, q: 1, attack: 0.001 });
  },
  throw(c, o, at) {
    burst(c, o, at, { length: 0.2, pitch: 800, sweep: 2, gain: 0.05, q: 1.5 });
  },
  swoosh(c, o, at) {
    burst(c, o, at, { length: 1.6, pitch: 1400, sweep: 0.6, gain: 0.08, q: 0.8, attack: 0.2 });
  },
  door(c, o, at) {
    tone(c, o, at, { length: 0.5, pitch: 300, glide: 1.4, gain: 0.04, wave: 'sawtooth' });
    burst(c, o, at, { length: 0.5, pitch: 700, sweep: 1.5, gain: 0.05, q: 6 });
  },


  // Nutcrackers, pets, books, the globe.
  crack(c, o, at) {
    burst(c, o, at, { length: 0.04, pitch: 2200, gain: 0.25, q: 1.2 });
    burst(c, o, at + 0.01, { length: 0.08, pitch: 900, sweep: 0.5, gain: 0.15 });
    tone(c, o, at, { length: 0.05, pitch: 600, glide: 0.5, gain: 0.08, wave: 'triangle' });
  },
  snore(c, o, at) {
    burst(c, o, at, { length: 1.1, pitch: 180, sweep: 1.4, gain: 0.07, q: 4, attack: 0.4 });
    tone(c, o, at, { length: 1.1, pitch: 70, gain: 0.04, wave: 'sawtooth', attack: 0.4 });
  },
  yawn(c, o, at) {
    tone(c, o, at, { length: 0.9, pitch: 520, glide: 0.45, gain: 0.06, wave: 'triangle', attack: 0.15 });
    burst(c, o, at, { length: 0.9, pitch: 900, sweep: 0.5, gain: 0.04, q: 2, attack: 0.15 });
  },
  woof(c, o, at) {
    tone(c, o, at, { length: 0.14, pitch: 260, glide: 0.6, gain: 0.12, wave: 'sawtooth' });
    burst(c, o, at, { length: 0.12, pitch: 600, sweep: 0.6, gain: 0.08, q: 1.5 });
  },
  sigh(c, o, at) {
    burst(c, o, at, { length: 0.8, pitch: 700, sweep: 0.5, gain: 0.05, q: 1, attack: 0.2 });
  },
  thump(c, o, at) {
    for (const dt of [0, 0.22, 0.44]) tone(c, o, at + dt, { length: 0.1, pitch: 90, glide: 0.7, gain: 0.12 });
  },
  meow(c, o, at) {
    tone(c, o, at, { length: 0.5, pitch: 620, glide: 1.25, gain: 0.07, wave: 'triangle', attack: 0.04 });
    tone(c, o, at + 0.18, { length: 0.35, pitch: 780, glide: 0.62, gain: 0.06, wave: 'triangle' });
    burst(c, o, at, { length: 0.5, pitch: 1600, gain: 0.02, q: 6 });
  },
  purr(c, o, at) {
    for (let i = 0; i < 18; i++) burst(c, o, at + i * 0.055, { length: 0.045, pitch: 120, gain: 0.08, q: 1, type: 'lowpass' });
  },
  page(c, o, at) {
    burst(c, o, at, { length: 0.25, pitch: 3000, sweep: 0.6, gain: 0.06, q: 0.7, attack: 0.03 });
    burst(c, o, at + 0.08, { length: 0.12, pitch: 5000, gain: 0.03, q: 0.8 });
  },
  spin(c, o, at) {
    for (let i = 0; i < 8; i++) burst(c, o, at + i * 0.06, { length: 0.05, pitch: 800 + i * 60, gain: 0.04, q: 3 });
  },
  squeaky(c, o, at) {
    // A squeeze toy: up, then down.
    tone(c, o, at, { length: 0.16, pitch: 900, glide: 1.6, gain: 0.07, wave: 'triangle' });
    tone(c, o, at + 0.17, { length: 0.2, pitch: 1300, glide: 0.6, gain: 0.06, wave: 'triangle' });
  },
  sleigh(c, o, at) {
    if (BELLS.buffer) return bellsFrom(c, o, at, { length: BELLS.window });
    for (let i = 0; i < 14; i++) {
      const t = at + i * 0.11 + (i % 2) * 0.03;
      bell(c, o, t, 2600 + (i % 3) * 300, { length: 0.3, gain: 0.025 });
    }
  },
  // A skate blade biting the ice on landing: a quick bright scrape.
  skate(c, o, at) {
    burst(c, o, at, { length: 0.22, pitch: 5200, sweep: 0.55, gain: 0.05, q: 0.9, type: 'highpass' });
    burst(c, o, at + 0.05, { length: 0.14, pitch: 3800, sweep: 0.7, gain: 0.03, q: 1.4 });
  },
  // A blade pushing off on the ice: a short "shhk" of bright noise, sliding down.
  blade(c, o, at) {
    burst(c, o, at, { length: BLADE.length, pitch: BLADE.pitch, sweep: 0.6, gain: BLADE.gain, q: 0.8, type: 'highpass', attack: 0.03 });
    burst(c, o, at + 0.02, { length: BLADE.length * 0.8, pitch: BLADE.pitch * 0.62, sweep: 0.7, gain: BLADE.gain * 0.5, q: 1.6, attack: 0.03 });
  },
  // Santa's team going by in the distance: harness bells shaken in a
  // galloping rhythm, swelling and fading.
  flyby(c, o, at) {
    if (BELLS.buffer) return bellsFrom(c, o, at, { length: BELLS.long, gain: BELLS.gain * 1.1, swell: true });
    for (let i = 0; i < 24; i++) {
      const t = at + i * 0.125 + (i % 2 ? 0.045 : 0);
      const swell = Math.sin((i / 23) * Math.PI);
      bell(c, o, t, 2500 + ((i * 7) % 5) * 260, { length: 0.28, gain: 0.012 + 0.03 * swell });
      if (i % 2 === 0) burst(c, o, t, { length: 0.05, pitch: 7500, gain: 0.012 + 0.02 * swell, q: 2 });
    }
  },
  // The painting waking: a rising shimmer of little bells over a soft swell.
  magic(c, o, at) {
    [784, 988, 1175, 1568, 1976, 2349, 3136].forEach((p, i) => bell(c, o, at + i * 0.07, p, { length: 1.1, gain: 0.03 }));
    tone(c, o, at, { length: 1.2, pitch: 392, glide: 2, gain: 0.03, wave: 'sine', attack: 0.3 });
  },

  // The interface.
  click(c, o, at) {
    tone(c, o, at, { length: 0.04, pitch: 1500, gain: 0.04, wave: 'triangle' });
  },
  place(c, o, at) {
    bell(c, o, at, 1600 + Math.random() * 400, { length: 0.35, gain: 0.03 });
  },
};

export const SOUNDS = Object.keys(EFFECTS);

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 1;
}
export const isMuted = () => muted;
export const audio = () => (ctx && ctx.state === 'running' ? { ctx, out: master } : null);

// Browsers allow sound only after a tap or key press, so this runs on each.
export function unlockSound() {
  if (!window.AudioContext) return;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 1;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    master.connect(comp).connect(ctx.destination);
    loadBells();
  }
  if (ctx.state === 'running' || waking) return;
  waking = true;
  ctx.resume().catch(() => {}).then(() => { waking = false; });
}

// Pan and level for a sound made at room or world position x, y.
function placeOf(x, y) {
  if (x == null) return { pan: 0, level: 1 };
  const cam = S.mode === 'outside' ? yardCam : roomCam;
  const half = cam.w / 2;
  const dx = x - cam.cx;
  const pan = clamp(dx / (half * 1.4), -0.8, 0.8);
  const off = Math.max(0, Math.abs(dx) - half) + Math.max(0, Math.abs((y ?? cam.cy) - cam.cy) - cam.h / 2);
  return { pan, level: clamp(1 - off / 1400, 0.15, 1) };
}

// Plays an effect. place: { x, y } where it happens. opts: gain, an extra
// level; delay, seconds from now. The two can also be given as one object.
export function play(name, place = {}, opts = {}) {
  const { x, y, gain = 1, delay = 0 } = { ...place, ...opts };
  if (muted || !ctx || (ctx.state !== 'running' && !waking) || !EFFECTS[name]) return;
  played[name] = (played[name] || 0) + 1;
  try {
    const { pan, level } = placeOf(x, y);
    const out = ctx.createGain();
    out.gain.value = level * gain;
    let node = out;
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      out.connect(p);
      node = p;
    }
    node.connect(master);
    EFFECTS[name](ctx, out, ctx.currentTime + 0.01 + delay);
    // Let the chain go once the sound is over.
    setTimeout(() => { try { node.disconnect(); out.disconnect(); } catch {} }, (delay + 4) * 1000);
  } catch {
    // Sound is decoration: a browser that cannot make it must not stop the room.
  }
}

// A single bell note at a pitch (the clocks' chimes and strikes).
export function playBell(pitch, { x, y, gain = 1, delay = 0, length = 2.6, bright = 1 } = {}) {
  if (muted || !ctx || ctx.state !== 'running') return;
  played.bell = (played.bell || 0) + 1;
  try {
    const { pan, level } = placeOf(x, y);
    const out = ctx.createGain();
    out.gain.value = level * gain;
    let node = out;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); node = p; }
    node.connect(master);
    bell(ctx, out, ctx.currentTime + 0.01 + delay, pitch, { length, gain: 0.11, bright });
    setTimeout(() => { try { node.disconnect(); out.disconnect(); } catch {} }, (delay + length + 1) * 1000);
  } catch {}
}

// A note on the piano, at pitch (Hz), from the piano at x, y.
export function playNote(pitch, { x, y, gain = 1, length = 1.6 } = {}) {
  if (muted || !ctx || ctx.state !== 'running') return;
  played.piano = (played.piano || 0) + 1;
  try {
    const { pan, level } = placeOf(x, y);
    const out = ctx.createGain();
    out.gain.value = level * gain;
    let node = out;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; out.connect(p); node = p; }
    node.connect(master);
    piano(ctx, out, ctx.currentTime + 0.005, pitch, { length, gain: 0.1 });
    setTimeout(() => { try { node.disconnect(); out.disconnect(); } catch {} }, (length + 1) * 1000);
  } catch {}
}

// A steady sound that goes on until stopped: filtered noise looping, its
// level and pitch set as it runs (the sled's runners hissing on the snow).
// Returns { set(gain, freq), stop() }; it does nothing until sound is on,
// and mute silences it through the master level like everything else.
export const RUNNER = { pitch: 1900, q: 0.7, gain: 0.07 };
export function loop({ type = 'bandpass', pitch = RUNNER.pitch, q = RUNNER.q } = {}) {
  let src = null, filter = null, level = null;
  const start = () => {
    if (src || !ctx || ctx.state !== 'running') return false;
    try {
      src = ctx.createBufferSource();
      src.buffer = noiseFor(ctx);
      src.loop = true;
      filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.value = pitch;
      level = ctx.createGain();
      level.gain.value = 0;
      src.connect(filter).connect(level).connect(master);
      src.start();
      played.loop = (played.loop || 0) + 1;
    } catch { src = null; return false; }
    return true;
  };
  return {
    set(gain, freq) {
      if (!src && (gain <= 0.0005 || !start())) return;
      const t = ctx.currentTime;
      level.gain.setTargetAtTime(Math.max(0, gain), t, 0.06);
      if (freq) filter.frequency.setTargetAtTime(freq, t, 0.08);
    },
    stop() {
      if (!src) return;
      const s = src, l = level;
      src = filter = level = null;
      try { l.gain.setTargetAtTime(0, ctx.currentTime, 0.05); s.stop(ctx.currentTime + 0.3); } catch {}
      setTimeout(() => { try { l.disconnect(); } catch {} }, 600);
    },
    get on() { return !!src; },
  };
}

// For music.js and the clocks: the raw ingredients.
export const synth = { tone, burst, bell, piano, slurp, placeOf };
