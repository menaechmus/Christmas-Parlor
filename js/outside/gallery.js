// The snowball gallery: a game in the field between the barn and the
// woodshed. Ten snowballs. A wreath bullseye on a post scores 10, 25 or 50;
// painted wooden cut-outs (a reindeer, a gingerbread man, a snowman, a
// Christmas tree, and now and then Santa) glide along the fence rail and
// fall flat when hit (30, Santa 50); an elf pops up from behind the hay
// bales now and then (75). Hits count where the snowball lands, so moving
// targets want a little lead. The best score is kept.

import { el, g, f1, rr, clamp } from '../core/util.js';
import { S } from '../core/scene.js';
import { yardCam, view } from '../core/camera.js';
import { onFrame, tween, after, reducedMotion } from '../core/loop.js';
import { interceptTaps } from '../core/input.js';
import { play } from '../core/sound.js';
import { emit } from '../core/fx.js';
import { store, save } from '../core/store.js';
import { toast, openCloseup, closeCloseup, setBackAction, button } from '../core/ui.js';
import { ICON } from '../core/icons.js';
import { yardAction, goInside } from './outside.js';
import { throwAt as toss, setLandHook, stopThrowing } from './snowballs.js';

export const BALLS = 10;
const FIELD = { x0: -1840, x1: -1120, cx: -1480 };
const RAIL = 614;                    // the fence's top rail, where the cut-outs glide
const OUT = '#3a2416';               // the painted outline

// --- the targets' looks (feet at 0,0) ----------------------------------------------------------------
const CUTOUTS = {
  reindeer: { pts: 30, box: [-20, 30, -50], art: `
    <path d="M-15 0v-14M-10 0v-13M8 0v-13M13 0v-14" stroke="#5a3a22" stroke-width="3.2" stroke-linecap="round"/>
    <ellipse cx="0" cy="-18" rx="18" ry="8.5" fill="#9a6a3a" stroke="${OUT}" stroke-width=".9"/>
    <path d="M-7 -25q7 -3 14 0l-1 6q-6 2 -12 0z" fill="#c1272d"/><path d="M-7 -25q7 -3 14 0" stroke="#e8c46a" stroke-width="1.2" fill="none"/>
    <path d="M11 -22l6 -12" stroke="#9a6a3a" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="20" cy="-36" rx="8" ry="5.4" fill="#9a6a3a" stroke="${OUT}" stroke-width=".9"/>
    <path d="M16 -40l-3 -8l-4 -2M13 -46l2 -4M21 -41l1 -8l4 -3M22 -47l-3 -3" stroke="#6a4426" stroke-width="2" fill="none" stroke-linecap="round"/>
    <circle cx="27.6" cy="-35.6" r="2.4" fill="#e0262f"/><circle cx="20" cy="-38" r="1" fill="#1e1e22"/>
    <path d="M-18 -21q-4 -2 -3 -5q3 0 4 3z" fill="#f4efe2"/>` },
  gingerbread: { pts: 30, box: [-18, 18, -42], art: `
    <path d="M-6 -27H6L16 -23Q18 -20.5 16 -18L7 -20V-14L13 -3Q13.5 0 11 0L3 -7H-3L-11 0Q-13.5 0 -13 -3L-7 -14V-20L-16 -18Q-18 -20.5 -16 -23Z" fill="#b5652e" stroke="${OUT}" stroke-width=".9"/>
    <circle cx="0" cy="-34" r="7.5" fill="#b5652e" stroke="${OUT}" stroke-width=".9"/>
    <path d="M12 -24.5l1 2l1 -2l1 2M-12 -24.5l-1 2l-1 -2l-1 2M8.6 -5.6l1.4 1.4l1.4 -1.4M-8.6 -5.6l-1.4 1.4l-1.4 -1.4M-3 -31q3 2.4 6 0" stroke="#fbf6ea" stroke-width="1" fill="none" stroke-linecap="round"/>
    <circle cx="-2.6" cy="-35.4" r="1.1" fill="#fbf6ea"/><circle cx="2.6" cy="-35.4" r="1.1" fill="#fbf6ea"/>
    <circle cx="0" cy="-22" r="1.6" fill="#d42a33"/><circle cx="0" cy="-17" r="1.6" fill="#2f9a4a"/><circle cx="0" cy="-12" r="1.6" fill="#d42a33"/>` },
  snowman: { pts: 30, box: [-13, 13, -49], art: `
    <circle cx="0" cy="-12" r="12" fill="#f4f7fd" stroke="${OUT}" stroke-width=".9"/>
    <circle cx="0" cy="-30" r="8.5" fill="#f4f7fd" stroke="${OUT}" stroke-width=".9"/>
    <path d="M-7 -21.6q7 3 14 0l1 2.4q-8 3.4 -16 0z" fill="#c1272d"/><path d="M5 -20.4l3 7l3 -1l-2.4 -6.4z" fill="#c1272d"/>
    <rect x="-8" y="-39.4" width="16" height="2.6" fill="#1e1e24"/><rect x="-5" y="-48" width="10" height="8.8" fill="#1e1e24"/><rect x="-5" y="-42.6" width="10" height="1.8" fill="#c1272d"/>
    <circle cx="-2.8" cy="-32" r="1" fill="#1e1e24"/><circle cx="2.8" cy="-32" r="1" fill="#1e1e24"/><path d="M0 -29.6l6 1.2l-6 1z" fill="#f2851a"/>
    <circle cx="0" cy="-15" r="1.2" fill="#1e1e24"/><circle cx="0" cy="-9" r="1.2" fill="#1e1e24"/>` },
  tree: { pts: 30, box: [-18, 18, -52], art: `
    <rect x="-3" y="-6.5" width="6" height="6.5" fill="#6b4226"/>
    <path d="M0 -46L12 -30H6L15 -17H8L18 -6H-18L-8 -17H-15L-6 -30H-12Z" fill="#2f7a3e" stroke="${OUT}" stroke-width=".9" stroke-linejoin="round"/>
    <circle cx="-6" cy="-12" r="2" fill="#d42a33"/><circle cx="7" cy="-15" r="2" fill="#e8c46a"/><circle cx="-2" cy="-24" r="1.8" fill="#4d8fe0"/><circle cx="4" cy="-33" r="1.6" fill="#d42a33"/>
    <path d="M0 -52l1.6 3.4l3.7 .4l-2.8 2.4l.8 3.6l-3.3 -1.9l-3.3 1.9l.8 -3.6l-2.8 -2.4l3.7 -.4z" fill="#ffd54a"/>` },
  santa: { pts: 50, box: [-15, 16, -48], art: `
    <rect x="-8" y="-6" width="6" height="6" fill="#1e1e24"/><rect x="2" y="-6" width="6" height="6" fill="#1e1e24"/>
    <path d="M-11 -6q-3 -19 11 -21q14 2 11 21z" fill="#d42a33" stroke="${OUT}" stroke-width=".9"/>
    <rect x="-11.4" y="-13" width="22.8" height="3.4" fill="#1e1e24"/><rect x="-2.6" y="-13.6" width="5.2" height="4.6" fill="none" stroke="#e8c46a" stroke-width="1.2"/>
    <path d="M10 -22l6 -8" stroke="#d42a33" stroke-width="5" stroke-linecap="round"/><circle cx="16.6" cy="-31" r="2.8" fill="#1e1e24"/>
    <path d="M-10 -22l-4 6" stroke="#d42a33" stroke-width="5" stroke-linecap="round"/><circle cx="-14.4" cy="-15.4" r="2.8" fill="#1e1e24"/>
    <circle cx="0" cy="-32" r="6.4" fill="#f2c9a0"/>
    <path d="M-7.4 -31q0 12 7.4 12q7.4 0 7.4 -12q-2.6 3 -7.4 3t-7.4 -3z" fill="#fbf8f2"/>
    <circle cx="-2.4" cy="-33.6" r=".9" fill="#1e1e24"/><circle cx="2.4" cy="-33.6" r=".9" fill="#1e1e24"/><circle cx="0" cy="-31.4" r="1.4" fill="#e89a8a"/>
    <path d="M-7 -37q3 -10 12 -9q5 2 6 9z" fill="#d42a33"/><rect x="-7.6" y="-38.4" width="15.2" height="3.4" rx="1.7" fill="#fbf8f2"/><circle cx="12.2" cy="-37" r="2.6" fill="#fbf8f2"/>` },
};
const KINDS = ['reindeer', 'gingerbread', 'snowman', 'tree'];

const ELF = `
  <path d="M-5 0v-10M5 0v-10" stroke="#c1272d" stroke-width="3.6"/><path d="M-5 -2v-2M5 -2v-2M-5 -7v-2M5 -7v-2" stroke="#fbf6ea" stroke-width="3.8"/>
  <path d="M-11 -8q0 -17 11 -17t11 17z" fill="#2f7a3e" stroke="${OUT}" stroke-width=".9"/>
  <path d="M-8 -22.6l2.6 3l2.6 -3l2.8 3l2.8 -3l2.6 3l2.6 -3" stroke="#c1272d" stroke-width="2" fill="none"/>
  <rect x="-11" y="-13" width="22" height="2.8" fill="${OUT}"/><rect x="-2" y="-13.4" width="4" height="3.6" fill="none" stroke="#e8c46a" stroke-width="1"/>
  <path d="M-9 -18l-5 7" stroke="#2f7a3e" stroke-width="3.4" stroke-linecap="round"/><circle cx="-14.4" cy="-10.4" r="2.4" fill="#f2c9a0"/>
  <g class="arm"><path d="M9 -18l7 -9" stroke="#2f7a3e" stroke-width="3.4" stroke-linecap="round"/><circle cx="16.6" cy="-28" r="2.4" fill="#f2c9a0"/></g>
  <path d="M-6.6 -31l-6 -4.4l5.4 7.4zM6.6 -31l6 -4.4l-5.4 7.4z" fill="#f2c9a0"/>
  <circle cx="0" cy="-30" r="7" fill="#f2c9a0"/>
  <circle cx="-2.6" cy="-31" r="1" fill="#1e1e24"/><circle cx="2.6" cy="-31" r="1" fill="#1e1e24"/><path d="M-3 -27.4q3 2.4 6 0" stroke="#8a3a2a" stroke-width=".9" fill="none"/>
  <circle cx="-4.4" cy="-28.4" r="1.3" fill="#f0a0a0" opacity=".7"/><circle cx="4.4" cy="-28.4" r="1.3" fill="#f0a0a0" opacity=".7"/>
  <path d="M-7.6 -33q1 -13 14 -12q-3 2 -3 5l1 7z" fill="#c1272d"/><path d="M-8 -33.4h15.4" stroke="#fbf6ea" stroke-width="2.8" stroke-linecap="round"/>
  <circle cx="14.6" cy="-45" r="2.3" fill="#e8c46a"/>`;

const BALE = `
  <ellipse cx="2" cy="1" rx="36" ry="4" fill="#8e9ac0" opacity=".45"/>
  <rect x="-32" y="-34" width="64" height="34" rx="5" fill="#d8b058"/>
  <path d="M-28 -27h56M-29 -19h58M-29 -11h58M-28 -4h56" stroke="#b8903a" stroke-width=".9" opacity=".8"/>
  <path d="M-14 -34v34M14 -34v34" stroke="#8a6a2a" stroke-width="1.6"/>
  <path d="M-32 -29q0 -6 6 -6h52q6 0 6 6q-8 -3 -16 0t-18 -1t-16 1t-14 0z" fill="#eef3fd"/>`;

// The wreath target on its post; the wreath's middle 80 above the post's foot.
const W_UP = 80, W_RING = [11, 23, 37];   // the bell, the ribbon ring, the green ring
function wreathArt() {
  let berries = '';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3;
    berries += `<circle cx="${f1(Math.cos(a) * 30)}" cy="${f1(-W_UP + Math.sin(a) * 30)}" r="2.2" fill="#d42a33"/>`;
  }
  return `
    <ellipse cx="2" cy="1" rx="22" ry="4" fill="#8e9ac0" opacity=".45"/>
    <rect x="-3.5" y="-118" width="7" height="118" fill="#6a4a30"/><rect x="-3.5" y="-118" width="2.2" height="118" fill="#8a6440"/>
    <path d="M-5 -118q5 -5 10 0z" fill="#eef3fd"/>
    <path d="M-10 0q4 -7 10 -6t10 6z" fill="#eef3fd"/>
    <g class="wreath">
      <circle cx="0" cy="${-W_UP}" r="30" fill="none" stroke="#1f4f2b" stroke-width="14"/>
      <circle cx="0" cy="${-W_UP}" r="30" fill="none" stroke="#3a7a45" stroke-width="5" stroke-dasharray="4 5"/>
      ${berries}
      <circle cx="0" cy="${-W_UP}" r="17" fill="none" stroke="#c1272d" stroke-width="12"/>
      <circle cx="0" cy="${-W_UP}" r="17" fill="none" stroke="#e8c46a" stroke-width="1.2" stroke-dasharray="3 3"/>
      <circle cx="0" cy="${-W_UP}" r="11" fill="#fbf6ea"/>
      <path d="M-5 ${-W_UP + 4}q0 -9 5 -9t5 9z" fill="#e0b040"/><circle cx="0" cy="${-W_UP + 5}" r="1.6" fill="#a07820"/>
      <path d="M0 ${-W_UP - 33}l-9 -5v10zM0 ${-W_UP - 33}l9 -5v10z" fill="#c1272d"/><circle cx="0" cy="${-W_UP - 33}" r="2.4" fill="#9a1622"/>
      <path d="M-14 ${-W_UP - 34}q14 -6 28 0" stroke="#eef3fd" stroke-width="3" fill="none" stroke-linecap="round"/>
    </g>`;
}

// A painted screen at each end of the rail, hiding where the cut-outs come and go.
const screenArt = (paint, motif) => `
  <ellipse cx="2" cy="1" rx="28" ry="4" fill="#8e9ac0" opacity=".45"/>
  <rect x="-2" y="-122" width="4" height="44" fill="#6a4a30"/><circle cx="0" cy="-123" r="3.2" fill="#e8c46a"/>
  <rect x="-25" y="-82" width="50" height="82" rx="3" fill="${paint}" stroke="${OUT}" stroke-width="1"/>
  <rect x="-20" y="-77" width="40" height="72" rx="2" fill="none" stroke="#e8c46a" stroke-width="1.4"/>
  <g transform="translate(0 -6)">${motif}</g>
  <path d="M-26 -80q6 -6 13 -2t13 -1t13 1t13 2v3h-52z" fill="#eef3fd"/>`;
const STAR = '<path d="M0 -50l4 8.6l9.4 1.2l-6.9 6.4l1.8 9.3l-8.3 -4.6l-8.3 4.6l1.8 -9.3l-6.9 -6.4l9.4 -1.2z" fill="#ffd54a"/>';
const FLAKE = '<g stroke="#fbf6ea" stroke-width="2.4" stroke-linecap="round"><path d="M0 -50v28M-12 -43l24 14M-12 -29l24 -14"/><path d="M-4 -47l4 3l4 -3M-4 -25l4 -3l4 3" fill="none" stroke-width="1.6"/></g>';

// --- the game --------------------------------------------------------------------------------------------
let game = null;      // the round being played
let again = false;    // "Play again" from the results
const props = {};

export function init() {
  if (!S.world.snowman) return;
  yardAction('game', start);
  syncButton();
  onFrame(update, 45, { every: 'frame' });
}

function syncButton() {
  const b = document.querySelector('#yardbar [data-act="game"]');
  if (b) b.title = store.snowballBest ? `Snowball game (best ${store.snowballBest})` : 'Snowball game';
}

export function start() {
  if (S.mode !== 'outside' || game) return;
  closeCloseup();
  stopThrowing();
  again = false;
  // Frame the field: at the yard's own size if it fits, else drawn back a little (a phone).
  const s = clamp(view.w / 800, yardCam.minS * 0.6, yardCam.minS);
  const vw = view.w / s, vh = view.h / s;
  const x = FIELD.cx - vw / 2, y = vh <= 640 ? yardCam.b.y0 : 600 - vh / 2 + 40;
  const x0 = Math.max(FIELD.x0, x + 34), x1 = Math.min(FIELD.x1, x + vw - 34);
  game = {
    score: 0, thrown: 0, landed: 0, x0, x1, cx: FIELD.cx,
    hits: { wreath: 0, bull: 0, cutout: 0, elf: 0 },
    cutouts: [], nextCut: 0.4, speed: (x1 - x0) / 720,
    elf: { state: 'down', t: rr(1.5, 3), at: 0, off: 46, hit: false },
    wreath: { x: FIELD.cx, y: 672 - W_UP, wobble: 0 },
    bales: [FIELD.cx - Math.min(230, (x1 - x0) / 2 - 70), FIELD.cx + Math.min(230, (x1 - x0) / 2 - 70)],
  };
  buildProps();
  buildHud();
  document.body.classList.add('game');
  setBackAction(quit, 'End game');
  yardCam.moveTo({ x, y, s }, 0.8, () => { if (game) yardCam.loose = true; });
  interceptTaps((pt, node) => {
    if (S.mode !== 'outside' || S.focus || node?.closest?.('#ui')) return false;
    throwAt(pt);
    return true;
  });
  setLandHook(landed);
  toast(`Ten snowballs: hit the wreath, the cut-outs and the elf!`, 3);
  play('jingle', { x: FIELD.cx, y: 560 }, { gain: 0.5 });
}

function buildProps() {
  const G = game;
  const root = props.root = g(S.world.snowman, { class: 'gallery' });
  // Bunting along a rope between the screens' poles, and the banner, above the wreath.
  const ropeY = 640 - 120, sag = 12;
  const ropeAt = t => [G.x0 + (G.x1 - G.x0) * t, ropeY + Math.sin(t * Math.PI) * sag];
  let flags = '';
  const colors = ['#c1272d', '#2f7a3e', '#e8c46a'];
  for (let i = 1; i < 24; i++) {
    const t = i / 24;
    if (Math.abs(t - 0.5) < 0.17) continue;
    const [fx, fy] = ropeAt(t);
    flags += `<path d="M${f1(fx - 6)} ${f1(fy)}h12l-6 12z" fill="${colors[i % 3]}"/>`;
  }
  const [bx, by] = ropeAt(0.5);
  g(root, {}, `<path d="M${G.x0} ${ropeY}Q${G.cx} ${ropeY + sag * 2} ${G.x1} ${ropeY}" fill="none" stroke="#5a4030" stroke-width="1.4"/>${flags}
    <g transform="translate(${f1(bx)} ${f1(by - 12)})">
      <path d="M-104 0h208v28l-10 -6l-10 6h-168l-10 -6l-10 6z" fill="#b5202a" stroke="${OUT}" stroke-width="1"/>
      <path d="M-98 4h196" stroke="#e8c46a" stroke-width="1.2"/>
      <text x="0" y="20" text-anchor="middle" font-family="Georgia, serif" font-weight="bold" font-size="15" fill="#ffe08a" letter-spacing="1.5">SNOWBALL GALLERY</text>
    </g>`);
  props.cuts = g(root, { class: 'cutouts' });
  g(root, { transform: `translate(${f1(G.x0)} 640)` }, screenArt('#2f6a3c', STAR));
  g(root, { transform: `translate(${f1(G.x1)} 640)` }, screenArt('#a51c24', FLAKE));
  // The elf is cut off at the bales' foot, so ducked down he is hidden behind his bale.
  g(root, {}, `<defs><clipPath id="gallery-elf-clip"><rect class="elf-clip" x="0" y="520" width="90" height="142"/></clipPath></defs>`);
  props.elfClip = root.querySelector('.elf-clip');
  const holder = g(root, { 'clip-path': 'url(#gallery-elf-clip)' });
  props.elf = g(holder, { class: 'elf' });
  props.elfFig = g(props.elf, {}, ELF);
  props.elfArm = props.elfFig.querySelector('.arm');
  for (const x of G.bales) g(root, { transform: `translate(${f1(x)} 662)` }, BALE);
  props.wreath = g(root, { transform: `translate(${G.wreath.x} 672)` }, wreathArt());
  props.wreathRing = props.wreath.querySelector('.wreath');
}

function buildHud() {
  const hud = props.hud = document.createElement('div');
  hud.id = 'gamebar';
  hud.setAttribute('role', 'status');
  hud.innerHTML = `<span class="gb-score"><span class="ico" aria-hidden="true">${ICON.target}</span><span>Score</span><b>0</b></span>
    <span class="pips" aria-label="${BALLS} snowballs left">${'<i></i>'.repeat(BALLS)}</span>
    <span class="gb-best">Best <b>${store.snowballBest}</b></span>`;
  (document.getElementById('yardbar')?.parentNode ?? document.body).appendChild(hud);
}

function syncHud() {
  if (!props.hud || !game) return;
  props.hud.querySelector('.gb-score b').textContent = game.score;
  props.hud.querySelectorAll('.pips i').forEach((p, i) => p.classList.toggle('used', i < game.thrown));
  props.hud.querySelector('.pips').setAttribute('aria-label', `${BALLS - game.thrown} snowballs left`);
}

export function throwAt(pt) {
  if (!game || game.thrown >= BALLS) return false;
  game.thrown++;
  syncHud();
  toss(pt);
  return true;
}

// Each snowball's landing: a target hit, or a miss (snowballs.js sees to it).
function landed(pt) {
  if (!game) return false;
  game.landed++;
  const hit = judge(pt);
  if (game.landed >= BALLS) { const g0 = game; after(0.9, () => { if (game === g0) results(); }); }
  return hit;
}

function judge(pt) {
  const G = game;
  // The wreath stands nearest, then the elf behind his bale, then the cut-outs on the rail.
  const d = Math.hypot(pt.x - G.wreath.x, pt.y - G.wreath.y);
  if (d <= W_RING[2] + 2) {
    const pts = d <= W_RING[0] ? 50 : d <= W_RING[1] ? 25 : 10;
    G.hits.wreath++;
    if (pts === 50) G.hits.bull++;
    G.wreath.wobble = 1;
    award(pts, pt, pts === 50 ? 'Bullseye!' : '');
    play(pts === 50 ? 'tada' : 'jingle', pt, { gain: 0.7 });
    return true;
  }
  const E = G.elf, ex = G.bales[E.at];
  // (Only the part of him above the bale: his head and shoulders.)
  if (E.state !== 'down' && !E.hit && E.off < 24 && Math.abs(pt.x - ex) < 17 && pt.y > 650 + E.off - 50 && pt.y < 662 - 30) {
    E.hit = true; E.state = 'sinking'; E.t = 0.18;
    G.hits.elf++;
    award(75, pt, 'Got the elf!');
    play('giggle', pt); play('pop', pt, { gain: 0.5 });
    return true;
  }
  for (const c of G.cutouts) {
    if (c.down) continue;
    const [bx0, bx1, top] = CUTOUTS[c.kind].box;
    if (pt.x > c.x + bx0 - 4 && pt.x < c.x + bx1 + 4 && pt.y > RAIL + top - 4 && pt.y < RAIL + 6) {
      c.down = true;
      G.hits.cutout++;
      const pts = CUTOUTS[c.kind].pts;
      award(pts, pt, c.kind === 'santa' ? 'Ho ho ho!' : '');
      play('knock', pt); play('boing', pt, { gain: 0.45 });
      tween(0.25, q => c.node.setAttribute('transform', `translate(${f1(c.x)} ${RAIL}) scale(1 ${(1 - 0.82 * q).toFixed(3)})`), { every: 'frame' });
      return true;
    }
  }
  return false;
}

// Points for a hit: the score goes up, and the points float up from where it hit.
function award(pts, pt, words) {
  game.score += pts;
  syncHud();
  emit('puff', pt.x, pt.y, 14, { space: 'world', spread: 50, vy: -50 });
  const t = el('text', { x: f1(pt.x), y: f1(pt.y - 16), 'text-anchor': 'middle', 'font-family': 'Georgia, serif', 'font-weight': 'bold', 'font-size': 22, fill: '#ffe08a', stroke: '#5a2a10', 'stroke-width': 3, 'paint-order': 'stroke', class: 'award' }, S.world.play);
  t.textContent = `+${pts}${words ? ` ${words}` : ''}`;
  tween(1.1, q => { t.setAttribute('y', f1(pt.y - 16 - 46 * q)); t.setAttribute('opacity', (1 - Math.max(0, q - 0.5) * 2).toFixed(2)); }, { every: 'frame', done: () => t.remove() });
}

function update(t, dt) {
  if (!game) return;
  if (S.mode !== 'outside') { quit(); return; }
  const G = game, slow = reducedMotion ? 0.6 : 1;
  // Cut-outs come out from behind the left screen and glide off behind the right.
  G.nextCut -= dt;
  if (G.nextCut <= 0 && G.cutouts.length < 6) {
    const kind = Math.random() < 0.16 ? 'santa' : KINDS[Math.floor(Math.random() * KINDS.length)];
    const box = CUTOUTS[kind].box;
    // In from behind the left screen (its right edge at the screen's), out behind the right.
    const c = { kind, x: G.x0 + 25 - box[1], v: (kind === 'santa' ? 140 : rr(70, 115)) * Math.max(0.6, G.speed), down: false };
    c.node = g(props.cuts, { transform: `translate(${f1(c.x)} ${RAIL})` }, `<rect x="-10" y="-2.6" width="20" height="3.2" rx="1" fill="#4a3020"/>${CUTOUTS[kind].art}`);
    G.cutouts.push(c);
    G.nextCut = rr(1.0, 2.0);
  }
  for (const c of G.cutouts) {
    c.x += c.v * dt * slow;
    c.node.setAttribute('transform', `translate(${f1(c.x)} ${RAIL})${c.down ? ' scale(1 .18)' : ''}`);
  }
  G.cutouts = G.cutouts.filter(c => { if (c.x + CUTOUTS[c.kind].box[0] > G.x1 - 25) { c.node.remove(); return false; } return true; });
  // The elf pops up from behind a bale, waves, and ducks down again.
  const E = G.elf;
  E.t -= dt;
  if (E.state === 'down' && E.t <= 0) { E.state = 'rising'; E.at = Math.random() < 0.5 ? 0 : 1; E.hit = false; E.t = 0.22; play('pop', { x: G.bales[E.at], y: 640 }, { gain: 0.25 }); }
  else if (E.state === 'rising' && E.t <= 0) { E.state = 'up'; E.t = 1.3; }
  else if (E.state === 'up' && E.t <= 0) { E.state = 'sinking'; E.t = 0.22; }
  else if (E.state === 'sinking' && E.t <= 0) { E.state = 'down'; E.t = rr(2.2, 4.5); }
  E.off = E.state === 'up' ? 0 : E.state === 'rising' ? 46 * (E.t / 0.22) : E.state === 'sinking' ? 46 * (1 - E.t / 0.22) : 46;
  props.elf.setAttribute('transform', `translate(${f1(G.bales[E.at])} ${f1(650 + E.off)})`);
  props.elfClip.setAttribute('x', f1(G.bales[E.at] - 45));
  props.elfArm.setAttribute('transform', E.state === 'up' && !reducedMotion ? `rotate(${f1(Math.sin(t * 12) * 22)} 9 -18)` : '');
  // A hit wreath wobbles.
  if (G.wreath.wobble > 0) {
    G.wreath.wobble = Math.max(0, G.wreath.wobble - dt * 1.6);
    props.wreathRing.setAttribute('transform', `rotate(${f1(Math.sin(t * 30) * 8 * G.wreath.wobble)} 0 ${-W_UP - 33})`);
  }
}

// After the tenth snowball: the score, the best, and what was hit.
function results() {
  const G = game;
  const isBest = G.score > store.snowballBest;
  if (isBest) {
    store.snowballBest = G.score;
    save();
    syncButton();
    play('tada', { x: FIELD.cx, y: 560 });
    emit('sparkle', G.cx, 560, 30, { space: 'world', spread: 160 });
  }
  yardCam.loose = false;
  openCloseup({
    id: 'gallery',
    title: 'Snowball gallery',
    rect: { x: G.x0 - 30, y: 500, w: G.x1 - G.x0 + 60, h: 190 },
    pad: 0.02,
    panel(box) {
      box.insertAdjacentHTML('beforeend', `<p class="status result"><b>${G.score}</b> points${isBest && G.score > 0 ? ' — a new best!' : `<small> · best ${store.snowballBest}</small>`}</p>
        <div class="tally">
          <span><span class="ico" aria-hidden="true">${ICON.target}</span>Wreath ×${G.hits.wreath}${G.hits.bull ? ` (${G.hits.bull} bullseye${G.hits.bull > 1 ? 's' : ''})` : ''}</span>
          <span><span class="ico" aria-hidden="true">${ICON.reindeer}</span>Cut-outs ×${G.hits.cutout}</span>
          <span><span class="ico" aria-hidden="true">${ICON.elf}</span>Elf ×${G.hits.elf}</span>
        </div>`);
      const tools = document.createElement('div');
      tools.className = 'tools';
      box.appendChild(tools);
      button(tools, 'Play again', () => { again = true; closeCloseup(); }, '', ICON.again);
      button(tools, 'Done', () => closeCloseup(), '', ICON.snowball);
    },
    closed: () => { finish(); if (again) after(0.1, start); },
  });
}

// Ends the round early (the End game button, or Esc).
function quit() {
  if (!game) return;
  finish();
  toast('Game over: come back for another go!', 2);
}

function finish() {
  if (!game) return;
  game = null;
  setLandHook(null);
  interceptTaps(null);
  props.root?.remove();
  props.hud?.remove();
  document.querySelectorAll('#world .award').forEach(n => n.remove());
  document.body.classList.remove('game');
  setBackAction(goInside, 'Go inside');
  if (!S.focus) { yardCam.loose = false; yardCam.clampToBounds(); }
}

export const galleryApi = {
  start, quit, throwAt, FIELD, RAIL, BALLS, CUTOUTS, W_RING,
  get game() { return game; },
  // For the driver: bring the elf up now.
  popElf() { if (game) { Object.assign(game.elf, { state: 'up', t: 1.3, off: 0, hit: false }); update(0, 0); } },
};
