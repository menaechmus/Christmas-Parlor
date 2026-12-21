// At the piano: a scene of its own, opened from the parlor piano. You sit
// before the case, the music on its desk between two candle sconces and
// three octaves of keys (C4 to C7) under your hands.
//
// - Play: tap or slide along the keys (several fingers at once), or type:
//   A W S E D F T G Y H U J K O L P ; ' play C to F, from the octave Z and X
//   shift down and up (the letters are printed on the keys they play).
// - Songs: choose a carol and its music goes on the desk, page one, for you
//   to play from; turn its pages with the arrows, a swipe, or ← →. Or press
//   Play and the piano plays it itself, the keys going down, the notes and
//   words lighting up, the pages turning on their own.
// - ⓘ tells a little of the song's story.
// The keyboard is drawn whole on a wide screen; on a narrow one it shows a
// window of keys you can slide along (it follows the tune when one plays).

import { el, g, f1, clamp, makeRng } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, after, tween, reducedMotion } from '../core/loop.js';
import { playNote, play, setMuted } from '../core/sound.js';
import { music, playSong, stopSong, songBeat } from '../core/music.js';
import { CAROLS, freq } from '../core/carols.js';
import { store, save } from '../core/store.js';
import { closeCloseup, ICONS, syncButtons } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { sheetSvg, lightNote, lineHeight } from './sheet.js';

// --- tunables ------------------------------------------------------------------------------------------
const MIN_KEY = 34;         // the narrowest a white key may be (px) before the keyboard shows a window of keys
const MAX_KEY = 64;         // and the widest
const KEY_LEN = 3.7;        // a white key's length, in key widths (kept to 30% of the screen's height)
const TYPE_KEYS = ['a', 'w', 's', 'e', 'd', 'f', 't', 'g', 'y', 'h', 'u', 'j', 'k', 'o', 'l', 'p', ';', "'"];  // C up to F

const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const LOW = 4, SEMIS = 36;  // C4 to C7
const BLACK_SHIFT = { 'C#': -0.09, 'D#': 0.09, 'F#': -0.11, 'G#': 0, 'A#': 0.11 };   // black keys sit a little off the cracks
const keys = [];            // { name, semi, f, black, wi, node, parts, holds:Set }
const whites = [];
for (let semi = 0, wi = 0; semi <= SEMIS; semi++) {
  const n = NAMES[semi % 12], name = `${n}${LOW + Math.floor(semi / 12)}`, black = n.includes('#');
  const k = { name, semi, f: freq(name), black, wi: black ? wi : wi++, shift: BLACK_SHIFT[n] || 0, holds: new Set() };
  keys.push(k);
  if (!black) whites.push(k);
}
const WHITES = whites.length;   // 22

let root = null, els = {};
let isOpen = false, busy = false;
let shown = 0;                                   // the song on the desk
let page = 0, pages = 1, perPage = 3, zoom = 1, layoutW = 600, starts = [0], range = { first: 0, last: 0 };
const pageState = {};
let flipping = null;
let base = 4;                                     // the octave the typing keys start on
const geo = { W: 0, H: 0, wkw: 40, kh: 150, bw: 23, bh: 95, rail: 16, slip: 14, n: WHITES, start: 0, x0: 0, narrow: false };
const pointers = new Map();                       // pointerId -> key
const typed = new Map();                          // typed letter -> key
let songKey = null, lastIdx = -2, wasPlaying = false, hintOff = null;

export function init() {
  onFrame(update, 45, { every: 'frame' });
}

// --- building ----------------------------------------------------------------------------------------------
function build() {
  root = document.createElement('div');
  root.id = 'recital';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'At the piano');
  root.innerHTML = `
    <svg class="rc-case" aria-hidden="true"></svg>
    <div class="rc-top">
      <button type="button" class="round rc-close" aria-label="Back to the parlor" title="Back to the parlor">${ICONS.close}</button>
      <div class="rc-name"><b class="rc-title"></b><span class="rc-credit"></span></div>
      <button type="button" class="pill rc-songs" title="Choose a song"><span class="ico" aria-hidden="true">${ICON.note}</span><span class="lbl">Songs</span></button>
      <button type="button" class="round rc-info" aria-label="About this song" title="About this song">${INFO}</button>
      <button type="button" class="pill rc-play"></button>
      <button type="button" class="round rc-sound"></button>
    </div>
    <div class="rc-paper">
      <div class="rc-page">
        <header class="rc-head"><h3 class="rc-ptitle"></h3><p class="rc-pcredit"></p></header>
        <div class="rc-score" aria-live="off"></div>
      </div>
      <div class="rc-foot">
        <button type="button" class="rc-turn rc-prev" aria-label="Previous page" title="Previous page">${ICONS.left}</button>
        <span class="rc-pno"></span>
        <button type="button" class="rc-turn rc-next" aria-label="Next page" title="Next page">${ICONS.right}</button>
      </div>
    </div>
    <div class="rc-deck">
      <div class="rc-map" hidden>
        <button type="button" class="rc-slide rc-down" aria-label="Lower keys" title="Lower keys">${ICONS.left}</button>
        <svg class="rc-mini" aria-label="The whole keyboard: tap or drag to choose which keys show" role="slider" tabindex="0"></svg>
        <button type="button" class="rc-slide rc-up" aria-label="Higher keys" title="Higher keys">${ICONS.right}</button>
      </div>
      <svg class="rc-keys" role="group" aria-label="Piano keys, C4 to C7: tap or slide along them"></svg>
    </div>
    <p class="rc-hint" aria-live="polite"></p>
    <div class="rc-card" hidden></div>
    <div class="rc-fade" aria-hidden="true"></div>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  els = {
    case: q('.rc-case'), top: q('.rc-top'), title: q('.rc-title'), credit: q('.rc-credit'), songs: q('.rc-songs'), info: q('.rc-info'),
    play: q('.rc-play'), sound: q('.rc-sound'), close: q('.rc-close'), paper: q('.rc-paper'), page: q('.rc-page'), head: q('.rc-head'),
    ptitle: q('.rc-ptitle'), pcredit: q('.rc-pcredit'), score: q('.rc-score'), foot: q('.rc-foot'), prev: q('.rc-prev'), next: q('.rc-next'),
    pno: q('.rc-pno'), deck: q('.rc-deck'), map: q('.rc-map'), mini: q('.rc-mini'), down: q('.rc-down'), up: q('.rc-up'), keys: q('.rc-keys'),
    hint: q('.rc-hint'), card: q('.rc-card'), fade: q('.rc-fade'),
  };
  els.close.addEventListener('click', () => { play('click'); close(); });
  els.songs.addEventListener('click', () => { play('click'); showSongs(); });
  els.info.addEventListener('click', () => { play('click'); showInfo(); });
  els.play.addEventListener('click', () => { play('click'); togglePlay(); });
  els.sound.addEventListener('click', () => {
    store.muted = !store.muted;
    setMuted(store.muted);
    save();
    syncButtons();
    syncSound();
    play('click');
  });
  els.prev.addEventListener('click', () => turn(-1));
  els.next.addEventListener('click', () => turn(1));
  els.down.addEventListener('click', () => { play('click'); slideTo(geo.start - 7); });
  els.up.addEventListener('click', () => { play('click'); slideTo(geo.start + 7); });
  // A swipe across the page turns it.
  let swipe = null;
  els.paper.addEventListener('pointerdown', e => { if (!e.target.closest('button')) swipe = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  els.paper.addEventListener('pointerup', e => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
  });
  els.paper.addEventListener('pointercancel', () => { swipe = null; });
  // The keys: each finger plays the key under it, and the keys it slides onto.
  const K = els.keys;
  K.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { K.setPointerCapture(e.pointerId); } catch {}
    const k = keyAt(e.clientX, e.clientY);
    pointers.set(e.pointerId, k);
    if (k) strike(k, 'p' + e.pointerId);
  });
  K.addEventListener('pointermove', e => {
    if (!pointers.has(e.pointerId)) return;
    const k = keyAt(e.clientX, e.clientY), was = pointers.get(e.pointerId);
    if (k === was) return;
    if (was) release(was, 'p' + e.pointerId);
    pointers.set(e.pointerId, k);
    if (k) strike(k, 'p' + e.pointerId);
  });
  const up = e => {
    const was = pointers.get(e.pointerId);
    if (was) release(was, 'p' + e.pointerId);
    pointers.delete(e.pointerId);
  };
  K.addEventListener('pointerup', up);
  K.addEventListener('pointercancel', up);
  K.addEventListener('lostpointercapture', up);
  // The little map of the whole keyboard (narrow screens): tap or drag to slide.
  const M = els.mini;
  let mapDrag = false;
  const mapTo = e => {
    const r = M.getBoundingClientRect();
    slideTo(Math.round(((e.clientX - r.left) / r.width) * WHITES - geo.n / 2), true);
  };
  M.addEventListener('pointerdown', e => { mapDrag = true; try { M.setPointerCapture(e.pointerId); } catch {} mapTo(e); });
  M.addEventListener('pointermove', e => { if (mapDrag) mapTo(e); });
  M.addEventListener('pointerup', () => { mapDrag = false; });
  M.addEventListener('pointercancel', () => { mapDrag = false; });
  M.addEventListener('keydown', e => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (d) { slideTo(geo.start + d * 7); e.preventDefault(); e.stopPropagation(); }
  });
  root.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', releaseAll);
  addEventListener('resize', () => { if (isOpen) layout(); });
}

// --- opening and leaving --------------------------------------------------------------------------------
// Opens the scene, with carol `i` on the desk (or the one playing, or the last chosen).
export function open(i) {
  if (isOpen || busy) return false;
  closeCloseup();
  if (!root) build();
  busy = true;
  document.getElementById('fade')?.classList.add('on');
  after(0.4, () => {
    isOpen = true;
    root.hidden = false;
    document.body.classList.add('recital');
    S.scene = 'recital';
    document.getElementById('fade')?.classList.remove('on');
    const playing = music.playing && music.from === 'piano';
    shown = i != null ? ((Number(i) % CAROLS.length) + CAROLS.length) % CAROLS.length : playing ? music.index : store.piano % CAROLS.length;
    page = 0;
    lastIdx = -2;
    wasPlaying = playing;
    syncSound();
    syncPlay();
    layout();
    showHint(fine() ? "Play the keys A to ' · Z and X change the octave" : 'Tap or slide along the keys', 5);
    play('page', { gain: 0.5 });
    busy = false;
  });
  return true;
}

export function close() {
  if (!isOpen || busy) return false;
  busy = true;
  els.card.hidden = true;
  els.fade.classList.add('on');
  after(0.35, () => {
    isOpen = false;
    releaseAll();
    if (songKey) { release(songKey, 'song'); songKey = null; }
    root.hidden = true;
    els.fade.classList.remove('on');
    document.body.classList.remove('recital');
    S.scene = null;
    busy = false;
  });
  return true;
}

const fine = () => matchMedia('(pointer: fine)').matches;

function showHint(text, seconds = 3) {
  els.hint.textContent = text;
  els.hint.classList.add('show');
  hintOff?.();
  hintOff = after(seconds, () => els.hint.classList.remove('show'));
}

function syncSound() {
  els.sound.innerHTML = store.muted ? ICONS.muted : ICONS.sound;
  els.sound.title = store.muted ? 'Sound on' : 'Sound off';
  els.sound.setAttribute('aria-label', els.sound.title);
  els.sound.setAttribute('aria-pressed', String(!store.muted));
}

const playingHere = () => music.playing && music.from === 'piano';

function syncPlay() {
  const on = playingHere();
  els.play.innerHTML = `<span class="ico" aria-hidden="true">${on ? ICON.stop : ICON.play}</span><span class="lbl">${on ? 'Stop' : 'Play'}</span>`;
  els.play.title = on ? 'Stop playing' : 'Play this song';
  els.play.setAttribute('aria-label', els.play.title);
  els.paper.classList.toggle('auto', on);
  syncTurns();
}

// --- the song on the desk -----------------------------------------------------------------------------
function showSong(i, keepPage = false) {
  shown = ((i % CAROLS.length) + CAROLS.length) % CAROLS.length;
  if (!keepPage) page = 0;
  const song = CAROLS[shown];
  els.title.textContent = song.title;
  els.credit.textContent = creditLine(song);
  els.ptitle.textContent = song.title;
  els.pcredit.innerHTML = `<span>Words: ${song.credit.words}</span><span>Music: ${song.credit.music}</span>`;
  lastIdx = -2;
  paginate();
}

const creditLine = song => song.credit.words === song.credit.music ? song.credit.words : `${song.credit.words} · ${song.credit.music}`;

// Fits the song to the paper: as large as reads well, with at least three
// lines a page where there is room.
function paginate() {
  const song = CAROLS[shown];
  const cs = getComputedStyle(els.paper);
  const pw = els.paper.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const short = els.paper.classList.contains('short');
  const ph = els.paper.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - (short ? 0 : els.foot.offsetHeight);
  const roomy = ph > 300;
  els.head.hidden = !roomy;
  const avail = ph - (roomy ? els.head.offsetHeight + 6 : 0) - 6;   // (and the sheet's own margin)
  const lh = lineHeight(song);
  let z = clamp(pw / 600, 0.95, 1.5);
  z = Math.min(z, Math.max(0.72, avail / (3 * lh)));
  perPage = Math.max(1, Math.floor(avail / (lh * z)));
  // One more line a page, if it costs no more than a little shrinking.
  const z2 = avail / ((perPage + 1) * lh);
  if (z2 >= z * 0.88 && z2 >= 0.8) { z = z2; perPage++; }
  zoom = z;
  layoutW = Math.max(300, pw / z);
  drawPage(clamp(page, 0, 999));
}

function drawPage(p) {
  const song = CAROLS[shown];
  let sh = sheetSvg(song, { width: layoutW, systems: perPage, from: p * perPage });
  if (p > 0 && p >= sh.pages) { p = sh.pages - 1; sh = sheetSvg(song, { width: layoutW, systems: perPage, from: p * perPage }); }
  page = p;
  pages = sh.pages;
  starts = sh.starts;
  range = { first: sh.first, last: sh.last };
  els.score.innerHTML = `<svg class="sheetSvg" viewBox="0 0 ${f1(sh.width)} ${sh.height}" width="${f1(sh.width * zoom)}" height="${f1(sh.height * zoom)}" role="img" aria-label="Sheet music: ${song.title}, page ${p + 1} of ${pages}">${sh.markup}</svg>`;
  for (const k of Object.keys(pageState)) delete pageState[k];
  if (lastIdx >= 0) lightNote(els.score, lastIdx, pageState);
  els.pno.textContent = pages > 1 ? `Page ${p + 1} of ${pages}` : '';
  syncTurns();
}

function syncTurns() {
  if (!els.prev) return;
  const auto = playingHere();
  els.prev.disabled = auto || page <= 0;
  els.next.disabled = auto || page >= pages - 1;
  els.foot.classList.toggle('single', pages <= 1);
}

// The page a note is on.
function pageOf(i) {
  let line = 0;
  for (let k = 0; k < starts.length; k++) if (starts[k] <= i) line = k;
  return Math.floor(line / perPage);
}

// Turns a page by hand (not while the piano plays by itself).
function turn(dir) {
  if (playingHere()) return false;
  const to = page + dir;
  if (to < 0 || to >= pages) return false;
  turnTo(to);
  return true;
}

// Turns to page p: it folds over and the next unfolds, with a rustle.
function turnTo(p, instant = false) {
  if (p === page && !flipping) return;
  if (instant || reducedMotion) { flipping?.(); flipping = null; els.page.style.transform = ''; drawPage(p); play('page', { gain: 0.5 }); return; }
  if (flipping) { flipping(); flipping = null; }
  play('page', { gain: 0.6 });
  const dir = p > page ? 1 : -1;
  let swapped = false;
  flipping = tween(0.32, q => {
    if (!swapped && q >= 0.5) { swapped = true; drawPage(p); }
    const s = Math.max(0.02, Math.abs(Math.cos(q * Math.PI)));
    els.page.style.transformOrigin = (q < 0.5) === (dir > 0) ? '0% 50%' : '100% 50%';
    els.page.style.transform = `scaleX(${s.toFixed(3)})`;
  }, { every: 'frame', done: () => { els.page.style.transform = ''; flipping = null; } });
}

// --- playing it by itself ------------------------------------------------------------------------------
function togglePlay() {
  if (playingHere()) { stopSong(); syncPlay(); return; }
  playShown();
}

function playShown() {
  store.piano = shown;
  save();
  if (page !== 0) turnTo(0, true);
  playSong(shown, null, { voice: 'piano' });
  lastIdx = -2;
  wasPlaying = true;
  syncPlay();
}

function update() {
  if (!isOpen) return;
  const beat = playingHere() ? songBeat() : -1;
  if (beat >= 0 && music.index !== shown) showSong(music.index);
  let idx = -1;
  if (beat >= 0) {
    const notes = music.notes;
    for (let i = 0; i < notes.length; i++) if (notes[i].at <= beat) idx = i; else break;
    if (idx >= 0 && beat > notes[idx].at + notes[idx].len) idx = -1;
  }
  const now = beat >= 0;
  if (now !== wasPlaying) {
    wasPlaying = now;
    syncPlay();
    if (!now && page !== 0) turnTo(0);      // back to the first page at the end
  }
  if (idx === lastIdx) return;
  lastIdx = idx;
  if (idx >= 0) {
    if (idx > range.last && page + 1 < pages) turnTo(page + 1);
    else if (idx < range.first) turnTo(pageOf(idx), true);
  }
  // This note's key goes down; the last one comes up.
  const n = idx >= 0 ? music.notes[idx] : null;
  const k = n ? keys.find(x => x.name === sameKey(n.name)) : null;
  if (songKey && songKey !== k) release(songKey, 'song');
  songKey = k;
  if (k) { hold(k, 'song'); follow(k); }
  lightNote(els.score, idx, pageState);
}

// A flat named as the black key it is (Bb4 is A#4).
const FLATS = { Db: 'C#', Eb: 'D#', Gb: 'F#', Ab: 'G#', Bb: 'A#' };
const sameKey = name => { const m = /^([A-G]b)(\d)$/.exec(name); return m && FLATS[m[1]] ? FLATS[m[1]] + m[2] : name; };

// --- the keys ------------------------------------------------------------------------------------------------
function strike(k, src) {
  playNote(k.f, {});
  hold(k, src);
}
function hold(k, src) {
  const was = k.holds.size;
  k.holds.add(src);
  if (!was) press(k, true);
}
function release(k, src) {
  if (!k.holds.delete(src)) return;
  if (!k.holds.size) press(k, false);
}
function releaseAll() {
  for (const k of keys) for (const s of [...k.holds]) if (s !== 'song') release(k, s);
  pointers.clear();
  typed.clear();
}

function press(k, down) {
  const p = k.parts;
  if (!p) return;
  k.node.classList.toggle('down', down);
  if (k.black) {
    p.top.setAttribute('height', f1(down ? p.topH + p.front * 0.6 : p.topH));
    p.bevel.setAttribute('y', f1(down ? p.topH + p.front * 0.6 : p.topH));
    p.bevel.setAttribute('height', f1(down ? p.front * 0.4 : p.front));
  } else {
    p.lip.setAttribute('y', f1(down ? geo.kh - p.lipH + 2 : geo.kh - p.lipH));
    p.lip.setAttribute('height', f1(down ? p.lipH - 2 : p.lipH));
  }
}

const offX = () => geo.x0 - geo.start * geo.wkw;
const blackX = k => (k.wi + k.shift) * geo.wkw - geo.bw / 2;

// The key under a point on screen: black keys first, as they sit on top.
function keyAt(cx, cy) {
  const r = els.keys.getBoundingClientRect();
  const x = cx - r.left - offX(), y = cy - r.top - geo.rail;
  if (y < -4 || y > geo.kh + geo.slip * 0.5) return null;
  if (y < geo.bh) {
    const b = keys.find(k => k.black && x >= blackX(k) && x <= blackX(k) + geo.bw);
    if (b) return b;
  }
  return whites[Math.floor(x / geo.wkw)] || null;
}

// The typing keys: which letter plays which key, from octave `base`.
function typedKey(letter) {
  const i = TYPE_KEYS.indexOf(letter);
  if (i < 0) return null;
  return keys[(base - LOW) * 12 + i] || null;
}

function onKeyDown(e) {
  if (!isOpen || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') {
    if (!els.card.hidden) closeCard(); else close();
    e.preventDefault();
    return;
  }
  if (e.target.closest?.('input, textarea, select')) return;
  const letter = e.key.length === 1 ? e.key.toLowerCase() : '';
  if (letter === 'z' || letter === 'x') {
    if (!e.repeat) shiftOctave(letter === 'z' ? -1 : 1);
    e.preventDefault();
    return;
  }
  const k = typedKey(letter);
  if (k) {
    e.preventDefault();
    if (e.repeat || typed.has(letter)) return;
    typed.set(letter, k);
    strike(k, 't' + letter);
    follow(k);
    return;
  }
  if (!els.card.hidden) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') { turn(1); e.preventDefault(); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { turn(-1); e.preventDefault(); }
}

function onKeyUp(e) {
  if (!isOpen) return;
  const letter = e.key.length === 1 ? e.key.toLowerCase() : '';
  const k = typed.get(letter);
  if (k) { release(k, 't' + letter); typed.delete(letter); }
}

function shiftOctave(d) {
  const to = clamp(base + d, LOW, LOW + 2);
  if (to === base) { play('click', { gain: 0.4 }); return; }
  for (const [letter, k] of typed) release(k, 't' + letter);
  typed.clear();
  base = to;
  labelKeys();
  const lo = keys[(base - LOW) * 12], hi = keys[Math.min(SEMIS, (base - LOW) * 12 + TYPE_KEYS.length - 1)];
  showHint(`A to ' now play ${lo.name} to ${hi.name}`, 2.2);
  if (geo.narrow) slideTo(lo.wi);
  play('click');
}

// --- layout and drawing --------------------------------------------------------------------------------------
function layout() {
  const W = root.clientWidth, H = root.clientHeight;
  geo.W = W; geo.H = H;
  const cheek = clamp(W * 0.02, 8, 26);
  const fit = (W - 2 * cheek) / WHITES;
  geo.narrow = fit < MIN_KEY;
  if (geo.narrow) {
    geo.n = Math.max(7, Math.floor(W / (MIN_KEY + 4)));
    geo.wkw = W / geo.n;
    geo.x0 = 0;
  } else {
    geo.n = WHITES;
    geo.wkw = Math.min(MAX_KEY, fit);
    geo.x0 = (W - WHITES * geo.wkw) / 2;
  }
  geo.cheek = cheek;
  geo.kh = Math.round(clamp(geo.wkw * KEY_LEN, 90, H * (H < 500 ? 0.26 : 0.3)));
  geo.bw = geo.wkw * 0.58;
  geo.bh = geo.kh * 0.62;
  geo.rail = Math.round(clamp(geo.kh * 0.1, 12, 20));
  geo.slip = Math.round(clamp(geo.kh * 0.09, 10, 18));
  const kbH = geo.rail + geo.kh + geo.slip;
  els.keys.setAttribute('width', W);
  els.keys.setAttribute('height', kbH);
  els.keys.setAttribute('viewBox', `0 0 ${W} ${kbH}`);
  els.map.hidden = !geo.narrow;
  drawKeys();
  if (geo.narrow) drawMap();
  slideTo(geo.narrow ? geo.start || 0 : 0, true);
  // The desk: from under the top bar to the keyboard, the paper between the sconces.
  const deckTop = H - els.deck.offsetHeight;
  const topBottom = els.top.getBoundingClientRect().bottom - root.getBoundingClientRect().top;
  const lid = Math.round(topBottom + 6);
  const side = W >= 900 ? clamp(W * 0.12, 110, 200) : W >= 600 ? 60 : 8;
  const pw = Math.min(W - 2 * side, 1100), ph = deckTop - lid - 30;
  // A short desk (a phone held sideways): the page arrows go beside the
  // paper and its number onto the desk, to leave the paper to the music.
  els.paper.classList.toggle('short', ph < 240 && side >= 50);
  Object.assign(els.paper.style, { left: `${Math.round((W - pw) / 2)}px`, top: `${lid + 14}px`, width: `${Math.round(pw)}px`, height: `${Math.round(Math.max(120, ph))}px` });
  drawCase(lid, deckTop, { x: (W - pw) / 2, w: pw, bottom: lid + 14 + Math.max(120, ph) }, side);
  els.hint.style.top = `${Math.round(deckTop - 20)}px`;
  showSong(shown, true);
}

// The upper case of the piano behind the music: its lid, a carved panel
// either side with a candle in a brass sconce, the gilded fret, and the
// music desk the paper stands on.
function drawCase(lid, bottom, paper, side) {
  const W = geo.W, H = geo.H;
  const r = makeRng(77);
  els.case.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let out = `<defs>
    <linearGradient id="rc-wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a1810"/><stop offset=".2" stop-color="#5e2617"/><stop offset=".5" stop-color="#6e2e1c"/><stop offset=".8" stop-color="#5a2416"/><stop offset="1" stop-color="#2e120c"/></linearGradient>
    <linearGradient id="rc-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3a24"/><stop offset=".45" stop-color="#4a1e12"/><stop offset="1" stop-color="#2a0e08"/></linearGradient>
    <linearGradient id="rc-ledge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a5a38"/><stop offset=".3" stop-color="#6e2e1c"/><stop offset="1" stop-color="#2e120c"/></linearGradient>
    <linearGradient id="rc-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6dc8a"/><stop offset=".5" stop-color="#c9a040"/><stop offset="1" stop-color="#7a5a18"/></linearGradient>
    <radialGradient id="rc-glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset=".4" stop-color="#ffb860" stop-opacity=".18"/><stop offset="1" stop-color="#ff9a40" stop-opacity="0"/></radialGradient>
    <radialGradient id="rc-pool" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#ffe0a0" stop-opacity=".16"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></radialGradient>
  </defs>`;
  // The case front, with a little grain.
  out += `<rect x="0" y="${lid}" width="${W}" height="${bottom - lid + 2}" fill="url(#rc-wood)"/>`;
  let grain = '';
  for (let i = 0; i < 26; i++) {
    const y = lid + 18 + r() * (bottom - lid - 20), x0 = r() * W * 0.6, len = W * (0.2 + r() * 0.5), wob = 2 + r() * 4;
    grain += `M${f1(x0)} ${f1(y)}q${f1(len / 4)} ${f1(-wob)} ${f1(len / 2)} 0t${f1(len / 2)} 0`;
  }
  out += `<path d="${grain}" fill="none" stroke="#2a0e08" stroke-width="1" opacity=".22"/>`;
  // Carved panels either side of the music, and the sconces on them.
  if (side >= 60) {
    for (const s of [-1, 1]) {
      const px = s < 0 ? 14 : paper.x + paper.w + 14, pw = paper.x - 28, py = lid + 30, ph = bottom - lid - 56;
      if (pw < 30 || ph < 60) continue;
      out += `<rect x="${f1(px)}" y="${f1(py)}" width="${f1(pw)}" height="${f1(ph)}" rx="6" fill="#4a1e12" opacity=".55"/>
        <rect x="${f1(px)}" y="${f1(py)}" width="${f1(pw)}" height="${f1(ph)}" rx="6" fill="none" stroke="#9a5a38" stroke-width="1.4" opacity=".7"/>
        <rect x="${f1(px + 4)}" y="${f1(py + 4)}" width="${f1(pw - 8)}" height="${f1(ph - 8)}" rx="4" fill="none" stroke="#1e0a06" stroke-width="1.2" opacity=".8"/>`;
      // A gilded scroll low on the panel.
      const cx = px + pw / 2, sy = py + ph - 26, sw = Math.min(pw * 0.36, 40);
      out += `<path d="M${f1(cx - sw)} ${f1(sy)}q${f1(sw / 2)} -12 ${f1(sw)} 0q${f1(sw / 2)} 12 ${f1(sw)} 0M${f1(cx - sw * 0.6)} ${f1(sy + 8)}q${f1(sw * 0.6)} 7 ${f1(sw * 1.2)} 0" fill="none" stroke="#d9b060" stroke-width="1.2" opacity=".85"/>
        <path d="M${f1(cx - 5)} ${f1(sy)}q5 -6 10 0q-5 6 -10 0z" fill="#d9b060"/>`;
      // The sconce: a brass plate, a swinging arm, a drip cup, a candle and its flame.
      const k = clamp(pw / 120, 0.55, 1.1), sx = cx, scY = py + ph * 0.42;
      out += `<g transform="translate(${f1(sx)} ${f1(scY)}) scale(${k.toFixed(3)})">
        <ellipse cx="0" cy="-70" rx="90" ry="110" fill="url(#rc-glow)"/>
        <ellipse cx="${s * -22}" cy="6" rx="7" ry="11" fill="url(#rc-brass)" stroke="#6e4c14" stroke-width="1"/>
        <path d="M${s * -18} 6q${s * 10} 12 ${s * 18} 4q${s * 4} -2 ${s * 4} -8" fill="none" stroke="url(#rc-brass)" stroke-width="4" stroke-linecap="round"/>
        <path d="M-13 -2h26l-4 6h-18z" fill="url(#rc-brass)" stroke="#6e4c14" stroke-width=".8"/>
        <ellipse cx="0" cy="-2" rx="13" ry="3" fill="#f6dc8a"/>
        <rect x="-5" y="-48" width="10" height="46" rx="2" fill="#f7f1e2"/>
        <rect x="-5" y="-48" width="3.4" height="46" fill="#fffdf6"/>
        <path d="M5 -48v8q-2 3 0 6v-14z" fill="#e9e0c8"/>
        <path d="M0 -48v-5" stroke="#3a2a1a" stroke-width="1.2"/>
        <g class="rc-flame"><path d="M0 -51q-6 -8 0 -20q6 12 0 20z" fill="#ffcf5a"/><path d="M0 -52q-3 -5 0 -12q3 7 0 12z" fill="#fff6d0"/><ellipse cx="0" cy="-53" rx="1.8" ry="2.4" fill="#6a8ad0" opacity=".7"/></g>
      </g>`;
    }
  }
  // The lid's front edge across the top, with a poinsettia on it.
  out += `<rect x="0" y="${lid - 10}" width="${W}" height="14" fill="url(#rc-lid)"/>
    <rect x="0" y="${lid - 10}" width="${W}" height="1.6" fill="#a8684a" opacity=".8"/>
    <rect x="0" y="${lid + 4}" width="${W}" height="6" fill="#000" opacity=".22"/>`;
  // The fret under the lid: a gilded band.
  out += `<path d="M${f1(paper.x - 30)} ${lid + 9}h${f1(paper.w + 60)}" stroke="#c9a050" stroke-width="1" opacity=".6"/>`;
  // The music desk: a ledge the paper stands on.
  const ly = paper.bottom - 4, lx = paper.x - 16, lw = paper.w + 32;
  out += `<rect x="${f1(lx)}" y="${f1(ly)}" width="${f1(lw)}" height="13" rx="2" fill="url(#rc-ledge)"/>
    <rect x="${f1(lx)}" y="${f1(ly + 13)}" width="${f1(lw)}" height="5" fill="#000" opacity=".25"/>
    <path d="M${f1(lx + 4)} ${f1(ly + 2)}h${f1(lw - 8)}" stroke="#c48a60" stroke-width="1" opacity=".7"/>`;
  // Lamplight: brighter on the music, dimmer at the edges.
  out += `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#rc-pool)" pointer-events="none"/>`;
  els.case.innerHTML = out;
}

function drawKeys() {
  const { wkw, kh, bw, bh, rail, slip } = geo;
  const K = els.keys;
  const W = geo.W;
  const lipH = Math.max(5, kh * 0.04);
  let defs = `<defs>
    <linearGradient id="rc-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d0bc"/><stop offset=".06" stop-color="#fbf8ee"/><stop offset=".85" stop-color="#f7f2e4"/><stop offset="1" stop-color="#ece4d2"/></linearGradient>
    <linearGradient id="rc-white-dn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfb59e"/><stop offset=".12" stop-color="#ebe4d3"/><stop offset="1" stop-color="#e2d9c5"/></linearGradient>
    <linearGradient id="rc-blacktop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#151010"/><stop offset=".8" stop-color="#2c2422"/><stop offset="1" stop-color="#3a302d"/></linearGradient>
    <linearGradient id="rc-rail" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7a3a24"/><stop offset=".5" stop-color="#4a1e12"/><stop offset="1" stop-color="#2a0e08"/></linearGradient>
    <linearGradient id="rc-slip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a4a30"/><stop offset=".25" stop-color="#5a2416"/><stop offset="1" stop-color="#2e120c"/></linearGradient>
    <linearGradient id="rc-cheek" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a1810"/><stop offset=".5" stop-color="#7a3a24"/><stop offset="1" stop-color="#3a1810"/></linearGradient>
    <linearGradient id="rc-keyshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>
  </defs>`;
  K.innerHTML = defs;
  // The key bed under everything, so no gap shows between keys.
  el('rect', { x: 0, y: rail, width: W, height: kh, fill: '#1a0d08' }, K);
  const group = g(K, { class: 'rc-keygroup' });
  els.keyGroup = group;
  const fs = clamp(wkw * 0.3, 9, 15);
  for (const k of whites) {
    const x = k.wi * wkw;
    const node = g(group, { class: 'rc-key white', 'data-note': k.name, transform: `translate(${f1(x)} ${rail})` });
    el('rect', { class: 'body', x: 0.6, y: -4, width: f1(wkw - 1.2), height: kh + 4, rx: 3, stroke: '#a89d88', 'stroke-width': 0.8 }, node);
    const lip = el('rect', { x: 0.6, y: f1(kh - lipH), width: f1(wkw - 1.2), height: f1(lipH), rx: 2, fill: '#ddd2bc' }, node);
    el('path', { d: `M1.5 ${f1(kh - lipH)}h${f1(wkw - 3)}`, stroke: '#c4b8a0', 'stroke-width': 0.8 }, node);
    const name = k.name.startsWith('C') ? el('text', { class: 'cname', x: f1(wkw / 2), y: f1(kh - lipH - 5), 'font-size': f1(fs * 0.8), 'text-anchor': 'middle' }, node, k.name) : null;
    const label = el('text', { class: 'letter', x: f1(wkw / 2), y: f1(kh - lipH - (name ? 8 + fs * 0.9 : 6)), 'font-size': f1(fs), 'text-anchor': 'middle' }, node);
    k.node = node;
    k.parts = { lip, lipH, label };
    if (k.holds.size) press(k, true);
  }
  // Each black key casts a soft shadow on the white keys.
  for (const k of keys) {
    if (!k.black) continue;
    el('rect', { x: f1(blackX(k) + 2), y: rail, width: f1(bw + 2), height: f1(bh + 5), rx: 3, fill: '#3a2a18', opacity: 0.16 }, group);
  }
  for (const k of keys) {
    if (!k.black) continue;
    const front = Math.max(5, bh * 0.08), topH = bh - front;
    const node = g(group, { class: 'rc-key black', 'data-note': k.name, transform: `translate(${f1(blackX(k))} ${rail})` });
    el('rect', { x: 0, y: -4, width: f1(bw), height: f1(bh + 4), rx: 2.4, fill: '#0b0707' }, node);
    const top = el('rect', { x: f1(bw * 0.1), y: -4, width: f1(bw * 0.8), height: f1(topH), rx: 1.6, fill: 'url(#rc-blacktop)' }, node);
    const bevel = el('rect', { x: f1(bw * 0.1), y: f1(topH), width: f1(bw * 0.8), height: f1(front), rx: 1.2, fill: '#463a36' }, node);
    el('path', { class: 'shine', d: `M${f1(bw * 0.22)} 2V${f1(topH - 6)}`, stroke: '#8a7a76', 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: 0.45 }, node);
    const label = el('text', { class: 'letter', x: f1(bw / 2), y: f1(topH - 7), 'font-size': f1(fs * 0.85), 'text-anchor': 'middle' }, node);
    k.node = node;
    k.parts = { top, bevel, topH, front, label };
    if (k.holds.size) press(k, true);
  }
  // Cheek blocks at each end of the keyboard.
  const cw = geo.cheek + 2;
  for (const x of [-cw, WHITES * wkw]) {
    group.insertAdjacentHTML('beforeend', `<rect x="${f1(x)}" y="0" width="${f1(cw)}" height="${rail + kh + slip}" fill="url(#rc-cheek)"/>
      <rect x="${f1(x)}" y="${rail + kh * 0.55}" width="${f1(cw)}" height="${f1(kh * 0.45 + slip)}" fill="#2a0e08" opacity=".35"/>`);
  }
  // The fallboard rail with its red felt, the shade it casts, and the key slip.
  K.insertAdjacentHTML('beforeend', `
    <rect class="rc-shade" x="0" y="${rail}" width="${W}" height="10" fill="url(#rc-keyshade)" pointer-events="none"/>
    <rect x="0" y="0" width="${W}" height="${rail}" fill="url(#rc-rail)" pointer-events="none"/>
    <rect x="0" y="${rail - 3}" width="${W}" height="3" fill="#8e1622" pointer-events="none"/>
    <rect x="0" y="0" width="${W}" height="1.4" fill="#a8684a" opacity=".8" pointer-events="none"/>
    <rect x="0" y="${rail + kh}" width="${W}" height="${slip}" fill="url(#rc-slip)" pointer-events="none"/>
    <path d="M0 ${rail + kh + 2}H${W}" stroke="#c48a60" stroke-width="1" opacity=".6" pointer-events="none"/>`);
  labelKeys();
}

// Prints the typing letters on the keys they play (only with a real keyboard to type on).
function labelKeys() {
  const show = fine();
  for (const k of keys) {
    if (!k.parts) continue;
    const i = k.semi - (base - LOW) * 12;
    k.parts.label.textContent = show && i >= 0 && i < TYPE_KEYS.length ? TYPE_KEYS[i].toUpperCase() : '';
  }
}

// The little map of the whole keyboard over a narrow one, with the keys in view outlined.
function drawMap() {
  const M = els.mini;
  const w = Math.max(120, els.map.clientWidth - 2 * 48), h = 30, kw = w / WHITES;
  M.setAttribute('viewBox', `0 0 ${f1(w)} ${h}`);
  M.setAttribute('width', f1(w));
  M.setAttribute('height', h);
  let out = `<rect x="0" y="0" width="${f1(w)}" height="${h}" rx="3" fill="#1a0d08"/>`;
  for (const k of whites) out += `<rect x="${f1(k.wi * kw + 0.4)}" y="1" width="${f1(kw - 0.8)}" height="${h - 2}" rx="1" fill="#f4efe2"/>`;
  for (const k of keys) if (k.black) out += `<rect x="${f1((k.wi + k.shift) * kw - kw * 0.29)}" y="1" width="${f1(kw * 0.58)}" height="${f1(h * 0.6)}" fill="#1a1212"/>`;
  out += `<rect class="win" x="0" y="0.8" width="${f1(geo.n * kw)}" height="${h - 1.6}" rx="2" fill="#e8c46a" fill-opacity=".18" stroke="#e8c46a" stroke-width="2"/>`;
  M.innerHTML = out;
  els.win = M.querySelector('.win');
  els.mapKw = kw;
}

// Slides a narrow keyboard so white key `s` is at its left edge.
function slideTo(s, instant = false) {
  geo.start = clamp(Math.round(s), 0, WHITES - geo.n);
  if (!els.keyGroup) return;
  els.keyGroup.style.transition = instant || reducedMotion ? 'none' : '';
  els.keyGroup.style.transform = `translateX(${f1(offX())}px)`;
  if (els.win) els.win.setAttribute('x', f1(geo.start * els.mapKw));
  els.down.disabled = geo.start <= 0;
  els.up.disabled = geo.start >= WHITES - geo.n;
  els.mini.setAttribute('aria-valuenow', String(geo.start));
  els.mini.setAttribute('aria-valuetext', `${whites[geo.start].name} to ${whites[geo.start + geo.n - 1].name}`);
}

// Keeps a key in view on a narrow keyboard.
function follow(k) {
  if (!geo.narrow) return;
  const wi = k.black ? k.wi - 0.5 : k.wi;
  if (wi < geo.start + 0.5 || wi > geo.start + geo.n - 1.5) slideTo(wi - Math.floor(geo.n / 3));
}

// --- the cards: songs, and a song's story ----------------------------------------------------------------
function card(title, body) {
  const c = els.card;
  c.innerHTML = `<div class="rc-card-head"><h2>${title}</h2><button type="button" class="panel-close" aria-label="Close" title="Close">${ICONS.close}</button></div><div class="rc-card-body"></div>`;
  c.querySelector('.panel-close').addEventListener('click', () => { play('click'); closeCard(); });
  body(c.querySelector('.rc-card-body'));
  c.hidden = false;
  c.querySelector('.rc-card-body [aria-pressed="true"], .rc-card-body button, .panel-close')?.focus({ preventScroll: true });
}

function closeCard() {
  els.card.hidden = true;
  els.card.innerHTML = '';
}

function showSongs() {
  card('Choose a song', box => {
    const grid = document.createElement('div');
    grid.className = 'rc-tiles';
    CAROLS.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rc-tile';
      b.dataset.song = i;
      b.setAttribute('aria-pressed', String(i === shown));
      b.innerHTML = `<span class="ico" aria-hidden="true">${CAROL_ICON[c.title] ?? ICON.note}</span><span class="lbl">${c.title}</span>`;
      b.addEventListener('click', () => { play('click'); pick(i); closeCard(); });
      grid.appendChild(b);
    });
    box.appendChild(grid);
  });
}

// Puts song i on the desk, to play from (stopping one that plays by itself).
export function pick(i) {
  if (playingHere() && music.index !== i) stopSong();
  store.piano = ((i % CAROLS.length) + CAROLS.length) % CAROLS.length;
  save();
  showSong(store.piano);
  syncPlay();
  play('page', { gain: 0.5 });
}

function showInfo() {
  const song = CAROLS[shown];
  card(song.title, box => {
    box.innerHTML = `<p class="rc-credits"><span><b>Words</b> ${song.credit.words}</span><span><b>Music</b> ${song.credit.music}</span></p><p class="rc-about">${song.about}</p>`;
  });
}

// --- pictures -----------------------------------------------------------------------------------------------------
const INFO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 10.6v6.4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="7.4" r="1.5" fill="currentColor"/></svg>';

// A picture for each carol.
const CAROL_ICON = {
  'Jingle Bells': icon('0 0 32 28', `<path d="M16 4q-6 1 -7 9q0 5 -3 7h12q-3 -2 -3 -7q0 -6 1 -9z" fill="#e0b040" transform="rotate(-14 12 14)"/>
    <path d="M17 4q6 1 7 9q0 5 3 7h-12q3 -2 3 -7q0 -6 -1 -9z" fill="#f0c858" transform="rotate(14 20 14)"/>
    <circle cx="11" cy="22" r="2" fill="#a07820"/><circle cx="21" cy="22" r="2" fill="#a07820"/>
    <path d="M16 5l-5 -3l1 5zM16 5l5 -3l-1 5z" fill="#c1272d"/><circle cx="16" cy="5" r="1.8" fill="#9a1622"/>`),
  'Deck the Halls': icon('0 0 32 28', `<path d="M15 15q-6 -10 -13 -8q2 2 1 4q3 0 2 3q3 -1 3 2q3 -2 7 -1z" fill="#2f7a3e"/>
    <path d="M17 15q6 -10 13 -8q-2 2 -1 4q-3 0 -2 3q-3 -1 -3 2q-3 -2 -7 -1z" fill="#246a33"/>
    <path d="M5 8q5 3 10 7M27 8q-5 3 -10 7" stroke="#1a4a26" stroke-width=".8" fill="none"/>
    <circle cx="13.6" cy="17" r="3" fill="#d42a33"/><circle cx="18.4" cy="17" r="3" fill="#c1272d"/><circle cx="16" cy="20.6" r="3" fill="#e03a40"/><circle cx="15" cy="19.6" r=".9" fill="#fff" opacity=".7"/>`),
  'We Wish You a Merry Christmas': icon('0 0 32 28', `<ellipse cx="16" cy="24" rx="12" ry="2.6" fill="#e8e0d0"/><path d="M5 23q0 -15 11 -15t11 15z" fill="#6a3a1e"/>
    <path d="M7 15q2 -6 9 -6t9 6q-2 2 -3 0q-1 3 -3 1q-1 3 -3 0q-2 3 -3 0q-2 2 -3 -1q-2 2 -3 0z" fill="#fbf6ea"/>
    <circle cx="11" cy="19" r=".9" fill="#2a160a"/><circle cx="17" cy="20" r=".9" fill="#2a160a"/><circle cx="21" cy="18" r=".9" fill="#2a160a"/>
    <path d="M16 8q-4 -4 -7 -2q3 1 7 2M16 8q4 -4 7 -2q-3 1 -7 2" fill="#2f7a3e"/><circle cx="16" cy="7.4" r="1.6" fill="#d42a33"/>`),
  'Good King Wenceslas': icon('0 0 32 28', `<path d="M5 21l-1 -13l6 6l6 -9l6 9l6 -6l-1 13z" fill="#e0b040"/><rect x="5" y="20" width="22" height="4" rx="1" fill="#c99a2a"/>
    <circle cx="4" cy="8" r="1.6" fill="#f4d878"/><circle cx="16" cy="5" r="1.8" fill="#f4d878"/><circle cx="28" cy="8" r="1.6" fill="#f4d878"/>
    <circle cx="10" cy="22" r="1.3" fill="#c1272d"/><circle cx="16" cy="22" r="1.4" fill="#2f6fb0"/><circle cx="22" cy="22" r="1.3" fill="#2f7a3e"/>`),
  'O Christmas Tree': icon('0 0 32 28', `<rect x="14.5" y="22" width="3" height="4" fill="#6b4226"/><path d="M16 4l6 8h-3l5 6h-3l5 6h-20l5 -6h-3l5 -6h-3z" fill="#2f6b3a"/>
    <path d="M16 4l6 8h-3l5 6h-3l5 6h-10z" fill="#24572f"/><circle cx="12" cy="20" r="1.3" fill="#d42a33"/><circle cx="19" cy="15" r="1.3" fill="#e0b040"/><circle cx="15" cy="12" r="1.2" fill="#4d8fe0"/><circle cx="21" cy="21" r="1.3" fill="#e0b040"/>
    <path d="M16 1l1 2.2l2.4 .3l-1.8 1.6l.5 2.4l-2.1 -1.2l-2.1 1.2l.5 -2.4l-1.8 -1.6l2.4 -.3z" fill="#ffd54a"/>`),
  'Silent Night': icon('0 0 32 28', `<path d="M2 27q14 -9 28 0z" fill="#3a4a7a"/><path d="M9 23v-6l7 -5l7 5v6z" fill="#7a4a2a"/><path d="M8 17.6l8 -6l8 6" stroke="#e9eefb" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <rect x="14" y="18" width="4" height="5" fill="#ffd27a"/>
    <path d="M16 1l1.2 4.4l4.4 1.2l-4.4 1.2l-1.2 4.4l-1.2 -4.4l-4.4 -1.2l4.4 -1.2z" fill="#fff4c0"/><circle cx="16" cy="6.6" r="1.6" fill="#fff"/>`),
  'Joy to the World': icon('0 0 32 28', `<path d="M3 13h14l9 -7v18l-9 -7h-14z" fill="#e0b040"/><path d="M3 13v4" stroke="#a07820" stroke-width="2"/>
    <path d="M7 17h10v6q-5 3 -10 0z" fill="#c1272d"/><path d="M8 19h8" stroke="#e0b040" stroke-width="1"/>
    <path d="M28 8l2 -2M29 15h2.4M28 22l2 2" stroke="#ffd54a" stroke-width="1.4" stroke-linecap="round"/>`),
  // A star over the shepherds' hill, a sheep below it.
  'The First Noel': icon('0 0 32 28', `<path d="M0 28q10 -10 32 -4v4z" fill="#3e6a3a"/><path d="M0 28q14 -6 32 0z" fill="#2f5a2e"/>
    <path d="M22 1l1.3 4.2l4.4 0l-3.5 2.6l1.3 4.2l-3.5 -2.6l-3.5 2.6l1.3 -4.2l-3.5 -2.6l4.4 0z" fill="#ffe17a"/><path d="M22 12l-4 10M22 12l3 9" stroke="#fff3b0" stroke-width=".7" opacity=".7"/>
    <ellipse cx="9" cy="20.6" rx="5" ry="3.2" fill="#f4f1e8"/><circle cx="5.4" cy="20" r="1.9" fill="#2a2222"/><path d="M7 23.4v2.2M11 23.4v2.2" stroke="#2a2222" stroke-width="1"/>`),
  // A gentleman's top hat with a sprig of holly.
  'God Rest Ye Merry Gentlemen': icon('0 0 32 28', `<ellipse cx="16" cy="23" rx="13" ry="3" fill="#2a2228"/><path d="M8 23v-17q8 -3 16 0v17z" fill="#3a3038"/>
    <path d="M8 18q8 2 16 0v3q-8 2 -16 0z" fill="#c1272d"/><path d="M10 7v14" stroke="#5a4a58" stroke-width="1.2" opacity=".7"/>
    <path d="M21 17q2 -5 7 -5q-1 2 0 3q-2 0 -2 2q-2 -1 -5 0z" fill="#2f7a3e"/><circle cx="21.6" cy="18.4" r="1.7" fill="#e02a33"/><circle cx="23.8" cy="19.2" r="1.5" fill="#c1272d"/>`),
  // A bare branch heavy with snow, flakes falling.
  'In the Bleak Midwinter': icon('0 0 32 28', `<path d="M2 20q10 -2 18 -8q4 -3 9 -4M12 16q2 -6 0 -10M20 12q3 4 8 4" stroke="#5a4636" stroke-width="2" fill="none" stroke-linecap="round"/>
    <path d="M2 18.4q10 -2 18 -8q4 -3 9 -4" stroke="#f4f7fd" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M11 13q1.6 -4 .4 -7M20.4 10.6q3 3.4 7.6 3.6" stroke="#f4f7fd" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <g stroke="#cfe0ff" stroke-width="1" stroke-linecap="round"><path d="M7 4v4M5 6h4M5.6 4.6l2.8 2.8M8.4 4.6l-2.8 2.8"/><path d="M24 20v4M22 22h4"/><path d="M14 22v3M12.5 23.5h3"/></g>`),
  // A little church with a lit window and door.
  'O Come, All Ye Faithful': icon('0 0 32 28', `<path d="M4 26v-10l7 -6l7 6v10z" fill="#c8b89a"/><path d="M18 26v-14l4 -6l4 6v14z" fill="#b8a888"/><path d="M3 16.4l8 -7l8 7" stroke="#f4f7fd" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <path d="M17.6 12.4l4.4 -6.6l4.4 6.6" stroke="#f4f7fd" stroke-width="1.6" fill="none" stroke-linecap="round"/><path d="M22 2v4M20.4 3.4h3.2" stroke="#e0b040" stroke-width="1.2"/>
    <path d="M9 26v-5q2 -2 4 0v5z" fill="#ffd27a"/><path d="M21 16q1 -1.6 2 0v4h-2z" fill="#ffd27a"/><path d="M0 26.4h32" stroke="#eef3fd" stroke-width="2"/>`),
  // A herald angel with a golden trumpet.
  'Hark! The Herald Angels Sing': icon('0 0 32 28', `<path d="M13 12q-10 -6 -12 2q5 -1 6 3q3 -3 6 -3z" fill="#f4efe0"/><path d="M12 13q-7 -3 -9 2" stroke="#d8cfba" stroke-width=".7" fill="none"/>
    <path d="M10 27l4 -14h4l4 14z" fill="#fbf6ea"/><path d="M12 27l2.6 -10" stroke="#e0d6c0" stroke-width=".8"/>
    <circle cx="16" cy="9.6" r="3" fill="#f2cfae"/><path d="M13 8.4q3 -4 6 0" fill="#e0b040"/><ellipse cx="16" cy="5" rx="3.6" ry="1" fill="none" stroke="#ffd54a" stroke-width="1"/>
    <path d="M18 12l9 -5v4l-8 3z" fill="#e0b040"/><path d="M27 6.4v5.2" stroke="#c99a2a" stroke-width="1.6"/>`),
};

export const recitalApi = {
  keys, whites, keyAt, strike, release, open, close, pick, turn, turnTo, togglePlay, play: playShown,
  get isOpen() { return isOpen; }, get page() { return page; }, get pages() { return pages; }, get range() { return range; },
  get shown() { return shown; }, get base() { return base; }, get geo() { return geo; }, get pageState() { return pageState; },
  els: () => els, typedKey, shiftOctave,
};
