// A wall calendar by the front door, hung from a nail on a red ribbon, with
// a snowy picture at the top, the month on a red banner, the days left to
// Christmas in big numbers, and the month's grid with today circled (and a
// sprig of holly on the 25th). Tap it for a close look and a live
// countdown to Christmas morning, to the second. It follows the room's
// clock (clockNow), so ?now= and ?time= set the day.

import { el, g, f1 } from '../core/util.js';
import { S } from '../core/scene.js';
import { wallPoint, wallMatrix } from '../core/pano.js';
import { onFrame } from '../core/loop.js';
import { hit } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { nearView } from '../core/camera.js';
import { openCloseup } from '../core/ui.js';
import { clockNow } from '../core/clock.js';
import { part } from './room.js';

const W = 'B', U = 112, HT = 150;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SERIF = 'Georgia, &quot;Times New Roman&quot;, serif';

let P, page, live, statusEl, shown = '', lastCheck = -9, lastStatus = -9;

// Whole days from today to Christmas Day: 0 on the day itself, then next year's.
export function daysToChristmas(date = clockNow()) {
  const today = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  let xmas = new Date(date.getFullYear(), 11, 25);
  if (today > xmas) xmas = new Date(date.getFullYear() + 1, 11, 25);
  return Math.round((xmas - today) / 864e5);
}

// "9 days, 13 hours, 22 minutes and 5 seconds until Christmas morning".
export function countdownText(now = clockNow()) {
  if (now.getMonth() === 11 && now.getDate() === 25) return 'Merry Christmas!';
  let xmas = new Date(now.getFullYear(), 11, 25);
  if (now >= xmas) xmas = new Date(now.getFullYear() + 1, 11, 25);
  let s = Math.max(0, Math.floor((xmas - now) / 1000));
  const d = Math.floor(s / 86400); s -= d * 86400;
  const h = Math.floor(s / 3600); s -= h * 3600;
  const m = Math.floor(s / 60); s -= m * 60;
  const unit = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const parts = [unit(d, 'day'), unit(h, 'hour'), unit(m, 'minute')];
  return `${parts.join(', ')} and ${unit(s, 'second')} until Christmas morning`;
}

export function init() {
  P = wallPoint(W, U, HT, 1.5);
  drawPaper();
  live = g(part('windows', P.x), { transform: wallMatrix(W, U, HT, 1.5) });
  page = g(live);
  el('rect', { x: -17, y: -32, width: 34, height: 56, fill: '#000', 'fill-opacity': 0 }, live);
  hit(live, { label: 'Calendar: days to Christmas', size: 40, tap: tapCalendar });
  render(clockNow());
  onFrame(update, 46);
}

// The paper, its rings and picture, the ribbon and nail (static).
function drawPaper() {
  const root = part('trim', P.x);
  let rings = '';
  for (let i = 0; i < 9; i++) {
    const x = -12 + i * 3;
    rings += `<ellipse cx="${x}" cy="-22.1" rx=".55" ry=".5" fill="#3a3028"/><path d="M${x - 0.5} -21.9q.5 -2.6 1 0" fill="none" stroke="#b8bcc6" stroke-width=".45"/>`;
  }
  g(root, { transform: wallMatrix(W, U, HT, 1.5) }, `
    <defs>
      <linearGradient id="cal-sky" x1="0" y1="-20.5" x2="0" y2="-5.5" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#16204a"/><stop offset="1" stop-color="#4a5c92"/></linearGradient>
      <clipPath id="cal-pic"><rect x="-14" y="-20.5" width="28" height="15.4"/></clipPath>
    </defs>
    <path d="M0 -31.2L-9 -23M0 -31.2L9 -23" stroke="#b51f2a" stroke-width=".7" fill="none"/>
    <circle cx="0" cy="-31.4" r="1" fill="url(#brass)"/><circle cx="-.3" cy="-31.7" r=".3" fill="#fff4c8"/>
    <rect x="-15.2" y="-21.8" width="32" height="46" fill="#000" opacity=".16"/>
    <rect x="-16" y="-23" width="32" height="46" fill="#fbf6ea"/>
    <path d="M-16 23h32v-1.2h-32z" fill="#e8dfc8"/>
    <rect x="-16" y="-23" width="32" height="46" fill="none" stroke="#d6c9ab" stroke-width=".3"/>
    <path d="M15.4 21.4q-1.2 .6 -2.6 1.6h3.2z" fill="#e2d6ba"/>
    ${rings}
    <g clip-path="url(#cal-pic)">
      <rect x="-14" y="-20.5" width="28" height="15.4" fill="url(#cal-sky)"/>
      <g fill="#fff8e0"><circle cx="-10" cy="-18" r=".22"/><circle cx="-4" cy="-19" r=".18"/><circle cx="3" cy="-17.6" r=".2"/><circle cx="9" cy="-19.2" r=".22"/><circle cx="-7" cy="-15.6" r=".16"/><circle cx="6" cy="-15.2" r=".16"/></g>
      <path d="M0 -19.6l.6 1.4l1.5 .1l-1.2 1l.4 1.5l-1.3 -.8l-1.3 .8l.4 -1.5l-1.2 -1l1.5 -.1z" fill="#ffe27a"/>
      <circle cx="10" cy="-16.6" r="1.6" fill="#f6f2dc"/>
      <path d="M-14 -9.4C-9 -11.6 -4 -10.2 0 -11.2C5 -12.4 9 -10.6 14 -11.4V-5H-14Z" fill="#c4cfe8"/>
      <path d="M-14 -7.6C-8 -9.2 -2 -7.8 4 -8.8C8 -9.4 11 -8.4 14 -8.8V-5H-14Z" fill="#eef2fb"/>
      <path d="M-11.4 -8.6l1.6 -4l1.6 4zM-9 -8.4l1.2 -3l1.2 3zM10.2 -9l1.4 -3.6l1.4 3.6z" fill="#1f3f34"/>
      <path d="M-11.4 -10.2l1.6 -2.4l1.6 2.4" fill="none" stroke="#eef3fd" stroke-width=".35"/>
      <rect x="-3" y="-11.2" width="5" height="3.4" fill="#7a3a32"/><path d="M-3.6 -11L-.5 -13.6L2.6 -11Z" fill="#eef3fd"/>
      <rect x="-1.9" y="-10.3" width="1.2" height="1.1" fill="#ffd27a"/><rect x=".3" y="-9.9" width="1" height="2.1" fill="#3a1a14"/>
      <path d="M-1.6 -6.6q3 -.4 6 .2" stroke="#b6c2dc" stroke-width=".25" fill="none"/>
    </g>
    <rect x="-14" y="-20.5" width="28" height="15.4" fill="none" stroke="#b51f2a" stroke-width=".45"/>
    <rect x="-14" y="-4.4" width="28" height="4.2" fill="#b51f2a"/>
    <path d="M-14 -4.4h28M-14 -.2h28" stroke="#e0b040" stroke-width=".3"/>
    <path d="M-14 11.4h28" stroke="#d8ccb0" stroke-width=".25"/>
    <g transform="translate(-13.2 -19.6) rotate(-30) scale(.55)">
      <path d="M0 0c-3 -1 -5.4 .4 -6 2.6c1.4 -.6 2.4 -.2 2.8 1c.6 -1.4 2 -1.6 3.2 -.8c-.4 -1.4 -.4 -2 0 -2.8z" fill="#1f5a2e"/>
      <path d="M0 0c3 -1 5.4 .4 6 2.6c-1.4 -.6 -2.4 -.2 -2.8 1c-.6 -1.4 -2 -1.6 -3.2 -.8c.4 -1.4 .4 -2 0 -2.8z" fill="#2a6e3a"/>
      <circle cx="-.9" cy=".6" r=".9" fill="#c4161c"/><circle cx=".8" cy=".3" r=".9" fill="#c4161c"/><circle cx="0" cy="1.6" r=".9" fill="#a81218"/>
    </g>`);
}

// The parts of the page that change with the date (live).
function render(now) {
  const y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
  shown = `${y}-${m}-${d}`;
  const n = daysToChristmas(now);
  let big = '';
  if (n === 0) {
    big = `<g transform="translate(0 1) scale(.62)"><path d="M0 0l1.1 2.5l2.7 .2l-2.1 1.8l.7 2.6l-2.4 -1.4l-2.4 1.4l.7 -2.6l-2.1 -1.8l2.7 -.2z" fill="#e0b040" stroke="#b08020" stroke-width=".3"/></g>
      <text x="0" y="8" font-size="2.3" text-anchor="middle" font-family="${SERIF}" font-style="italic" fill="#2f6a3a">It's Christmas Day!</text>
      <text class="cal-cap" x="0" y="10.6" font-size="2.1" text-anchor="middle" font-family="${SERIF}" fill="#b51f2a" font-weight="bold">Merry Christmas!</text>`;
  } else {
    const digits = String(n).length;
    const size = digits === 1 ? 10 : digits === 2 ? 9 : 6;
    const nx = digits === 3 ? -7.8 : -6.6;
    const lines = n === 1 ? ['day to', 'Christmas!'] : ['days to', 'Christmas'];
    big = `<text class="cal-n" x="${nx}" y="${f1(5.6 + size * 0.42)}" font-size="${size}" text-anchor="middle" font-family="${SERIF}" font-weight="bold" fill="#b51f2a">${n}</text>
      <text class="cal-cap" x="-.4" y="5.4" font-size="2.3" font-family="${SERIF}" font-style="italic" fill="#3a2a22">${lines[0]}</text>
      <text x="-.4" y="8.4" font-size="2.6" font-family="${SERIF}" font-weight="bold" fill="#2f6a3a">${lines[1]}</text>
      ${n === 1 ? `<text x="3.2" y="10.7" font-size="1.6" text-anchor="middle" font-family="${SERIF}" font-style="italic" fill="#b51f2a">It's Christmas Eve!</text>` : ''}`;
  }
  // The month's grid, weeks starting on Sunday.
  const first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
  let grid = '';
  'SMTWTFS'.split('').forEach((c, i) => { grid += `<text x="${-12 + i * 4}" y="13.4" font-size="1.1" text-anchor="middle" font-family="${SERIF}" fill="${i === 0 ? '#b51f2a' : '#6a5a4a'}" font-weight="bold">${c}</text>`; });
  const rows = Math.ceil((first + days) / 7);
  const step = rows > 5 ? 1.42 : 1.62;
  for (let day = 1; day <= days; day++) {
    const k = first + day - 1, col = k % 7, row = Math.floor(k / 7);
    const cx = -12 + col * 4, cy = 15.2 + row * step;
    // Christmas Day: a little green wreath round it with a red berry.
    if (m === 11 && day === 25 && day !== d) grid += `<circle cx="${cx}" cy="${f1(cy - 0.38)}" r=".95" fill="none" stroke="#2f7a46" stroke-width=".3" stroke-dasharray=".5 .25"/><circle cx="${f1(cx + 0.72)}" cy="${f1(cy - 1.0)}" r=".26" fill="#c4161c"/>`;
    if (day === d) grid += `<circle class="cal-today" cx="${cx}" cy="${f1(cy - 0.38)}" r=".95" fill="none" stroke="#c1272d" stroke-width=".28"/>`;
    grid += `<text x="${cx}" y="${f1(cy)}" font-size="1.05" text-anchor="middle" font-family="${SERIF}" fill="${col === 0 || (m === 11 && day === 25) ? '#b51f2a' : '#3a2a22'}"${day === d ? ' font-weight="bold"' : ''}>${day}</text>`;
  }
  page.innerHTML = `
    <text x="0" y="-1.3" font-size="2.3" text-anchor="middle" font-family="${SERIF}" fill="#fff8e8" letter-spacing=".25">${MONTHS[m].toUpperCase()} ${y}</text>
    ${big}${grid}`;
}

function update(t) {
  // The date only changes at midnight; a look once a second is plenty.
  if (t - lastCheck > 1 && (nearView(P.x, 200) || S.focus === closeup)) {
    lastCheck = t;
    const now = clockNow();
    if (`${now.getFullYear()}-${now.getMonth()}-${now.getDate()}` !== shown) render(now);
  }
  if (statusEl && t - lastStatus > 0.25) {
    lastStatus = t;
    statusEl.textContent = countdownText();
  }
}

const closeup = {
  id: 'calendar',
  title: 'Days to Christmas',
  rect: () => {
    const a = wallPoint(W, U - 19, HT + 33, 1.5), b = wallPoint(W, U + 19, HT - 25, 1.5);
    return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(b.x - a.x), h: Math.abs(b.y - a.y) };
  },
  pad: 0.05,
  panel(box) {
    statusEl = document.createElement('p');
    statusEl.className = 'status';
    statusEl.textContent = countdownText();
    box.appendChild(statusEl);
    box.insertAdjacentHTML('beforeend', '<p>On Christmas Eve, the globe by the bookcase follows Santa round the world.</p>');
    return () => { statusEl = null; };
  },
};

function tapCalendar() {
  play('page', { x: P.x, y: P.y });
  if (S.focus !== closeup) openCloseup(closeup);
  if (daysToChristmas() === 0) {
    play('jingle', { x: P.x, y: P.y, delay: 0.2 });
    emit('confetti', P.x, P.y - 20 * P.k, 30, { spread: 120 });
  }
}

export const calendarApi = { daysToChristmas, countdownText, closeup, get page() { return page; }, P: () => P };
