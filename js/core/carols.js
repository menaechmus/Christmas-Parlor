// Public-domain carols for the music box and the piano. Each note is
// "name:beats"; | marks the bar lines (for the piano's sheet music).
// `beat` is seconds per beat; `key` is the key signature: C, G (one sharp),
// D (two sharps), F (one flat), or Em (E minor, written with G's sharp).
//
// `lyrics` holds the first verse (and refrain), one token for each note:
// a syllable ("Si-" runs on with a hyphen to the next), or "_" where the
// last syllable is held on over this note too. `credit` names who wrote the
// words and the music, and when; `about` is a little of the song's story.

export const CAROLS = [
  {
    title: 'Jingle Bells', key: 'G', beat: 0.3,
    credit: { words: 'James Lord Pierpont, 1857', music: 'James Lord Pierpont, 1857' },
    about: `James Lord Pierpont published it in Boston in 1857 as "The One Horse Open Sleigh", a song about sleigh rides and racing in the snow. It had nothing to do with Christmas at first: it was a winter song, sung in minstrel shows, and only became a Christmas favourite in the 1860s and 1870s. Where Pierpont wrote it is still argued over (a plaque in Medford, Massachusetts claims it for 1850). In December 1965 the Gemini 6 astronauts played it in orbit on a harmonica and little bells, often called the first song played in space.`,
    notes: `B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | B4:1 A4:1 A4:1 B4:1 | A4:2 D5:2 |
      B4:1 B4:1 B4:2 | B4:1 B4:1 B4:2 | B4:1 D5:1 G4:1.5 A4:.5 | B4:4 |
      C5:1 C5:1 C5:1.5 C5:.5 | C5:1 B4:1 B4:1 B4:.5 B4:.5 | D5:1 D5:1 C5:1 A4:1 | G4:4`,
    lyrics: `Jin- gle bells, jin- gle bells, jin- gle all the way!
      Oh, what fun it is to ride in a one- horse o- pen sleigh, hey!
      Jin- gle bells, jin- gle bells, jin- gle all the way!
      Oh, what fun it is to ride in a one- horse o- pen sleigh!`,
  },
  {
    title: 'Deck the Halls', key: 'G', beat: 0.28,
    credit: { words: 'Thomas Oliphant, 1862', music: 'Welsh, "Nos Galan" (printed 1794)' },
    about: `The tune is Welsh: "Nos Galan", a carol for New Year's Eve, first printed by Edward Jones in 1794 though surely older. Haydn arranged it, and Mozart is said to have borrowed it. The Scottish poet Thomas Oliphant wrote the English words in 1862, not a translation of the Welsh but a new song of holly, carols and "the blazing Yule". The fa-la-las stand where a harp once answered the singers. Until about 1892 it was "Deck the Hall", singular, and early versions told everyone to fill the mead cup, which later books quietly left out.`,
    notes: `D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2 |
      D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | A4:.5 B4:.5 C5:.5 A4:.5 B4:1.5 A4:.5 | G4:1 F#4:1 G4:2 |
      A4:1.5 B4:.5 C5:1 A4:1 | B4:1.5 C5:.5 D5:1 A4:1 | B4:.5 C#5:.5 D5:1 E5:.5 F#5:.5 G5:1 | F#5:1 E5:1 D5:2 |
      D5:1.5 C5:.5 B4:1 A4:1 | G4:1 A4:1 B4:1 G4:1 | E5:.5 E5:.5 E5:.5 E5:.5 D5:1.5 C5:.5 | B4:1 A4:1 G4:2`,
    lyrics: `Deck the halls with boughs of hol- ly, Fa la la la la, la la la la.
      'Tis the sea- son to be jol- ly, Fa la la la la, la la la la.
      Don we now our gay ap- par- el, Fa la la, la la la, la la la.
      Troll the an- cient Yule- tide car- ol, Fa la la la la, la la la la.`,
  },
  {
    title: 'We Wish You a Merry Christmas', key: 'G', beat: 0.32,
    credit: { words: 'Traditional, West Country', music: 'Traditional English; arr. Arthur Warrell, 1935' },
    about: `A carol from England's West Country, sung by carollers going door to door, and the reason for the figgy pudding: the singers wanted feeding before they would leave. The wish for "a merry Christmas and a happy New Year" goes back at least to the early 1700s. Almost nobody outside the West Country knew this tune until Arthur Warrell, a Bristol organist, arranged it for his choir and Oxford University Press printed it in 1935. His version begins "I wish you"; the "We" came in with later choir books.`,
    notes: `D4:1 | G4:1 G4:.5 A4:.5 G4:.5 F#4:.5 | E4:1 E4:1 E4:1 | A4:1 A4:.5 B4:.5 A4:.5 G4:.5 | F#4:1 D4:1 D4:1 |
      B4:1 B4:.5 C5:.5 B4:.5 A4:.5 | G4:1 E4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:2 D4:1 |
      G4:1 G4:1 G4:1 | F#4:2 F#4:1 | G4:1 F#4:1 E4:1 | D4:2 A4:1 | B4:1 A4:.5 A4:.5 G4:.5 G4:.5 | D5:1 D4:1 D4:.5 D4:.5 | E4:1 A4:1 F#4:1 | G4:3`,
    lyrics: `We wish you a mer- ry Christ- mas, we wish you a mer- ry Christ- mas, we
      wish you a mer- ry Christ- mas and a hap- py New Year. Good
      tid- ings we bring to you and your kin; We wish you a mer- ry Christ- mas and a hap- py New Year.`,
  },
  {
    title: 'Good King Wenceslas', key: 'G', beat: 0.36,
    credit: { words: 'John Mason Neale, 1853', music: '"Tempus adest floridum", Piae Cantiones, 1582' },
    about: `The tune is a spring carol, "Tempus adest floridum" ("the time of flowering is here"), printed in the Finnish song book Piae Cantiones in 1582. In 1853 the hymn writer John Mason Neale gave it new words about Wenceslas, Duke of Bohemia in the 900s, who was made a king only after his death, trudging through the snow on St Stephen's Day (26 December) to bring food and firewood to a poor man, his page treading in his footsteps. Some scholars have grumbled about Neale's verses ever since, but the carol has never gone out of fashion.`,
    notes: `G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      G4:1 G4:1 G4:1 A4:1 | G4:1 G4:1 D4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      D5:1 C5:1 B4:1 A4:1 | B4:1 A4:1 G4:2 | E4:1 D4:1 E4:1 F#4:1 | G4:2 G4:2 |
      D4:1 D4:1 E4:1 F#4:1 | G4:1 G4:1 A4:2 | D5:1 C5:1 B4:1 A4:1 | G4:2 C5:2 | G4:4`,
    lyrics: `Good King Wen- ces- las looked out, on the feast of Ste- phen,
      When the snow lay round a- bout, deep and crisp and e- ven;
      Bright- ly shone the moon that night, though the frost was cru- el,
      When a poor man came in sight, gath- 'ring win- ter fu- _ el.`,
  },
  {
    title: 'O Christmas Tree', key: 'G', beat: 0.42,
    credit: { words: 'Ernst Anschütz, 1824', music: 'German folk tune' },
    about: `"O Tannenbaum" began as a German folk song about a fir tree that stays green all year, a sign of faithfulness, with no Christmas in it at all. In 1824 Ernst Anschütz, a teacher and organist in Leipzig, kept its first verse and added two of his own that turned the evergreen into a Christmas tree. The tune is an old folk melody that has worn many other words, among them "The Red Flag" and the state songs of Maryland and once of Florida.`,
    notes: `D4:1 | G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:1 D4:1 |
      G4:.75 G4:.25 G4:1.5 A4:.5 | B4:.75 B4:.25 B4:1.5 B4:.5 | A4:.5 B4:.5 C5:1 F#4:1 | A4:1 G4:2`,
    lyrics: `O Christ- mas tree, O Christ- mas tree, How love- ly are thy branch- es! O
      Christ- mas tree, O Christ- mas tree, How love- ly are thy branch- es!`,
  },
  {
    title: 'Silent Night', key: 'C', beat: 0.3,
    credit: { words: 'Joseph Mohr, 1816', music: 'Franz Xaver Gruber, 1818' },
    about: `Joseph Mohr, a young priest, wrote the poem "Stille Nacht" in 1816. Two years later, at St Nicholas Church in Oberndorf, near Salzburg, he asked the schoolteacher and organist Franz Xaver Gruber to set it for two voices and guitar, perhaps because floods had damaged the organ, and they sang it together at Midnight Mass on Christmas Eve 1818. For years people credited it to Haydn, Mozart or Schubert, until a manuscript in Mohr's hand, found in 1995, settled it. With more than 137,000 recordings, it is one of the most recorded songs of all.`,
    notes: `G4:1.5 A4:.5 G4:1 E4:3 | G4:1.5 A4:.5 G4:1 E4:3 | D5:2 D5:1 B4:3 | C5:2 C5:1 G4:3 |
      A4:2 A4:1 C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 E4:3 | A4:2 A4:1 C5:1.5 B4:.5 A4:1 | G4:1.5 A4:.5 G4:1 E4:3 |
      D5:2 D5:1 F5:1.5 D5:.5 B4:1 | C5:3 E5:3 | C5:1 G4:1 E4:1 G4:1.5 F4:.5 D4:1 | C4:6`,
    lyrics: `Si- _ lent night, ho- _ ly night, All is calm, all is bright,
      Round yon Vir- _ gin, Mo- ther and Child, Ho- ly In- fant so ten- der and mild,
      Sleep in heav- en- ly peace, _ Sleep _ in heav- en- ly peace.`,
  },
  {
    title: 'Joy to the World', key: 'C', beat: 0.42,
    credit: { words: 'Isaac Watts, 1719', music: '"Antioch", arr. Lowell Mason, 1839' },
    about: `Isaac Watts wrote these words in 1719, in a book retelling the Psalms. Psalm 98 calls on the whole earth to sing, and Watts wrote it as joy at the Lord's coming, so it was not really meant as a Christmas hymn. The tune, "Antioch", was arranged by the American hymn writer Lowell Mason in the 1830s and printed as "from Handel"; its first notes do echo the Messiah, but Handel scholars think the likeness is chance. It is now the most published Christmas hymn in North America.`,
    notes: `C5:1 B4:.75 A4:.25 G4:1.5 F4:.5 | E4:1 D4:1 C4:1.5 G4:.5 | A4:1.5 A4:.5 B4:1.5 B4:.5 | C5:3 C5:.5 |
      C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:.5 C5:.5 | C5:.5 B4:.5 A4:.5 G4:.5 G4:.75 F4:.25 E4:1 |
      E4:.5 E4:.5 E4:.5 E4:.5 E4:.25 F4:.25 G4:1.25 F4:.25 E4:.5 | D4:.5 D4:.5 D4:.5 D4:.25 E4:.25 F4:1.25 E4:.25 D4:.5 |
      C4:.5 C5:1 A4:.5 G4:.75 F4:.25 E4:.5 F4:.5 | E4:1 D4:1 C4:2`,
    lyrics: `Joy to the world, the Lord is come! Let earth re- ceive her King; Let
      ev- _ 'ry _ heart _ _ pre- pare _ Him _ room, _ _
      And heav'n and na- ture _ sing, And _ heav'n and na- ture _ sing, And _
      heav'n, _ and heav'n, _ _ and na- ture sing.`,
  },
  {
    title: 'The First Noel', key: 'D', beat: 0.42,
    credit: { words: 'Traditional English (Cornish)', music: 'Traditional; printed by William Sandys, 1823' },
    about: `An old carol from Cornwall, probably sung long before anyone wrote it down. William Sandys and Davies Gilbert printed it in their carol books of 1823 and 1833, and the tune had not been written down before. "Nowell" is an old English word for Christmas, from the French Noël. The tune is unusual among English folk songs: one phrase sung twice, then a refrain that is a variation on it. It is usually sung in John Stainer's four-part harmony of 1871.`,
    notes: `F#4:.5 E4:.5 | D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 B4:.5 C#5:.5 | D5:1 C#5:1 B4:1 | A4:2 B4:.5 C#5:.5 |
      D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2 F#4:.5 E4:.5 |
      D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 B4:.5 C#5:.5 | D5:1 C#5:1 B4:1 | A4:2 B4:.5 C#5:.5 |
      D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2 F#4:.5 E4:.5 |
      D4:1.5 E4:.5 F#4:.5 G4:.5 | A4:2 D5:.5 C#5:.5 | B4:2 B4:1 | A4:2 A4:1 |
      D5:1 C#5:1 B4:1 | A4:1 B4:1 C#5:1 | D5:1 A4:1 G4:1 | F#4:2`,
    lyrics: `The _ first _ No- _ el the _ an- gel did say Was to
      cer- tain poor shep- herds in fields as they lay; In _
      fields _ where _ they lay _ tend- ing their sheep, On a
      cold win- ter's night _ that was _ so deep. No- _
      el, _ No- _ el, No- _ el, No- el, _
      Born is the King _ of Is- _ ra- el.`,
  },
  {
    title: 'God Rest Ye Merry Gentlemen', key: 'Em', beat: 0.3,
    credit: { words: 'Traditional English, 1700s', music: 'Traditional English (minor)' },
    about: `One of the oldest carols still sung, known from a manuscript of the 1650s and printed on cheap broadsheets by about 1760. The comma matters: "God rest you merry, gentlemen" means "God keep you merry", not merry gentlemen. William Sandys made it popular by putting it in his 1833 collection, and Dickens has a boy start singing it at Scrooge's keyhole in A Christmas Carol (1843). In the Christmas Truce of 1914, British soldiers sang it back across no man's land when German troops sang "Stille Nacht".`,
    notes: `E4:1 | E4:1 B4:1 B4:1 A4:1 | G4:1 F#4:1 E4:1 D4:1 | E4:1 F#4:1 G4:1 A4:1 | B4:3 E4:1 |
      E4:1 B4:1 B4:1 A4:1 | G4:1 F#4:1 E4:1 D4:1 | E4:1 F#4:1 G4:1 A4:1 | B4:3 B4:1 |
      C5:1 A4:1 B4:1 C5:1 | D5:1 E5:1 B4:1 A4:1 | G4:1 E4:1 F#4:1 G4:1 | A4:2 G4:1 A4:1 |
      B4:2 C5:1 B4:1 | B4:1 A4:1 G4:1 F#4:1 | E4:2 G4:.5 F#4:.5 E4:1 | A4:2 G4:1 A4:1 |
      B4:1 C5:1 D5:1 E5:1 | B4:1 A4:1 G4:1 F#4:1 | E4:3`,
    lyrics: `God rest you mer- ry, gen- tle- men, Let noth- ing you dis- may, For
      Je- sus Christ our Sa- vi- our Was born up- on this day, To
      save us all from Sa- tan's power When we were gone a- stray: O _
      tid- ings of com- _ fort and joy, com- fort and joy, O _
      tid- _ ings of com- _ fort and joy.`,
  },
  {
    title: 'In the Bleak Midwinter', key: 'F', beat: 0.5,
    credit: { words: 'Christina Rossetti, 1872', music: 'Gustav Holst, "Cranham", 1906' },
    about: `Christina Rossetti wrote it as a poem, "A Christmas Carol", for the January 1872 issue of Scribner's Monthly. It pictures the Nativity in an English winter of frost and snow on snow, though snow is rare in Bethlehem. Gustav Holst set it to his gentle tune "Cranham", named after a village in the Cotswolds, for The English Hymnal of 1906. Harold Darke's richer choir setting of 1909 was voted the best carol of all in a 2008 poll of choirmasters.`,
    notes: `A4:1.5 Bb4:.5 C5:1 A4:1 | G4:2 F4:2 | G4:1.5 A4:.5 G4:1 D4:1 | G4:4 |
      A4:1.5 Bb4:.5 C5:1 A4:1 | G4:2 F4:2 | G4:1 A4:1 G4:1.5 F4:.5 | F4:4 |
      Bb4:1.5 A4:.5 Bb4:1 C5:1 | D5:2 A4:2 | C5:1 A4:1 G4:1 F4:1 | E4:4 |
      A4:1.5 Bb4:.5 C5:1 A4:1 | G4:2 F4:2 | G4:1 A4:1 G4:1.5 F4:.5 | F4:4`,
    lyrics: `In the bleak mid- win- ter, Frost- y wind made moan,
      Earth stood hard as i- ron, Wa- ter like a stone;
      Snow had fall- en, snow on snow, _ snow on snow,
      In the bleak mid- win- ter, Long _ _ a- go.`,
  },
  {
    title: 'O Come, All Ye Faithful', key: 'G', beat: 0.42,
    credit: { words: 'John Francis Wade, c.1743; tr. Frederick Oakeley, 1841', music: '"Adeste Fideles", John Francis Wade' },
    about: `"Adeste Fideles" was first printed in 1751 by John Francis Wade, an English Catholic who copied out music for a living in France; the words and tune have also been credited to John Reading, to King John IV of Portugal, and even to Handel. Frederick Oakeley, an English priest, put it into English in 1841, at first as "Ye faithful, approach ye". Some historians read the Latin as a coded song for Bonnie Prince Charlie, which others doubt. It is sung at the close of Midnight Mass at St Peter's in Rome.`,
    notes: `G4:1 | G4:2 D4:1 G4:1 | A4:2 D4:2 | B4:1 A4:1 B4:1 C5:1 | B4:2 A4:1 G4:1 | G4:2 F#4:1 E4:1 |
      F#4:1 G4:1 A4:1 B4:1 | F#4:2 E4:1.5 D4:.5 | D4:4 | D5:2 C5:1 B4:1 | C5:2 B4:2 |
      A4:1 B4:1 G4:1 A4:1 | F#4:2 D4:1 G4:1 | G4:1 F#4:1 G4:1 A4:1 | G4:2 D4:1 B4:1 | B4:1 A4:1 B4:1 C5:1 |
      B4:2 A4:1 B4:1 | C5:1 B4:1 A4:1 G4:1 | F#4:2 G4:1 C5:1 | B4:2 A4:1.5 G4:.5 | G4:4`,
    lyrics: `O come, all ye faith- ful, joy- ful and tri- um- phant, O
      come ye, O come _ ye to Beth- _ le- hem;
      Come and be- hold him, born the King of an- gels: O
      come, let us a- dore him; O come, let us a- dore him; O
      come, let us a- dore him, _ Christ _ the Lord.`,
  },
  {
    title: 'Hark! The Herald Angels Sing', key: 'F', beat: 0.38,
    credit: { words: 'Charles Wesley, 1739', music: 'Felix Mendelssohn, 1840; arr. W. H. Cummings, 1855' },
    about: `Charles Wesley wrote "Hymn for Christmas-Day" in 1739, opening "Hark, how all the welkin rings"; the preacher George Whitefield changed it in 1753 to the line we know. Wesley had pictured it sung to the tune of his Easter hymn. The tune we sing is Felix Mendelssohn's, from a cantata of 1840 celebrating Gutenberg and printing, which Mendelssohn said would never do for sacred words. William Cummings fitted the two together in 1855, and it has been sung that way ever since; it closes the Festival of Nine Lessons and Carols at King's College, Cambridge.`,
    notes: `C4:1 F4:1 F4:1.5 E4:.5 | F4:1 A4:1 A4:1 G4:1 | C5:1 C5:1 C5:1.5 Bb4:.5 | A4:1 G4:1 A4:2 |
      C4:1 F4:1 F4:1.5 E4:.5 | F4:1 A4:1 A4:1 G4:1 | C5:1 G4:1 G4:1.5 E4:.5 | E4:1 D4:1 C4:2 |
      C5:1 C5:1 C5:1 F4:1 | Bb4:1 A4:1 A4:1 G4:1 | C5:1 C5:1 C5:1 F4:1 | Bb4:1 A4:1 A4:1 G4:1 |
      D5:1 D5:1 D5:1 C5:1 | Bb4:1 A4:1 Bb4:2 | G4:1 A4:.5 Bb4:.5 C5:1.5 F4:.5 | F4:1 G4:1 A4:2 |
      D5:1.5 D5:.5 D5:1 C5:1 | Bb4:1 A4:1 Bb4:2 | G4:1 A4:.5 Bb4:.5 C5:1.5 F4:.5 | F4:1 G4:1 F4:2`,
    lyrics: `Hark! the her- ald an- gels sing, _ Glo- ry to the new- born King;
      Peace on earth, and mer- cy mild, _ God and sin- ners rec- on- ciled!
      Joy- ful, all ye na- tions rise, _ Join the tri- umph of the skies; _
      With th'an- gel- ic host pro- claim, Christ is _ born in Beth- le- hem!
      Hark! the her- ald an- gels sing, Glo- _ ry to the new- born King.`,
  },
];

const SEMI = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 };
export function freq(name) {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) return 0;
  const semis = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) - 4) * 12;
  return 440 * 2 ** (semis / 12);
}

// [{ f, name, at (beats), len (beats), barEnd, word, hyphen, extend }]:
// barEnd marks the last note of a bar; word is the syllable sung on it (if
// any), hyphen that the word runs on to the next syllable, extend that the
// note holds on the last syllable.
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
  const words = (song.lyrics || '').split(/\s+/).filter(Boolean);
  words.forEach((w, i) => {
    const n = notes[i];
    if (!n) return;
    if (w === '_') { n.extend = true; return; }
    n.hyphen = w.endsWith('-');
    n.word = n.hyphen ? w.slice(0, -1) : w;
  });
  return notes;
}

// How many syllables (and held notes) the lyrics give, to check they fit the notes.
export const lyricCount = song => (song.lyrics || '').split(/\s+/).filter(Boolean).length;
