// TUMBLEWORKS — a 2D rigid-body physics sandbox.
// config.js: every tunable number of the game in one place.

export const VIEW_W = 1280;
export const VIEW_H = 800;

// Layout: toolbar on top, challenge panel on the right, play area between.
export const TOOLBAR_H = 58;
export const PANEL_X = 1060;
export const PLAY_LEFT = 0;
export const PLAY_RIGHT = PANEL_X;
export const PLAY_TOP = TOOLBAR_H;
export const GROUND_Y = 762;
export const WORLD_W = PLAY_RIGHT - PLAY_LEFT;

// Physics.
export const GRAVITY = 1500; // px / s^2
export const STEP = 1 / 120; // fixed physics step
export const MAX_BODIES = 240;
export const AIR_DRAG = 0.999;
export const ANG_DRAG = 0.992;
export const SLEEP_SPEED = 3; // below this, extra damping settles stacks
export const CONTACT_ITERS = 10;
export const POS_CORRECTION = 0.7;
export const SLOP = 0.4;

// Tools (ids double as keyboard shortcuts).
export const TOOLS = [
  { id: 'grab', key: '1', label: 'Grab', hint: 'Drag bodies around' },
  { id: 'box', key: '2', label: 'Box', hint: 'Click to drop a box' },
  { id: 'plank', key: '3', label: 'Plank', hint: 'Click to drop a plank' },
  { id: 'ball', key: '4', label: 'Ball', hint: 'Click to drop a ball' },
  { id: 'wheel', key: '5', label: 'Wheel', hint: 'Click to drop a wheel' },
  { id: 'rope', key: '6', label: 'Rope', hint: 'Click two bodies to tie them' },
  { id: 'weld', key: '7', label: 'Weld', hint: 'Click two bodies to weld them' },
  { id: 'bomb', key: '8', label: 'Bomb', hint: 'Click to plant TNT' },
  { id: 'erase', key: '9', label: 'Erase', hint: 'Click a body to remove it' },
];

// Deterministic random numbers (seeded per shot / per scene).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
