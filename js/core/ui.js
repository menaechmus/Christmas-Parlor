// The interface over the scene: the top bar (Back, weather, lamps, sound, help),
// close-ups with their tool panels, toasts and the help sheet.

import { S } from './scene.js';
import { activeCam, freeArea, onResize, roomCam, yardCam, view } from './camera.js';
import { wrapNear } from './pano.js';
import { store, save } from './store.js';
import { setMuted, play } from './sound.js';
import { setZoomFirst, onKey } from './input.js';
import { after } from './loop.js';

const $ = id => document.getElementById(id);
let home = null;
let backAction = null;

export const ICONS = {
  back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  lamp: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .7-2 1.5-2.6A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  lampOff: '<svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .7-2 1.5-2.6A6 6 0 0 0 12 3z" fill="currentColor" opacity=".25"/><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.8.6 1.5 1.6 1.5 2.6V17h4v-.5c0-1 .7-2 1.5-2.6A6 6 0 0 0 12 3z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  muted: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  left: '<svg viewBox="0 0 24 24"><path d="M14.5 5.5L8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  right: '<svg viewBox="0 0 24 24"><path d="M9.5 5.5L16 12l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
  // The weather button: changing (a sun behind a cloud), snowing, clear.
  wxCycle: '<svg viewBox="0 0 24 24"><defs><mask id="wx-cut"><rect width="24" height="24" fill="#fff"/><path d="M7 19h11a3.2 3.2 0 0 0 .3-6.4a4.6 4.6 0 0 0-8.8-1.4a3.9 3.9 0 0 0-2.5 7.8z" stroke="#000" stroke-width="3.5"/></mask></defs><g mask="url(#wx-cut)" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="9.5" cy="8.6" r="3.4"/><path d="M5.8 12.3L4.6 13.5M4.2 8.6L2.5 8.6M5.8 4.9L4.6 3.7M9.5 3.3L9.5 1.6M13.2 4.9L14.4 3.7M14.8 8.6L16.5 8.6"/></g><path d="M7 19h11a3.2 3.2 0 0 0 .3-6.4a4.6 4.6 0 0 0-8.8-1.4a3.9 3.9 0 0 0-2.5 7.8z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/></svg>',
  wxSnow: '<svg viewBox="0 0 24 24"><path d="M7 19h11a3.2 3.2 0 0 0 .3-6.4a4.6 4.6 0 0 0-8.8-1.4a3.9 3.9 0 0 0-2.5 7.8z" transform="translate(-.8 -4.5)" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M7.5 18.0v3.2M6.1 18.8l2.8 1.6M6.1 20.400000000000002l2.8-1.6M12 19.599999999999998v3.2M10.6 20.4l2.8 1.6M10.6 22.0l2.8-1.6M16.5 18.0v3.2M15.1 18.8l2.8 1.6M15.1 20.400000000000002l2.8-1.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  wxClear: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M18.4 12.0L21.0 12.0M16.5 16.5L18.4 18.4M12.0 18.4L12.0 21.0M7.5 16.5L5.6 18.4M5.6 12.0L3.0 12.0M7.5 7.5L5.6 5.6M12.0 5.6L12.0 3.0M16.5 7.5L18.4 5.6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>',
  help: '<svg viewBox="0 0 24 24"><path d="M9.2 9a3 3 0 1 1 4.3 2.7c-.9.5-1.5 1.2-1.5 2.3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="12" cy="18" r="1.4" fill="currentColor"/></svg>',
};

export function initUI() {
  $('back').innerHTML = ICONS.back + '<span>Back</span>';
  $('help-btn').innerHTML = ICONS.help;
  $('turn-left').innerHTML = ICONS.left;
  $('turn-right').innerHTML = ICONS.right;
  $('turn-left').addEventListener('click', () => turn(-1));
  $('turn-right').addEventListener('click', () => turn(1));
  $('back').addEventListener('click', goBack);
  $('weather').addEventListener('click', () => {
    store.weather = WEATHER[(WEATHER.indexOf(store.weather) + 1) % WEATHER.length];
    save();
    play('click');
    syncButtons();
    toast(`Weather: ${WEATHER_NAMES[store.weather]}`, 1.8);
  });
  $('lamp').addEventListener('click', () => {
    store.lamps = !store.lamps;
    save();
    play('click');
    syncButtons();
  });
  $('mute').addEventListener('click', () => {
    store.muted = !store.muted;
    setMuted(store.muted);
    save();
    syncButtons();
    play('click');
  });
  $('help-btn').addEventListener('click', () => {
    const dialog = $('help');
    if (dialog.open) dialog.close(); else dialog.showModal();
  });
  $('help').addEventListener('click', e => {
    if (e.target === $('help') || e.target.closest('[data-close]')) $('help').close();
  });
  setMuted(store.muted);
  syncButtons();
  onKey(e => {
    if (e.key === 'Escape' && (S.focus || S.mode === 'outside')) { goBack(); return true; }
    if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { turn(e.key === 'ArrowLeft' ? -1 : 1); return true; }
    return false;
  });
  // A target too small to hit at this scale zooms in to its close-up first.
  setZoomFirst((options, node, dry) => {
    const cu = options?.closeup;
    if (!cu || S.focus?.id === cu.id || activeCam().busy) return false;
    const tiny = activeCam().s * (options.size ?? 40) < 26;
    if (tiny && !dry) openCloseup(cu);
    return tiny;
  });
  onResize(() => {
    placePanel(null);   // back to its usual place, then frame round it
    if (!S.focus) return;
    fitPanel();
    const cam = activeCam();
    Object.assign(cam, frameOf(S.focus, cam));
  });
}

// The weather button's modes, in the order it steps through them (weather.js).
const WEATHER = ['cycle', 'snow', 'clear'];
const WEATHER_NAMES = { cycle: 'changing', snow: 'snowing', clear: 'clear skies' };
const WEATHER_ICONS = { cycle: 'wxCycle', snow: 'wxSnow', clear: 'wxClear' };

export function syncButtons() {
  const next = WEATHER[(WEATHER.indexOf(store.weather) + 1) % WEATHER.length];
  $('weather').innerHTML = ICONS[WEATHER_ICONS[store.weather]];
  $('weather').title = `Weather: ${WEATHER_NAMES[store.weather]} (tap for ${WEATHER_NAMES[next]})`;
  $('weather').setAttribute('aria-label', $('weather').title);
  $('lamp').innerHTML = store.lamps ? ICONS.lamp : ICONS.lampOff;
  $('lamp').setAttribute('aria-pressed', String(store.lamps));
  $('lamp').title = store.lamps ? 'Dim the lamps' : 'Turn the lamps up';
  $('lamp').setAttribute('aria-label', $('lamp').title);
  $('mute').innerHTML = store.muted ? ICONS.muted : ICONS.sound;
  $('mute').setAttribute('aria-pressed', String(!store.muted));
  $('mute').title = store.muted ? 'Sound on' : 'Sound off';
  $('mute').setAttribute('aria-label', $('mute').title);
}

// Turns the parlor to the next corner.
export function turn(dir) {
  if (S.mode !== 'room' || S.focus) return;
  play('click');
  roomCam.turn(dir);
}

// A close-up's rectangle, moved to the copy of it nearest the camera.
const rectOf = def => {
  const r = { ...(typeof def.rect === 'function' ? def.rect() : def.rect) };
  if (S.mode === 'room') r.x = wrapNear(r.x + r.w / 2, roomCam.cx) - r.w / 2;
  return r;
};

// How the camera should stand for a close-up, clear of the top bar and the panel.
function frameOf(def, cam) {
  const free = freeArea();
  cam.edges = def.roam ? { top: free.y, right: view.w - free.x - free.w, bottom: view.h - free.y - free.h, ...def.roam } : null;
  const target = cam.framing(rectOf(def), free, def.pad ?? 0.06);
  return def.roam ? cam.within(target) : target;
}

// Frames the open close-up afresh, after its panel was shown, hidden or changed size.
export function reframe(seconds = 0.6, done) {
  const def = S.focus, cam = activeCam();
  if (!def) return;
  cam.loose = true;
  cam.moveTo(frameOf(def, cam), seconds, () => { cam.loose = !def.roam; done?.(); });
}

// A close-up: { id, rect: {x, y, w, h} or () => rect, pad, title,
//               panel(container) -> cleanup?, opened(), closed(),
//               roam: { x0, x1, w } for one you can still pan and pinch,
//               between x0 and x1 and out until w of it shows,
//               stay: true to leave the view there when it closes }
export function openCloseup(def) {
  if (S.focus?.id === def.id) return;
  const cam = activeCam();
  if (S.focus) endCloseup();
  else home = { x: cam.x, y: cam.y, s: cam.s };
  S.focus = def;
  const panel = $('panel');
  panel.innerHTML = '';
  panel.hidden = !def.panel;
  panel.className = def.panelClass || '';
  placePanel(null);
  if (def.panel) {
    // A title bar to drag it by, with its own close button.
    const head = document.createElement('div');
    head.className = 'panel-head';
    head.tabIndex = 0;
    head.title = 'Drag to move';
    head.setAttribute('aria-label', 'Move this panel: drag it, or use the arrow keys');
    head.innerHTML = `<span class="grip" aria-hidden="true"></span><h2>${def.title || ''}</h2>` +
      `<button type="button" class="panel-close" aria-label="Close" title="Close">${ICONS.close}</button>`;
    panel.appendChild(head);
    head.querySelector('.panel-close').addEventListener('click', () => { play('click'); closeCloseup(); });
    movable(panel, head);
    // Below the title bar: a slot for tabs, then the contents. Only the
    // contents could ever scroll, so the title bar and its x stay in view.
    const tabBar = document.createElement('div');
    tabBar.className = 'panel-tabs';
    tabBar.hidden = true;
    panel.appendChild(tabBar);
    const body = document.createElement('div');
    body.className = 'panel-body';
    panel.appendChild(body);
    def.cleanup = def.panel(body) || null;
    fitPanel();
  }
  document.body.classList.add('closeup');
  showBack(true);
  cam.loose = true;
  cam.moveTo(frameOf(def, cam), 0.75, () => {
    if (def.roam && S.focus === def) cam.loose = false;
    def.opened?.();
  });
}

// Puts a panel at (x, y) on screen, kept wholly in view; null puts it back
// in its usual place (bottom middle, or the side on a short wide screen).
export function placePanel(pos, panel = $('panel')) {
  if (!pos) {
    for (const k of ['left', 'top', 'right', 'bottom', 'transform']) panel.style[k] = '';
    return;
  }
  const box = panel.getBoundingClientRect();
  const x = Math.max(4, Math.min(innerWidth - box.width - 4, pos.x));
  const y = Math.max(4, Math.min(innerHeight - box.height - 4, pos.y));
  Object.assign(panel.style, { left: `${x}px`, top: `${y}px`, right: 'auto', bottom: 'auto', transform: 'none' });
}

// Drag the panel by its title bar (mouse or touch), or nudge it with the arrow
// keys; moved() is called when it has been.
export function movable(panel, head, moved) {
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const box = panel.getBoundingClientRect();
    const dx = e.clientX - box.left, dy = e.clientY - box.top;
    panel.classList.add('moving');
    try { head.setPointerCapture(e.pointerId); } catch {}
    const move = ev => placePanel({ x: ev.clientX - dx, y: ev.clientY - dy }, panel);
    const up = () => {
      panel.classList.remove('moving');
      head.removeEventListener('pointermove', move);
      head.removeEventListener('pointerup', up);
      head.removeEventListener('pointercancel', up);
      moved?.();
    };
    head.addEventListener('pointermove', move);
    head.addEventListener('pointerup', up);
    head.addEventListener('pointercancel', up);
    e.preventDefault();
  });
  head.addEventListener('keydown', e => {
    const step = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (!step) return;
    const box = panel.getBoundingClientRect();
    placePanel({ x: box.left + step[0], y: box.top + step[1] }, panel);
    moved?.();
    e.preventDefault();
    e.stopPropagation();   // the arrows move the panel here, not the view
  });
}

function endCloseup() {
  const def = S.focus;
  if (!def) return;
  S.focus = null;
  roomCam.edges = yardCam.edges = null;
  try { def.cleanup?.(); def.closed?.(); } catch (error) { console.error(error); }
  const panel = $('panel');
  panel.hidden = true;
  panel.innerHTML = '';
  document.body.classList.remove('closeup');
}

export function closeCloseup() {
  if (!S.focus) return;
  const cam = activeCam(), { stay } = S.focus, free = freeArea(), mid = cam.toLogical(free.x + free.w / 2, free.y + free.h / 2);
  endCloseup();
  const s = Math.min(cam.maxS, Math.max(cam.minS, cam.s));
  const target = stay ? { x: mid.x - view.w / 2 / s, y: mid.y - view.h / 2 / s, s } : home || { x: cam.x, y: cam.y, s: cam.minS };
  // Where we came from, kept inside the bounds (the window may have changed).
  cam.loose = true;
  cam.moveTo(cam.within(target), 0.6, () => {
    cam.loose = false;
    cam.clampToBounds();
  });
  showBack(S.mode === 'outside');
}

export function goBack() {
  play('click');
  if (S.focus) closeCloseup();
  else if (backAction) backAction();
}

// What Back does when no close-up is open (outside: go back in).
export function setBackAction(fn, label = 'Back') {
  backAction = fn;
  $('back').querySelector('span').textContent = label;
}

export function showBack(show) {
  $('back').hidden = !show;
  if (show) $('back').querySelector('span').textContent = S.focus ? 'Back' : (S.mode === 'outside' ? 'Go inside' : 'Back');
}

export function panelEl() { return $('panel'); }

let toastTimer = null;
export function toast(text, seconds = 3.2) {
  const t = $('toast');
  t.textContent = text;
  t.classList.add('show');
  toastTimer?.();
  toastTimer = after(seconds, () => t.classList.remove('show'));
}

// --- tabs -------------------------------------------------------------------------------
// A big panel's contents split into tabs: items [{ id, label, icon, build(pane), fill }]
// (a `fill` pane, like the sheet music, takes whatever height is left).
// The tab bar sits under the title bar; every pane is built at once (only
// the chosen one shows), and the tab last shown comes back next time.
const lastTab = new Map();
export function tabs(box, items, { onShow } = {}) {
  const panel = box.closest('#panel');
  const bar = panel?.querySelector('.panel-tabs') ?? box.insertBefore(document.createElement('div'), box.firstChild);
  bar.className = 'panel-tabs';
  bar.hidden = false;
  bar.setAttribute('role', 'tablist');
  bar.innerHTML = '';
  const key = S.focus?.id;
  const panes = {}, buttons = {};
  let current = null;
  const show = (id, focus = false) => {
    current = id;
    for (const it of items) {
      const on = it.id === id;
      buttons[it.id].setAttribute('aria-selected', String(on));
      buttons[it.id].tabIndex = on ? 0 : -1;
      panes[it.id].hidden = !on;
    }
    if (key) lastTab.set(key, id);
    if (focus) buttons[id].focus();
    onShow?.(id, panes[id]);
  };
  for (const it of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tab';
    b.setAttribute('role', 'tab');
    b.dataset.tab = it.id;
    b.innerHTML = `${it.icon ? `<span class="ico" aria-hidden="true">${tight(it.icon)}</span>` : ''}<span class="lbl">${it.label}</span>`;
    b.addEventListener('click', () => { if (current !== it.id) play('click'); show(it.id); });
    b.addEventListener('keydown', e => {
      const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      const i = items.findIndex(x => x.id === current);
      show(items[(i + step + items.length) % items.length].id, true);
      e.preventDefault();
      e.stopPropagation();   // the arrows switch tabs here, not turn the view
    });
    bar.appendChild(b);
    buttons[it.id] = b;
    const pane = document.createElement('div');
    pane.className = 'pane';
    pane.setAttribute('role', 'tabpanel');
    pane.dataset.tab = it.id;
    pane.setAttribute('aria-label', it.label);
    if (it.fill) pane.classList.add('fill');
    box.appendChild(pane);
    panes[it.id] = pane;
    it.build(pane);
  }
  show(items.some(x => x.id === lastTab.get(key)) ? lastTab.get(key) : items[0].id);
  return { show, panes, get current() { return current; } };
}

// Fits the panel's contents without a scrollbar: tabbed contents get the
// height of their tallest tab (so switching never makes the panel jump);
// and if they would not fit, the panel goes compact, then tiny (smaller
// tiles), and last of all bare (no hints). Call it again after rebuilding a panel.
export function fitPanel() {
  const panel = $('panel'), body = panel.querySelector('.panel-body');
  if (!body || panel.hidden) return;
  panel.classList.remove('compact', 'tiny', 'bare');
  for (const level of ['', 'compact', 'tiny', 'bare']) {
    if (level) panel.classList.add(level);
    if (settle(panel, body) <= 1) return;
  }
}

// Sizes the body for the current layout; returns how far it overflows.
function settle(panel, body) {
  body.style.height = '';
  const cs = getComputedStyle(panel);
  // (Heights here are border-box, like max-height; the side panel's is set by its top and bottom.)
  const most = cs.maxHeight === 'none' ? panel.offsetHeight : parseFloat(cs.maxHeight);
  const room = most - (panel.offsetHeight - body.offsetHeight);
  const panes = [...body.querySelectorAll(':scope > .pane')];
  if (panes.length < 2) return body.scrollHeight - room;
  const shown = panes.find(p => !p.hidden);
  let tallest = 0, worst = 0;
  for (const p of panes) {
    panes.forEach(q => { q.hidden = q !== p; });
    const h = body.scrollHeight;
    tallest = Math.max(tallest, h);
    if (!p.classList.contains('fill')) worst = Math.max(worst, h);
  }
  panes.forEach(q => { q.hidden = q !== shown; });
  body.style.height = `${Math.floor(Math.min(tallest, room))}px`;
  return worst - room;
}

// A picture with a short label under it, for tiles and tool buttons. (The
// spaces between the picture's tags go, so a button's text is just its name.)
const tight = svg => svg.replace(/>\s+</g, '><');
const withIcon = (icon, label) => `<span class="ico" aria-hidden="true">${tight(icon)}</span><span class="lbl">${label}</span>`;

// Builds a row of choice buttons in a panel. items: [{ id, label, html, title, icon }]
// With icons, they are tiles: the picture above its name.
export function choiceRow(container, title, items, selected, onPick) {
  const wrap = document.createElement('div');
  wrap.className = 'row';
  if (title) wrap.innerHTML = `<h3>${title}</h3>`;
  const list = document.createElement('div');
  const tiles = items.some(it => it.icon);
  list.className = tiles ? 'choices tiles' : 'choices';
  for (const item of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = tiles ? 'choice tile' : 'choice';
    b.innerHTML = item.icon ? withIcon(item.icon, item.label) : (item.html ?? item.label);
    b.title = item.title ?? item.label;
    b.setAttribute('aria-label', item.title ?? item.label);
    b.setAttribute('aria-pressed', String(item.id === selected));
    b.dataset.id = item.id;
    b.addEventListener('click', () => {
      list.querySelectorAll('.choice').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      onPick(item.id, b);
    });
    list.appendChild(b);
  }
  wrap.appendChild(list);
  container.appendChild(wrap);
  return list;
}

// A row of on/off tiles (each toggles by itself). items: [{ id, label, icon, on }];
// onToggle(id) returns whether it is now on.
export function toggleRow(container, title, items, onToggle) {
  const wrap = document.createElement('div');
  wrap.className = 'row';
  if (title) wrap.innerHTML = `<h3>${title}</h3>`;
  const list = document.createElement('div');
  list.className = 'choices tiles';
  for (const item of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice tile';
    b.innerHTML = withIcon(item.icon, item.label);
    b.title = item.label;
    b.setAttribute('aria-label', item.label);
    b.setAttribute('aria-pressed', String(!!item.on));
    b.dataset.id = item.id;
    b.addEventListener('click', () => b.setAttribute('aria-pressed', String(!!onToggle(item.id, b))));
    list.appendChild(b);
  }
  wrap.appendChild(list);
  container.appendChild(wrap);
  return list;
}

// A tool button; with an icon, the picture comes before its label.
export function button(container, label, onClick, className = '', icon = '') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `tool ${className}${icon ? ' with-icon' : ''}`;
  b.innerHTML = icon ? withIcon(icon, label) : label;
  b.addEventListener('click', onClick);
  container.appendChild(b);
  return b;
}

// Changes a button's words, keeping its icon.
export function relabel(b, text) {
  (b.querySelector('.lbl') || b).textContent = text;
}

// A button that asks to be pressed twice: the first press changes its words to
// `sure`; pressing another of the same `group` (an object they share) stands it down.
export function confirmTwice(b, label, sure, action, group = {}) {
  b.addEventListener('click', () => {
    if (group.armed === b) { group.armed = null; relabel(b, label); action(); return; }
    if (group.armed) relabel(group.armed, group.armed.dataset.label);
    group.armed = b;
    b.dataset.label = label;
    relabel(b, sure);
  });
}

// Dragging something out of a tray by its button. start(e) once it has moved a
// little, move(e) at each step, drop(e) at the end, cancel() if it was broken
// off; a plain tap (or Enter) is tap().
export function trayDrag(b, { start, move, drop, cancel, tap }) {
  let from = null, going = false;
  b.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try { b.setPointerCapture(e.pointerId); } catch {}
    from = { x: e.clientX, y: e.clientY };
  });
  b.addEventListener('pointermove', e => {
    if (!from) return;
    if (!going && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6) {
      going = true;
      document.body.classList.add('dragging');
      start(e);
    }
    if (going) move(e);
  });
  const end = (e, broken) => {
    if (!from) return;
    const was = going;
    from = null;
    going = false;
    document.body.classList.remove('dragging');
    if (broken) { if (was) cancel(); } else if (was) drop(e); else tap();
  };
  b.addEventListener('pointerup', e => end(e, false));
  b.addEventListener('pointercancel', e => end(e, true));
  b.addEventListener('click', e => { if (e.detail === 0) tap(); });    // from the keyboard
}
