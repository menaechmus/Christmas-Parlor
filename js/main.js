// Opens the parlor: builds the outdoor world and the room, starts the
// cameras, input, snow, light and particles, then every toy in the room.

import { S, RW } from './core/scene.js';
import { startLoop, onFrame, step, time, still, control } from './core/loop.js';
import { initCameras, roomCam, yardCam, worldView, view } from './core/camera.js';
import { updateWrap, measureWraps } from './core/pano.js';
import { measureParts } from './core/cull.js';
import { params } from './core/util.js';
import { initInput, onAnyInput, checkHold } from './core/input.js';
import { initUI, toast } from './core/ui.js';
import { unlockSound, played } from './core/sound.js';
import { initLighting } from './core/lighting.js';
import { initFx, emit } from './core/fx.js';
import { store, save } from './core/store.js';
import { buildRoom } from './room/room.js';
import { buildWorld, cullOutdoors, cullOutdoorsTo } from './outside/world.js';
import { initSnow, weather } from './outside/snow.js';
import { initWeather, wx } from './outside/weather.js';
import { initLights } from './room/lights.js';
import { initDecor } from './room/decor.js';
import { showGreeting } from './core/greeting.js';

const $ = id => document.getElementById(id);

S.roomSvg = $('room');
S.worldSvg = $('world');
if (still) document.body.classList.add('still');

initWeather();
buildWorld(S.worldSvg);
S.roomStatic = $('room-static');
buildRoom(S.roomSvg, S.roomStatic, S.worldSvg);

initCameras();
initInput($('stage'));
initUI();
initSnow($('snow'));
initLighting($('light'));
initFx($('fx'));
initLights();
initDecor();

// Every toy registers itself; each is loaded on its own so one that fails
// leaves the rest of the room working.
const TOYS = ['./room/tree.js', './room/presents.js', './room/fireplace.js', './room/stockings.js', './room/musicbox.js', './room/nutcrackers.js', './room/clocks.js', './room/train.js', './room/bookcase.js', './room/globe.js', './room/table.js', './room/dog.js', './room/cat.js',
  './room/gingerbread.js', './room/critters.js', './outside/outside.js', './outside/snowman.js', './outside/play.js', './room/teddies.js',
  './outside/town.js', './outside/santa.js', './outside/postclock.js', './room/painting.js', './outside/pond.js', './outside/scenery.js', './outside/house.js', './outside/yarddecor.js', './outside/snowballs.js', './outside/decorate.js', './outside/gallery.js', './outside/skate.js', './outside/sled.js', './room/calendar.js', './room/piano.js', './room/recital.js', './room/feast.js', './room/atlas.js'];

// Each SVG is drawn once over a margin wider than the screen and kept on the
// graphics card; turning just slides it (a CSS transform), so nothing is
// redrawn but what moves. It is redrawn ("re-anchored") only when the view
// nears the edge of what was drawn, or after a zoom, to stay sharp.
const anchors = new Map();
function showView(svg, cam) {
  const vw = view.w, vh = view.h;
  let a = anchors.get(svg);
  const ratio = a ? cam.s / a.s : 1;
  const need = !a || a.vw !== vw || a.vh !== vh ||
    (!cam.busy && Math.abs(ratio - 1) > 0.01) || (cam.busy && (ratio > 1.6 || ratio < 0.62)) ||
    cam.x < a.x0 + 4 || cam.x + vw / cam.s > a.x1 - 4 || cam.y < a.y0 - 1 || cam.y + vh / cam.s > a.y1 + 1;
  if (need) {
    const margin = Math.max(vw / cam.s, 1100);
    a = { s: cam.s, vw, vh, x0: cam.x - margin, x1: cam.x + vw / cam.s + margin, y0: cam.y - 240, y1: cam.y + vh / cam.s + 240 };
    svg.setAttribute('viewBox', `${a.x0.toFixed(2)} ${a.y0.toFixed(2)} ${(a.x1 - a.x0).toFixed(2)} ${(a.y1 - a.y0).toFixed(2)}`);
    svg.style.width = `${((a.x1 - a.x0) * a.s).toFixed(1)}px`;
    svg.style.height = `${((a.y1 - a.y0) * a.s).toFixed(1)}px`;
    anchors.set(svg, a);
  }
  const k = cam.s / a.s;
  const t = `translate(${((a.x0 - cam.x) * cam.s).toFixed(2)}px, ${((a.y0 - cam.y) * cam.s).toFixed(2)}px) scale(${k.toFixed(5)})`;
  if (svg.style.transform !== t) svg.style.transform = t;
}
// What lies further than this past the edge of the screen is hidden (pano.js);
// nothing is while the toys are being stepped through with the Tab key, or
// with ?cull=0 (to compare). While the view moves (and for 30 frames after),
// what is shown is hidden only once SLACK further off, so groups don't flick
// on and off at the edges, each time costing a redraw.
const CULL = params.get('cull') === '0' ? Infinity : 150, SLACK = 900;
let lastView = '', stillFrames = 0;
// Their extents are measured at the start of a frame, while the layout is
// still settled from the last, and in batches (each measuring has a cost of
// its own): the room's groups every second or so, the outdoor parts every
// few seconds.
onFrame(() => {
  if (S.scene || CULL === Infinity || time.frame % 15) return;
  if (S.mode !== 'outside') measureWraps('room', 15);
  measureParts(40);
}, -100, { every: 'frame' });
onFrame(() => {
  checkHold();
  const w = worldView();
  const at = `${S.mode} ${w.x} ${w.y} ${w.s}`;
  stillFrames = at === lastView ? stillFrames + 1 : 0;
  lastView = at;
  const slack = stillFrames > 30 ? 0 : SLACK;
  updateWrap('room', roomCam.cx, S.tabbing ? Infinity : roomCam.w / 2 + CULL, slack);
  updateWrap('world', w.x + view.w / w.s / 2);
  if (CULL < Infinity) cullOutdoorsTo(CULL, slack);
  if (S.mode !== 'outside') { showView(S.roomStatic, roomCam); showView(S.roomSvg, roomCam); }
  showView(S.worldSvg, S.mode === 'outside' ? yardCam : roomCam);
}, 90, { every: 'frame' });

let greeted = false;
onAnyInput(() => {
  unlockSound();
  if (!greeted) greeted = true;
});

// The splash (index.html) covers the page until the first frame is drawn:
// before then the SVGs have no size yet and show as a small square.
const splash = $('splash');
const SPLASH_LINES = ['Lighting the fire…', 'Hanging the stockings…', 'Winding the clocks…', 'Trimming the tree…', 'Shoveling the path…', 'Putting the kettle on…'];
function splashProgress(done) {
  if (!splash) return;
  splash.style.setProperty('--p', (0.04 + 0.96 * done / TOYS.length).toFixed(3));
  const line = SPLASH_LINES[Math.min(SPLASH_LINES.length - 1, Math.floor(done / TOYS.length * SPLASH_LINES.length))];
  const msg = $('splash-msg');
  if (msg && msg.textContent !== line && !splash.classList.contains('failed')) msg.textContent = line;
}
async function hideSplash() {
  if (!splash) return;
  // The dev driver pages run the parlor in an iframe: no splash in their shots,
  // unless they ask for it (?splash=1).
  if (window.top !== window && !params.has('splash')) { splash.remove(); return; }
  // (Frames wait while the page is in a background tab, so the message does too.)
  const frame = () => new Promise(requestAnimationFrame);
  await frame();
  await frame();
  // The room holds still behind the message, which leaves the time to draw it smoothly.
  control.frozen = true;
  try { await showGreeting(splash); } catch (error) { console.error(error); }
  control.frozen = false;
  await new Promise(resolve => {
    splash.addEventListener('transitionend', e => { if (e.target === splash) resolve(); });
    setTimeout(resolve, 1000);
    splash.classList.add('gone');
  });
  splash.remove();
}

async function loadToys() {
  for (const [i, path] of TOYS.entries()) {
    try {
      const mod = await import(path);
      mod.init?.();
    } catch (error) {
      console.error(`${path}:`, error);
    }
    splashProgress(i + 1);
  }
}

splashProgress(0);
await loadToys();
cullOutdoors();
measureWraps('room', Infinity);
startLoop();
document.body.classList.add('ready');
hideSplash().then(() => {
  if (!localStorage.getItem('christmas-parlor.seen')) {
    toast('Tap anything to play · drag to look around', 5);
    try { localStorage.setItem('christmas-parlor.seen', '1'); } catch {}
  }
});

// For the driver pages in dev/ (and the curious).
window.__xmas = {
  S, step, time, roomCam, yardCam, store, save, played, weather, wx, emit, view, TOYS,
  freeze: (on = true) => { control.frozen = on; },
  // Moments the driver's shot scene can set up (&stage=).
  stages: {
    async outside() {
      const m = await import('./outside/outside.js');
      m.goOutside();
      for (let i = 0; i < 30; i++) { step(0.1); await new Promise(r => setTimeout(r, 30)); }
    },
    async cat(p) {
      const c = await import('./room/cat.js');
      Object.assign(c.catApi.cat, { X: 150, Z: 222, dir: 1 });
      c.catApi.cat.target = c.catApi.balls()[2];
      c.catApi.go(p.get('pose') || 'sit', 99);
    },
    async cuckoo() {
      const c = await import('./room/clocks.js');
      c.clocksApi.cuckoo(2);
    },
    async dogwake() {
      const d = await import('./room/dog.js');
      d.dogApi.wake();
    },
    // Santa on his way across the moon (&where=outside to watch from the yard).
    async santa(p) {
      if (p.get('where') === 'outside') await this.outside();
      const m = await import('./outside/santa.js');
      m.santaApi.fly(Number(p.get('dir') || -1));
      const stop = Number(p.get('at') || 560);
      for (let i = 0; i < 400 && m.flight.on && Math.abs(m.flight.x - stop) > 6; i++) step(1 / 30);
    },
    // Both sledders set off; &st= seconds later (&who=child|teen for one).
    async sled(p) {
      await this.outside();
      const m = await import('./outside/play.js');
      for (const r of m.sledders) if (!p.get('who') || p.get('who') === r.name) m.sledGo(1, r);
      step(Number(p.get('st') || 2.5));
    },
    // The snowmen mid-volley (&st= into it), or a head off (&stage=headoff&who=0|1).
    async snowfight(p) {
      await this.outside();
      const m = await import('./outside/snowman.js');
      m.volley(3, m.men[Number(p.get('who') || 0)]);
      step(Number(p.get('st') || 0.75));
    },
    async headoff(p) {
      await this.outside();
      const m = await import('./outside/snowman.js');
      m.headOff(m.men[Number(p.get('who') || 0)]);
      step(Number(p.get('st') || 2));
    },
    // The painting alive, close up (&st= seconds in).
    async painting(p) {
      const m = await import('./room/painting.js');
      m.paintingApi.tap();
      step(Number(p.get('st') || 4));
    },
    // The skaters (&event=jump|fall, &who=0|1, &st= seconds in; &where=outside to watch from the yard).
    async pond(p) {
      if (p.get('where') === 'outside') await this.outside();
      const m = await import('./outside/pond.js');
      const ev = p.get('event');
      if (ev) m.pondApi[ev](Number(p.get('who') || 0));
      step(Number(p.get('st') || 0.6));
    },
    // The calendar close up, with its countdown.
    async calendar() {
      const m = await import('./room/calendar.js');
      const { openCloseup } = await import('./core/ui.js');
      openCloseup(m.calendarApi.closeup);
      step(1);
    },
    // The snowball gallery mid-game: &throws= snowballs at the wreath, &st= seconds on.
    async gallery(p) {
      const o = await import('./outside/outside.js');
      o.goOutside();
      for (let i = 0; i < 30; i++) { step(0.1); await new Promise(r => setTimeout(r, 20)); }
      const m = await import('./outside/gallery.js');
      m.galleryApi.start();
      for (let i = 0; i < 12; i++) { step(0.1); await new Promise(r => setTimeout(r, 20)); }
      const G = m.galleryApi.game;
      for (let i = 0; i < Number(p.get('throws') || 0); i++) { m.galleryApi.throwAt({ x: G.wreath.x + (i % 3) * 14, y: G.wreath.y }); step(0.7); }
      step(Number(p.get('st') || 2));
    },
    // Snowballs on, thrown at &at=x,y;x,y;... (world points, &gap= seconds apart), then &st= seconds on.
    // &event=santa (hit as he flies over) | sled (a sledder spilled) | incoming | splat (a snowman's) | panel;
    // &found=hat,roof,... ticks those off first (all: every one); &on=0 leaves the pill out.
    async snowballs(p) {
      const { store } = await import('./core/store.js');
      const { FINDS, findsApi } = await import('./outside/finds.js');
      const found = p.get('found');
      if (found) store.snowFinds = found === 'all' ? FINDS.map(f => f[0]) : found.split(',');
      await this.outside();
      const { snowballsApi: sb } = await import('./outside/snowballs.js');
      sb.throwing = p.get('on') !== '0';
      const ev = p.get('event'), st = Number(p.get('st') || 1);
      if (ev === 'santa') {
        const { santaApi } = await import('./outside/santa.js');
        santaApi.fly(-1);
        for (let i = 0; i < 400 && santaApi.flight.x > Number(p.get('x') || 700); i++) step(1 / 30);
        sb.throwAt({ x: santaApi.flight.x, y: santaApi.pathY(santaApi.flight.x) - 6 });
        step(0.6);
      } else if (ev === 'sled') {
        const { sledders, sledGo, tumble } = await import('./outside/play.js');
        const r = sledders[Number(p.get('who') || 0)];
        sledGo(1, r);
        step(Number(p.get('down') || 2.6));
        tumble(r);
      } else if (ev === 'incoming' || ev === 'splat') {
        const { men } = await import('./outside/snowman.js');
        sb.sendAtYou({ x: men[0].x + 30, y: men[0].y - 100 });
        if (ev === 'splat') step(sb.INCOMING + 0.05);
      } else if (ev === 'panel') (await import('./core/ui.js')).openCloseup(findsApi.list);
      for (const at of (p.get('at') || '').split(';').filter(Boolean)) {
        const [x, y] = at.split(',').map(Number);
        sb.throwAt({ x, y });
        step(Number(p.get('gap') || 0.6));
      }
      step(st);
    },
    // Decorating the house (&tab=lights|trim|inflatables|path|show; &full=1 everything up; &put=santa:-820,690;... stood there;
    // &line=caneRed the path lined; &hang=ridge=icicles:blue;... ; &trim=doorway=garland:gold;... ; &blink=; &off=1 unplugged;
    // &show=light|dance (&carol=) or picture, &st= seconds in; &open=0 leaves the tray closed; &x=&s= where the view is).
    async decorate(p) {
      await this.outside();
      const { decorApi: d } = await import('./outside/yarddecor.js');
      const { decorateApi: k } = await import('./outside/decorate.js');
      const pairs = v => (v || '').split(';').filter(Boolean).map(o => o.split(/[=:](.*)/s));
      if (p.get('full')) {
        const { SPOTS } = await import('./outside/house.js');
        const { trimKinds } = await import('./outside/decorart.js');
        const L = ['bulbs:multi', 'fairy:warm', 'icicles:blue', 'stars:candy'];
        let i = 0;
        for (const s of SPOTS.values()) {
          if (s.type === 'lights') d.hangLights(s.id, s.id === 'eave' || s.id === 'porch' ? 'icicles:blue' : /bush|birch|pine|post/.test(s.id) ? 'fairy:warm' : L[i++ % 4]);
          else if (s.type === 'trim') d.hangTrim(s.id, `${trimKinds(s)[0]}:${['red', 'gold', 'plaid'][s.id.length % 3]}`);
        }
        for (const [a, x, y] of [['santa', -860, 690], ['snowman', -780, 676], ['bear', -620, 702], ['penguin', -560, 704], ['ginger', -330, 700], ['reindeer', -230, 694], ['globe', -40, 640], ['train', 60, 706], ['dino', 330, 702], ['arch', 560, 640], ['sleigh', -470, 300], ['legs', 0, 0]]) { const to = d.settle(a, x, y); d.stand(a, to.x, to.y, { up: 1 }); }
        d.linePath('caneRed');
      }
      for (const [id, what] of pairs(p.get('hang'))) d.hangLights(id, what);
      for (const [id, what] of pairs(p.get('trim'))) d.hangTrim(id, what);
      for (const [a, at] of pairs(p.get('put'))) { const [x, y] = at.split(',').map(Number), to = d.settle(a, x, y); d.stand(a, to.x, to.y, { up: 1 }); }
      if (p.get('line')) d.linePath(p.get('line'));
      if (p.get('blink')) d.decor.blink = p.get('blink');
      if (p.get('off')) { d.decor.on = false; step(2.5); }
      if (p.get('open') !== '0') {
        document.querySelector('#yardbar [data-act="decorate"]').click();
        for (let i = 0; i < 12; i++) { step(0.1); await new Promise(r => setTimeout(r, 20)); }
        if (p.get('tab')) { document.querySelector(`#panel [data-tab="${p.get('tab')}"]`).click(); step(0.8); }
        const show = p.get('show');
        if (show === 'light') (await import('./outside/show.js')).lightUp();
        if (show === 'dance') (await import('./outside/show.js')).dance(Number(p.get('carol') || 0));
        if (show === 'picture') await (await import('./outside/snapshot.js')).takePicture();
        if (k.held) step(0.1);
      }
      if (p.get('s')) yardCam.s = Number(p.get('s'));
      if (p.get('x')) { yardCam.x = Number(p.get('x')); yardCam.clampToBounds(); }
      step(Number(p.get('st') || 0.5));
    },
    // Skating on the pond (&who=red|blue; &trick=spin|split|star|tuck, &st= seconds into it;
    // &x=&z= where on the ice, &th= facing in degrees; &fall=1 sits them down; &pick=0 stays at the picker).
    async skate(p) {
      await this.outside();
      const m = await import('./outside/skate.js');
      const k = m.skateApi;
      k.start();
      for (let i = 0; i < 10; i++) { step(0.1); await new Promise(r => setTimeout(r, 20)); }
      if (p.get('pick') === '0') return;
      k.pick(p.get('who') || 'red');
      step(3.2);
      const me = k.me;
      Object.assign(me, { x: Number(p.get('x') || 0), z: Number(p.get('z') || -2.6), vx: Number(p.get('vx') || 0), vz: Number(p.get('vz') || 0) });
      if (p.get('th') != null) me.th = (Number(p.get('th')) * Math.PI) / 180;
      if (p.get('fall')) { Object.assign(me, { state: 'fall', st: 0, thumped: false }); step(Number(p.get('st') || 1)); }
      else if (p.get('trick')) { k.trick(p.get('trick')); step(Number(p.get('st') || 0.3)); }
      else step(Number(p.get('st') || 0.05));
    },
    // The sledding race (&course=easy|hard, &who=sled|toboggan; &pick=0 stays at the card;
    // &at= metres down the run, &x= off its middle, &v= speed, &st= seconds on;
    // &event=crash|air|finish; &steer=-1|1 held; &quiet=1 clears the big words, for a screenshot).
    async sledrun(p) {
      await this.outside();
      const m = await import('./outside/sled.js');
      const k = m.sledApi;
      k.start();
      for (let i = 0; i < 10; i++) { step(0.1); await new Promise(r => setTimeout(r, 20)); }
      await k.ready();
      if (p.get('pick') === '0') { step(0.05); return; }
      k.begin(p.get('course') || 'easy', p.get('who') || 'sled');
      step(3.2);
      if (p.get('at') != null) k.place(Number(p.get('at')), Number(p.get('x') || 0), Number(p.get('v') || 12));
      if (p.get('steer')) k.keys[Number(p.get('steer')) < 0 ? 'left' : 'right'] = true;
      const ev = p.get('event');
      if (ev === 'crash') { k.me.v = 10; k.me.state = 'ride'; k.course.solids.push({ kind: 'rock', z: k.me.z + 1.2, x: k.me.x, r: 0.75, h: 0.7, item: {} }); k.course.solids.sort((a, b) => a.z - b.z); }
      if (ev === 'air') { Object.assign(k.me, { air: true, y: 1.4, vy: 2 }); }
      if (ev === 'finish') k.place(k.course.finish - 2, 0, 12);
      step(Number(p.get('st') || 0.05));
      if (p.get('steer')) k.keys.left = k.keys.right = false;
      if (p.get('quiet')) document.querySelector('#sledrun .rk-call').className = 'rk-call';
    },
    // "What time is it?" at the bridge clock (&tod= minutes after midnight to set).
    async gametime(p) {
      await this.outside();
      const m = await import('./outside/postclock.js');
      const { openCloseup } = await import('./core/ui.js');
      const c = await import('./core/clock.js');
      openCloseup(m.postclockApi.closeup);
      if (p.get('tod') != null) c.setTimeOfDay(Number(p.get('tod')));
      step(1);
    },
    // At the piano, a scene of its own (&show= a carol to put on the desk, &page= its page;
    // &song= a carol to play, &st= seconds in; &card=songs|info opens a card; &base= the typing octave).
    async piano(p) {
      const m = await import('./room/recital.js');
      const r = m.recitalApi;
      const which = p.get('song') ?? p.get('show');
      r.open(which != null ? Number(which) : undefined);
      for (let i = 0; i < 8; i++) { step(0.1); await new Promise(res => setTimeout(res, 20)); }
      if (p.get('base')) r.shiftOctave(Number(p.get('base')) - r.base);
      if (p.get('page')) { r.turnTo(Number(p.get('page')), true); step(0.1); }
      if (p.get('song') != null) { r.play(); step(Number(p.get('st') || 3)); }
      if (p.get('card') === 'songs') r.els().songs.click();
      if (p.get('card') === 'info') r.els().info.click();
    },
    // The buffet close up.
    async buffet() {
      const m = await import('./room/table.js');
      const { openCloseup } = await import('./core/ui.js');
      openCloseup(m.tableApi.closeup);
      step(1);
    },
    // The Christmas table (&dish= one in front, &tab=history|ingredients|method|cook, &page=, &bites= helpings
    // taken; &step= a cooking step, from 0, and &p= how far through it; &card=passport|game|full; &stamps= pages stamped).
    async feast(p) {
      const k = (await import('./room/feast.js')).feastApi;
      const d = (await import('./room/dishes.js')).DISHES;
      for (let i = 0; i < Number(p.get('stamps') || 0); i++) store.passport[d[i].id] = i % 3 ? 1 : 3;
      k.open(p.get('dish') || undefined);
      for (let i = 0; i < 8; i++) { step(0.1); await new Promise(res => setTimeout(res, 20)); }
      if (p.get('tab')) k.tab(p.get('tab'));
      for (let i = 0; i < Number(p.get('page') || 0); i++) k.turnPage(1);
      for (let i = 0; i < Number(p.get('bites') || 0); i++) { k.taste(); step(0.15); }
      if (p.get('step')) { for (let i = 0; i < Number(p.get('step')); i++) { k.cookStep(); step(2.4); } if (p.get('p')) { k.cookStep(); step(1.6 * Number(p.get('p'))); } }
      if (p.get('card') === 'passport') k.showPassport();
      if (p.get('card') === 'full') k.showFull();
      if (p.get('card') === 'game') { k.startGame(); if (p.get('answer')) k.answer(p.get('answer') === 'right' ? k.game.order[0].id : k.game.options.find(o => o !== k.game.order[0]).id); }
      step(Number(p.get('st') || 0.5));
    },
    // The big globe (&country= one chosen, &tab=customs|history|food, &lon=&lat=&zoom= where it's turned;
    // &card=countries; &flight=1 a practice flight, &st= seconds into it).
    async atlas(p) {
      const k = (await import('./room/atlas.js')).atlasApi;
      k.open(p.get('country') || undefined, { tab: p.get('tab') || undefined });
      await k.ready();
      for (let i = 0; i < 25; i++) { step(0.1); await new Promise(res => setTimeout(res, 10)); }
      if (p.get('lon') != null || p.get('zoom') != null) k.look(Number(p.get('lon') ?? 10), Number(p.get('lat') ?? 38), Number(p.get('zoom') || 1));
      if (p.get('card')) k.showList();
      if (p.get('flight')) k.santa();
      step(Number(p.get('st') || 0.1));
    },
    async book(p) {
      const r = await import('./reader.js');
      await r.openBook(p.get('book') || 'carol');
      for (let i = 0; i < Number(p.get('turns') || 0); i++) r.turn(1);
    },
  },
};
