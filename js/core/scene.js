// Shared references: the SVG hosts, their layers, which place we are in, and
// the openings in the walls.

import { wallRect, wallRectPoints, wallPoint } from './pano.js';

export const S = {
  mode: 'room',          // 'room' | 'outside' | 'moving' (between the two)
  roomSvg: null,
  worldSvg: null,
  layers: {},            // room layers by name (see room.js)
  world: {},             // outdoor layers by name (see world.js)
  windows: [],
  focus: null,           // the close-up being shown, if any
  tabbing: false,        // stepping through the toys with the Tab key (nothing is hidden off screen then)
  scene: null,           // the scene filling the screen, if any: 'recital' | 'feast' | 'atlas' | 'skating' | 'sledding' (the parlor and yard are hidden)
  bulbs: [],             // little lights on garlands and wreaths (see decor.js)
};

// The room's height in screen units (the panorama is P wide; see pano.js).
export const RW = 1920;
export const RH = 1080;

function opening(o) {
  o.d = wallRect(o.wall, o.u1, o.u2, o.h1, o.h2);
  o.pts = wallRectPoints(o.wall, o.u1, o.u2, o.h1, o.h2);
  const a = wallPoint(o.wall, o.u1, o.h2), b = wallPoint(o.wall, o.u2, o.h1);
  o.cx = (a.x + b.x) / 2;
  o.box = { x: a.x, y: Math.min(a.y, wallPoint(o.wall, o.u2, o.h2).y), w: b.x - a.x, h: Math.max(b.y, wallPoint(o.wall, o.u1, o.h1).y) - Math.min(a.y, wallPoint(o.wall, o.u2, o.h2).y) };
  return o;
}

// One window each side of the tree corner (wall cm; see pano.js); one on the
// bookcase wall behind the teddy bears' chair, looking out on the pond; and
// a pair flanking the buffet.
export const WINDOWS = [
  opening({ id: 'L', wall: 'A', u1: 116, u2: 202, h1: 92, h2: 222 }),
  opening({ id: 'R', wall: 'B', u1: -202, u2: -116, h1: 92, h2: 222 }),
  opening({ id: 'C', wall: 'C', u1: -215, u2: -135, h1: 92, h2: 222 }),
  opening({ id: 'D', wall: 'D', u1: -190, u2: -126, h1: 92, h2: 222 }),
  opening({ id: 'E', wall: 'D', u1: 126, u2: 190, h1: 92, h2: 222 }),
];

// The front door, in the middle of wall B, with a glass panel.
export const DOOR = opening({ id: 'door', wall: 'B', u1: -45, u2: 45, h1: 0, h2: 210 });
DOOR.glass = opening({ id: 'glass', wall: 'B', u1: -30, u2: 30, h1: 140, h2: 195 });
