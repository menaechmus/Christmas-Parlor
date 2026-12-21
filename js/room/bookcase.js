// A tall walnut bookcase in the middle of wall C. Its shelves mix books with
// Christmas ornaments: a snow globe to shake, a little village house whose
// lights go on and off, a candle, a bowl of pine cones, a bottle-brush tree,
// a reindeer, a toy drum, a framed photo, a brass bell and a poinsettia. The
// Christmas books (gold titles) can be taken down and read.

import { g, f1, makeRng, setAttr } from '../core/util.js';
import { wallPoint, wallMatrix } from '../core/pano.js';
import { onFrame, tween, time, still } from '../core/loop.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { openCloseup, button } from '../core/ui.js';
import { bookIcon } from '../core/icons.js';
import { part } from './room.js';
import { nearView } from '../core/camera.js';
import { poinsettia, CONE, ball } from './decor.js';
import { flame, TAPER } from './flame.js';
import { openBook, READABLE } from '../reader.js';

const W = 'C', DEPTH = 34;
const R = (lx, ly) => wallPoint(W, lx, -ly, DEPTH);
const rng = makeRng(4411);
const SPINES = ['#7a1a1e', '#2f5a3c', '#1f3a5e', '#5a3a1e', '#6a2a4a', '#3a4a2a', '#8a5a1e', '#4a1a14', '#26404a'];
let globeFlakes = null, globeT = -10, houseLit = true, houseWins = null, candle = null;

export function init() {
  const root = part('back', 3000);
  const art = g(root, { transform: wallMatrix(W, 0, 0, DEPTH) });
  art.innerHTML = `
    <defs><linearGradient id="bcWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3e2414"/><stop offset=".5" stop-color="#6e4428"/><stop offset="1" stop-color="#3a2212"/></linearGradient>
      <linearGradient id="bcBack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e120a"/><stop offset="1" stop-color="#3a2414"/></linearGradient>
      <linearGradient id="shelfShade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
    <ellipse cx="0" cy="1" rx="64" ry="5" fill="url(#shadow)"/>
    <rect x="-56" y="-216" width="112" height="216" fill="url(#bcWood)"/>
    <rect x="-48" y="-206" width="96" height="146" fill="url(#bcBack)"/>
    ${[-100, -140, -180].map(y => `<rect x="-48" y="${y}" width="96" height="10" fill="url(#shelfShade)"/>`).join('')}
    <rect x="-60" y="-220" width="120" height="6" fill="#5a3420"/><rect x="-62" y="-224" width="124" height="4" fill="#7a4a2c"/>
    <path d="M-58 -214h116" stroke="#a87a4e" stroke-width="1"/>
    <rect x="-58" y="-9" width="116" height="9" fill="#3a2212"/>
    <rect x="-50" y="-58" width="47" height="49" fill="#5e3a22"/><rect x="3" y="-58" width="47" height="49" fill="#5e3a22"/>
    <rect x="-44" y="-52" width="35" height="37" fill="none" stroke="#3a2212" stroke-width="1.4"/><rect x="9" y="-52" width="35" height="37" fill="none" stroke="#3a2212" stroke-width="1.4"/>
    <rect x="-44" y="-52" width="35" height="37" fill="none" stroke="#8a5a36" stroke-width=".6" transform="translate(.8 .8)"/><rect x="9" y="-52" width="35" height="37" fill="none" stroke="#8a5a36" stroke-width=".6" transform="translate(.8 .8)"/>
    <circle cx="-6" cy="-33" r="1.6" fill="url(#brass)"/><circle cx="6" cy="-33" r="1.6" fill="url(#brass)"/>
    <rect x="-52" y="-62" width="104" height="4" fill="#7a4a2c"/>
    ${[-100, -140, -180].map(y => `<rect x="-48" y="${y - 2}" width="96" height="2.4" fill="#7a4a2c"/><rect x="-48" y="${y - 2}" width="96" height=".6" fill="#a87a4e"/>`).join('')}`;
  const shelves = g(art);
  shelf(shelves, -62, [
    { book: 4 }, { book: 3 }, { drum: true }, { book: 5 }, { book: 4, lean: 12 }, { gap: 3 }, { cones: true }, { book: 3 }, { book: 4 }, { book: 3 },
  ]);
  shelf(shelves, -100, [
    { read: 'carol' }, { read: 'chimes' }, { read: 'cricket' }, { gap: 2 }, { house: true }, { gap: 2 }, { candle: true }, { gap: 3 }, { book: 3 }, { book: 4 }, { book: 3, lean: -10 },
  ]);
  shelf(shelves, -140, [
    { globe: true }, { gap: 3 }, { read: 'night' }, { read: 'magi' }, { read: 'firtree' }, { gap: 3 }, { deer: true }, { gap: 2 }, { plant: true },
  ]);
  shelf(shelves, -180, [
    { stack: true }, { gap: 4 }, { brush: true }, { gap: 3 }, { photo: true }, { gap: 4 }, { bell: true }, { gap: 3 }, { book: 3 }, { book: 3 }, { book: 4 },
  ]);
  const bodyHit = g(art);
  bodyHit.innerHTML = '<rect x="-56" y="-58" width="112" height="58" fill="#000" opacity="0"/>';
  hit(bodyHit, { label: 'Bookcase: choose a book to read', size: 50, tap: () => openCloseup(closeup), closeup });
  onFrame(update, 45);
}

// Lays out a shelf from left to right; base is its floor (local y).
function shelf(root, base, items) {
  let x = -46;
  for (const it of items) {
    if (it.gap) { x += it.gap; continue; }
    if (it.read) { x += readable(root, x, base, it.read); continue; }
    if (it.book) {
      const w = it.book * (0.9 + rng() * 0.3), h = 24 + rng() * 9;
      const color = SPINES[Math.floor(rng() * SPINES.length)];
      const lean = it.lean || 0;
      const b = g(root, { transform: lean ? `rotate(${lean} ${f1(lean > 0 ? x : x + w)} ${base})` : null });
      b.innerHTML = spine(x, base, w, h, color);
      x += w + (lean ? 3 : 0.3);
      continue;
    }
    x += ornament(root, x, base, it);
  }
}

function spine(x, base, w, h, color, title = '') {
  return `<rect x="${f1(x)}" y="${f1(base - h)}" width="${f1(w)}" height="${f1(h)}" fill="${color}"/>
    <rect x="${f1(x)}" y="${f1(base - h)}" width="${f1(w * 0.3)}" height="${f1(h)}" fill="#fff" opacity=".08"/>
    <rect x="${f1(x + w * 0.75)}" y="${f1(base - h)}" width="${f1(w * 0.25)}" height="${f1(h)}" fill="#000" opacity=".2"/>
    <path d="M${f1(x)} ${f1(base - h + 2.5)}h${f1(w)}M${f1(x)} ${f1(base - h + 3.6)}h${f1(w)}M${f1(x)} ${f1(base - 3)}h${f1(w)}" stroke="#e0b040" stroke-width=".35" opacity=".85"/>
    ${title ? `<text transform="translate(${f1(x + w / 2 + 0.9)} ${f1(base - 5)}) rotate(-90)" font-size="2.3" font-family="Georgia, serif" fill="#f1d27a" letter-spacing=".05">${title}</text>` : ''}`;
}

function readable(root, x, base, id) {
  const book = READABLE[id];
  const w = 4.6, h = 30;
  const node = g(root);
  node.innerHTML = spine(x, base, w, h, book.color, book.spine);
  hit(node, {
    label: `Read ${book.title} by ${book.author}`,
    size: 12,
    closeup,
    tap: () => takeDown(node, id),
  });
  return w + 0.4;
}

function takeDown(node, id) {
  play('page', R(0, -120));
  tween(0.3, p => node.setAttribute('transform', `translate(0 ${(-p * 9).toFixed(2)})`), {
    done: () => openBook(id, () => tween(0.3, p => node.setAttribute('transform', `translate(0 ${(-(1 - p) * 9).toFixed(2)})`))),
  });
}

function ornament(root, x, base, it) {
  const n = g(root, { transform: `translate(${f1(x)} ${base})` });
  if (it.globe) {
    n.innerHTML = `<path d="M0 0h12l-1.4 -3.6h-9.2z" fill="#5a3418"/><circle cx="6" cy="-10" r="6.6" fill="#cfe6ff" opacity=".55"/>
      <path d="M2.4 -5.2l2 -4.4l2 4.4zM6.4 -5.2l2.2 -5.4l2.2 5.4z" fill="#2f6a3c"/><path d="M0.6 -5h10.8" stroke="#fff" stroke-width="1.6"/>
      <g class="gflakes" fill="#fff">${Array.from({ length: 9 }, () => '<circle r=".35"/>').join('')}</g>
      <circle cx="4" cy="-13" r="2" fill="#fff" opacity=".4"/>`;
    globeFlakes = [...n.querySelectorAll('.gflakes circle')];
    hit(n, { label: 'Snow globe: shake it', size: 12, tap: () => { globeT = time.t; play('sparkle', R(x + 6, base)); } });
    return 12;
  }
  if (it.house) {
    n.innerHTML = `<rect x="1" y="-11" width="12" height="11" fill="#f4efe2"/><path d="M0 -10.6L7 -17L14 -10.6Z" fill="#a51c26"/>
      <path d="M-.4 -10.4L7 -17.4L14.4 -10.4" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/>
      <rect x="10" y="-17" width="2.4" height="4" fill="#a51c26"/><rect x="5.6" y="-5.6" width="2.8" height="5.6" fill="#5a3418"/>
      <g class="wins"><rect x="2.4" y="-8.6" width="2.4" height="2.4" fill="#ffd27a"/><rect x="9.2" y="-8.6" width="2.4" height="2.4" fill="#ffd27a"/></g>
      <path d="M0 0h14" stroke="#fff" stroke-width="1.2"/>`;
    houseWins = n.querySelector('.wins');
    hit(n, { label: 'Little village house: switch its lights', size: 12, tap: () => { houseLit = !houseLit; houseWins.setAttribute('opacity', houseLit ? '1' : '0.15'); play('click', R(x + 7, base)); } });
    return 14;
  }
  if (it.candle) {
    n.innerHTML = TAPER(14);
    const tip = R(x + 4, base - 19);
    candle = flame(part('back', 3000), tip.x, tip.y, tip.k, { size: 0.8, glow: 7, light: 110 });
    hit(n, { label: 'Candle: blow it out or light it', size: 10, tap: () => { candle.lit = !candle.lit; if (!candle.lit) emit('smoke', tip.x, tip.y, 4, { vy: -20, spread: 8 }); play(candle.lit ? 'pop' : 'sigh', tip, { gain: 0.5 }); } });
    n.setAttribute('transform', `translate(${f1(x + 4)} ${base})`);
    return 8;
  }
  if (it.cones) {
    n.innerHTML = `<path d="M0 -4h14c0 3 -3 4 -7 4s-7 -1 -7 -4z" fill="#a8743f"/><g transform="translate(3.4 -6) scale(.9)">${CONE}</g><g transform="translate(9.6 -6.2) rotate(30) scale(.85)">${CONE}</g><g transform="translate(6.6 -8.4) rotate(-20) scale(.8)">${CONE}</g>
      <g transform="translate(7 -3.6) scale(.5)">${ball('#c1272d')}</g>`;
    hit(n, { label: 'Bowl of pine cones', size: 10, tap: () => { const p = R(x + 7, base - 6); emit('sparkle', p.x, p.y, 6, { spread: 40 }); play('sparkle', p); } });
    return 14;
  }
  if (it.drum) {
    n.innerHTML = `<ellipse cx="6" cy="-10" rx="6" ry="1.8" fill="#f4efe2"/><path d="M0 -10v8c0 2.4 12 2.4 12 0v-8" fill="#c1272d"/>
      <path d="M0 -8l3 5l3 -5l3 5l3 -5" stroke="#e0b040" stroke-width=".6" fill="none"/><path d="M1 -12l9 -5M11 -12l-8 -6" stroke="#d9b07a" stroke-width=".9" stroke-linecap="round"/>`;
    hit(n, { label: 'Toy drum: rat-a-tat', size: 10, tap: () => play('thump', R(x + 6, base - 6)) });
    return 13;
  }
  if (it.deer) {
    n.innerHTML = `<path d="M2 -7c0 -3 7 -3 9 -1l1.6 -4l1.4 .4l-1 4.6c0 2 -1 3 -2 3v4h-1.2v-3.6h-5v3.6h-1.2v-3.8c-1.2 -.4 -1.6 -1.6 -1.6 -3.2z" fill="#8a5a34"/>
      <path d="M13 -12l-1 -3M13 -12l2 -3.4M12.6 -13.6l-1.6 -.6M14.4 -14l1.4 -1" stroke="#5a3418" stroke-width=".5" fill="none"/>
      <circle cx="14.4" cy="-10.6" r=".5" fill="#c1272d"/><path d="M5 -6.6q3 1.4 6 0" stroke="#c1272d" stroke-width=".6" fill="none"/><circle cx="8" cy="-5.6" r=".5" fill="url(#brass)"/>`;
    hit(n, { label: 'Reindeer figure', size: 10, tap: () => play('sleigh', R(x + 8, base - 6)) });
    return 16;
  }
  if (it.plant) {
    const p = g(n, { transform: 'translate(7 0) scale(.42)' });
    poinsettia(p, { seed: 21 });
    return 14;
  }
  if (it.stack) {
    n.innerHTML = [0, 1, 2].map(i => `<rect x="${i % 2}" y="${-3.2 * (i + 1)}" width="${18 - i * 2}" height="3.1" fill="${SPINES[(i * 3 + 1) % SPINES.length]}"/><path d="M${i % 2} ${-3.2 * (i + 1) + 1.5}h${18 - i * 2}" stroke="#e0b040" stroke-width=".3"/>`).join('');
    return 18;
  }
  if (it.brush) {
    n.innerHTML = `<rect x="4" y="-3" width="4" height="3" fill="#8a5a34"/><path d="M6 -19l5 16h-10z" fill="#3a7a46"/><path d="M6 -19l2.6 8h-5.2z" fill="#4a9a56"/>
      <circle cx="4.4" cy="-9" r=".6" fill="#c1272d"/><circle cx="7.6" cy="-6" r=".6" fill="#e0b040"/><circle cx="6" cy="-13" r=".5" fill="#fff"/>`;
    return 12;
  }
  if (it.photo) {
    n.innerHTML = `<rect x="0" y="-13" width="10" height="13" fill="url(#gilt)"/><rect x="1.4" y="-11.6" width="7.2" height="10.2" fill="#d9cdb4"/>
      <circle cx="3.6" cy="-7.4" r="1.2" fill="#5a4a3a"/><circle cx="6.4" cy="-7" r="1.2" fill="#5a4a3a"/><path d="M2 -1.4c0 -3 3.2 -3 3.2 0M4.8 -1.4c0 -3 3.2 -3 3.2 0" fill="#5a4a3a"/>`;
    return 10;
  }
  if (it.bell) {
    n.innerHTML = `<path d="M1 -1C1 -7 2.5 -9 5 -9C7.5 -9 9 -7 9 -1L10 0H0Z" fill="url(#brass)"/><circle cx="5" cy="-10" r="1" fill="url(#brass)"/><path d="M3 -6q2 -1 4 0" stroke="#fff6c8" stroke-width=".4" fill="none"/>`;
    hit(n, { label: 'Brass bell: ring it', size: 10, tap: () => { play('jingle', R(x + 5, base - 5)); tween(0.6, p => n.setAttribute('transform', `translate(${f1(x)} ${base}) rotate(${(Math.sin(p * 20) * 12 * (1 - p)).toFixed(1)} 5 -10)`)); } });
    return 10;
  }
  return 0;
}

function update(t) {
  // The snow globe's flakes drift, while the bookcase can be seen.
  if (!globeFlakes || still || !nearView(R(0, -120).x, 150)) return;
  const e = t - globeT;
  const swirl = e < 6 ? Math.exp(-e * 0.5) : 0;
  globeFlakes.forEach((c, i) => {
    const a = t * (0.4 + swirl * 4) + i * 2.1;
    const r = 1.4 + (i % 3) * 1.4;
    const settle = 1 - swirl;
    setAttr(c, 'cx', f1(6 + Math.cos(a) * r * (0.4 + swirl)));
    setAttr(c, 'cy', f1(-10 + Math.sin(a * 1.3) * r * swirl + settle * (4 - (i % 3))));
  });
}

const closeup = {
  id: 'bookcase',
  title: 'The bookcase',
  rect: () => {
    const a = R(-66, -228), b = R(66, 0);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  },
  pad: 0.02,
  panel(box) {
    box.insertAdjacentHTML('beforeend', '<p>The books with gold titles can be read. Tap one on the shelf, or choose here.</p>');
    const tools = document.createElement('div');
    tools.className = 'tools';
    box.appendChild(tools);
    for (const [id, b] of Object.entries(READABLE)) button(tools, `<i>${b.title}</i>`, () => openBook(id), '', bookIcon(b.color));
  },
};

export const bookcaseApi = { closeup };
