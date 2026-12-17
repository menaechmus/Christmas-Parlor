// Public-domain carols for the music box and the piano. Each note is
// "name:beats"; | marks the bar lines (for the piano's sheet music).
// `beat` is seconds per beat; `key` is the key signature, G (one sharp) or C.

export const CAROLS = [
  {
    title: 'Jingle Bells', key: 'G', beat: 0.3,
    notes: `B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4`,
  },
  {
    title: 'Deck the Halls', key: 'G', beat: 0.28,
    notes: `D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2 |
      D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2 |
      A4:1.5 B4:.5 C5:1 A4:1 | B4:1.5 C5:.5 D5:1 A4:1 | B4:.5 C#5:.5 D5:1 E5:.5 F#5:.5 G5:1 | F#5:1 E5:1 D5:2 |
      D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | E5:.5 E5:.5 E5:.5 E5:.5 D5:1.5 C5:.5 | B4:1 A4:1 G4:2`,
  },
  {
    title: 'We Wish You a Merry Christmas', key: 'G', beat: 0.32,
    notes: `D4:1 | G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1 |
      G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | B4:1 A4:.5 A4:.5 G4:.5 G4:.5 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:3`,
  },
  {
    title: 'Good King Wenceslas', key: 'G', beat: 0.36,
    notes: `G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      D5:1 C5:1 B4:1 A4:1 | B4:1 A4:1 G4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      D4:1 D4:1 E4:1 F#4:1 | G4:1 G4:1 A4:2 | D5:1 C5:1 B4:1 A4:1 | G4:2 C5:2 | G4:4`,
  },
  {
    title: 'O Christmas Tree', key: 'G', beat: 0.42,
    notes: `D4:1 | G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:1 D4:1 |
      G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:2`,
  },
  {
    title: 'Silent Night', key: 'C', beat: 0.3,
    notes: `G4:1.5 A4:.5 G4:1 E4:3 | G4:1.5 A4:.5 G4:1 E4:3 | D5:2 D5:1 B4:3 | C5:2 C5:1 G4:3 |
      A4:2 A4:1 C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 E4:3 | A4:2 A4:1 C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 E4:3 |
      D5:2 D5:1 F5:1.5 D5:.5 B4:1 | C5:3 E5:3 | C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 | C4:6`,
  },
  {
    title: 'Joy to the World', key: 'C', beat: 0.42,
    notes: `C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 | E4:1 D4:1 C4:1.5 G4:.5 | A4:1.5 A4:.5 B4:1.5 B4:.5 | C5:3 C5:.5 |
      C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 C5:.5 | C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:1 |
      E4:.5 E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 G4:1.25 F4:.25 E4:.5 | D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 F4:1.25 E4:.25 D4:.5 |
      C4:.5 C5:1 A4:.5 G4:.75 F4:.25 E4:.5 F4:.5 | E4:1 D4:1 C4:2`,
  },
];

const SEMI = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
export function freq(name) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 0;
  const semis = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
}

// [{ f, name, at (beats), len (beats), barEnd }]: barEnd marks the last note of a bar.
export function parse(song) {
  let at = 0;
  const notes = [];
  for (const tok of song.notes.split(/\s+/)) {
    if (!tok) continue;
    if (tok === '|') { if (notes.length) notes[notes.length - 1].barEnd = true; continue; }
    const [name, beats] = tok.split(':');
    const note = { f: freq(name), name, at, len: Number(beats) };
    at += note.len;
    notes.push(note);
  }
  return notes;
}
