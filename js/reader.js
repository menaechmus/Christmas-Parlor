// Reading a book from the bookcase: an open book over the room, two pages on
// a wide screen and one on a narrow one. Turn pages by tapping either side,
// swiping, or with the arrow keys; jump to a chapter from the menu. Each
// book remembers its page.

import { store, save } from './core/store.js';
import { play } from './core/sound.js';

export const READABLE = {
  carol: { title: 'A Christmas Carol', author: 'Charles Dickens', year: 1843, color: '#7a1a1e', spine: 'A CHRISTMAS CAROL' },
  chimes: { title: 'The Chimes', author: 'Charles Dickens', year: 1844, color: '#1f4a34', spine: 'THE CHIMES' },
  cricket: { title: 'The Cricket on the Hearth', author: 'Charles Dickens', year: 1845, color: '#2a3a5e', spine: 'CRICKET ON THE HEARTH' },
  night: { title: 'A Visit from St. Nicholas', author: 'Clement Clarke Moore', year: 1823, color: '#6a1a3a', spine: '’TWAS THE NIGHT' },
  magi: { title: 'The Gift of the Magi', author: 'O. Henry', year: 1905, color: '#3a5a2a', spine: 'GIFT OF THE MAGI' },
  firtree: { title: 'The Fir-Tree', author: 'Hans Christian Andersen', year: 1844, color: '#1a4a4a', spine: 'THE FIR-TREE' },
};

const texts = new Map();
let root = null, els = {}, state = null;

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function build() {
  root = document.createElement('div');
  root.id = 'reader';
  root.className = 'reader';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'rb-title');
  root.innerHTML = `
    <div class="rb-top">
      <span id="rb-title" class="rb-title-text"></span>
      <select class="rb-chapters" aria-label="Chapter"></select>
      <button type="button" class="rb-close tool">Put it back</button>
    </div>
    <div class="rb-book">
      <button type="button" class="rb-prev" aria-label="Previous page">‹</button>
      <div class="rb-spread" aria-live="polite">
        <div class="rb-flow"></div>
        <div class="rb-turn" aria-hidden="true"></div>
        <span class="rb-num rb-l" aria-hidden="true"></span><span class="rb-num rb-r" aria-hidden="true"></span>
      </div>
      <button type="button" class="rb-next" aria-label="Next page">›</button>
    </div>
    <p class="rb-status" aria-live="polite"></p>`;
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  els = { title: q('#rb-title'), chapters: q('.rb-chapters'), close: q('.rb-close'), book: q('.rb-book'), spread: q('.rb-spread'), flow: q('.rb-flow'),
          turn: q('.rb-turn'), numL: q('.rb-l'), numR: q('.rb-r'), prev: q('.rb-prev'), next: q('.rb-next'), status: q('.rb-status') };
  els.close.addEventListener('click', closeBook);
  els.prev.addEventListener('click', () => turn(-1));
  els.next.addEventListener('click', () => turn(1));
  els.chapters.addEventListener('change', () => goChapter(Number(els.chapters.value)));
  let down = null;
  els.spread.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  els.spread.addEventListener('pointerup', e => {
    if (!down) return;
    const dx = e.clientX - down.x;
    down = null;
    if (Math.abs(dx) > 40) { turn(dx < 0 ? 1 : -1); return; }
    const box = els.spread.getBoundingClientRect();
    turn(e.clientX < box.left + box.width / 2 ? -1 : 1);
  });
  root.addEventListener('keydown', onKey);
  addEventListener('resize', () => { if (state) layout(true); });
}

function onKey(e) {
  if (e.target.closest('select')) { if (e.key === 'Escape') closeBook(); return; }
  const k = e.key;
  if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !e.target.closest('button'))) turn(1);
  else if (k === 'ArrowLeft' || k === 'PageUp') turn(-1);
  else if (k === 'Home') go(0);
  else if (k === 'End') go(state.count - 1);
  else if (k === 'Escape') closeBook();
  else return;
  e.preventDefault();
  e.stopPropagation();
}

function parse(text, info) {
  const lines = text.split('\n');
  let verse = false;
  let html = `<div class="rb-titlepage"><div class="rb-orn">❦</div><h1>${esc(info.title)}</h1><p class="rb-by">${esc(info.author)}</p><p class="rb-year">${info.year}</p><div class="rb-orn">✦ ✦ ✦</div><p class="rb-lib">from the Christmas Parlor library</p></div>`;
  let afterHeading = true;
  for (const line of lines) {
    if (line.startsWith('# ') || line.startsWith('@ ')) continue;
    if (line.startsWith('% verse')) { verse = true; continue; }
    if (line.startsWith('## ')) { html += `<h2>${esc(line.slice(3))}</h2>`; afterHeading = true; continue; }
    if (!line.trim()) continue;
    const cls = [verse ? 'verse' : '', afterHeading ? 'first' : ''].filter(Boolean).join(' ');
    html += `<p${cls ? ` class="${cls}"` : ''}>${esc(line)}</p>`;
    afterHeading = false;
  }
  return html + '<p class="rb-end">❦ The End ❦</p>';
}

export async function openBook(id, onClose) {
  if (!root) build();
  const info = READABLE[id];
  state = { id, info, page: 0, count: 1, pages: 2, onClose, ready: false };
  document.body.classList.add('reading');
  root.hidden = false;
  root.style.setProperty('--cover', info.color);
  els.title.textContent = `${info.title} — ${info.author}`;
  els.flow.innerHTML = '<p class="rb-loading">Opening the book…</p>';
  els.chapters.innerHTML = '';
  els.close.focus();
  play('page');
  try {
    if (!texts.has(id)) {
      const res = await fetch(`books/${id}.txt`);
      if (!res.ok) throw new Error(res.status);
      texts.set(id, await res.text());
    }
  } catch {
    els.flow.innerHTML = '<p class="rb-loading">This book could not be opened just now.</p>';
    return;
  }
  if (!state || state.id !== id) return;
  els.flow.innerHTML = parse(texts.get(id), info);
  const heads = [...els.flow.querySelectorAll('h2')];
  els.chapters.hidden = heads.length < 2;
  els.chapters.innerHTML = heads.map((h, i) => `<option value="${i}">${esc(h.textContent)}</option>`).join('');
  const saved = store.books[id] ?? 0;
  layout(false);
  go(Math.min(saved, state.count - 1), false);
  state.ready = true;
}

// Sizes the book to the screen and counts its pages.
function layout(keep) {
  const vw = innerWidth, vh = innerHeight;
  const two = vw >= 760 && vh >= 420;
  const pages = two ? 2 : 1;
  const W = two ? Math.min(vw - 130, 1120) : Math.min(vw - 64, 540);
  const H = two ? Math.min(vh - 120, W * 0.7) : Math.min(vh - 130, W * 1.5);
  const pageW = Math.floor(W / pages);
  const pad = Math.round(Math.max(18, pageW * 0.08));
  const fraction = keep && state.count > 1 ? state.page / state.count : null;
  Object.assign(els.spread.style, { width: `${pageW * pages}px`, height: `${Math.round(H)}px` });
  els.spread.classList.toggle('two', two);
  Object.assign(els.flow.style, {
    left: `${pad}px`, top: `${Math.round(pad * 1.1)}px`, width: `${pageW - pad * 2}px`, height: `${Math.round(H - pad * 2.6)}px`,
    columnWidth: `${pageW - pad * 2}px`, columnGap: `${pad * 2}px`, fontSize: `${two ? 17 : 16}px`,
  });
  state.pageW = pageW;
  state.pages = pages;
  state.count = Math.max(1, Math.round((els.flow.scrollWidth + pad * 2) / pageW));
  if (fraction !== null) go(Math.round(fraction * state.count), false);
  else place();
}

function place() {
  const { page, pageW, pages, count } = state;
  els.flow.style.transform = `translateX(${-page * pageW}px)`;
  els.numL.textContent = page + 1;
  els.numR.textContent = pages === 2 && page + 2 <= count ? page + 2 : '';
  els.prev.disabled = page <= 0;
  els.next.disabled = page + pages >= count;
  els.status.textContent = `Page ${page + 1} of ${count}`;
  // Which chapter are we in?
  const heads = [...els.flow.querySelectorAll('h2')];
  let current = 0;
  heads.forEach((h, i) => { if (Math.floor(h.offsetLeft / pageW + 0.01) <= page + pages - 1) current = i; });
  if (heads.length) els.chapters.value = String(current);
  store.books[state.id] = page;
  save();
}

function go(page, animate = true, dir = 1) {
  const p = Math.max(0, Math.min(state.count - 1, page));
  const aligned = state.pages === 2 ? p - (p % 2) : p;
  if (animate && aligned !== state.page) flip(dir);
  state.page = aligned;
  if (animate) setTimeout(place, 180); else place();
}

export function turn(dir) {
  if (!state?.ready) return;
  const next = state.page + dir * state.pages;
  if (next < 0 || next >= state.count) return;
  play('page');
  go(next, true, dir);
}

function goChapter(i) {
  const h = els.flow.querySelectorAll('h2')[i];
  if (!h) return;
  play('page');
  go(Math.floor(h.offsetLeft / state.pageW + 0.01), true, 1);
}

function flip(dir) {
  const t = els.turn;
  t.className = 'rb-turn';
  void t.offsetWidth;
  t.classList.add(dir > 0 ? 'fwd' : 'back', state.pages === 2 ? 'two' : 'one');
}

export function closeBook() {
  if (!state) return;
  const done = state.onClose;
  state = null;
  root.hidden = true;
  document.body.classList.remove('reading');
  play('page');
  done?.();
}

export const readerApi = { get state() { return state; }, turn, closeBook, openBook };
