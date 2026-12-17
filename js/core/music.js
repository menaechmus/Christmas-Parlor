// Songs for the music box (each note a little steel tine, one octave up,
// with a bell's ring) and the piano (true pitch, struck strings). A song is
// scheduled all at once on the audio clock; its progress in beats is kept on
// the room clock so dancers, keys and sheet music can follow it.

import { audio, synth } from './sound.js';
import { time } from './loop.js';
import { CAROLS, parse } from './carols.js';

export const music = { playing: false, song: null, start: 0, beats: 0, index: 0, at: null };
let out = null;

export function playSong(index, place, { voice = 'box' } = {}) {
  stopSong();
  const song = CAROLS[index % CAROLS.length];
  const notes = parse(song);
  const beats = notes.reduce((m, n) => Math.max(m, n.at + n.len), 0);
  Object.assign(music, { playing: true, song, index: index % CAROLS.length, start: time.t, beats, notes, at: place, voice, from: voice });
  const a = audio();
  if (!a) return song;
  const { ctx } = a;
  out = ctx.createGain();
  out.gain.value = 1;
  let node = out;
  if (place && ctx.createStereoPanner) {
    const { pan, level } = synth.placeOf(place.x, place.y);
    out.gain.value = level;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    out.connect(p);
    node = p;
  }
  node.connect(a.out);
  const t0 = ctx.currentTime + 0.05;
  for (const n of notes) {
    const at = t0 + n.at * song.beat;
    if (voice === 'piano') {
      synth.piano(ctx, out, at, n.f, { length: Math.max(0.7, n.len * song.beat * 2.4), gain: 0.085 });
    } else {
      synth.bell(ctx, out, at, n.f * 2, { length: 1.4, gain: 0.06, bright: 1.3 });
      synth.tone(ctx, out, at, { length: 0.05, pitch: n.f * 8, gain: 0.012 });
    }
  }
  music.node = node;
  return song;
}

export function stopSong() {
  music.playing = false;
  if (out) {
    const a = audio();
    try {
      if (a) out.gain.setTargetAtTime(0, a.ctx.currentTime, 0.05);
      const dead = music.node;
      setTimeout(() => { try { dead?.disconnect(); } catch {} }, 400);
    } catch {}
    out = null;
  }
}

// Where the song is, in beats (or -1 when nothing plays). Ends the song when done.
export function songBeat() {
  if (!music.playing) return -1;
  const b = (time.t - music.start) / music.song.beat;
  if (b > music.beats + 1) { music.playing = false; return -1; }
  return b;
}
