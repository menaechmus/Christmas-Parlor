// The snowball finds: twelve things a snowball can set off in the yard
// (snowballs.js throws them). Each is ticked off the first time it happens,
// and kept between visits. While "Snowballs" is on, a pill over the yard's
// buttons says how many are found; tap it for the list, with a hint for each
// still to find. All twelve: a gold star.

import { yardCam, freeArea } from '../core/camera.js';
import { store, save } from '../core/store.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { toast, openCloseup, fitPanel, button } from '../core/ui.js';
import { ICON } from '../core/icons.js';

// A snowball about to hit, for the pictures.
const ball = (x, y, r = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4f8ff" stroke="#9fb0cf" stroke-width=".8"/>`;
const man = (dy = 0) => `<circle cx="28" cy="${52 + dy}" r="17" fill="#dfe8f6"/><circle cx="28" cy="${27 + dy}" r="11.5" fill="#f4f8ff" stroke="#b6c4dc" stroke-width=".8"/>
  <circle cx="24" cy="${24 + dy}" r="1.6" fill="#1e1e22"/><circle cx="32" cy="${24 + dy}" r="1.6" fill="#1e1e22"/><path d="M28 ${27 + dy}l10 1.8l-10 1.6z" fill="#f2851a"/><path d="M17 ${38 + dy}q11 5 22 0v4q-11 5 -22 0z" fill="#c1272d"/>`;
const topHat = '<rect x="-10" y="-3" width="20" height="3" rx="1" fill="#16161a"/><rect x="-6.6" y="-16" width="13.2" height="13.4" fill="#24242c"/><rect x="-6.6" y="-6.6" width="13.2" height="3" fill="#c1272d"/>';
const swish = d => `<path d="${d}" fill="none" stroke="#c9d8f4" stroke-width="1.6" stroke-linecap="round"/>`;

// [id, its name once found, the hint till then, its picture (64 x 54)]
export const FINDS = [
  ['hat', 'Hats off!', 'Aim for a snowman’s hat', `${man(4)}<g transform="translate(43 15) rotate(32)">${topHat}</g>${ball(13, 10)}${swish('M2 5l6 2.6M3 13l5 -1')}`],
  ['head', 'Heads up!', 'Now try for his face', `<circle cx="22" cy="46" r="17" fill="#dfe8f6"/><path d="M10 31q12 5 24 0v4q-12 5 -24 0z" fill="#c1272d"/><g transform="rotate(38 45 22)"><circle cx="45" cy="22" r="11.5" fill="#f4f8ff" stroke="#b6c4dc" stroke-width=".8"/><circle cx="41" cy="19" r="1.6" fill="#1e1e22"/><circle cx="49" cy="19" r="1.6" fill="#1e1e22"/><path d="M45 22l9 1.8l-9 1.6z" fill="#f2851a"/></g>${swish('M27 15q5 -7 11 -8M28 21q3 -4 6 -5')}`],
  ['duel', 'Snowball duel', 'Hit one thrown at you', `${ball(21, 34, 8)}${ball(43, 20, 8)}<path d="M32 18l1.8 5.6l5 -2.8l-2 5.4l5.6 1.4l-5.4 2.2l3 5l-5.6 -1.8l-1.8 5.6l-2 -5.6l-5.2 2.8l2 -5.4l-5.6 -1.6l5.4 -2.2l-3 -5l5.8 1.8z" fill="#ffd54a" stroke="#c78a1a" stroke-width=".8"/>${swish('M4 47l8 -6M60 6l-8 6')}`],
  ['roof', 'Roof slide', 'The cabin’s roof is deep in snow', '<path d="M12 28h40v24h-40z" fill="#875a31"/><path d="M12 34h40M12 40h40M12 46h40" stroke="#5c391f" stroke-width="1.2"/><path d="M14 8h40l8 22h-60z" fill="#4a3428"/><path d="M10 18h46M7 24h52" stroke="#2e2019" stroke-width="1"/><path d="M14 6h40l4.4 12q-8 3 -14 0t-14 1l-5 -6l-14 3z" fill="#f4f7fe"/><path d="M8 26q7 -7 15 -5t14 2l3 8q-3 9 -9 6t-10 3t-12 -4z" fill="#f4f7fe" stroke="#a9b6d6" stroke-width="1"/><rect x="25" y="41" width="9" height="11" fill="#9a1f2b"/>'],
  ['icicles', 'Icicles', 'Something hangs from the porch', '<path d="M2 6h60v10h-60z" fill="#4a3020"/><path d="M0 7q8 -7 17 -4t17 -1t16 1t14 3v4h-64z" fill="#f4f7fe"/><path d="M6 16h6l-3 20zM16 16h5l-2.4 13zM50 16h6l-3 22zM42 16h5l-2.4 12z" fill="#d6e6ff" stroke="#8fb0e0" stroke-width=".7"/><g transform="rotate(16 30 38)"><path d="M25 28h6l-3 20z" fill="#d6e6ff" stroke="#8fb0e0" stroke-width=".7"/></g><g transform="rotate(-14 38 38)"><path d="M35 26h5l-2.4 15z" fill="#d6e6ff" stroke="#8fb0e0" stroke-width=".7"/></g><path d="M25 21l2 3M31 20v4M37 21l-1 3" stroke="#fff" stroke-width="1.2" stroke-linecap="round"/>'],
  ['pets', 'Who’s there?', 'Knock at the cabin’s windows', '<rect x="8" y="3" width="48" height="46" fill="#f3b966"/><path d="M8 3h10q-4 20 -3 46h-7zM56 3h-10q4 20 3 46h7z" fill="#a3202e"/><ellipse cx="32" cy="50" rx="14" ry="12" fill="#d9a35a"/><ellipse cx="32" cy="30" rx="12.4" ry="12" fill="#d9a35a"/><path d="M23 20q-9 0 -8 15q3 4 6 -4zM41 20q9 0 8 15q-3 4 -6 -4z" fill="#a8742f"/><ellipse cx="32" cy="36" rx="7" ry="5" fill="#f0c888"/><ellipse cx="32" cy="33" rx="2.8" ry="2" fill="#2a1a12"/><circle cx="27" cy="27.4" r="2" fill="#2a1a12"/><circle cx="37" cy="27.4" r="2" fill="#2a1a12"/><path d="M30 38.6h4q0 5 -2 5t-2 -5z" fill="#e8788a"/><rect x="8" y="3" width="48" height="46" fill="none" stroke="#4a2e1c" stroke-width="4"/><path d="M4 50q14 -5 28 -2t28 0v5h-56z" fill="#f4f7fe"/>'],
  ['clock', 'Bridge clock', 'Tell the time by the bridge', '<path d="M29.6 34h4.8v20h-4.8z" fill="#1f3a2c"/><path d="M25 54h14l-3 -4h-8z" fill="#1f3a2c"/><circle cx="32" cy="22" r="16" fill="#1f3a2c"/><circle cx="32" cy="22" r="12.6" fill="#fff4d0"/><path d="M32 11.4v2.4M32 30.2v2.4M21.4 22h2.4M40.2 22h2.4" stroke="#2a1a10" stroke-width="1.4"/><path d="M32 22v-7.6M32 22l5.4 3" stroke="#2a1a10" stroke-width="1.8" stroke-linecap="round"/><path d="M19 9q13 -10 26 0q-13 -4 -26 0z" fill="#f4f7fe"/><path d="M9 14q-3 8 0 16M55 14q3 8 0 16M4 17q-2 5 0 10M60 17q2 5 0 10" stroke="#e8c46a" stroke-width="1.5" fill="none" stroke-linecap="round"/>'],
  ['bell', 'Church bell', 'Something rings across the creek', '<path d="M22 54v-26h20v26z" fill="#e4e9f6"/><path d="M26 41v-7a6 6 0 0 1 12 0v7z" fill="#2a2f48"/><path d="M28.4 39q.4 -7 3.6 -7.4q3.2 .4 3.6 7.4z" fill="#e0b040"/><circle cx="32" cy="40" r="1.4" fill="#a07820"/><path d="M20 28L32 6L44 28z" fill="#3e4566"/><path d="M22 26L32 7L35 13q-5 4 -8 13z" fill="#dfe6f6"/><path d="M32 7v-6M29.6 3.4h4.8" stroke="#e8c060" stroke-width="1.6" stroke-linecap="round"/><path d="M14 30q-3 5 0 10M50 30q3 5 0 10M9 32q-2 3 0 6M55 32q2 3 0 6" stroke="#e8c46a" stroke-width="1.5" fill="none" stroke-linecap="round"/><path d="M4 54q14 -5 28 -2t28 0v2z" fill="#f4f7fe"/>'],
  ['splash', 'Splash!', 'Throw one in the creek', '<path d="M0 30q16 -5 32 0t32 0v24h-64z" fill="#2b4a86"/><path d="M0 28q16 -5 32 0t32 0v4q-16 5 -32 0t-32 0z" fill="#eef3fd"/><ellipse cx="32" cy="43" rx="22" ry="5.4" fill="none" stroke="#a9c4f0" stroke-width="1.6"/><ellipse cx="32" cy="43" rx="12" ry="3" fill="none" stroke="#d6e6ff" stroke-width="1.6"/><path d="M26 42q-2 -16 -12 -20q9 0 13 8q0 -12 5 -20q5 8 5 20q4 -8 13 -8q-10 4 -12 20z" fill="#a9c4f0" stroke="#e4eeff" stroke-width="1"/><circle cx="14" cy="14" r="2" fill="#a9c4f0"/><circle cx="50" cy="13" r="2.2" fill="#a9c4f0"/><circle cx="24" cy="8" r="1.6" fill="#d6e6ff"/><circle cx="41" cy="5" r="1.6" fill="#d6e6ff"/>'],
  ['skater', 'Skater down', 'Somebody is out on the pond', '<ellipse cx="32" cy="43" rx="30" ry="9" fill="#bcd2ee"/><path d="M10 42q20 -5 40 1M16 47q16 -3 30 0" stroke="#f4f9ff" stroke-width="1.2" fill="none"/><path d="M26 40q-3 -13 5 -17q8 1 7 17z" fill="#2f7a46"/><path d="M36 38l13 -3M34 40l14 3" stroke="#2a2a34" stroke-width="4.6" stroke-linecap="round"/><path d="M50 31v7M50 40v7" stroke="#d6e0ec" stroke-width="2" stroke-linecap="round"/><path d="M27 27l-9 -6M35 26l8 -7" stroke="#2f7a46" stroke-width="4" stroke-linecap="round"/><circle cx="31" cy="16" r="7" fill="#f3cfa8"/><path d="M24 15q0 -9 7 -9t7 9z" fill="#c1272d"/><circle cx="31" cy="5" r="2.2" fill="#fbf6ea"/><path d="M28 18.6a3 2.6 0 0 1 6 0z" fill="#7a2a20"/><path d="M12 9l2 4M8 15l4 1M50 9l-2 4M55 15l-4 1" stroke="#ffd54a" stroke-width="1.8" stroke-linecap="round"/>'],
  ['sled', 'Sled spill', 'Catch a sledder on the way down', '<path d="M0 22L64 50v4h-64z" fill="#dfe8f6"/><path d="M0 22L64 50" stroke="#fff" stroke-width="2"/><g transform="rotate(24 46 38)"><path d="M34 38h22q4 0 5 -5" fill="none" stroke="#c1272d" stroke-width="2.4" stroke-linecap="round"/><rect x="35" y="32" width="20" height="3" rx="1" fill="#8a1a22"/><path d="M39 35v3M51 35v3" stroke="#c1272d" stroke-width="1.6"/></g><g transform="rotate(-128 22 17)"><path d="M16 26l1 -13h10l1 13z" fill="#2f5fa8"/><path d="M18 26l-3 7M26 26l4 6" stroke="#2a2a34" stroke-width="4" stroke-linecap="round"/><path d="M17 15l-6 -4M27 15l6 -4" stroke="#2f5fa8" stroke-width="3.6" stroke-linecap="round"/><circle cx="22" cy="7" r="6" fill="#f3cfa8"/><path d="M16 6q0 -8 6 -8t6 8z" fill="#c1272d"/></g><path d="M36 8q8 1 10 8M40 3q10 2 13 10" stroke="#c9d8f4" stroke-width="1.6" fill="none" stroke-linecap="round"/>'],
  ['santa', 'Special delivery', 'Watch the sky, and be ready', '<path d="M22 27l8 -1M42 27l-8 -1" stroke="#d8dce8" stroke-width="1"/><path d="M14 20L28 36M50 20L36 36M27 18L31 36M37 18L33 36" stroke="#d8dce8" stroke-width="1" fill="none"/><path d="M12 21C12 -3 52 -3 52 21Q45 16 38 21Q32 16 26 21Q19 16 12 21Z" fill="#f6f1e6"/><path d="M12 21C12 8 19 4 28 3Q24 11 26 21Q19 16 12 21ZM36 3C45 4 52 8 52 21Q45 16 38 21Q40 11 36 3Z" fill="#c1272d"/><rect x="21" y="38" width="22" height="15" fill="#2f7a46"/><rect x="19.6" y="35" width="24.8" height="4.6" rx="1" fill="#3a8a54"/><rect x="29.6" y="35" width="4.8" height="18" fill="#f0c850"/><path d="M32 35q-7 -7 -8 -2q1 3 8 2zM32 35q7 -7 8 -2q-1 3 -8 2z" fill="#f0c850" stroke="#b8902a" stroke-width=".6"/>'],
];
const STAR = '<svg viewBox="0 0 24 24"><path d="M12 1.6l3.1 6.6l7.2 .9l-5.3 5l1.4 7.2l-6.4 -3.6l-6.4 3.6l1.4 -7.2l-5.3 -5l7.2 -.9z" fill="#ffd54a" stroke="#c78a1a" stroke-width="1" stroke-linejoin="round"/></svg>';

const has = id => store.snowFinds.includes(id);
const count = () => FINDS.filter(([id]) => has(id)).length;

// Something was set off: true (and it is on the list) if that is the first time.
export function find(id) {
  const it = FINDS.find(f => f[0] === id);
  if (!it || has(id)) return false;
  store.snowFinds.push(id);
  save();
  const n = count();
  syncPill(true);
  if (n === FINDS.length) {
    toast(`${it[1]} That’s all ${n}: a gold star!`, 4.5);
    play('tada', { gain: 1 });
    const x = yardCam.cx, y = yardCam.y + yardCam.h * 0.3;
    emit('confetti', x, y, 90, { space: 'world', spread: 420, vy: -120 });
    emit('sparkle', x, y, 30, { space: 'world', spread: 260 });
  } else {
    toast(`Found: ${it[1].replace(/!$/, '')} (${n} of ${FINDS.length})`, 2.6);
    play('sparkle', { gain: 0.7 });
  }
  return true;
}

// --- the pill -------------------------------------------------------------------------------------
let pill = null;
export function showPill(on) {
  if (!pill) {
    if (!on) return;
    pill = document.createElement('button');
    pill.id = 'findpill';
    pill.type = 'button';
    pill.className = 'tool with-icon';
    pill.addEventListener('click', () => { play('click'); openCloseup(list); });
    document.getElementById('yardbar').after(pill);
  }
  pill.hidden = !on;
  if (on) syncPill();
}

function syncPill(bump = false) {
  if (!pill || pill.hidden) return;
  const n = count(), all = n === FINDS.length;
  pill.innerHTML = `<span class="ico" aria-hidden="true">${all ? STAR : ICON.snowball}</span><span class="lbl">Found <b>${n}</b> of ${FINDS.length}</span>`;
  pill.title = 'What have you found? Tap for the list';
  if (!bump) return;
  pill.classList.remove('bump');
  void pill.offsetWidth;        // so it bumps again
  pill.classList.add('bump');
}

// --- the list -------------------------------------------------------------------------------------
const list = {
  id: 'finds',
  title: 'Snowball finds',
  panelClass: 'finds',
  // The view stays as it is.
  rect: () => { const a = freeArea(), s = yardCam.s; return { x: yardCam.x + a.x / s, y: yardCam.y + a.y / s, w: a.w / s, h: Math.max(1, a.h) / s }; },
  pad: 0,
  panel: build,
};

function build(box) {
  const n = count(), all = n === FINDS.length;
  box.innerHTML = `<div class="find-tiles" role="list">${FINDS.map(([id, name, hint, art]) => `
      <div class="find${has(id) ? ' got' : ''}" role="listitem" data-find="${id}">
        <span class="ico" aria-hidden="true"><svg viewBox="0 0 64 54">${art}</svg>${has(id) ? '' : '<i>?</i>'}</span>
        <span class="lbl">${has(id) ? name : hint}</span></div>`).join('')}</div>`;
  const foot = document.createElement('div');
  foot.className = 'finds-foot';
  foot.innerHTML = `<span class="tally">${all ? `<span class="ico" aria-hidden="true">${STAR}</span>` : ''}<span>${all ? 'You found all twelve!' : `<b>${n}</b> of ${FINDS.length} found`}</span></span>`;
  box.appendChild(foot);
  if (!n) return;
  // Asks once more before it forgets them.
  let sure = false;
  const b = button(foot, 'Start again', () => {
    if (!sure) { sure = true; b.querySelector('.lbl').textContent = 'Clear them all?'; b.classList.add('warn'); return; }
    store.snowFinds = [];
    save();
    syncPill();
    build(box);
    fitPanel();
  }, '', ICON.again);
}

export const findsApi = { FINDS, find, list, count, get pill() { return pill; } };
