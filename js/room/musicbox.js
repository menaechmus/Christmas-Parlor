// A music box on the mantel. Tap it: the lid opens, a tiny dancer rises and
// turns, and it plays a carol. Tap again for the next one.

import { g } from '../core/util.js';
import { wallPoint, wallMatrix } from '../core/pano.js';
import { onFrame, tween, after, still } from '../core/loop.js';
import { hit, setLabel } from '../core/input.js';
import { store, save } from '../core/store.js';
import { emit } from '../core/fx.js';
import { toast } from '../core/ui.js';
import { CAROLS } from '../core/carols.js';
import { music, playSong, songBeat, stopSong } from '../core/music.js';
import { part } from './room.js';
import { MANTEL } from './fireplace.js';

const W = 'A', U = 58;
let lid, dancer, figure, node, open = 0, closing = null, noteTimer = 0;
const place = () => wallPoint(W, U, MANTEL.h + 10, MANTEL.depth);

export function init() {
  const root = part('back', 0);
  node = g(root, { transform: wallMatrix(W, U, MANTEL.h, MANTEL.depth) });
  node.innerHTML = `
    <defs><linearGradient id="mbWood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a2e18"/><stop offset=".4" stop-color="#8a4a26"/><stop offset="1" stop-color="#4a2412"/></linearGradient></defs>
    <ellipse cx="0" cy=".4" rx="11" ry="1.2" fill="#000" opacity=".2"/>
    <rect x="-9" y="-8" width="18" height="8" rx=".6" fill="url(#mbWood)"/>
    <rect x="-9" y="-8" width="18" height="1.2" fill="#a86a3a"/>
    <path d="M-6 -5.5h12M-6 -3h12" stroke="#c9a65e" stroke-width=".35" opacity=".8"/>
    <circle cx="0" cy="-4.2" r="1.3" fill="url(#brass)"/>
    <path d="M-9 -8h2v2M9 -8h-2v2M-9 0h2v-2M9 0h-2v-2" stroke="url(#brass)" stroke-width=".6" fill="none"/>
    <rect x="9" y="-5" width="1.6" height="1" fill="url(#brass)"/><circle cx="11.2" cy="-4.5" r=".9" fill="url(#brass)"/>`;
  dancer = g(node, { transform: 'translate(0 -8) scale(1 0)' });
  figure = g(dancer);
  dancer.insertAdjacentHTML('afterbegin', `<path d="M0 0v-3" stroke="url(#brass)" stroke-width=".6"/>`);
  figure.innerHTML = `
    <circle cx="0" cy="-9.6" r="1" fill="#f6d8bc"/><path d="M-.9 -10.2q.9 -1.2 1.8 0" fill="#5a3418"/>
    <path d="M0 -8.6L-.7 -6.5h1.4z" fill="#f2a6c0"/>
    <path d="M-2.8 -5.6Q0 -7 2.8 -5.6Q0 -4.2 -2.8 -5.6Z" fill="#fbd0e0"/>
    <path d="M0 -5.2V-3" stroke="#f6d8bc" stroke-width=".5"/>
    <path d="M-.4 -8.3L-2.2 -10.2M.4 -8.3L2.2 -10.2" stroke="#f6d8bc" stroke-width=".35"/>`;
  lid = g(node);
  lid.innerHTML = `<rect x="-9.4" y="-9.4" width="18.8" height="1.6" rx=".5" fill="#6a3418"/><rect x="-9.4" y="-9.4" width="18.8" height=".5" fill="#a86a3a"/>
    <g class="inside" opacity="0"><rect x="-8.6" y="-9.2" width="17.2" height="1.2" fill="#c9d2e2"/></g>`;
  hit(node, {
    label: 'Music box: play a carol',
    size: 18,
    tap: () => {
      if (music.playing && music.from === 'box') store.carol = (store.carol + 1) % CAROLS.length;
      start();
    },
  });
  onFrame(update, 40);
}

function start() {
  closing?.();
  closing = null;
  const song = playSong(store.carol, place());
  music.from = 'box';
  save();
  toast(`♪ ${song.title}`, 2.5);
  setLabel(node, `Music box, playing ${song.title}: tap for the next carol`);
  if (open < 1) tween(0.5, p => { open = p; draw(); });
}

function draw() {
  // The lid lifts up and back (seen edge on, it rises and thins).
  lid.setAttribute('transform', `translate(0 ${(-open * 9).toFixed(2)}) scale(1 ${(1 - open * 0.15).toFixed(3)})`);
  lid.querySelector('.inside').setAttribute('opacity', open.toFixed(2));
  dancer.setAttribute('transform', `translate(0 -8) scale(1 ${open.toFixed(3)})`);
}

function update(t, dt) {
  const beat = songBeat();
  if ((music.from !== 'box' || beat < 0) && open > 0 && !closing) {
    // The song is over (or the piano has taken over): close the lid after a moment.
    closing = after(1.5, () => tween(0.6, p => { open = 1 - p; draw(); }, { done: () => { closing = null; setLabel(node, 'Music box: play a carol'); } }));
  }
  if (open > 0 && !still) {
    const spin = beat >= 0 && music.from === 'box' ? beat * Math.PI * 0.5 : 0;
    figure.setAttribute('transform', `scale(${Math.cos(spin).toFixed(3)} 1)`);
  }
  if (beat >= 0 && music.from === 'box') {
    noteTimer -= dt;
    if (noteTimer <= 0) {
      noteTimer = music.song.beat * 2;
      const p = place();
      emit('note', p.x, p.y - 10 * p.k, 1, { spread: 20, vy: -30, scale: p.k / 3 });
    }
  }
}

export const musicBoxApi = { start, stop: () => { stopSong(); }, get open() { return open; } };
