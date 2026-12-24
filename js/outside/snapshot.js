// "Take a picture", from the decorating tray (decorate.js): the cabin and what
// stands round it, 1920 x 1080, with the date, to save or share. The outdoor
// picture (#world) is copied, cut down to what is in the shot, drawn as an
// image on a canvas, and shown on a card first. Nothing leaves the device
// unless you share it.

import { f1, clamp } from '../core/util.js';
import { S } from '../core/scene.js';
import { cullApi } from '../core/cull.js';
import { clockNow } from '../core/clock.js';
import { play } from '../core/sound.js';
import { toast, ICONS } from '../core/ui.js';
import { ICON, icon } from '../core/icons.js';
import { wx } from './weather.js';
import { items, drawAll } from './yarddecor.js';

const W = 1920, H = 1080;
const HOUSE = { x0: -762, x1: -16 };         // the cabin, its birches and its chimney
const NEAR = 420;                            // how far from it something may stand and still be in the picture
const FOOT = 790;                            // the bottom of the picture, in yard units: snow enough below the lawn for the greeting

// What the picture takes in: 16:9 round the cabin and what stands near it.
function frame() {
  let { x0, x1 } = HOUSE;
  for (const it of items) {
    if (it.x < HOUSE.x0 - NEAR || it.x > HOUSE.x1 + NEAR || it.piece) continue;
    x0 = Math.min(x0, it.x - it.def.w * 0.62);
    x1 = Math.max(x1, it.x + it.def.w * 0.62);
  }
  const pad = 26, w = Math.max(1000, x1 - x0 + pad * 2), h = w * H / W, mid = (x0 + x1) / 2;
  return { x: mid - w / 2, y: FOOT - h, w, h };
}

// The daylight and the clouds' grey on the picture (a CSS filter, world.js) as an SVG one, which every browser can draw into an image.
function asFilter(css) {
  const v = name => Number(css.match(new RegExp(`${name}\\(([\\d.]+)\\)`))?.[1] ?? (name === 'sepia' ? 0 : 1));
  const b = v('brightness'), a = clamp(1 - v('sepia'), 0, 1);
  const m = [0.393 + 0.607 * a, 0.769 - 0.769 * a, 0.189 - 0.189 * a, 0.349 - 0.349 * a, 0.686 + 0.314 * a, 0.168 - 0.168 * a, 0.272 - 0.272 * a, 0.534 - 0.534 * a, 0.131 + 0.869 * a].map(n => n.toFixed(4));
  return `<filter id="snap-light" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
    <feColorMatrix type="matrix" values="${b} 0 0 0 0 0 ${b} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/><feColorMatrix type="saturate" values="${v('saturate')}"/>
    <feColorMatrix type="matrix" values="${m[0]} ${m[1]} ${m[2]} 0 0 ${m[3]} ${m[4]} ${m[5]} 0 0 ${m[6]} ${m[7]} ${m[8]} 0 0 0 0 0 1 0"/></filter>`;
}

// The outdoor picture as SVG text, only what is in the shot.
function copyWorld(box) {
  const out = cullApi.items.filter(it => it.known && (it.x1 < box.x - 60 || it.x0 > box.x + box.w + 60)).map(it => it.node);
  for (const n of out) n.setAttribute('data-out', '');
  const svg = S.worldSvg.cloneNode(true);
  for (const n of out) n.removeAttribute('data-out');
  // (#L-outside is what stands just outside the parlor's windows, left out of the yard by the page's styles.)
  for (const n of svg.querySelectorAll('[data-out], #L-outside, .decor-overlay, .snowballs, .snowballs-beyond')) n.remove();
  for (const n of svg.querySelectorAll('[style]')) n.style.visibility = '';        // (hidden only because it was off the screen: cull.js)
  // The layers may be shifted a whole turn of the world (pano.js): here they are at home.
  for (const n of svg.children) if (n.id.startsWith('W-')) { n.removeAttribute('transform'); n.style.removeProperty('transform'); }
  svg.removeAttribute('style');
  for (const [k, v] of Object.entries({ xmlns: 'http://www.w3.org/2000/svg', width: W, height: H, viewBox: `${f1(box.x)} ${f1(box.y)} ${f1(box.w)} ${f1(box.h)}`, preserveAspectRatio: 'xMidYMid slice' })) svg.setAttribute(k, v);
  const defs = svg.querySelector('defs'), css = S.worldSvg.style.filter;
  if (css) {
    defs.insertAdjacentHTML('beforeend', asFilter(css));
    const all = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    all.append(...[...svg.children].filter(n => n !== defs));
    all.setAttribute('filter', 'url(#snap-light)');
    svg.append(all);
    // (The filter covers just the shot, not all the yard.)
    const f = svg.querySelector('#snap-light');
    for (const [k, v] of Object.entries({ filterUnits: 'userSpaceOnUse', x: f1(box.x), y: f1(box.y), width: f1(box.w), height: f1(box.h) })) f.setAttribute(k, v);
  }
  const text = new XMLSerializer().serializeToString(svg);
  // A gradient it uses that is defined elsewhere on the page comes along too.
  const missing = [...new Set([...text.matchAll(/url\((?:&quot;|")?#([\w-]+)/g)].map(m => m[1]))].filter(id => !svg.querySelector(`#${CSS.escape(id)}`)).map(id => document.getElementById(id)).filter(Boolean);
  if (!missing.length) return text;
  for (const n of missing) defs.append(n.cloneNode(true));
  return new XMLSerializer().serializeToString(svg);
}

const toImage = text => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' })), img = new Image(W, H);
  img.onload = () => resolve({ img, url });
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('the picture could not be drawn')); };
  img.src = url;
});

const dateWords = () => clockNow().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

// Makes the picture: { canvas, blob }.
export async function makePicture() {
  drawAll();
  const box = frame(), { img, url } = await toImage(copyWorld(box));
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  c.drawImage(img, 0, 0, W, H);
  URL.revokeObjectURL(url);
  // Snow in the air, if it's snowing.
  const n = Math.round(260 * (wx.snow ?? 0));
  c.fillStyle = '#ffffff';
  for (let i = 0; i < n; i++) {
    const r = 1.4 + Math.random() ** 2 * 5.4;
    c.globalAlpha = 0.45 + Math.random() * 0.45;
    c.beginPath();
    c.arc(Math.random() * W, Math.random() * H, r, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  // A greeting along the foot.
  const shade = c.createLinearGradient(0, H - 190, 0, H);
  shade.addColorStop(0, 'rgba(12,16,40,0)');
  shade.addColorStop(1, 'rgba(12,16,40,.78)');
  c.fillStyle = shade;
  c.fillRect(0, H - 190, W, 190);
  Object.assign(c, { textBaseline: 'alphabetic', shadowColor: 'rgba(0,0,0,.6)', shadowBlur: 10, shadowOffsetY: 2 });
  c.fillStyle = '#fff3d0';
  c.font = 'italic 64px Georgia, "Times New Roman", serif';
  c.textAlign = 'left';
  c.fillText('Merry Christmas!', 56, H - 48);
  c.fillStyle = '#f0dcb0';
  c.font = '32px Georgia, "Times New Roman", serif';
  c.textAlign = 'right';
  c.fillText(dateWords(), W - 56, H - 50);
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('the picture could not be saved');
  return { canvas, blob };
}

// --- the card it is shown on ---------------------------------------------------------------------------
let card = null, busy = false;
export async function takePicture() {
  if (busy) return null;
  busy = true;
  play('shutter');
  const flash = document.createElement('div');
  flash.id = 'flash';
  document.getElementById('ui').append(flash);
  flash.addEventListener('animationend', () => flash.remove());
  setTimeout(() => flash.remove(), 1500);
  try {
    const shot = await makePicture();
    show(shot);
    return shot;
  } catch (error) {
    console.warn('takePicture:', error);
    toast('Sorry, this browser couldn’t make the picture.', 3.5);
    return null;
  } finally {
    busy = false;
  }
}

function show({ blob }) {
  card?.away();
  const url = URL.createObjectURL(blob), year = clockNow().getFullYear(), name = `christmas-house-${year}.png`;
  const mine = card = document.createElement('dialog');
  mine.id = 'snap';
  mine.setAttribute('aria-label', 'Your picture');
  mine.innerHTML = `<div class="snap-head"><h2>Your picture</h2><button type="button" class="panel-close" aria-label="Close" title="Close">${ICONS.close}</button></div>
    <img src="${url}" width="1920" height="1080" alt="The decorated house, ${dateWords()}">
    <div class="tools"><a class="tool with-icon" autofocus href="${url}" download="${name}"><span class="ico" aria-hidden="true">${SAVE}</span><span class="lbl">Save it</span></a></div>`;
  const tools = mine.querySelector('.tools');
  const file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
  if (file && navigator.canShare?.({ files: [file] })) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool with-icon';
    b.innerHTML = `<span class="ico" aria-hidden="true">${ICON.gift}</span><span class="lbl">Share it</span>`;
    b.addEventListener('click', () => navigator.share({ files: [file], title: 'Merry Christmas!' }).catch(() => {}));      // (they may change their mind)
    tools.append(b);
  }
  const away = () => {
    if (!mine.isConnected) return;
    mine.close();
    mine.remove();
    if (card === mine) card = null;
    setTimeout(() => URL.revokeObjectURL(url), 60000);      // (a save may still be reading it)
  };
  mine.addEventListener('click', e => { if (e.target === mine || e.target.closest('.panel-close')) { play('click'); away(); } });
  mine.addEventListener('close', away);                     // (Esc, or the phone's Back)
  mine.away = away;
  document.body.append(mine);
  mine.showModal();
}
const SAVE = icon('0 0 24 24', '<path d="M12 3v11M7 9.6l5 5l5 -5" fill="none" stroke="#e8c46a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 16v3.5q0 1.5 1.5 1.5h13q1.5 0 1.5 -1.5v-3.5" fill="none" stroke="#fbf6ea" stroke-width="2" stroke-linecap="round"/>');

export const snapshotApi = { takePicture, makePicture, frame, copyWorld, get card() { return card; }, W, H };
