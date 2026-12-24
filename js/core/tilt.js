// Tipping the phone from side to side, as a control: how far the right edge
// of the screen is below level, in degrees, however the phone is held (lying
// back, upright, past upright, or on its side).
//
// The sensor is read only between listen() and unlisten(). An iPhone gives no
// readings until the player allows it, and will only ask them from inside a
// tap, so askTilt() must be called straight from a click handler. (Chrome has
// the same call, but gives readings without it unless told not to.) Browsers
// give readings to secure (https) pages only.

import { after } from './loop.js';

const MAX_LEVEL = 15;      // the most "straight ahead" may be off level (degrees)
const ANSWER = 1.5;        // seconds to wait for a first reading once allowed

let listening = false;
let seen = false;          // a real reading has come since the page opened: there is a sensor
let fresh = false;         // ...and since listen()
let withheld = false;      // the browser gives no readings until it is asked
let beta = 0, gamma = 0;   // the last reading (degrees)
let level = 0, levelTurn = 0;

const RAD = Math.PI / 180;

const ask = () => window.DeviceOrientationEvent?.requestPermission;

// Which way up the screen is: 0, 90 (the phone turned anticlockwise), 180 or
// -90. window.orientation comes first, old as it is: iPhones have given
// screen.orientation.angle the other way round (WebKit bug 254863), which
// would turn the steering round with the phone on its side.
const screenTurn = () => (typeof window.orientation === 'number' ? window.orientation : screen.orientation?.angle ?? 0);

function onReading(e) {
  // A computer without the sensor sends one empty reading.
  if (e.beta == null || e.gamma == null) return;
  beta = e.beta; gamma = e.gamma;
  seen = fresh = true;
}

export function listen() {
  if (listening) return;
  listening = true;
  fresh = false;
  addEventListener('deviceorientation', onReading);
  isWithheld().then(is => { withheld = is; });
}

// Whether readings wait on the player's say-so. Safari can be asked for them but has no name for the
// permission; Chrome does, and where it is granted already, no readings means no sensor.
async function isWithheld() {
  if (!ask()) return false;
  try { return (await navigator.permissions.query({ name: 'accelerometer' })).state !== 'granted'; } catch { return true; }
}

export function unlisten() {
  listening = fresh = false;
  removeEventListener('deviceorientation', onReading);
}

// Whether to offer it: a touch screen, and either there is a sensor or the
// browser must be asked before it will say.
export const canTilt = () => window.isSecureContext && matchMedia('(pointer: coarse)').matches && (seen || withheld);

// Whether readings are coming. (Not whether one came lately: a browser may
// send none while the phone is held still.)
export const tiltReady = () => fresh;

// Asks for the sensor if need be. Resolves to 'ok', 'denied' or 'none' (allowed, but nothing came).
export function askTilt() {
  if (fresh) return Promise.resolve('ok');
  let answer;
  try { answer = ask() ? window.DeviceOrientationEvent.requestPermission() : 'granted'; } catch { answer = 'denied'; }
  return Promise.resolve(answer).catch(() => 'denied').then(a => {
    if (a !== 'granted') return 'denied';
    if (!listening) return 'none';
    // Listened for afresh: Safari may ignore a listener added before it was allowed.
    removeEventListener('deviceorientation', onReading);
    addEventListener('deviceorientation', onReading);
    return firstReading();
  });
}

function firstReading() {
  return new Promise(resolve => {
    let left = Math.round(ANSWER / 0.1);
    const look = () => {
      if (fresh) resolve('ok');
      else if (!listening || --left < 0) resolve('none');
      else after(0.1, look);
    };
    look();
  });
}

// How far the screen's right edge is below level (degrees, -90 to 90). The
// reading gives which way is up in the phone's own axes; this is its part
// along the screen's width, so it holds steady where beta and gamma jump
// (they swap over as the phone passes upright).
function lean(turn) {
  const b = beta * RAD, g = gamma * RAD, t = turn * RAD;
  const s = Math.cos(t) * Math.cos(b) * Math.sin(g) + Math.sin(t) * Math.sin(b);
  return Math.asin(Math.min(1, Math.max(-1, s))) / RAD;
}

// Takes the way the phone is held now as straight ahead.
export function setLevel() {
  levelTurn = screenTurn();
  level = fresh ? Math.min(MAX_LEVEL, Math.max(-MAX_LEVEL, lean(levelTurn))) : 0;
}

// The tilt from straight ahead (degrees; to the right is positive). If the
// screen has turned round since, straight ahead is level again.
export function tiltAngle() {
  const turn = screenTurn();
  if (turn !== levelTurn) { levelTurn = turn; level = 0; }
  return lean(turn) - level;
}
