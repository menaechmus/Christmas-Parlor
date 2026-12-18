// Sheet music for the carols, engraved as SVG: five-line staves with a
// treble clef, the key signature and the time, bar lines and a final double
// bar; note heads placed by pitch with ledger lines, stems, flags and dots,
// and a sharp wherever a note leaves the key. Each note is a group
// <g class="n" data-i> so the piano can light it as it plays (CSS turns
// .on red and dims .done). Colours come from currentColor.

import { parse } from '../core/carols.js';

const G = 7;                    // the gap between staff lines
const HALF = G / 2;
const SYS_H = 4 * G + 52;       // one line of music, with room above and below
export const LINE_HEIGHT = SYS_H;
const TOP = 26;                 // from a system's top to its top staff line
const LETTERS = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
const KEYSIG = { G: { F: '#' }, C: {} };

// Staff position: 0 is the bottom line (E4), 8 the top line (F5).
const posOf = name => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  return m ? LETTERS[m[1]] + 7 * Number(m[3]) - 30 : 4;
};
const accOf = name => /^[A-G](#|b)?/.exec(name)?.[1] || '';

// The note value to draw for a length in beats: { base, dot }.
function value(len) {
  for (const base of [4, 2, 1, 0.5, 0.25]) {
    if (Math.abs(len - base * 1.5) < 0.01) return { base, dot: true };
    if (len >= base - 0.01) return { base, dot: false };
  }
  return { base: 0.25, dot: false };
}

// A treble clef, drawn round the G line at (x, y) (units of G).
function clef(x, y) {
  const P = (dx, dy) => `${(x + dx * G).toFixed(1)} ${(y + dy * G).toFixed(1)}`;
  return `<path d="M${P(0.25, 2.25)}C${P(0.42, 0.9)} ${P(0.02, -3.1)} ${P(0.16, -4.05)}C${P(0.28, -4.85)} ${P(1.05, -4.6)} ${P(0.82, -3.65)}` +
    `C${P(0.6, -2.75)} ${P(-1.25, -1.95)} ${P(-1.12, -0.35)}C${P(-1, 0.95)} ${P(0.95, 1.02)} ${P(1.02, -0.02)}C${P(1.1, -0.92)} ${P(-0.12, -1.22)} ${P(-0.32, -0.32)}` +
    `C${P(-0.42, 0.3)} ${P(0.1, 0.62)} ${P(0.26, 0.42)}M${P(0.25, 2.25)}C${P(0.3, 3.05)} ${P(-0.6, 3.15)} ${P(-0.72, 2.55)}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>` +
    `<circle cx="${(x - 0.52 * G).toFixed(1)}" cy="${(y + 2.48 * G).toFixed(1)}" r="${(0.36 * G).toFixed(1)}" fill="currentColor"/>`;
}

function sharp(x, y) {
  return `<path d="M${(x - 1.3).toFixed(1)} ${(y - 9.4).toFixed(1)}v17.4M${(x + 1.3).toFixed(1)} ${(y - 8.4).toFixed(1)}v17.4" stroke="currentColor" stroke-width=".9"/>` +
    `<path d="M${(x - 3.2).toFixed(1)} ${(y - 1.6).toFixed(1)}l6.4 -2.2M${(x - 3.2).toFixed(1)} ${(y + 3.4).toFixed(1)}l6.4 -2.2" stroke="currentColor" stroke-width="2.1"/>`;
}

function flat(x, y) {
  return `<path d="M${(x - 2).toFixed(1)} ${(y - 11).toFixed(1)}V${(y + 3).toFixed(1)}c3.8 -2.6 5 -5.6 2.2 -6.4c-1 -.3 -1.8 .2 -2.2 .8" fill="none" stroke="currentColor" stroke-width="1.1"/>`;
}

// Lays a song out at `width` and returns { markup, width, height, count }.
// `systems` limits it to the first so many lines (the piano's stand).
// `from`: the first line (system) to draw, `systems`: how many, for a page of a longer tune.
export function sheetSvg(song, { width = 640, systems = Infinity, from = 0 } = {}) {
  const notes = parse(song);
  const key = KEYSIG[song.key] || {};
  // Bars, and the commonest bar length for the time signature.
  const bars = [[]];
  notes.forEach((n, i) => { bars[bars.length - 1].push(i); if (n.barEnd && i < notes.length - 1) bars.push([]); });
  const lens = bars.map(b => Math.round(b.reduce((s, i) => s + notes[i].len, 0) * 4) / 4);
  const counts = {};
  for (const l of lens) counts[l] = (counts[l] || 0) + 1;
  const beatsPerBar = Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
  const needsAcc = n => {
    const letter = n.name[0], acc = accOf(n.name);
    return (key[letter] || '') !== acc;
  };
  const noteW = n => 11 + 16 * n.len ** 0.6 + (needsAcc(n) ? 8 : 0) + (value(n.len).dot ? 4 : 0);
  const barW = b => 9 + b.reduce((s, i) => s + noteW(notes[i]), 0);
  const keyW = Object.keys(key).length * 10;
  const headW = first => 6 + 26 + keyW + (first ? 18 : 4);
  // Fill lines with whole bars.
  const lines = [];
  let line = { bars: [], w: 0 };
  for (const b of bars) {
    const room = width - 8 - headW(lines.length === 0);
    if (line.bars.length && line.w + barW(b) > room) { lines.push(line); line = { bars: [], w: 0 }; }
    line.bars.push(b);
    line.w += barW(b);
  }
  if (line.bars.length) lines.push(line);
  const shown = lines.slice(from, from + systems);
  let out = '';
  shown.forEach((ln, k) => {
    const li = from + k;   // the line's place in the whole tune
    const top = k * SYS_H + TOP, bottom = top + 4 * G;
    const yOf = p => bottom - p * HALF;
    const x0 = 4, last = li === lines.length - 1;
    const room = width - 8 - headW(li === 0);
    // Stretch every line but a short last one to the full width.
    const stretch = last && ln.w < room * 0.75 ? 1 : room / ln.w;
    const lineEnd = last && stretch === 1 ? x0 + headW(li === 0) + ln.w : width - 4;
    let staff = '';
    for (let k = 0; k < 5; k++) staff += `M${x0} ${top + k * G}H${lineEnd.toFixed(1)}`;
    out += `<path d="${staff}" stroke="currentColor" stroke-width=".7" opacity=".75"/>`;
    out += `<path d="M${x0} ${top}V${bottom}" stroke="currentColor" stroke-width=".9"/>`;
    out += clef(x0 + 14, yOf(2));
    let x = x0 + 30;
    if (key.F) { out += sharp(x + 4, yOf(8)); x += 10; }
    if (li === 0) {
      out += `<text x="${(x + 7).toFixed(1)}" y="${yOf(4).toFixed(1)}" font-size="19" font-weight="bold" text-anchor="middle" font-family="Georgia, serif" fill="currentColor">${beatsPerBar}</text>`;
      out += `<text x="${(x + 7).toFixed(1)}" y="${yOf(0).toFixed(1)}" font-size="19" font-weight="bold" text-anchor="middle" font-family="Georgia, serif" fill="currentColor">4</text>`;
      x += 18;
    } else x += 4;
    ln.bars.forEach((b, bi) => {
      x += 6 * stretch;
      for (const i of b) {
        const n = notes[i], w = noteW(n) * stretch;
        const p = posOf(n.name), y = yOf(p);
        const acc = needsAcc(n);
        const hx = x + (acc ? 8 : 0) + 6;
        const { base, dot } = value(n.len);
        const up = p < 4;
        let g = `<circle class="glow" cx="${hx.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="#ffd27a"/>`;
        // Ledger lines below and above the staff.
        for (let lp = -2; lp >= p; lp -= 2) g += `<path d="M${(hx - 7).toFixed(1)} ${yOf(lp).toFixed(1)}h14" stroke="currentColor" stroke-width=".8"/>`;
        for (let lp = 10; lp <= p; lp += 2) g += `<path d="M${(hx - 7).toFixed(1)} ${yOf(lp).toFixed(1)}h14" stroke="currentColor" stroke-width=".8"/>`;
        if (acc) {
          const a = accOf(n.name);
          g += a === '#' ? sharp(hx - 10, y) : a === 'b' ? flat(hx - 9, y) : '';
        }
        const hollow = base >= 2;
        g += `<ellipse cx="${hx.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.3" ry="3" transform="rotate(-20 ${hx.toFixed(1)} ${y.toFixed(1)})" fill="${hollow ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="${hollow ? 1.4 : 0.4}"/>`;
        if (base < 4) {
          const sx = up ? hx + 3.9 : hx - 3.9, sy = up ? y - 24 : y + 24;
          g += `<path d="M${sx.toFixed(1)} ${(y + (up ? -0.6 : 0.6)).toFixed(1)}V${sy.toFixed(1)}" stroke="currentColor" stroke-width="1"/>`;
          const flags = base === 0.5 ? 1 : base === 0.25 ? 2 : 0;
          for (let f = 0; f < flags; f++) {
            const fy = sy + (up ? f * 5 : -f * 5);
            g += up
              ? `<path d="M${sx.toFixed(1)} ${fy.toFixed(1)}c.6 4 6 5.4 5 11.4c-.2 -4 -2.6 -6 -5 -7.4z" fill="currentColor"/>`
              : `<path d="M${sx.toFixed(1)} ${fy.toFixed(1)}c.6 -4 6 -5.4 5 -11.4c-.2 4 -2.6 6 -5 7.4z" fill="currentColor"/>`;
          }
        }
        if (dot) g += `<circle cx="${(hx + 7.4).toFixed(1)}" cy="${(p % 2 === 0 ? y - HALF : y).toFixed(1)}" r="1.4" fill="currentColor"/>`;
        out += `<g class="n" data-i="${i}">${g}</g>`;
        x += w;
      }
      x += 3 * stretch;
      const end = li === lines.length - 1 && bi === ln.bars.length - 1;
      if (end) {
        out += `<path d="M${(x - 4).toFixed(1)} ${top}V${bottom}" stroke="currentColor" stroke-width=".9"/><path d="M${(x - 0.5).toFixed(1)} ${top}V${bottom}" stroke="currentColor" stroke-width="3"/>`;
      } else {
        out += `<path d="M${x.toFixed(1)} ${top}V${bottom}" stroke="currentColor" stroke-width=".9"/>`;
      }
    });
  });
  const height = shown.length * SYS_H + 4;
  const firstBar = shown[0]?.bars[0], lastLine = shown[shown.length - 1], lastBar = lastLine?.bars[lastLine.bars.length - 1];
  return {
    markup: out, width, height, count: notes.length, lines: lines.length,
    first: firstBar ? firstBar[0] : 0, last: lastBar ? lastBar[lastBar.length - 1] : notes.length - 1,   // the notes on this page
    pages: Number.isFinite(systems) ? Math.ceil(lines.length / systems) : 1,
  };
}

// Lights note i in a rendered sheet (and dims those before it); -1 clears.
export function lightNote(root, i, state) {
  if (!root || state.i === i) return;
  const all = state.nodes || (state.nodes = [...root.querySelectorAll('.n')]);
  for (const n of all) {
    const k = Number(n.dataset.i);
    n.classList.toggle('on', k === i);
    n.classList.toggle('done', i >= 0 && k < i);
  }
  state.i = i;
}
