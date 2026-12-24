// The message on the splash screen once the parlor has loaded: the days to
// Christmas, or a greeting and a picture of its own on Christmas Eve and
// Christmas Day. It goes away by itself; a tap or a key goes straight in.
// It keeps the real date, whatever time the bridge clock has been set to
// (?now=2026-12-25T09:00 tries another day).

import { realNow, daysToChristmas } from './clock.js';
import { unlockSound } from './sound.js';

export const HOLD = { plain: 3, special: 4.5 };   // seconds the message stays

export function greetingFor(date = realNow()) {
  const n = daysToChristmas(date);
  if (n === 0) return { kind: 'day', big: 'Merry Christmas!', small: 'Come in, the fire is lit.' };
  if (n === 1) return { kind: 'eve', big: 'It’s Christmas Eve!', small: 'Santa sets off tonight.' };
  return { kind: 'plain', count: n, big: `${n} days to Christmas`, small: '' };
}

// Shows it on the splash and resolves when it is time to go in.
export async function showGreeting(splash) {
  const it = greetingFor();
  const pic = splash.querySelector('.splash-pic'), box = splash.querySelector('#splash-greet');
  try {
    if (it.kind === 'eve') await eveArt(pic);
    if (it.kind === 'day') dayArt(pic);
  } catch (error) { console.error(error); }        // the words will do
  const big = document.createElement('p'), small = document.createElement('p');
  big.className = 'big';
  if (it.count) big.innerHTML = `<b>${it.count}</b> days to Christmas`;
  else big.textContent = it.big;
  small.textContent = it.small;
  box.replaceChildren(big, ...(it.small ? [small] : []));
  splash.querySelector('.splash-load').setAttribute('aria-hidden', 'true');
  splash.classList.add('greeting', it.kind);
  await holdOrSkip(splash, it.kind === 'plain' ? HOLD.plain : HOLD.special);
}

function holdOrSkip(splash, seconds) {
  return new Promise(resolve => {
    const done = () => {
      clearTimeout(timer);
      splash.removeEventListener('click', skip);
      removeEventListener('keydown', onKey, true);
      resolve();
    };
    const skip = () => { unlockSound(); done(); };  // (it counts as the first tap)
    // The key that goes in does nothing else; the browser's own shortcuts still work.
    const onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(F\d+|Shift|Control|Alt|Meta|CapsLock)$/.test(e.key)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      skip();
    };
    const timer = setTimeout(done, seconds * 1000);
    splash.addEventListener('click', skip);
    addEventListener('keydown', onKey, true);
  });
}

// --- the pictures ---------------------------------------------------------------------------------
// Both are drawn in the tree's own units (64 to its width) and spill past its edges.
const layer = (name, art) => `<svg class="splash-more ${name}" viewBox="0 0 64 64" aria-hidden="true">${art}</svg>`;
const glint = (x, y, r) => `<path d="M${x} ${y - r}q${r * 0.14} ${r * 0.86} ${r} ${r}q${-r * 0.86} ${r * 0.14} ${-r} ${r}q${-r * 0.14} ${-r * 0.86} ${-r} ${-r}q${r * 0.86} ${-r * 0.14} ${r} ${-r}z"/>`;

// Christmas Eve: a moon and stars, and Santa's team crossing behind the tree.
const STARS = [[-46, 4, 1.5], [-33, -9, 1], [-24, 17, 1.2], [-12, -3, 1.7], [-52, 27, 1], [2, -20, 1.1], [24, -15, 0.9], [84, -18, 1.2], [92, 9, 1.7], [79, 26, 1.1], [108, -4, 1], [113, 23, 1.4], [-38, 35, 0.9], [96, 38, 0.9]];
async function eveArt(pic) {
  const { teamArt } = await import('../outside/santa.js');       // (loaded with the toys by now)
  pic.insertAdjacentHTML('afterbegin', layer('sky', `
    <defs>
      <radialGradient id="sp-moon" cx=".4" cy=".36" r=".72"><stop offset="0" stop-color="#fffdf0"/><stop offset=".6" stop-color="#fbeec2"/><stop offset="1" stop-color="#e2c988"/></radialGradient>
      <radialGradient id="sp-halo"><stop offset=".28" stop-color="#ffeebb" stop-opacity=".42"/><stop offset="1" stop-color="#ffeebb" stop-opacity="0"/></radialGradient>
    </defs>
    <circle cx="57" cy="-5" r="34" fill="url(#sp-halo)"/>
    <circle cx="57" cy="-5" r="13" fill="url(#sp-moon)"/>
    <g fill="#d9bf80" opacity=".5" transform="translate(0 -12)"><circle cx="52.5" cy="3.5" r="2.4"/><circle cx="60.5" cy="11" r="3"/><circle cx="61.5" cy="1.5" r="1.4"/><circle cx="54" cy="12.6" r="1.3"/></g>
    <g fill="#fff3c8">${STARS.map(s => glint(...s)).join('')}</g>`)
    + `<div class="splash-santa"><svg viewBox="-87 -28 142 36" aria-hidden="true">
      <g fill="#ffe08a">${[22, 27, 32, 38, 44, 51].map((x, i) => `<g opacity="${(0.95 - i * 0.15).toFixed(2)}">${glint(x, -5 + (i % 2) * 5 - i * 0.4, 2.3 - i * 0.22)}</g>`).join('')}</g>
      ${teamArt(2)}</svg></div>`);
}

// Christmas Day: presents at the foot of the tree, and gold sparkles drifting down.
// A wrapped box standing on y: its front, top and side, a ribbon and a bow.
function present(x, y, w, h, [front, top, side], [ribbon, dark]) {
  const d = w * 0.3, r = d * 0.55, k = w * 0.1, m = x + w / 2, bx = m + d / 2, by = y - h - r / 2, s = w * 0.2;
  return `
    <path d="M${x} ${y - h}l${d} ${-r}h${w}l${-d} ${r}z" fill="${top}"/>
    <path d="M${x + w} ${y - h}l${d} ${-r}v${h}l${-d} ${r}z" fill="${side}"/>
    <rect x="${x}" y="${y - h}" width="${w}" height="${h}" fill="${front}"/>
    <rect x="${x}" y="${y - h}" width="${w}" height="${h * 0.12}" fill="#000" opacity=".14"/>
    <rect x="${m - k}" y="${y - h}" width="${k * 2}" height="${h}" fill="${ribbon}"/>
    <path d="M${m - k} ${y - h}l${d} ${-r}h${k * 2}l${-d} ${r}z" fill="${ribbon}"/>
    <path d="M${bx} ${by}q${-s * 1.7} ${-s * 1.9} ${-s * 2} ${-s * 0.5}q0 ${s} ${s * 2} ${s * 0.5}q${s * 1.7} ${-s * 1.9} ${s * 2} ${-s * 0.5}q0 ${s} ${-s * 2} ${s * 0.5}z" fill="${ribbon}" stroke="${dark}" stroke-width="${w * 0.03}"/>
    <ellipse cx="${bx}" cy="${by}" rx="${s * 0.42}" ry="${s * 0.36}" fill="${dark}"/>`;
}
const RED = ['#d2353f', '#ea6a68', '#981f2c'], BLUE = ['#2f74b8', '#6aa6dc', '#1d4d80'], GREEN = ['#3c9a5a', '#74c488', '#236339'], PLUM = ['#8a4aa0', '#b67cc8', '#5c2d70'];
const GOLD = ['#f6cf5c', '#c4932c'], WHITE = ['#fbf3e2', '#cdb98e'];
function dayArt(pic) {
  pic.insertAdjacentHTML('afterbegin', layer('glow', `
    <defs><radialGradient id="sp-warm"><stop offset="0" stop-color="#ffcf6a" stop-opacity=".34"/><stop offset="1" stop-color="#ffcf6a" stop-opacity="0"/></radialGradient></defs>
    <circle cx="32" cy="34" r="62" fill="url(#sp-warm)"/>
    <ellipse cx="33" cy="61.5" rx="34" ry="3.6" fill="#000" opacity=".32"/>`));
  pic.insertAdjacentHTML('beforeend', layer('gifts', `
    ${present(39, 60.4, 11, 13, BLUE, WHITE)}
    ${present(9, 60.6, 13, 9.5, RED, GOLD)}
    ${present(51, 62, 9, 7, PLUM, GOLD)}
    ${present(22.5, 62.4, 9, 6.5, GREEN, WHITE)}
    ${present(0.5, 62.6, 7.5, 6, PLUM, GOLD)}`)
    + SPARKS.map(([x, y, r, wait]) => `<i class="splash-spark" style="left:${x}%;top:${y}%;--r:${r}px;--w:${wait}s"><svg viewBox="-5 -5 10 10" aria-hidden="true"><circle r="4.6" fill="#ffd75a" opacity=".16"/><g fill="#ffe28a">${glint(0, 0, 4.6)}</g></svg></i>`).join(''));
}
// Where each starts, in % of the tree's box, its size in px and its head start.
const SPARKS = [[-58, -4, 12, 0.3], [-34, 30, 9, 1.6], [-72, 44, 10, 2.4], [-14, -14, 10, 1.1], [16, -22, 8, 2.8], [84, -18, 11, 0.6], [112, 8, 13, 1.9], [136, 36, 9, 0.1], [156, -6, 10, 2.6], [104, 52, 8, 3.1], [-42, 66, 8, 0.9], [150, 64, 11, 1.4], [-92, 14, 9, 3.3], [178, 24, 9, 2.1]];
