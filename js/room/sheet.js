// Sheet music for the carols, engraved as SVG: five-line staves with a
// treble clef, the key signature and the time, bar lines and a final double
// bar; note heads placed by pitch with ledger lines, stems, flags and dots;
// a sharp, flat or natural wherever a note leaves the key (held to the end
// of its bar, as in print); and the words under the notes, with hyphens
// between syllables and a line where a syllable is held. Each note is a
// group <g class="n" data-i> (its syllable inside it) so the piano can light
// it as it plays (CSS turns .on red and dims .done). Colours come from
// currentColor.

import { parse } from '../core/carols.js';

const G = 7;                    // the gap between staff lines
const HALF = G / 2;
const SYS_H = 4 * G + 52;       // one line of music, with room above and below
const LYRIC_H = 14;             // and the room a line of words takes under it
export const LINE_HEIGHT = SYS_H;
export const lineHeight = song => SYS_H + (song.lyrics ? LYRIC_H : 0);
const TOP = 26;                 // from a system's top to its top staff line
const LYRIC_Y = 4 * G + 24;     // from the top staff line to the words' baseline
const WORD_FONT = 11;
const LETTERS = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
// Key signatures, and where their sharps and flats sit on the treble staff.
const KEYSIG = { C: {}, G: { F: '#' }, Em: { F: '#' }, D: { F: '#', C: '#' }, F: { B: 'b' }, Dm: { B: 'b' } };
const SHARP_ORDER = ['F', 'C', 'G', 'D', 'A', 'E', 'B'], SHARP_POS = [8, 5, 9, 6, 3, 7, 4];
const FLAT_ORDER = ['B', 'E', 'A', 'D', 'G', 'C', 'F'], FLAT_POS = [4, 7, 3, 6, 2, 5, 1];

// Staff position: 0 is the bottom line (E4), 8 the top line (F5).
const posOf = name => {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  return m ? LETTERS[m[1]] + 7 * Number(m[3]) - 30 : 4;
};
const accOf = name => /^[A-G](#|b)?/.exec(name)?.[1] || '';

// The width of a word in the lyric font (measured once, by a canvas, when there is one).
let measure = null;
function wordW(text) {
  if (measure === null) {
    try { measure = document.createElement('canvas').getContext('2d'); measure.font = `${WORD_FONT}px Georgia, serif`; } catch { measure = false; }
  }
  return measure ? measure.measureText(text).width : text.length * WORD_FONT * 0.52;
}
const escape = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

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

function natural(x, y) {
  return `<path d="M${(x - 1.8).toFixed(1)} ${(y - 9).toFixed(1)}V${(y + 3.6).toFixed(1)}M${(x + 1.8).toFixed(1)} ${(y - 3.6).toFixed(1)}V${(y + 9).toFixed(1)}" stroke="currentColor" stroke-width=".9"/>` +
    `<path d="M${(x - 1.8).toFixed(1)} ${(y - 1.4).toFixed(1)}l3.6 -1.2M${(x - 1.8).toFixed(1)} ${(y + 3.4).toFixed(1)}l3.6 -1.2" stroke="currentColor" stroke-width="2"/>`;
}

const accGlyph = (a, x, y) => a === '#' ? sharp(x, y) : a === 'b' ? flat(x + 1, y) : a === 'n' ? natural(x, y) : '';

// Lays a song out at `width` and returns { markup, width, height, count, lines, first, last, pages }.
// `from`: the first line (system) to draw, `systems`: how many, for a page of a longer tune.
export function sheetSvg(song, { width = 640, systems = Infinity, from = 0 } = {}) {
  const notes = parse(song);
  const key = KEYSIG[song.key] || {};
  const lyrics = !!song.lyrics;
  const sysH = lineHeight(song);
  // Bars, and the commonest bar length for the time signature.
  const bars = [[]];
  notes.forEach((n, i) => { bars[bars.length - 1].push(i); if (n.barEnd && i < notes.length - 1) bars.push([]); });
  const lens = bars.map(b => Math.round(b.reduce((s, i) => s + notes[i].len, 0) * 4) / 4);
  const counts = {};
  for (const l of lens) counts[l] = (counts[l] || 0) + 1;
  const beatsPerBar = Number(Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0]);
  // The accidental each note shows: one that leaves the key, or a natural
  // back to it, held for the rest of its bar.
  const shows = [];
  for (const b of bars) {
    const held = {};
    for (const i of b) {
      const n = notes[i], letter = n.name[0], at = n.name.replace(/#|b/, '');
      const acc = accOf(n.name);
      const now = at in held ? held[at] : (key[letter] || '');
      shows[i] = acc === now ? '' : (acc || 'n');
      held[at] = acc;
    }
  }
  const noteW = (n, i) => {
    const w = 11 + 16 * n.len ** 0.6 + (shows[i] ? 8 : 0) + (value(n.len).dot ? 4 : 0);
    return n.word ? Math.max(w, wordW(n.word) + (n.hyphen ? 10 : 5)) : w;
  };
  const barW = b => 9 + b.reduce((s, i) => s + noteW(notes[i], i), 0);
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
    const top = k * sysH + TOP, bottom = top + 4 * G;
    const yOf = p => bottom - p * HALF;
    const x0 = 4, last = li === lines.length - 1;
    const room = width - 8 - headW(li === 0);
    // Stretch every line but a short last one to the full width.
    const stretch = last && ln.w < room * 0.75 ? 1 : room / ln.w;
    const lineEnd = last && stretch === 1 ? x0 + headW(li === 0) + ln.w : width - 4;
    let staff = '';
    for (let s = 0; s < 5; s++) staff += `M${x0} ${top + s * G}H${lineEnd.toFixed(1)}`;
    out += `<path d="${staff}" stroke="currentColor" stroke-width=".7" opacity=".75"/>`;
    out += `<path d="M${x0} ${top}V${bottom}" stroke="currentColor" stroke-width=".9"/>`;
    out += clef(x0 + 14, yOf(2));
    let x = x0 + 30;
    // The key signature.
    const sharps = SHARP_ORDER.filter(l => key[l] === '#'), flats = FLAT_ORDER.filter(l => key[l] === 'b');
    sharps.forEach(l => { out += sharp(x + 4, yOf(SHARP_POS[SHARP_ORDER.indexOf(l)])); x += 10; });
    flats.forEach(l => { out += flat(x + 5, yOf(FLAT_POS[FLAT_ORDER.indexOf(l)])); x += 10; });
    if (li === 0) {
      out += `<text x="${(x + 7).toFixed(1)}" y="${yOf(4).toFixed(1)}" font-size="19" font-weight="bold" text-anchor="middle" font-family="Georgia, serif" fill="currentColor">${beatsPerBar}</text>`;
      out += `<text x="${(x + 7).toFixed(1)}" y="${yOf(0).toFixed(1)}" font-size="19" font-weight="bold" text-anchor="middle" font-family="Georgia, serif" fill="currentColor">4</text>`;
      x += 18;
    } else x += 4;
    const groups = [];      // [{ i, body, hx, word, hyphen, extend }] for this line's notes
    ln.bars.forEach((b, bi) => {
      x += 6 * stretch;
      for (const i of b) {
        const n = notes[i], w = noteW(n, i) * stretch;
        const p = posOf(n.name), y = yOf(p);
        const acc = shows[i];
        const hx = x + (acc ? 8 : 0) + 6;
        const { base, dot } = value(n.len);
        const up = p < 4;
        let body = `<circle class="glow" cx="${hx.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="#ffd27a"/>`;
        // Ledger lines below and above the staff.
        for (let lp = -2; lp >= p; lp -= 2) body += `<path d="M${(hx - 7).toFixed(1)} ${yOf(lp).toFixed(1)}h14" stroke="currentColor" stroke-width=".8"/>`;
        for (let lp = 10; lp <= p; lp += 2) body += `<path d="M${(hx - 7).toFixed(1)} ${yOf(lp).toFixed(1)}h14" stroke="currentColor" stroke-width=".8"/>`;
        if (acc) body += accGlyph(acc, hx - 10, y);
        const hollow = base >= 2;
        body += `<ellipse cx="${hx.toFixed(1)}" cy="${y.toFixed(1)}" rx="4.3" ry="3" transform="rotate(-20 ${hx.toFixed(1)} ${y.toFixed(1)})" fill="${hollow ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="${hollow ? 1.4 : 0.4}"/>`;
        if (base < 4) {
          const sx = up ? hx + 3.9 : hx - 3.9, sy = up ? y - 24 : y + 24;
          body += `<path d="M${sx.toFixed(1)} ${(y + (up ? -0.6 : 0.6)).toFixed(1)}V${sy.toFixed(1)}" stroke="currentColor" stroke-width="1"/>`;
          const flags = base === 0.5 ? 1 : base === 0.25 ? 2 : 0;
          for (let f = 0; f < flags; f++) {
            const fy = sy + (up ? f * 5 : -f * 5);
            body += up
              ? `<path d="M${sx.toFixed(1)} ${fy.toFixed(1)}c.6 4 6 5.4 5 11.4c-.2 -4 -2.6 -6 -5 -7.4z" fill="currentColor"/>`
              : `<path d="M${sx.toFixed(1)} ${fy.toFixed(1)}c.6 -4 6 -5.4 5 -11.4c-.2 4 -2.6 6 -5 7.4z" fill="currentColor"/>`;
          }
        }
        if (dot) body += `<circle cx="${(hx + 7.4).toFixed(1)}" cy="${(p % 2 === 0 ? y - HALF : y).toFixed(1)}" r="1.4" fill="currentColor"/>`;
        groups.push({ i, body, hx, word: n.word, hyphen: n.hyphen, extend: n.extend });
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
    // The words: each syllable under its note (nudged right if it would
    // touch the one before), a hyphen between the syllables of a word, and a
    // line under a syllable held over more notes.
    if (lyrics) {
      const wy = top + LYRIC_Y;
      let prevEnd = -Infinity;
      for (const gr of groups) {
        if (!gr.word) continue;
        const w = wordW(gr.word);
        const cx = Math.max(gr.hx, prevEnd + 3 + w / 2);
        gr.l = cx - w / 2; gr.r = cx + w / 2;
        prevEnd = gr.r;
        gr.body += `<text class="w" x="${cx.toFixed(1)}" y="${wy.toFixed(1)}" font-size="${WORD_FONT}" text-anchor="middle" font-family="Georgia, serif" fill="currentColor">${escape(gr.word)}</text>`;
      }
      groups.forEach((gr, gi) => {
        if (!gr.word) return;
        let j = gi + 1;
        while (j < groups.length && !groups[j].word) j++;
        if (gr.hyphen) {
          const a = gr.r, b = j < groups.length ? groups[j].l : a + 10;
          if (b - a >= 4) { const mx = (a + b) / 2; gr.body += `<path d="M${(mx - 2.2).toFixed(1)} ${(wy - 3.4).toFixed(1)}h4.4" stroke="currentColor" stroke-width=".9"/>`; }
        } else if (groups[gi + 1]?.extend) {
          let k = gi + 1;
          while (k + 1 < groups.length && groups[k + 1].extend) k++;
          const ex = groups[k].hx + 5;
          if (ex - gr.r > 4) gr.body += `<path d="M${(gr.r + 1.5).toFixed(1)} ${(wy + 1.5).toFixed(1)}H${ex.toFixed(1)}" stroke="currentColor" stroke-width=".8"/>`;
        }
      });
    }
    for (const gr of groups) out += `<g class="n" data-i="${gr.i}">${gr.body}</g>`;
  });
  const height = shown.length * sysH + 4;
  const firstBar = shown[0]?.bars[0], lastLine = shown[shown.length - 1], lastBar = lastLine?.bars[lastLine.bars.length - 1];
  return {
    markup: out, width, height, count: notes.length, lines: lines.length, lineH: sysH,
    starts: lines.map(l => l.bars[0][0]),   // the first note of every line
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
