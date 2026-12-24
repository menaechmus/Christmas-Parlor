// Everything the room remembers between visits, in one localStorage entry.
// Whatever is missing, damaged or of the wrong kind falls back to its default,
// so a bad save can never stop the room opening.

const KEY = 'christmas-parlor.v1';

export const STOCKING_COUNT = 5;

const DEFAULTS = {
  muted: false,
  lamps: true,
  lightMode: 'twinkle',        // twinkle | chase | fade | steady | off
  lightColors: 'multi',        // multi | warm | blue
  ornaments: null,             // null: the starting set; else [{ kind, color, x, y }]
  stockings: Array.from({ length: STOCKING_COUNT }, () => ({ name: '', gifts: [] })),
  presents: [],                // indexes of opened presents
  snowman: { size: 1, hat: 'top', scarf: 'red', nose: 'carrot', arms: 'sticks', buttons: 'coal', extras: [] },
  snowman2: { size: 0.85, hat: 'beanie', scarf: 'striped', nose: 'button', arms: 'mittens', buttons: 'buttons', extras: [] },
  carol: 0,
  piano: 0,                    // the carol last chosen at the piano
  presentRound: 0,
  books: {},                   // the page reached in each book
  snowballBest: 0,             // the best score at the snowball gallery
  snowFinds: [],               // what snowballs have set off in the yard (outside/finds.js): ids
  skateBest: 0,                // the best score skating on the pond
  sledBest: { easy: 0, hard: 0 },   // the best time down each sledding run (seconds; 0: none yet)
  sledCourse: 'easy',          // the run last chosen: easy | hard
  sledRider: 'sled',           // the rider last chosen: sled | toboggan
  sledSteer: 'finger',         // on a phone, steer the sled by: finger | tilt
  passport: {},                // the Christmas table's dishes: id -> 1 tasted, 2 cooked, 3 both
  feastBest: 0,                // the best score at Guess the country (out of 8)
  timeOffset: 0,               // minutes the game's clock is set off the real time (the bridge clock)
  decor: null,                 // the house's decorations (outside/yarddecor.js); null: as they were to begin with
  weather: 'cycle',            // cycle (clouds and snow come and go) | snow (always snowing) | clear
};

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const str = (v, d, max = 40) => (typeof v === 'string' ? v.slice(0, max) : d);
const num = (v, d, lo, hi) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const oneOf = (v, list, d) => (list.includes(v) ? v : d);

function clean(raw) {
  const d = structuredClone(DEFAULTS);
  if (!isObj(raw)) return d;
  const out = d;
  out.muted = raw.muted === true;
  out.lamps = raw.lamps !== false;
  out.lightMode = oneOf(raw.lightMode, ['twinkle', 'chase', 'fade', 'steady', 'off'], d.lightMode);
  out.lightColors = oneOf(raw.lightColors, ['multi', 'warm', 'blue'], d.lightColors);
  if (Array.isArray(raw.ornaments)) {
    out.ornaments = raw.ornaments
      .filter(o => isObj(o) && typeof o.kind === 'string')
      .slice(0, 120)
      .map(o => ({ kind: str(o.kind, 'ball', 16), color: str(o.color, '#c0392b', 16), x: num(o.x, 0, -400, 400), y: num(o.y, 0, -800, 100) }));
  }
  if (Array.isArray(raw.stockings)) {
    out.stockings = d.stockings.map((s, i) => {
      const r = raw.stockings[i];
      if (!isObj(r)) return s;
      return {
        name: str(r.name, '', 10),
        gifts: Array.isArray(r.gifts) ? r.gifts.filter(x => typeof x === 'string').slice(0, 8).map(x => x.slice(0, 16)) : [],
      };
    });
  }
  if (Array.isArray(raw.presents)) out.presents = raw.presents.filter(i => Number.isInteger(i) && i >= 0 && i < 12);
  // The two snowmen in the yard, each with its own outfit.
  for (const key of ['snowman', 'snowman2']) {
    if (!isObj(raw[key])) continue;
    const r = raw[key], s = d[key];
    out[key] = {
      size: num(r.size, s.size, 0.7, 1.35),
      hat: str(r.hat, s.hat, 12),
      scarf: str(r.scarf, s.scarf, 12),
      nose: str(r.nose, s.nose, 12),
      arms: str(r.arms, s.arms, 12),
      buttons: str(r.buttons, s.buttons, 12),
      extras: Array.isArray(r.extras) ? r.extras.filter(x => typeof x === 'string').slice(0, 6) : [],
    };
  }
  out.carol = Number.isInteger(raw.carol) && raw.carol >= 0 && raw.carol < 20 ? raw.carol : 0;
  out.piano = Number.isInteger(raw.piano) && raw.piano >= 0 && raw.piano < 20 ? raw.piano : 0;
  out.presentRound = Number.isInteger(raw.presentRound) && raw.presentRound >= 0 ? raw.presentRound % 60 : 0;
  out.snowballBest = Math.round(num(raw.snowballBest, 0, 0, 9999));
  if (Array.isArray(raw.snowFinds)) out.snowFinds = [...new Set(raw.snowFinds.filter(x => typeof x === 'string' && /^[a-z]{1,12}$/.test(x)))].slice(0, 12);
  out.skateBest = Math.round(num(raw.skateBest, 0, 0, 99999));
  if (isObj(raw.sledBest)) for (const k of ['easy', 'hard']) out.sledBest[k] = Math.round(num(raw.sledBest[k], 0, 0, 999) * 100) / 100;
  out.sledCourse = oneOf(raw.sledCourse, ['easy', 'hard'], d.sledCourse);
  out.sledRider = oneOf(raw.sledRider, ['sled', 'toboggan'], d.sledRider);
  out.sledSteer = oneOf(raw.sledSteer, ['finger', 'tilt'], d.sledSteer);
  out.feastBest = Math.round(num(raw.feastBest, 0, 0, 8));
  if (isObj(raw.passport)) {
    for (const [id, bits] of Object.entries(raw.passport).slice(0, 40)) {
      if (/^[a-z]{1,20}$/.test(id) && [1, 2, 3].includes(bits)) out.passport[id] = bits;
    }
  }
  out.timeOffset = Math.round(num(raw.timeOffset, 0, -1440, 1440));
  if (isObj(raw.decor)) out.decor = cleanDecor(raw.decor);
  out.weather = oneOf(raw.weather, ['cycle', 'snow', 'clear'], d.weather);
  if (isObj(raw.books)) {
    for (const [id, page] of Object.entries(raw.books).slice(0, 20)) {
      if (typeof id === 'string' && Number.isInteger(page) && page >= 0 && page < 5000) out.books[id.slice(0, 30)] = page;
    }
  }
  return out;
}

// What hangs where ({ place: 'kind:colour' }) and what stands where. Names it
// doesn't know are dropped by yarddecor.js.
function cleanDecor(raw) {
  const hung = v => Object.fromEntries(Object.entries(isObj(v) ? v : {}).slice(0, 60)
    .filter(([id, what]) => /^[A-Za-z0-9]{1,16}$/.test(id) && typeof what === 'string' && /^[a-z]{1,10}:[a-z]{1,10}$/.test(what)));
  return {
    lights: hung(raw.lights),
    trim: hung(raw.trim),
    items: (Array.isArray(raw.items) ? raw.items : [])
      .filter(o => isObj(o) && typeof o.k === 'string' && Number.isFinite(o.x) && Number.isFinite(o.y))
      .slice(0, 80)
      .map(o => ({ k: o.k.slice(0, 12), x: num(o.x, 0, -1200, 1200), y: num(o.y, 0, 100, 760), c: Math.round(num(o.c, 0, 0, 9)) })),
    blink: oneOf(raw.blink, ['tree', 'twinkle', 'chase', 'fade', 'steady'], 'tree'),
    on: raw.on !== false,
  };
}

function load() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return clean(null);
  }
}

export const store = load();
export const defaults = () => structuredClone(DEFAULTS);

let pending = false;
// Saves soon (batched, so a drag that changes things every frame saves once).
export function save() {
  if (pending) return;
  pending = true;
  queueMicrotask(() => {
    pending = false;
    try {
      localStorage.setItem(KEY, JSON.stringify(store));
    } catch {
      // Private windows and full storage: the room still works, unsaved.
    }
  });
}

export const STORE_KEY = KEY;
