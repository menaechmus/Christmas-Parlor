// The Christmas table: a scene of its own, opened from the recipe book on the
// buffet (or the buffet's front). Twelve dishes from around the world.
//
// - Tap a dish and it comes to the front beside its recipe card: History,
//   Ingredients, Method (a card too long for one page turns its pages), and
//   Cook it, step by step in pictures.
// - Taste it: a helping at a time; the first stamps that page of your passport.
//   Cooking it to the end adds a gold star. Both are kept.
// - Guess the country: eight dishes without their names, four flags each.
// The dishes' words are in dishes.js, their pictures in dishart.js and
// cookart.js.

import { clamp, lerp, f1, rand, makeRng, setAttr, el } from '../core/util.js';
import { S } from '../core/scene.js';
import { onFrame, after, tween, every, still, reducedMotion } from '../core/loop.js';
import { play, setMuted } from '../core/sound.js';
import { store, save } from '../core/store.js';
import { closeCloseup, ICONS, syncButtons, tabs } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { DISHES, byId } from './dishes.js';
import { VIEW, DEFS, HELPINGS, STEAMS, whole, brandyFlames, flag, goldStar } from './dishart.js';
import { COOK } from './cookart.js';

// --- tunables ------------------------------------------------------------------------------------------
const STEP_SECONDS = 1.6;      // how long one cooking step's picture takes
const STEP_PAUSE = 0.6;        // and the look at its result before the next
const FLAME_SECONDS = 3;       // the pudding's brandy burns this long
const REFILL_SECONDS = 1.5;    // an empty plate waits this long to be filled again
const ROUNDS = 8, CHOICES = 4; // the guessing game
const TASTED = 1, COOKED = 2;  // the bits of store.passport[id]
const BACK_ROW = 0.86;         // the back row's dishes are drawn this much smaller
const ART_H = 92 / 120;        // a dish picture's height, in widths (dishart.js VIEW)

const N = DISHES.length;
const has = (id, bit) => ((store.passport[id] || 0) & bit) > 0;
const tasted = () => DISHES.filter(d => has(d.id, TASTED)).length;

let root = null, els = {};
let isOpen = false, busy = false, hintOff = null, backTo = null;
let view = 'table';                       // table | dish; and over it, perhaps, a card:
let over = null;                          // null | passport | game | full
let cur = null;                           // the dish in front
let tab = 'history', tabset = null, flows = {};
const left = { ...HELPINGS };             // helpings left on each plate
const bites = {};                         // helpings taken so far, for the tasting lines
let lit = null, burnt = false;            // the pudding's flames: { t }, and whether this one has had them
const refills = {};                       // id -> cancels its refill
let cook = null;                          // { id, stage, done, busy, stop }
let game = null;
let sure = false, sureOff = null;         // "Start again" was tapped once
let now = 0;
const live = { flames: [], steams: [], parts: [] };

export function init() {
  onFrame(update, 46);
}

// --- little pictures ---------------------------------------------------------------------------------------
const PIC = {
  history: icon('0 0 24 24', '<path d="M6 4h11q2 0 2 2v12H8z" fill="#f6e6c4" stroke="#b08a50" stroke-width=".8"/><path d="M4 5.6Q4 3.6 6 3.6T8 5.6V8H4z" fill="#e2c68e" stroke="#b08a50" stroke-width=".8"/><path d="M8 18.4q0 2 2 2h10.6q1.6 0 1.6 -2.4H8.2" fill="#e2c68e" stroke="#b08a50" stroke-width=".8"/><path d="M10 7.4h6.6M10 10h6.6M10 12.6h4.4" stroke="#8a5a30" stroke-width="1.1"/>'),
  ingredients: icon('0 0 24 24', '<path d="M3 8.4q-1 -4 2 -4.4h5q3 .4 2 4.4q1.6 5 .6 11.6H2.4Q1.4 13 3 8.4z" fill="#ead9b6" stroke="#a88a58" stroke-width=".8"/><path d="M3 8.2h9" stroke="#a88a58" stroke-width="1"/><path d="M5 13h5M5.6 15.4h3.8" stroke="#8a5a30" stroke-width="1.2"/><path d="M17.6 9.6c2.8 0 4.4 3.8 4.4 6.4a4.4 4.4 0 0 1 -8.8 0c0 -2.600 1.600 -6.400 4.400 -6.400z" fill="#f2cfa2" stroke="#b08050" stroke-width=".8"/><path d="M15.4 14.600q.4 -2 1.600 -2.800" stroke="#fff6e4" stroke-width="1.200" fill="none" stroke-linecap="round"/>'),
  method: icon('0 0 24 24', '<rect x="4" y="2.600" width="16" height="19" rx="1.600" fill="#fbf4e2" stroke="#b08a50" stroke-width=".8"/><path d="M4 7h16" stroke="#d98a8a" stroke-width=".9"/><g fill="#c1272d"><circle cx="7.400" cy="10.600" r="1.300"/><circle cx="7.400" cy="14.400" r="1.300"/><circle cx="7.400" cy="18.200" r="1.300"/></g><path d="M10.400 10.600h7M10.400 14.400h7M10.400 18.200h5" stroke="#8a5a30" stroke-width="1.200"/>'),
  cook: icon('0 0 24 24', '<path d="M14.600 11.400L22.400 8.600" stroke="#5a3418" stroke-width="2.400" stroke-linecap="round"/><path d="M2 11h14.600v4.400q0 4 -4 4H6q-4 0 -4 -4z" fill="#3f74b8" stroke="#1c3f6e" stroke-width=".6"/><path d="M3.600 13v2.600q0 1.800 1.400 2.400" stroke="#b8d4f4" stroke-width="1.200" fill="none" stroke-linecap="round"/><ellipse cx="9.300" cy="11" rx="7.300" ry="1.900" fill="#f0c86a" stroke="#1c3f6e" stroke-width=".6"/><path d="M6.400 7.600q-1.200 -1.400 0 -2.800t0 -2.600M10.600 7.600q-1.200 -1.400 0 -2.800t0 -2.600" stroke="#e8dcc6" stroke-width="1.300" fill="none" stroke-linecap="round"/>'),
  passport: icon('0 0 24 24', '<rect x="4" y="2" width="16" height="20" rx="2" fill="#1f4a7a" stroke="#0e2a4a" stroke-width=".8"/><path d="M6.400 2v20" stroke="#0e2a4a" stroke-width="1" opacity=".6"/><circle cx="13" cy="10" r="4.200" fill="none" stroke="#e8c46a" stroke-width="1.200"/><path d="M8.800 10h8.400M13 5.800q-3.400 4.200 0 8.400M13 5.800q3.400 4.200 0 8.400" stroke="#e8c46a" stroke-width=".8" fill="none"/><path d="M9.600 17.600h6.800" stroke="#e8c46a" stroke-width="1.300"/>'),
  guess: icon('0 0 24 24', '<path d="M5 22V3" stroke="#c9a24a" stroke-width="2" stroke-linecap="round"/><path d="M6 4q4 -2 7.400 0t7.600 0v10q-4 2 -7.600 0t-7.400 0z" fill="#c1272d" stroke="#7a1218" stroke-width=".7"/><path d="M11 7.200q.4 -1.600 2.300 -1.500q2.200 .2 2 1.900q-.1 1.100 -1.300 1.700q-.8 .4 -.8 1.300" stroke="#fff6dc" stroke-width="1.400" fill="none" stroke-linecap="round"/><circle cx="13.200" cy="12.500" r=".9" fill="#fff6dc"/>'),
  table: icon('0 0 24 24', '<ellipse cx="12" cy="9.600" rx="10" ry="3.600" fill="#a83038" stroke="#5e1016" stroke-width=".8"/><path d="M2 9.600v3q10 6 20 0v-3" fill="#8a1f28"/><path d="M6 14v7M18 14v7" stroke="#6e4423" stroke-width="2"/><ellipse cx="12" cy="9" rx="4" ry="1.300" fill="#fbf6ea"/>'),
  taste: icon('0 0 24 24', '<path d="M7 2v5.600q0 2 1.400 2.600V21M10 2v5.600q0 2 -1.600 2.600M8.500 2v6" stroke="#dfe4ec" stroke-width="1.500" fill="none" stroke-linecap="round"/><path d="M16 21V2q4.200 2.600 3.600 10.600H16" fill="#dfe4ec" stroke="#8d95a3" stroke-width=".8" stroke-linejoin="round"/>'),
};
const INKS = ['#b3242c', '#1f5a94', '#2c7440', '#7a3a8a', '#b0581a', '#1a7078'];
// A rubber stamp for a passport page: a double ring, the place across it, set a little askew.
const stamp = (d, i) => {
  const c = INKS[i % INKS.length], name = d.place.replace(/^The /, '').toUpperCase();
  return `<svg class="ft-stamp" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(${[-12, 9, -7, 14, -16, 6][i % 6]} 32 32)" fill="none" stroke="${c}">
    <circle cx="32" cy="32" r="28" stroke-width="2.600"/><circle cx="32" cy="32" r="24" stroke-width="1" stroke-dasharray="2.600 1.800"/>
    <rect x="1.500" y="24" width="61" height="16" rx="2" fill="#fbf4e2" stroke-width="1.800"/>
    <g fill="${c}" stroke="none" font-family="Georgia, serif" font-weight="700" text-anchor="middle"><text x="32" y="${f1(32 + Math.min(10.500, 68 / name.length) * 0.360)}" font-size="${f1(Math.min(10.500, 68 / name.length))}">${name}</text><text x="32" y="19.500" font-size="6.500">TASTED</text><path d="M32 43l2 4l4.200 .5l-3.200 2.900l.9 4.200l-3.900 -2.200l-3.900 2.200l.9 -4.200l-3.200 -2.900l4.200 -.5z"/></g></g></svg>`;
};

const pic = (markup, cls) => `<svg class="${cls}" viewBox="${VIEW}" aria-hidden="true" focusable="false">${markup}</svg>`;
const pill = (cls, picture, label, title) => `<button type="button" class="pill ${cls}" title="${title}" aria-label="${title}"><span class="ico" aria-hidden="true">${picture}</span><span class="lbl">${label}</span></button>`;

// --- building ----------------------------------------------------------------------------------------------
function build() {
  root = document.createElement('div');
  root.id = 'feast';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'The Christmas table');
  root.innerHTML = `
    <svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${DEFS}</defs></svg>
    <svg class="ft-room" aria-hidden="true"></svg>
    <div class="ft-table" role="group" aria-label="Twelve dishes on the table"></div>
    <svg class="ft-live" aria-hidden="true"></svg>
    <div class="ft-dark" aria-hidden="true"></div>
    <div class="ft-dishview" hidden>
      <div class="ft-side">
        <button type="button" class="ft-big"><svg class="ft-pic" viewBox="${VIEW}" aria-hidden="true"></svg><svg class="ft-fx" viewBox="${VIEW}" aria-hidden="true"></svg></button>
        <div class="ft-nav">
          <button type="button" class="ft-turn ft-prevdish" aria-label="The dish before" title="The dish before">${ICONS.left}</button>
          <div class="ft-names"><h2 class="ft-dishname"></h2><p class="ft-place"></p></div>
          <button type="button" class="ft-turn ft-nextdish" aria-label="The next dish" title="The next dish">${ICONS.right}</button>
        </div>
        <div class="ft-acts"><button type="button" class="ft-taste"><span class="ico" aria-hidden="true">${PIC.taste}</span><span class="lbl"></span></button><p class="ft-say" aria-live="polite"></p></div>
      </div>
      <div class="ft-card">
        <button type="button" class="ft-x ft-cardx" aria-label="Back to the table" title="Back to the table">${ICONS.close}</button>
        <div class="ft-tabs"></div>
        <div class="ft-pager">
          <button type="button" class="ft-turn ft-prev" aria-label="Previous page" title="Previous page">${ICONS.left}</button>
          <span class="ft-pno" aria-live="polite"></span>
          <button type="button" class="ft-turn ft-next" aria-label="Next page" title="Next page">${ICONS.right}</button>
        </div>
      </div>
    </div>
    <div class="ft-top">
      <button type="button" class="round ft-close" aria-label="Back to the parlor" title="Back to the parlor">${ICONS.close}</button>
      <div class="ft-name"><b class="ft-title">The Christmas table</b><span class="ft-sub">Twelve dishes from around the world</span></div>
      ${pill('ft-back', PIC.table, 'Table', 'Back to the table')}
      ${pill('ft-guess', PIC.guess, 'Guess the country', 'Guess the country')}
      ${pill('ft-pass', PIC.passport, 'Passport', 'Your passport')}
      <button type="button" class="round ft-sound"></button>
    </div>
    <div class="ft-over" hidden></div>
    <p class="ft-hint" role="status" aria-live="polite"></p>
    <div class="ft-fade" aria-hidden="true"></div>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  els = {
    room: q('.ft-room'), live: q('.ft-live'), dark: q('.ft-dark'), top: q('.ft-top'), close: q('.ft-close'), sub: q('.ft-sub'), back: q('.ft-back'), guess: q('.ft-guess'),
    pass: q('.ft-pass'), sound: q('.ft-sound'), table: q('.ft-table'), dish: q('.ft-dishview'), side: q('.ft-side'), big: q('.ft-big'), pic: q('.ft-pic'),
    fx: q('.ft-fx'), nav: q('.ft-nav'), prevDish: q('.ft-prevdish'), nextDish: q('.ft-nextdish'), name: q('.ft-dishname'), place: q('.ft-place'),
    acts: q('.ft-acts'), taste: q('.ft-taste'), say: q('.ft-say'), card: q('.ft-card'), cardx: q('.ft-cardx'), tabs: q('.ft-tabs'), pager: q('.ft-pager'),
    prev: q('.ft-prev'), next: q('.ft-next'), pno: q('.ft-pno'), over: q('.ft-over'), hint: q('.ft-hint'), fade: q('.ft-fade'), dishes: {},
  };
  els.fx.innerHTML = '<g class="steam"></g><g class="flames"></g><g class="parts"></g>';
  els.steam = els.fx.querySelector('.steam');
  els.flames = els.fx.querySelector('.flames');
  els.parts = els.fx.querySelector('.parts');
  for (const d of DISHES) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ft-dish';
    b.dataset.id = d.id;
    b.innerHTML = `${pic('', 'ft-art')}<span class="ft-tent">${flag(d.id)}<span class="nm">${d.card}</span><span class="mk" aria-hidden="true"></span></span>`;
    b.addEventListener('click', () => { play('place'); showDish(d.id); });
    els.table.appendChild(b);
    els.dishes[d.id] = b;
    drawPlate(d.id);
  }
  const on = (node, fn, sound = 'click') => node.addEventListener('click', () => { if (sound) play(sound); fn(); });
  on(els.close, close);
  on(els.back, showTable);
  on(els.cardx, showTable);
  on(els.guess, startGame);
  on(els.pass, showPassport);
  on(els.prevDish, () => stepDish(-1), 'page');
  on(els.nextDish, () => stepDish(1), 'page');
  on(els.big, () => (cooking() ? cookStep() : taste()), null);
  on(els.taste, taste, null);
  on(els.prev, () => turnPage(-1), null);
  on(els.next, () => turnPage(1), null);
  els.sound.addEventListener('click', () => {
    store.muted = !store.muted;
    setMuted(store.muted);
    save();
    syncButtons();
    syncSound();
    play('click');
  });
  // A swipe across the card turns its page.
  let swipe = null;
  els.card.addEventListener('pointerdown', e => { if (!e.target.closest('button')) swipe = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  els.card.addEventListener('pointerup', e => {
    if (!swipe || swipe.id !== e.pointerId) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) turnPage(dx < 0 ? 1 : -1);
  });
  els.card.addEventListener('pointercancel', () => { swipe = null; });
  root.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('keydown', onKeyDown);
  addEventListener('resize', () => { if (isOpen) layout(); });
}

// --- opening and leaving --------------------------------------------------------------------------------
// Opens the scene at the table, or with dish `id` in front. From another scene
// (the big globe), `back` is where closing it goes: { label, go }. That scene has
// faded to black by then, so this one opens at once and fades in.
export function open(id, back = null) {
  if (isOpen || busy) return false;
  closeCloseup();
  if (!root) build();
  backTo = back;
  els.close.title = back?.label ?? 'Back to the parlor';
  els.close.setAttribute('aria-label', els.close.title);
  if (back) {
    els.fade.classList.add('on');
    show(id);
    after(0.05, () => els.fade.classList.remove('on'));
    return true;
  }
  busy = true;
  document.getElementById('fade')?.classList.add('on');
  after(0.4, () => {
    busy = false;
    show(id);
    document.getElementById('fade')?.classList.remove('on');
  });
  return true;
}

function show(id) {
  isOpen = true;
  root.hidden = false;
  document.body.classList.add('feasting');
  S.scene = 'feast';
  syncSound();
  syncPassport();
  closeOver();
  if (byId[id]) showDish(id); else showTable();
  layout();
  if (!byId[id]) showHint('Tap a dish for its story and recipe', 4.5);
  play('page', { gain: 0.5 });
}

export function close() {
  if (!isOpen || busy) return false;
  busy = true;
  els.fade.classList.add('on');
  after(0.35, () => {
    isOpen = false;
    busy = false;
    stopCook();
    endFlames();
    clearParts();
    closeOver();
    root.hidden = true;
    els.fade.classList.remove('on');
    document.body.classList.remove('feasting');
    S.scene = null;
    const back = backTo;
    backTo = null;
    back?.go();
  });
  return true;
}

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

// The passport's count, and the marks on the name cards.
function syncPassport() {
  const n = tasted();
  els.pass.querySelector('.lbl').innerHTML = `<span class="word">Passport </span>${n}/${N}`;
  els.pass.title = `Your passport: ${n} of ${N} stamped`;
  els.pass.setAttribute('aria-label', els.pass.title);
  for (const d of DISHES) {
    const t = has(d.id, TASTED), c = has(d.id, COOKED);
    els.dishes[d.id].querySelector('.mk').innerHTML = c ? goldStar : t ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#2c7440"/><path d="M7 12.4l3.600 3.600l6.600 -7.400" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>' : '';
    els.dishes[d.id].setAttribute('aria-label', `${d.name}, ${d.place}${t ? ', tasted' : ''}${c ? ', cooked' : ''}`);
  }
}

const drawPlate = id => { els.dishes[id].querySelector('.ft-art').innerHTML = whole(id, left[id]); };

// --- the layout ------------------------------------------------------------------------------------------
function layout() {
  const W = innerWidth, H = innerHeight;
  const top = Math.round(els.top.getBoundingClientRect().bottom + 6);
  const tall = W < H * 0.95, short = H < 480;
  root.style.setProperty('--vh', `${H}px`);     // (a phone's 100vh can be taller than what shows)
  root.classList.toggle('tall', tall);
  root.classList.toggle('short', short);
  root.classList.toggle('snug', !short && H < 660);
  // The table: two rows of six, or four rows of three when upright.
  const cols = tall ? 3 : 6, rows = N / cols, label = short ? 27 : W < 640 ? 32 : 36;
  const candles = clamp((H - top) * (tall ? 0.17 : 0.2), 30, 150), room = H - top - candles * 0.55 - 8;
  const scaleOf = r => lerp(BACK_ROW, 1, r / (rows - 1));
  const sum = Array.from({ length: rows }, (_, r) => scaleOf(r)).reduce((a, b) => a + b, 0);
  const w = Math.min((W - 12) / cols, (room - rows * label) / (sum * ART_H), 250);
  const gap = Math.max(0, (room - rows * label - w * ART_H * sum) / (rows + 0.5));
  root.classList.toggle('tiny', w * BACK_ROW < 104);     // no room for flag and name side by side
  const pitch = Math.min((W - 12) / cols, w * 1.18);
  let y = top + candles * 0.55 + gap * 0.6;
  live.steams = [];
  const bands = [];                       // the bare cloth between the rows: [y, height]
  DISHES.forEach((d, i) => {
    const r = Math.floor(i / cols), c = i % cols, s = scaleOf(r), dw = w * s;
    const x = W / 2 + (c - (cols - 1) / 2) * pitch * (rows > 1 ? s : 1) - dw / 2;
    Object.assign(els.dishes[d.id].style, { left: `${f1(x)}px`, top: `${f1(y)}px`, width: `${f1(dw)}px`, height: `${f1(dw * ART_H + label)}px` });
    if (STEAMS[d.id] != null) live.steams.push({ x: x + dw / 2, y: y + (STEAMS[d.id] + 66) / 92 * dw * ART_H, k: dw / 120, id: d.id });
    if (c === cols - 1) { y += dw * ART_H + label + gap; bands.push([y - gap * 0.42, gap]); }
  });
  drawRoom(W, H, top + candles, candles, bands);
  // A dish in front: beside its card, or above it when upright.
  const side = els.side.style, card = els.card.style;
  const nav = short ? 44 : 52, acts = short ? 44 : tall ? 50 : 96;
  let pw;
  if (tall) {
    pw = Math.min(W * 0.8, ((H - top) * 0.31) / ART_H, 460);
    const sh = Math.round(pw * ART_H + nav + acts);
    Object.assign(side, { left: '8px', top: `${top}px`, width: `${W - 16}px`, height: `${sh}px` });
    const cw = Math.min(W - 16, 640);
    Object.assign(card, { left: `${Math.round((W - cw) / 2)}px`, top: `${top + sh + 4}px`, width: `${cw}px`, height: `${H - top - sh - 12}px` });
  } else {
    const cw = Math.round(Math.min(W * 0.53, 680)), ch = Math.min(H - top - 8, 640), free = W - cw - 26;
    const cy = Math.round(top + (H - top - 8 - ch) / 2);
    pw = Math.min(free, (H - top - 8 - nav - acts) / ART_H, 620);
    const sh = Math.round(pw * ART_H + nav + acts);
    Object.assign(side, { left: '10px', top: `${Math.round(top + Math.max(0, (H - top - 8 - sh) / 2))}px`, width: `${free}px`, height: `${sh}px` });
    Object.assign(card, { left: `${W - cw - 10}px`, top: `${cy}px`, width: `${cw}px`, height: `${ch}px` });
  }
  Object.assign(els.big.style, { width: `${Math.round(pw)}px`, height: `${Math.round(pw * ART_H)}px` });
  placeHint();
  if (view !== 'dish') return;
  fitName();
  paginate();
}

// A long name is written smaller, to fit its card.
function fitName() {
  els.name.style.fontSize = '';
  let px = parseFloat(getComputedStyle(els.name).fontSize);
  while (els.name.scrollWidth > els.name.clientWidth && px > 11) els.name.style.fontSize = `${px -= 0.5}px`;
}

// The hint sits under the top bar: over the picture, not the card, when a dish is in front.
function placeHint() {
  const beside = view === 'dish' && !root.classList.contains('tall');
  const box = beside && els.side.getBoundingClientRect();
  els.hint.style.left = beside ? `${Math.round(box.left + box.width / 2)}px` : '50%';
  els.hint.style.maxWidth = beside ? `${Math.round(box.width)}px` : '';
}

// What is strewn on the cloth: a clementine, a pinecone, holly, cinnamon sticks, walnuts. (Each with where its shadow lies.)
const HOLLY = 'M0 0C2 -5 6 -4 7 -8C10 -6 13 -8 15 -6C14 -3 17 -1 15 1C12 1 11 4 8 3C5 5 2 3 0 0Z';
const BITS = [
  ['<circle r="10" fill="#d9660e"/><circle cx="-1.200" cy="-1.200" r="8.600" fill="#f08a1c"/><circle cx="-3.400" cy="-3.800" r="3.400" fill="#ffb95a" opacity=".8"/><path d="M0 -8.600Q6 -15 12 -11.600Q8 -6.600 0 -8.600Z" fill="#2f7a3e"/><path d="M0 -8.600Q6 -10.600 10.600 -11.200" stroke="#6ab06a" stroke-width=".7" fill="none"/>', 9],
  ['<path d="M0 -13C7 -11 10 -2 7 6C4 11 -4 11 -7 6C-10 -2 -7 -11 0 -13Z" fill="#4a2a16"/><g fill="#8a5a34" stroke="#3a1e0e" stroke-width=".6"><path d="M-3.400 -9.600q3.400 -3.400 6.800 0q-3.400 2.800 -6.800 0zM-6.600 -5q3 -3.600 6.400 0q-3.200 3 -6.400 0zM.2 -5q3 -3.600 6.400 0q-3.200 3 -6.400 0zM-3.700 -.6q3.700 -3.800 7.400 0q-3.700 3 -7.400 0zM-8 .4q2.400 -3.400 5 0q-2.400 3 -5 0zM3 .4q2.400 -3.400 5 0q-2.400 3 -5 0zM-6.400 4.600q3.200 -3.400 6.200 0q-3 2.800 -6.200 0zM.2 4.600q3.200 -3.400 6.200 0q-3 2.800 -6.200 0z"/></g>', 6],
  [`<path d="${HOLLY}" fill="#2f7a3e"/><path d="${HOLLY}" fill="#246636" transform="scale(-1 1) rotate(-14)"/><path d="M1 -.6L13 -3M-1 -.8L-12.600 .4" stroke="#8ac08a" stroke-width=".7"/><circle cx="-2" cy="1.400" r="3" fill="#b8141e"/><circle cx="2.600" cy="2.400" r="3" fill="#d3222c"/><circle cx=".6" cy="-2" r="2.800" fill="#d3222c"/><circle cx="-.4" cy="-3" r=".8" fill="#ffc4c4"/><circle cx="1.700" cy="1.400" r=".8" fill="#ffc4c4"/>`, 3.5],
  ['<g stroke-linecap="round"><path d="M-14 3L12 -7" stroke="#5e3016" stroke-width="5.400"/><path d="M-14 2.400L12 -7.600" stroke="#a8642e" stroke-width="3"/><path d="M-12 -5L14 4" stroke="#6e3a1a" stroke-width="5.400"/><path d="M-12 -5.600L14 3.400" stroke="#b8743a" stroke-width="3"/></g><path d="M-2.600 -5.400L4 1.800M3.400 -5.600L-2.400 2" stroke="#e8c46a" stroke-width="1.500"/><path d="M.6 -2C-4 -9 -8 -5 .6 -2C8 -8 9 -3 .6 -2Z" fill="none" stroke="#e8c46a" stroke-width="1.300"/>', 4.5],
  ['<g stroke="#6e3a16" stroke-width=".7"><path d="M-14 1C-13 -7 -2 -7 -1 1C-2 8 -13 8 -14 1Z" fill="#c08a4e"/><path d="M1 3C2 -4 12 -4 13 3C12 9 2 9 1 3Z" fill="#b27a40"/></g><path d="M-13.600 1Q-7.500 -2 -1.400 1M-11 -2.600q2 1.200 1.600 2.200M-6 -3.400q-1 1.600 .4 2.400M-10 4.600q1.400 -1.400 .8 -2.600M1.400 3Q7 .4 12.600 3M4 0q1.600 1 1.200 1.900M9 -.6q-.8 1.400 .2 2" stroke="#7a4a20" stroke-width=".9" fill="none"/><path d="M-11 -3.600Q-8 -5.400 -5 -4.600" stroke="#f0cd98" stroke-width="1.200" fill="none" stroke-linecap="round"/>', 7],
];

// The table: a red damask cloth with a gold edge, evergreens along the back
// of it, and candles.
function drawRoom(W, H, back, ch, bands) {
  const x0 = W * 0.03, x1 = W * 0.97, spread = Math.max(40, W * 0.12), n = Math.max(2, Math.min(4, Math.round(W / 320)));
  const out = [];
  out.push(`<defs><linearGradient id="ft-cloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e141c"/><stop offset=".3" stop-color="#96222b"/><stop offset="1" stop-color="#8a1c26"/></linearGradient>
    <radialGradient id="ft-pool" cx=".5" cy=".35" r=".75"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".22"/><stop offset="1" stop-color="#2a0408" stop-opacity=".35"/></radialGradient>
    <pattern id="ft-damask" width="64" height="44" patternUnits="userSpaceOnUse"><path d="M16 3C22 9 22 14 16 19C10 14 10 9 16 3ZM16 19C24 18 27 23 25 27C21 27 17 25 16 19C15 25 11 27 7 27C5 23 8 18 16 19ZM48 25C54 31 54 36 48 41C42 36 42 31 48 25Z" fill="#ffb8a8" opacity=".07"/></pattern>
    <linearGradient id="ft-taper" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fffdf4"/><stop offset=".45" stop-color="#f3e8cf"/><stop offset="1" stop-color="#c9b88e"/></linearGradient>
    <linearGradient id="ft-brassy" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fbe6a0"/><stop offset=".5" stop-color="#c9973a"/><stop offset="1" stop-color="#7a5418"/></linearGradient></defs>`);
  // The paneling behind.
  out.push(`<rect x="0" y="${f1(back - ch * 0.36)}" width="${W}" height="${f1(ch * 0.6)}" fill="#5e3a22"/><rect x="0" y="${f1(back - ch * 0.36)}" width="${W}" height="4" fill="#9a6a40"/><rect x="0" y="${f1(back - ch * 0.36 + 4)}" width="${W}" height="2" fill="#3a2212"/>`);
  const cloth = `M${f1(x0)} ${f1(back)}H${f1(x1)}L${f1(x1 + spread)} ${H}H${f1(x0 - spread)}Z`;
  out.push(`<path d="${cloth}" fill="#2a0c08" opacity=".5" transform="translate(0 -5)"/><path d="${cloth}" fill="url(#ft-cloth)"/><path d="${cloth}" fill="url(#ft-damask)"/><path d="${cloth}" fill="url(#ft-pool)"/>
    <path d="M${f1(x0 + 6)} ${f1(back + 5)}H${f1(x1 - 6)}" stroke="#e2b85a" stroke-width="2.200" opacity=".85"/><path d="M${f1(x0 + 6)} ${f1(back + 5)}L${f1(x0 - spread + 10)} ${H}M${f1(x1 - 6)} ${f1(back + 5)}L${f1(x1 + spread - 10)} ${H}" stroke="#e2b85a" stroke-width="2.200" opacity=".7"/>`);
  // Bits and pieces strewn between the rows, where there is room.
  const r = makeRng(12), bits = [];
  for (const [y, gap] of bands) {
    const s = clamp(gap / 50, 0, 1.4), count = Math.max(2, Math.round(W / 270));
    if (gap < 26) continue;
    for (let i = 0; i < count; i++) {
      // Now and then two together.
      const x = W * (i + 0.5) / count + (r() - 0.5) * W / count * 0.45, y0 = y + (r() - 0.5) * gap * 0.25, first = Math.floor(r() * BITS.length);
      for (let j = 0; j < (r() < 0.6 ? 2 : 1); j++) {
        const [art, foot] = BITS[(first + j * 2) % BITS.length];
        bits.push(`<g transform="translate(${f1(x + j * 25 * s)} ${f1(y0 + j * 5 * s)}) scale(${f1(s * 10) / 10})"><ellipse cx="1.500" cy="${foot}" rx="14" ry="4" fill="#2a0408" opacity=".4"/><g transform="rotate(${f1((r() - 0.5) * 40)})">${art}</g></g>`);
      }
    }
  }
  out.push(`<g class="bits">${bits.join('')}</g>`);
  // Evergreens: sprigs along the back, with berries and gold baubles.
  const k = clamp(ch / 90, 0.42, 1.15), step = 13 * k;
  let green = '', dark = '', dots = '';
  for (let x = x0 + 14, i = 0; x < x1 - 10; x += step, i++) {
    const y = back + 1 + Math.sin(i * 1.7) * 3 * k;
    for (let j = 0; j < 5; j++) {
      const a = -Math.PI * (0.12 + 0.19 * j) + Math.sin(i * 3.1 + j) * 0.2, L = (15 + 5 * Math.sin(i * 2.3 + j * 1.4)) * k;
      const s = `M${f1(x)} ${f1(y)}l${f1(Math.cos(a) * L * 1.15)} ${f1(Math.sin(a) * L)}`;
      if ((i + j) % 3) green += s; else dark += s;
    }
    if (i % 4 === 1) dots += `<circle cx="${f1(x)}" cy="${f1(y - 4 * k)}" r="${f1(2.7 * k)}" fill="#d3222c"/><circle cx="${f1(x - 0.9 * k)}" cy="${f1(y - 5 * k)}" r="${f1(0.8 * k)}" fill="#ffc4c4"/><circle cx="${f1(x + 5 * k)}" cy="${f1(y - 1 * k)}" r="${f1(2.500 * k)}" fill="#a8141e"/>`;
    if (i % 9 === 5) dots += `<circle cx="${f1(x)}" cy="${f1(y - 3 * k)}" r="${f1(6 * k)}" fill="#c8922e"/><circle cx="${f1(x - 1.200 * k)}" cy="${f1(y - 4.400 * k)}" r="${f1(4.300 * k)}" fill="#e8bc54"/><circle cx="${f1(x - 2.400 * k)}" cy="${f1(y - 5.600 * k)}" r="${f1(1.500 * k)}" fill="#fff3c8"/>`;
  }
  out.push(`<path d="${dark}" stroke="#17442a" stroke-width="${f1(2.600 * k)}" stroke-linecap="round" fill="none"/><path d="${green}" stroke="#2f7a44" stroke-width="${f1(2.300 * k)}" stroke-linecap="round" fill="none"/>${dots}`);
  // The candles stand behind the greenery's front, their feet hidden in it.
  live.flames = [];
  const tapers = [];
  for (let i = 0; i < n; i++) {
    const x = lerp(x0, x1, (i + 0.5) / n), h = ch * (i % 2 ? 0.5 : 0.6), cw = Math.max(5, ch * 0.075), y = back - 3;
    tapers.push(`<path d="M${f1(x - cw * 1.500)} ${f1(y - 5)}H${f1(x + cw * 1.500)}L${f1(x + cw * 0.700)} ${f1(y + 4)}H${f1(x - cw * 0.700)}Z" fill="url(#ft-brassy)"/><rect x="${f1(x - cw / 2)}" y="${f1(y - 5 - h)}" width="${f1(cw)}" height="${f1(h)}" fill="url(#ft-taper)"/><ellipse cx="${f1(x)}" cy="${f1(y - 5 - h)}" rx="${f1(cw / 2)}" ry="${f1(cw * 0.200)}" fill="#fffbea"/><path d="M${f1(x)} ${f1(y - 5 - h)}v${f1(-cw * 0.500)}" stroke="#2a1a10" stroke-width="1.200"/>`);
    live.flames.push({ x, y: y - 5 - h - cw * 0.3, k: cw / 5.4 });
  }
  setAttr(els.room, 'viewBox', `0 0 ${W} ${H}`);
  els.room.innerHTML = out[0] + out[1] + tapers.join('') + out.slice(2).join('');
  // What moves over it: the flames, and steam from the hot dishes.
  setAttr(els.live, 'viewBox', `0 0 ${W} ${H}`);
  els.live.innerHTML = live.flames.map(f => `<g transform="translate(${f1(f.x)} ${f1(f.y)}) scale(${f1(f.k * 10) / 10})"><g class="fl"><ellipse cx="0" cy="-8" rx="17" ry="19" fill="#ffc861" opacity=".13"/><ellipse cx="0" cy="-8" rx="9" ry="12" fill="#ffc861" opacity=".18"/><path d="M0 0C-4 -2 -4.600 -7 -2.200 -11C-1 -13.600 -.4 -15.600 0 -18C1.400 -15 4.400 -12 4.400 -7.400C4.400 -3 2.600 -.8 0 0Z" fill="#ffae3c"/><path d="M0 -1C-2.200 -2.600 -2.400 -6 -1 -8.600C0 -10.400 .2 -11.600 .2 -13C1.800 -10.600 2.600 -8 2.300 -5.400C2 -3 1.200 -1.600 0 -1Z" fill="#fff3b8"/></g></g>`).join('') +
    `<g class="st">${live.steams.map(() => '<path fill="none" stroke="#fff" stroke-linecap="round"/><path fill="none" stroke="#fff" stroke-linecap="round"/>').join('')}</g>`;
  live.flames.forEach((f, i) => { f.node = els.live.querySelectorAll('.fl')[i]; });
  live.steams.forEach((s, i) => { s.nodes = [...els.live.querySelectorAll('.st path')].slice(i * 2, i * 2 + 2); });
  update(now, 0, true);
}

// --- what moves by itself ---------------------------------------------------------------------------------
const wisp = (x, y, k, t, i) => {
  const a = Math.sin(t * 1.1 + i * 2.1) * 3.2 * k, b = Math.sin(t * 1.1 + i * 2.1 + 1.3) * 3.6 * k;
  return `M${f1(x)} ${f1(y)}c${f1(a)} ${f1(-4 * k)} ${f1(-a)} ${f1(-8 * k)} 0 ${f1(-12 * k)}s${f1(b)} ${f1(-7 * k)} ${f1(b * 0.5)} ${f1(-11 * k)}`;
};
const puff = (t, i) => (0.2 + 0.12 * Math.sin(t * 0.9 + i * 1.7)).toFixed(2);

function update(t, dt, all = false) {
  if (!isOpen && !all) return;
  now = t;
  const tt = still ? 3 : t;
  if (view === 'table' && over !== 'game' || all) {
    if (all || (every(3) && !reducedMotion)) {
      for (const [i, f] of live.flames.entries()) setAttr(f.node, 'transform', `scale(${(1 + 0.05 * Math.sin(tt * 7.3 + i * 2)).toFixed(3)} ${(1 + 0.09 * Math.sin(tt * 9.1 + i * 3.3) + 0.04 * Math.sin(tt * 17 + i)).toFixed(3)}) skewX(${(4 * Math.sin(tt * 3.7 + i * 1.9)).toFixed(2)})`);
      for (const [i, s] of live.steams.entries()) {
        const on = view === 'table' && left[s.id] > 0;
        s.nodes.forEach((n, j) => {
          setAttr(n, 'd', wisp(s.x + (j - 0.5) * 16 * s.k, s.y, s.k, tt, i * 2 + j));
          setAttr(n, 'stroke-width', f1(3 * s.k));
          setAttr(n, 'opacity', on ? puff(tt, i + j * 2) : 0);
        });
      }
    }
  }
  if (view !== 'dish' || !isOpen) return;
  // Steam over the dish in front.
  if (every(2)) {
    const y = STEAMS[cur], on = y != null && !cooking() && left[cur] > 0 && !lit;
    if (on !== !!els.steam.firstChild) els.steam.innerHTML = on ? '<path/><path/><path/>'.replace(/<path/g, '<path fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"') : '';
    if (on) [...els.steam.children].forEach((n, i) => { setAttr(n, 'd', wisp((i - 1) * 13, y, 1, reducedMotion ? 3 : tt, i)); setAttr(n, 'opacity', puff(reducedMotion ? 3 : tt, i)); });
  }
  // The pudding alight.
  if (lit) {
    lit.t += dt;
    const p = lit.t / FLAME_SECONDS;
    if (p >= 1) { endFlames(); say('The flames die down. Now, who’s for a slice?'); } else els.flames.innerHTML = brandyFlames(lit.t, Math.min(1, p * 6) * Math.min(1, (1 - p) * 3));
  }
  for (const b of [...live.parts]) {
    b.life -= dt;
    b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.life <= 0) { b.node.remove(); live.parts.splice(live.parts.indexOf(b), 1); continue; }
    setAttr(b.node, 'transform', `translate(${f1(b.x)} ${f1(b.y)}) scale(${b.star ? Math.sin(clamp(b.life / b.span, 0, 1) * Math.PI).toFixed(2) : 1})`);
    if (!b.star) setAttr(b.node, 'opacity', Math.min(1, b.life * 3).toFixed(2));
  }
}

// Crumbs flying off a helping, or stars as a plate fills again (at most 14 at once).
function throwParts(kind, n, color) {
  for (let i = 0; i < n && live.parts.length < 14; i++) {
    const star = kind === 'star', x = (rand() - 0.5) * (star ? 80 : 30), y = star ? -40 + rand() * 40 : -14 - rand() * 12, span = star ? 0.7 + rand() * 0.5 : 0.7;
    const node = el('g', { transform: `translate(${f1(x)} ${f1(y)}) scale(${star ? 0 : 1})` }, els.parts, star
      ? '<path d="M0 -4L1 -1L4 0L1 1L0 4L-1 1L-4 0L-1 -1Z" fill="#ffe28a"/>'
      : `<ellipse rx="${f1(0.8 + rand() * 0.9)}" ry="${f1(0.6 + rand() * 0.6)}" fill="${color}" stroke="#2a1206" stroke-width=".25" stroke-opacity=".5"/>`);
    live.parts.push({ node, x, y, vx: star ? 0 : (rand() - 0.5) * 70, vy: star ? -6 : -34 - rand() * 30, g: star ? 0 : 170, life: span, span, star });
  }
}
function clearParts() {
  live.parts.length = 0;
  if (els.parts) els.parts.innerHTML = '';
}

// --- moving between the table and a dish ----------------------------------------------------------------
function showTable() {
  const wasDish = view === 'dish';
  const was = view === 'dish' ? cur : null;
  stopCook();
  endFlames();
  clearParts();
  view = 'table';
  root.classList.remove('dishing');
  els.dish.hidden = true;
  els.sub.textContent = 'Twelve dishes from around the world';
  if (was) { drawPlate(was); els.dishes[was].focus({ preventScroll: true }); }
  if (wasDish) placeHint();
  update(now, 0, true);
}

function showDish(id) {
  const d = byId[id];
  if (!d) return false;
  stopCook();
  endFlames();
  clearParts();
  if (view === 'dish' && cur && cur !== id) drawPlate(cur);
  if (cur !== id) { cook = null; burnt = false; }
  cur = id;
  view = 'dish';
  root.classList.add('dishing');
  els.dish.hidden = false;
  els.name.textContent = d.name;
  els.sub.textContent = `${d.name}, ${d.place}`;
  els.steam.innerHTML = '';
  syncPlace();
  say('');
  buildCard(d);
  drawPic();
  layout();
  els.hint.classList.remove('show');
  update(now, 0, true);
  if (!root.contains(document.activeElement) || document.activeElement.closest('.ft-table, .ft-over')) els.big.focus({ preventScroll: true });
  return true;
}

const indexOf = id => DISHES.findIndex(d => d.id === id);
const stepDish = dir => showDish(DISHES[(indexOf(cur) + dir + N) % N].id);

// The place under the dish's name, with its flag and what you've earned.
function syncPlace() {
  const d = byId[cur];
  els.place.innerHTML = `${flag(cur)}<span>${d.place}</span>${has(cur, TASTED) ? `<span class="got" title="Tasted">${stamp(d, indexOf(cur))}</span>` : ''}${has(cur, COOKED) ? `<span class="got" title="Cooked">${goldStar}</span>` : ''}`;
}

// The big picture: the dish as it is, or the cooking at p through its stage.
function drawPic(p = 0) {
  els.pic.innerHTML = cooking() ? COOK[cur][cook.stage](p) : whole(cur, left[cur]);
  const d = byId[cur];
  const verb = cur === 'england' && !burnt && !lit && left[cur] === HELPINGS[cur] ? 'Set it alight' : d.taste.verb;
  els.taste.querySelector('.lbl').textContent = verb;
  els.taste.hidden = cooking();
  els.big.setAttribute('aria-label', cooking() ? `Cooking: ${d.cook[cook.stage].do}` : `${d.name}: ${verb.toLowerCase()}`);
}

const say = text => { els.say.textContent = text; };

// --- the recipe card -------------------------------------------------------------------------------------
function buildCard(d) {
  flows = {};
  els.tabs.innerHTML = '';
  const flow = html => pane => {
    pane.innerHTML = `<div class="ft-page"><div class="ft-flow">${html}</div></div>`;
    flows[pane.dataset.tab] = { page: pane.firstChild, flow: pane.querySelector('.ft-flow'), at: 0, count: 1 };
  };
  const r = d.recipe, want = tab;
  const list = r.ingredients.map(x => (x[0] === '#' ? `</ul><h4>${x.slice(1)}</h4><ul>` : `<li>${x}</li>`)).join('');
  tabset = null;
  const made = tabs(els.tabs, [
    { id: 'history', label: 'History', icon: PIC.history, build: flow(`<p class="ft-meta"><b>${d.local}</b>${d.say ? ` <span>(say “${d.say}”)</span>` : ''}<br><span>Eaten: ${d.when}</span></p>${d.history.map(p => `<p>${p}</p>`).join('')}`) },
    { id: 'ingredients', label: 'Ingredients', icon: PIC.ingredients, build: flow(`<p class="ft-meta"><b>Serves</b> ${r.serves}<br><b>Time</b> ${r.time}</p><ul>${list}</ul>`.replace('<ul></ul>', '')) },
    { id: 'method', label: 'Method', icon: PIC.method, build: flow(`<ol>${r.steps.map(s => `<li>${s}</li>`).join('')}</ol><p class="ft-tip"><b>Tip</b> ${r.tip}</p>`) },
    { id: 'cook', label: 'Cook it', icon: PIC.cook, build: pane => { pane.innerHTML = '<div class="ft-cook"></div>'; } },
  ], { onShow: id => { if (tabset) showTab(id); } });
  tabset = made;
  made.show(want);
}

function showTab(id) {
  const was = tab;
  tab = id;
  if (was === 'cook' && id !== 'cook') stopCook();
  if (id === 'cook') {
    if (!cook) cook = { id: cur, stage: 0, done: false, busy: false, stop: null };
    endFlames();
    drawCook();
    say('');
  }
  drawPic();
  if (view === 'dish') paginate();
}

// Lays the shown tab's text out in pages, as columns side by side in a window one page wide.
function paginate() {
  const f = flows[tab];
  if (!f) { els.pager.hidden = true; return; }
  els.pager.hidden = false;
  const w = f.page.clientWidth, h = f.page.clientHeight, pad = root.classList.contains('short') ? 14 : 18;
  if (!w) return;
  Object.assign(f.flow.style, { left: `${pad}px`, top: '12px', width: `${w - pad * 2}px`, height: `${h - 16}px`, columnWidth: `${w - pad * 2}px`, columnGap: `${pad * 2}px` });
  f.w = w;
  f.count = Math.max(1, Math.round((f.flow.scrollWidth + pad * 2) / w));
  f.at = clamp(f.at, 0, f.count - 1);
  placePage(f);
}

function placePage(f) {
  f.flow.style.transform = `translateX(${-f.at * f.w}px)`;
  els.pager.classList.toggle('single', f.count < 2);
  els.pno.textContent = f.count > 1 ? `Page ${f.at + 1} of ${f.count}` : '';
  els.prev.disabled = f.at <= 0;
  els.next.disabled = f.at >= f.count - 1;
}

function turnPage(dir) {
  const f = flows[tab];
  if (!f || over || view !== 'dish') return false;
  const to = f.at + dir;
  if (to < 0 || to >= f.count) return false;
  f.at = to;
  play('page');
  placePage(f);
  return true;
}

// --- tasting ---------------------------------------------------------------------------------------------
function taste() {
  if (!isOpen || view !== 'dish' || over || cooking()) return false;
  const id = cur, d = byId[id];
  if (left[id] <= 0) return false;            // empty: the next one is on its way
  if (id === 'england' && !burnt && !lit && left[id] === HELPINGS[id]) {
    lit = { t: 0 };
    burnt = true;
    els.dark.classList.add('on');
    play('whoomp');
    say('Lights down! The brandy burns blue.');
    drawPic();
    return true;
  }
  endFlames();
  left[id]--;
  bites[id] = (bites[id] || 0) + 1;
  play(d.taste.sound);
  throwParts('crumb', 9, d.taste.crumb);
  say(d.taste.notes[(bites[id] - 1) % d.taste.notes.length]);
  drawPic();
  if (!has(id, TASTED)) earn(id, TASTED, `Passport stamped: ${d.place}`);
  if (left[id] <= 0) {
    refills[id]?.();
    refills[id] = after(REFILL_SECONDS, () => {
      left[id] = HELPINGS[id];
      if (id === 'england') burnt = false;
      drawPlate(id);
      if (view !== 'dish' || cur !== id || !isOpen) return;
      if (!cooking()) { throwParts('star', 10); play('sparkle'); say('Here comes some more!'); }
      drawPic();
    });
  }
  return true;
}

function endFlames() {
  lit = null;
  els.dark?.classList.remove('on');
  if (els.flames) els.flames.innerHTML = '';
}

// Marks a page of the passport, says so, and celebrates when it's full.
function earn(id, bit, text) {
  store.passport[id] = (store.passport[id] || 0) | bit;
  save();
  syncPassport();
  syncPlace();
  if (bit === TASTED) after(0.25, () => play('thud'));
  const n = tasted();
  showHint(bit === TASTED ? `${text} (${n} of ${N})` : text, 2.6);
  if (bit === TASTED && n === N) after(1.6, () => { if (isOpen && view === 'dish') showFull(); });
}

// --- cooking ----------------------------------------------------------------------------------------------
const cooking = () => view === 'dish' && tab === 'cook' && !!cook && !cook.done;

function stopCook() {
  if (!cook) return;
  cook.stop?.();
  if (cook.busy) cook.busy = false;            // the step starts over when you come back to it
  cook.stop = null;
  els.pic?.parentNode.querySelectorAll('.ft-old').forEach(n => n.remove());
}

function drawCook() {
  const box = els.tabs.querySelector('.ft-cook'), steps = byId[cur].cook;
  if (!box) return;
  const d = byId[cur], dots = steps.map((_, i) => `<li class="${cook.done || i < cook.stage ? 'done' : i === cook.stage ? 'now' : ''}"></li>`).join('');
  if (cook.done) {
    box.innerHTML = `<ol class="ft-dots" aria-hidden="true">${dots}</ol><div class="ft-served">${goldStar}<h3>Dinner is served!</h3></div><p class="ft-text">You cooked it: ${d.name}, from ${d.place.replace(/^The/, 'the')}. There’s a gold star in your passport.</p><div class="ft-row"><button type="button" class="ft-go ft-again">Cook it again</button><button type="button" class="ft-go plain ft-real">The real recipe</button></div>`;
    box.querySelector('.ft-again').addEventListener('click', () => { play('click'); cook = { id: cur, stage: 0, done: false, busy: false, stop: null }; drawCook(); drawPic(); focusGo(); });
    box.querySelector('.ft-real').addEventListener('click', () => { play('click'); tabset.show('method', true); });
    return;
  }
  const s = steps[cook.stage];
  box.innerHTML = `<ol class="ft-dots" aria-hidden="true">${dots}</ol><p class="ft-stepno">Step ${cook.stage + 1} of ${steps.length}</p><p class="ft-text" aria-live="polite">${s.text}</p><div class="ft-row"><button type="button" class="ft-go">${s.do}</button></div>`;
  box.querySelector('.ft-go').addEventListener('click', cookStep);
}
const focusGo = () => els.tabs.querySelector('.ft-go')?.focus({ preventScroll: true });

// Does the step on show: its picture moves, and then the next step's fades in.
function cookStep() {
  if (!cooking() || cook.busy || over) return false;
  const c = cook, d = byId[cur], stages = COOK[cur], last = c.stage === stages.length - 1;
  const hadFocus = els.tabs.contains(document.activeElement);
  c.busy = true;
  const go = els.tabs.querySelector('.ft-go');
  go?.setAttribute('aria-disabled', 'true');
  play(d.cook[c.stage].sound);
  let shown = -1;
  c.stop = tween(reducedMotion ? 0.3 : STEP_SECONDS, p => {
    if (p < 1 && !every(2)) return;            // 30 pictures a second are plenty
    if (p === shown) return;
    shown = p;
    els.pic.innerHTML = stages[c.stage](p);
  }, { done: () => {
    c.stop = after(STEP_PAUSE, () => {
      c.busy = false;
      c.stop = null;
      if (last) {
        c.done = true;
        left[cur] = HELPINGS[cur];
        if (cur === 'england') burnt = true;
        play('tada');
        throwParts('star', 12);
        drawCook();
        drawPic();
        if (!has(cur, COOKED)) earn(cur, COOKED, `A gold star for your ${d.name}!`);
      } else {
        fadeOld();
        c.stage++;
        drawCook();
        drawPic(0);
      }
      if (hadFocus) focusGo();
    });
  } });
  return true;
}

// Leaves the picture as it is in front of the next one, fading out.
function fadeOld() {
  const old = els.pic.cloneNode(true);
  old.setAttribute('class', 'ft-pic ft-old');
  els.pic.after(old);
  tween(0.35, p => { old.style.opacity = (1 - p).toFixed(2); }, { done: () => old.remove() });
}

// --- the cards over the table: the passport and the game --------------------------------------------------
function openOver(kind, title, html, cls = '') {
  over = kind;
  root.classList.toggle('gaming', kind === 'game');
  els.over.className = `ft-over ${cls}`;
  els.over.setAttribute('role', 'dialog');
  els.over.setAttribute('aria-label', title);
  els.over.innerHTML = `<div class="ft-panel" tabindex="-1"><div class="ft-head"><h2>${title}</h2><button type="button" class="ft-x" aria-label="Close" title="Close">${ICONS.close}</button></div><div class="ft-body">${html}</div></div>`;
  els.over.hidden = false;
  els.over.querySelector('.ft-x').addEventListener('click', () => { play('click'); closeOver(); });
  els.hint.classList.remove('show');
}

function closeOver() {
  const was = over;
  over = null;
  game = null;
  sure = false;
  sureOff?.();
  root.classList.remove('gaming');
  els.over.hidden = true;
  els.over.innerHTML = '';
  if (was && isOpen) (was === 'game' ? els.guess : els.pass).focus({ preventScroll: true });
}

function showPassport() {
  stopCook();
  const n = tasted(), stars = DISHES.filter(d => has(d.id, COOKED)).length;
  openOver('passport', 'Your passport', `
    <p class="ft-lead">${n === N ? 'Every page is stamped!' : 'Taste a dish to stamp its page. Cook it to earn a gold star.'} <b>${n} of ${N}</b> stamped, <b>${stars}</b> ${stars === 1 ? 'star' : 'stars'}.</p>
    <div class="ft-pages">${DISHES.map((d, i) => `<button type="button" class="ft-visa${has(d.id, TASTED) ? ' has' : ''}" data-id="${d.id}" aria-label="${d.place}: ${d.name}${has(d.id, TASTED) ? ', tasted' : ', not tasted yet'}${has(d.id, COOKED) ? ', cooked' : ''}">${flag(d.id)}<span class="pl">${d.place.replace(/^The /, '')}</span><span class="sp">${has(d.id, TASTED) ? stamp(d, i) : ''}${has(d.id, COOKED) ? `<span class="star">${goldStar}</span>` : ''}</span></button>`).join('')}</div>
    <div class="ft-row end"><button type="button" class="ft-go plain ft-reset"${n || stars ? '' : ' hidden'}>Start again</button></div>`, 'passport');
  els.over.querySelectorAll('.ft-visa').forEach(b => b.addEventListener('click', () => { play('page'); closeOver(); showDish(b.dataset.id); }));
  const reset = els.over.querySelector('.ft-reset');
  reset.addEventListener('click', () => {
    play('click');
    if (!sure) {
      sure = true;
      reset.textContent = 'Clear every stamp? Tap again';
      sureOff = after(4, () => { sure = false; reset.textContent = 'Start again'; });
      return;
    }
    sureOff?.();
    sure = false;
    store.passport = {};
    save();
    syncPassport();
    if (view === 'dish') syncPlace();
    play('page');
    showPassport();
  });
  (els.over.querySelector('.ft-visa:not(.has)') || els.over.querySelector('.ft-visa')).focus({ preventScroll: true });
}

function showFull() {
  stopCook();
  openOver('full', 'All around the world!', `
    <div class="ft-party">${DISHES.map((d, i) => `<span style="--i:${i}">${stamp(d, i)}</span>`).join('')}</div>
    <p class="ft-lead">You’ve tasted Christmas in all twelve places. Merry Christmas, God Jul, Feliz Navidad, Buon Natale, Maligayang Pasko!</p>
    <div class="ft-row"><button type="button" class="ft-go ft-see">See your passport</button></div>`, 'full');
  play('tada');
  after(0.5, () => play('sparkle'));
  const b = els.over.querySelector('.ft-see');
  b.addEventListener('click', () => { play('click'); showPassport(); });
  b.focus({ preventScroll: true });
}

// --- guess the country -------------------------------------------------------------------------------------
const shuffle = list => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

function startGame() {
  stopCook();
  endFlames();
  game = { order: shuffle(DISHES).slice(0, ROUNDS), at: 0, score: 0, answered: null, options: [] };
  round();
}

function round() {
  const d = game.order[game.at];
  game.answered = null;
  game.options = shuffle([d, ...shuffle(DISHES.filter(x => x !== d)).slice(0, CHOICES - 1)]);
  openOver('game', 'Guess the country', `
    <div class="ft-quiz">${pic(whole(d.id), 'ft-qpic')}
      <div class="ft-ask"><p class="ft-stepno">Dish ${game.at + 1} of ${ROUNDS} · Score ${game.score}</p>
        <p class="ft-text ft-clue" aria-live="polite">${d.clue}</p>
        <div class="ft-flags">${game.options.map(o => `<button type="button" class="ft-flagbtn" data-id="${o.id}">${flag(o.id)}<span>${o.place}</span></button>`).join('')}</div>
        <div class="ft-row"><button type="button" class="ft-go ft-nextq" hidden></button></div></div></div>`, 'game');
  els.over.querySelectorAll('.ft-flagbtn').forEach(b => b.addEventListener('click', () => answer(b.dataset.id)));
  els.over.querySelector('.ft-nextq').addEventListener('click', () => { play('click'); nextRound(); });
  els.over.querySelector('.ft-panel').focus({ preventScroll: true });   // (not a flag: that would look like a hint)
}

function answer(id) {
  if (!game || game.answered) return false;
  const d = game.order[game.at], right = id === d.id;
  game.answered = id;
  if (right) game.score++;
  play(right ? 'ding' : 'wobble');
  els.over.querySelectorAll('.ft-flagbtn').forEach(b => {
    b.setAttribute('aria-disabled', 'true');
    if (b.dataset.id === d.id) b.classList.add('right');
    else if (b.dataset.id === id) b.classList.add('wrong');
  });
  els.over.querySelector('.ft-stepno').textContent = `Dish ${game.at + 1} of ${ROUNDS} · Score ${game.score}`;
  const place = d.place.replace(/^The/, 'the');
  els.over.querySelector('.ft-clue').innerHTML = right ? `<b>Yes! ${d.name}, from ${place}.</b> ${d.fact}` : `<b>Not quite: ${d.name}, from ${place}.</b> ${d.fact}`;
  const next = els.over.querySelector('.ft-nextq');
  next.textContent = game.at + 1 < ROUNDS ? 'Next dish' : 'See your score';
  next.hidden = false;
  next.focus({ preventScroll: true });
  return true;
}

function nextRound() {
  if (!game?.answered) return false;
  if (game.at + 1 < ROUNDS) { game.at++; round(); return true; }
  const { score } = game, best = store.feastBest, record = score > best;
  if (record) { store.feastBest = score; save(); }
  const line = score === ROUNDS ? 'A perfect score! You know your Christmas dinners.' : score >= 6 ? 'Very well traveled!' : score >= 3 ? 'Not bad at all. Have another look around the table.' : 'Plenty still to taste! The table is full of clues.';
  openOver('game', 'Guess the country', `
    <div class="ft-result"><p class="ft-score"><b>${score}</b> out of ${ROUNDS}</p><p class="ft-text">${line}</p><p class="ft-best">${record && best ? 'A new best!' : `Your best: ${Math.max(best, score)} out of ${ROUNDS}`}</p>
    <div class="ft-row"><button type="button" class="ft-go ft-more">Play again</button><button type="button" class="ft-go plain ft-done">Back to the table</button></div></div>`, 'game');
  game = null;
  play(score >= 6 ? 'tada' : 'place');
  els.over.querySelector('.ft-more').addEventListener('click', () => { play('click'); startGame(); });
  els.over.querySelector('.ft-done').addEventListener('click', () => { play('click'); closeOver(); showTable(); });
  els.over.querySelector('.ft-more').focus({ preventScroll: true });
  return true;
}

// --- keys --------------------------------------------------------------------------------------------------
function onKeyDown(e) {
  if (!isOpen || busy || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape') {
    play('click');
    if (over) closeOver(); else if (view === 'dish') showTable(); else close();
    e.preventDefault();
    return;
  }
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!step) return;
  if (over) {
    // The arrows move among the card's choices.
    const list = [...els.over.querySelectorAll('.ft-visa, .ft-flagbtn')];
    if (list.length) { moveFocus(list, step); e.preventDefault(); }
    return;
  }
  if (view === 'dish') {
    if (step[0]) { turnPage(step[0]); e.preventDefault(); }
    return;
  }
  moveFocus(DISHES.map(d => els.dishes[d.id]), step);
  e.preventDefault();
}

// Moves the focus to the next thing in a grid, that way.
function moveFocus(list, [dx, dy]) {
  const i = list.indexOf(document.activeElement);
  if (i < 0) { list[0].focus({ preventScroll: true }); return; }
  const y0 = list[0].getBoundingClientRect().top;
  const cols = list.filter(n => Math.abs(n.getBoundingClientRect().top - y0) < 4).length;
  list[i + dx + dy * cols]?.focus({ preventScroll: true });
}

export const feastApi = {
  open, close, showTable, showDish, stepDish, taste, cookStep, turnPage, showPassport, showFull, startGame, answer, nextRound,
  tab: id => tabset?.show(id), els: () => els, left, STEPS: Object.fromEntries(DISHES.map(d => [d.id, d.cook.length])), STAGES: Object.fromEntries(DISHES.map(d => [d.id, COOK[d.id]?.length])),
  get isOpen() { return isOpen; }, get busy() { return busy; }, get view() { return view; }, get over() { return over; }, get cur() { return cur; }, get currentTab() { return tab; },
  get cook() { return cook; }, get game() { return game; }, get lit() { return lit; }, get flow() { return flows[tab]; },
};
