// Five stockings hung from the mantel. In the close-up you can give each a
// name (embroidered on the cuff) and fill it: tap a gift for the chosen
// stocking or drag it onto any of them. Peek inside to see what's there.

import { el, g, f1 } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wallMatrix, wrapNear } from '../core/pano.js';
import { onFrame, tween, after, still } from '../core/loop.js';
import { hit, setLabel } from '../core/input.js';
import { roomCam, nearView } from '../core/camera.js';
import { store, save } from '../core/store.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { openCloseup, button, toast, choiceRow, relabel, tabs, fitPanel } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { part } from './room.js';
import { MANTEL } from './fireplace.js';

const W = 'A';
const US = [-64, -32, 0, 32, 64];
const HOOK_H = MANTEL.h - 8;
const DEPTH = 23;

export const GIFTS = {
  cane: { name: 'Candy cane', art: `<path d="M1.5 6V-6C1.5 -9 -3 -9 -3 -6.2" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M1.5 6V-6C1.5 -9 -3 -9 -3 -6.2" stroke="#d42a33" stroke-width="1.8" fill="none" stroke-dasharray="1.1 1.1"/>` },
  orange: { name: 'Orange', art: `<circle cy="-2" r="4" fill="#f39c1a"/><circle cx="-1.2" cy="-3.2" r="1" fill="#ffd28a" opacity=".7"/><path d="M0 -6l1.5 -1.5" stroke="#3a6a2a" stroke-width=".8"/><ellipse cx="1.8" cy="-7" rx="1.4" ry=".6" fill="#3a8a3a"/>` },
  soldier: { name: 'Toy soldier', art: `<rect x="-2.4" y="-12" width="4.8" height="6" rx="1" fill="#1a1a2a"/><circle cy="-4.5" r="2.4" fill="#f3cfa8"/><circle cx="-.8" cy="-4.8" r=".35" fill="#222"/><circle cx=".8" cy="-4.8" r=".35" fill="#222"/><rect x="-2.6" y="-2" width="5.2" height="6" fill="#c1272d"/><path d="M-2.6 0h5.2" stroke="#f1cf6a" stroke-width=".6"/>` },
  yoyo: { name: 'Yo-yo', art: `<circle cy="-3" r="3.6" fill="#2f6fb0"/><circle cy="-3" r="1.4" fill="#f1cf6a"/><path d="M0 -3V-11" stroke="#fff" stroke-width=".4"/>` },
  harmonica: { name: 'Harmonica', art: `<rect x="-5" y="-6" width="10" height="3.6" rx=".6" fill="#c9ccd4"/><path d="M-4 -4.2h8" stroke="#555" stroke-width=".5" stroke-dasharray=".6 .6"/>` },
  coal: { name: 'Lump of coal', art: `<path d="M-3.5 -1L-2.5 -4.5L1 -5.5L3.8 -3L3 0L-1 .8Z" fill="#1e1e22"/><path d="M-1.5 -4l2 -1" stroke="#555" stroke-width=".5"/>` },
  mouse: { name: 'Sugar mouse', art: `<path d="M-4 0C-4 -4 0 -6 3 -3L5 -2L3 0Z" fill="#f7b6c8"/><circle cx="1" cy="-4.4" r="1" fill="#f7b6c8"/><circle cx="3.6" cy="-2.2" r=".3" fill="#222"/><path d="M-4 0q-2 1 -3 -1" stroke="#c46a8a" stroke-width=".4" fill="none"/>` },
  bell: { name: 'Jingle bell', art: `<circle cy="-3" r="3" fill="url(#brass)"/><path d="M-2.4 -3h4.8" stroke="#7a5418" stroke-width=".5"/><circle cy="-1.6" r=".5" fill="#5a3a10"/>` },
};

const STYLES = [
  { body: '#c1272d', heel: '#fbf6ea', pat: 'flakes', name: '#2f6a3c' },
  { body: '#2f6a3c', heel: '#c1272d', pat: 'stripes', name: '#c1272d' },
  { body: 'url(#plaid)', heel: '#2f5a3c', pat: 'none', name: '#c1272d' },
  { body: '#f2e8d2', heel: '#c1272d', pat: 'trees', name: '#c1272d' },
  { body: '#a51c24', heel: '#e0b040', pat: 'zigzag', name: '#2f6a3c' },
];
const SHAPE = 'M-7 10H7V36C7 42 4 46 -2 46H-17C-22 46 -24 43 -24 40C-24 36 -20 34 -15 34H-7Z';

const socks = [];
let selected = 0;

export function init() {
  const root = part('back', 0);
  root.insertAdjacentHTML('beforeend', `<defs><clipPath id="sock-clip"><path d="${SHAPE}"/></clipPath>
    <linearGradient id="sockShade" x1="-26" y1="0" x2="14" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient></defs>`);
  US.forEach((u, i) => socks.push(build(root, u, i)));
  onFrame(sway, 40);
}

function patternFor(style) {
  switch (style.pat) {
    case 'flakes': return [14, 22, 30, 40].map((y, i) => `<g transform="translate(${i % 2 ? 3 : -3} ${y})" stroke="#fff" stroke-width=".6" opacity=".8"><path d="M0 -2.2V2.2M-1.9 -1.1L1.9 1.1M-1.9 1.1L1.9 -1.1"/></g>`).join('') + `<g transform="translate(-16 41)" stroke="#fff" stroke-width=".6" opacity=".8"><path d="M0 -2.2V2.2M-1.9 -1.1L1.9 1.1M-1.9 1.1L1.9 -1.1"/></g>`;
    case 'stripes': return [14, 20, 26, 32, 38, 44].map(y => `<rect x="-26" y="${y}" width="40" height="2.6" fill="#c1272d" opacity=".9"/>`).join('');
    case 'trees': return [16, 27].map((y, i) => `<path d="M${i ? 2 : -2} ${y}l3 6h-6z" fill="#2f6a3c"/>`).join('') + `<path d="M-13 38l2.6 5h-5.2z" fill="#2f6a3c"/><circle cx="3" cy="40" r="1.2" fill="#c1272d"/>`;
    case 'zigzag': return `<path d="M-7 18l3.5 3l3.5 -3l3.5 3l3.5 -3M-7 28l3.5 3l3.5 -3l3.5 3l3.5 -3M-24 40l3.5 3l3.5 -3l3.5 3l3.5 -3l3.5 3l3.5 -3l3.5 3" stroke="#2f6a3c" stroke-width="1.6" fill="none"/>`;
    default: return '';
  }
}

function build(root, u, i) {
  const style = STYLES[i];
  const holder = g(root, { transform: `${wallMatrix(W, u, HOOK_H, DEPTH)} scale(.8)` });
  const swing = g(holder);
  const gifts = g(swing);
  const sock = g(swing);
  sock.innerHTML = `
    <path d="M-1 0C-1 2 1 2 1 4V9" stroke="#8a6a3a" stroke-width=".8" fill="none"/>
    <path d="${SHAPE}" fill="${style.body}"/>
    <g clip-path="url(#sock-clip)">${patternFor(style)}
      <path d="M2 36C3 41 6 44 8 46V30Z" fill="${style.heel}"/>
      <path d="M-17 33C-22 34 -26 38 -25 47H-15C-17 43 -18 38 -17 33Z" fill="${style.heel}"/>
      <rect x="-26" y="10" width="40" height="40" fill="url(#sockShade)"/></g>
    <path d="${SHAPE}" fill="none" stroke="#000" stroke-opacity=".25" stroke-width=".5"/>
    <path d="M-9.5 3.5Q-9.5 1.5 -7 1.6H7Q9.5 1.5 9.5 3.5V10.5Q9.5 12.4 7 12.2H-7Q-9.5 12.4 -9.5 10.5Z" fill="#fbf8f0"/>
    <path d="M-9 11.8q1.5 1.4 3 0t3 0t3 0t3 0t3 0t3 0" stroke="#e6dfcf" stroke-width="1" fill="none"/>`;
  const name = el('text', { x: 0, y: 8.8, 'font-size': 5, 'text-anchor': 'middle', 'font-family': 'Georgia, "Times New Roman", serif', 'font-style': 'italic', 'font-weight': 'bold', fill: style.name }, sock);
  // A brass hook on the mantel's edge.
  holder.insertAdjacentHTML('afterbegin', `<path d="M-1.5 -3h3v2c0 2 -1.5 2.5 -1.5 4" stroke="url(#brass)" stroke-width="1.2" fill="none"/>`);
  const item = { u, i, holder, swing, sock, gifts, name, phase: i * 1.3, kick: 0 };
  hit(holder, {
    label: '',
    size: 22,
    closeup,
    tap: () => {
      selected = i;
      item.kick = 1;
      play('jingle', screen(item, 20), { gain: 0.3 });
      if (S.focus?.id !== 'stockings') openCloseup(closeup);
      else refreshPanel();
    },
  });
  refresh(item);
  return item;
}

const screen = (item, y = 0) => {
  const p = wallPoint(W, item.u, HOOK_H - y, DEPTH);
  return { x: wrapNear(p.x, roomCam.cx), y: p.y };
};

function refresh(item) {
  const data = store.stockings[item.i];
  const text = data.name || '';
  item.name.textContent = text;
  if (text.length > 6) {
    item.name.setAttribute('textLength', Math.min(17, text.length * 2.6));
    item.name.setAttribute('lengthAdjust', 'spacingAndGlyphs');
  } else item.name.removeAttribute('textLength');
  const shown = data.gifts.slice(-3);
  item.gifts.innerHTML = shown.map((id, j) => `<g transform="translate(${-4 + j * 4} ${1 - (j % 2) * 2}) rotate(${-14 + j * 14})">${GIFTS[id]?.art ?? ''}</g>`).join('');
  item.sock.setAttribute('transform', `scale(${(1 + Math.min(4, data.gifts.length) * 0.03).toFixed(3)} 1)`);
  setLabel(item.holder, `Stocking${text ? ` for ${text}` : ''}${data.gifts.length ? `, with ${data.gifts.length} gift${data.gifts.length > 1 ? 's' : ''}` : ', empty'}`);
}

function sway(t, dt) {
  if (!nearView(0, 300)) return;
  for (const s of socks) {
    s.kick = Math.max(0, s.kick - dt * 0.8);
    const a = still ? 0 : Math.sin(t * 0.7 + s.phase) * 1.2 + Math.sin(t * 6) * 9 * s.kick * s.kick;
    s.swing.setAttribute('transform', `rotate(${a.toFixed(2)})`);
  }
}

function giveGift(i, id) {
  const data = store.stockings[i];
  if (data.gifts.length >= 8) { toast('That stocking is full!'); return false; }
  data.gifts.push(id);
  save();
  const s = socks[i];
  refresh(s);
  s.kick = 0.7;
  const p = screen(s, 4);
  play('place', p);
  emit('sparkle', p.x, p.y, 6, { spread: 40 });
  refreshPanel();
  return true;
}

function peek(i) {
  const s = socks[i];
  const data = store.stockings[i];
  if (!data.gifts.length) { toast('Nothing in there yet.'); return; }
  play('sparkle', screen(s));
  data.gifts.forEach((id, j) => after(j * 0.18, () => {
    const pop = g(S.layers.drag);
    const p = screen(s, 2);
    const k = wallPoint(W, s.u, HOOK_H, DEPTH).k * 1.5;
    g(pop, { transform: `scale(${k.toFixed(3)})` }, GIFTS[id]?.art ?? '');
    const dx = (j - (data.gifts.length - 1) / 2) * 16 * k;
    tween(2.2, q => {
      const up = q < 0.3 ? q / 0.3 : q > 0.75 ? (1 - q) / 0.25 : 1;
      pop.setAttribute('transform', `translate(${f1(p.x + dx * up)} ${f1(p.y - up * 22 * k)})`);
      pop.setAttribute('opacity', q > 0.85 ? ((1 - q) / 0.15).toFixed(2) : '1');
    }, { done: () => pop.remove() });
  }));
}

// --- close-up -------------------------------------------------------------------------------
let panelBox = null;
const closeup = {
  id: 'stockings',
  title: 'Stockings',
  rect: () => {
    const a = wallPoint(W, -100, 140), b = wallPoint(W, 100, 66, DEPTH);
    return { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y };
  },
  pad: 0.04,
  panel(box) {
    panelBox = box;
    buildPanel(box);
    return () => { panelBox = null; };
  },
};

// A stocking's picture for the panel, in its own colours and pattern.
const sockIcon = i => {
  const style = STYLES[i];
  return icon('-28 -1 42 50', `<path d="${SHAPE}" fill="${style.body}"/>
    <g clip-path="url(#sock-clip)">${patternFor(style)}<path d="M2 36C3 41 6 44 8 46V30Z" fill="${style.heel}"/>
      <path d="M-17 33C-22 34 -26 38 -25 47H-15C-17 43 -18 38 -17 33Z" fill="${style.heel}"/></g>
    <path d="${SHAPE}" fill="none" stroke="#000" stroke-opacity=".3" stroke-width=".6"/>
    <path d="M-9.5 3.5Q-9.5 1.5 -7 1.6H7Q9.5 1.5 9.5 3.5V10.5Q9.5 12.4 7 12.2H-7Q-9.5 12.4 -9.5 10.5Z" fill="#fbf8f0"/>`);
};

// Two tabs: which stocking (and whose name is on it), and the gifts to put in it.
function buildPanel(box) {
  box.replaceChildren();
  const label = i => store.stockings[i].name || `Stocking ${i + 1}`;
  const brass = '<defs><linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fbe39a"/><stop offset="1" stop-color="#9a6b1f"/></linearGradient></defs>';
  tabs(box, [
    { id: 'stockings', label: 'Stockings', icon: sockIcon(selected), build: pane => {
      const pick = choiceRow(pane, '', store.stockings.map((st, i) => ({ id: i, label: label(i), icon: sockIcon(i) })), selected, id => {
        selected = Number(id); socks[selected].kick = 0.6; buildPanel(box);
      });
      const field = document.createElement('label');
      field.className = 'field';
      field.innerHTML = `<span>Name</span><input type="text" maxlength="10" autocomplete="off" spellcheck="false" placeholder="Who is it for?">`;
      const input = field.querySelector('input');
      input.value = store.stockings[selected].name;
      input.addEventListener('input', () => {
        store.stockings[selected].name = input.value.slice(0, 10);
        save();
        refresh(socks[selected]);
        relabel(pick.children[selected], label(selected));
      });
      pane.appendChild(field);
    } },
    { id: 'gifts', label: 'Gifts', icon: icon('-8 -13 16 18', brass + GIFTS.cane.art), build: pane => {
      const h = document.createElement('h3');
      h.textContent = `For ${label(selected)}: tap a gift, or drag it onto a stocking`;
      pane.appendChild(h);
      const pal = document.createElement('div');
      pal.className = 'palette';
      for (const [id, gift] of Object.entries(GIFTS)) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'item';
        b.setAttribute('aria-label', `Put a ${gift.name.toLowerCase()} in the stocking`);
        b.innerHTML = `<svg viewBox="-8 -13 16 18">${brass}${gift.art}</svg>`;
        giftDrag(b, id);
        pal.appendChild(b);
      }
      pane.appendChild(pal);
      const tools = document.createElement('div');
      tools.className = 'tools';
      pane.appendChild(tools);
      const n = store.stockings[selected].gifts.length;
      button(tools, `Peek inside${n ? ` (${n})` : ''}`, () => peek(selected), '', ICON.peek);
      button(tools, 'Empty it', () => {
        store.stockings[selected].gifts = [];
        save();
        refresh(socks[selected]);
        play('pop');
        buildPanel(box);
      }, 'warn', ICON.empty);
    } },
  ]);
  fitPanel();
}

function refreshPanel() { if (panelBox) buildPanel(panelBox); }

function giftDrag(b, id) {
  let ghost = null, start = null;
  b.addEventListener('pointerdown', e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} start = { x: e.clientX, y: e.clientY }; });
  b.addEventListener('pointermove', e => {
    if (!start) return;
    if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) {
      ghost = g(S.layers.drag);
      g(ghost, { transform: `scale(${(wallPoint(W, 0, HOOK_H, DEPTH).k * 1.6).toFixed(3)})` }, GIFTS[id].art);
    }
    if (ghost) { const p = roomCam.toLogical(e.clientX, e.clientY); ghost.setAttribute('transform', `translate(${f1(p.x)} ${f1(p.y - 30)})`); }
  });
  const end = e => {
    if (!start) return;
    start = null;
    if (!ghost) { giveGift(selected, id); return; }
    ghost.remove();
    ghost = null;
    const p = roomCam.toLogical(e.clientX, e.clientY - 30);
    // The stocking nearest the drop, if close enough.
    let best = -1, bestD = Infinity;
    socks.forEach((s, i) => {
      const c = screen(s, 24);
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    const k = wallPoint(W, 0, HOOK_H, DEPTH).k;
    if (best >= 0 && bestD < 30 * k) { selected = best; giveGift(best, id); }
    else play('pop');
  };
  b.addEventListener('pointerup', end);
  b.addEventListener('pointercancel', () => { ghost?.remove(); ghost = null; start = null; });
}

export const stockingsApi = { socks, giveGift, closeup };
