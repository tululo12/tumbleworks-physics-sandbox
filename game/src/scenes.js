// scenes.js: the ready-made playgrounds. Each one is a small story the
// player can finish, break, or rebuild — a tower to topple, a gap to bridge,
// dominoes to fell, a catapult to fire, a pit to play in.
// Scenes build bodies through the world only; they never touch the DOM.

import { GROUND_Y, PLAY_LEFT, PLAY_RIGHT, PLAY_TOP } from './config.js';
import { makeBox, makeCircle, makeJoint, World } from './physics.js';

export function clearWorld(world) {
  world.bodies.length = 0;
  world.joints.length = 0;
  world.events.length = 0;
  world.wind = 0;
  world.gravityScale = 1;
}

function groundAndWalls(world) {
  // Static floor + side walls + ceiling are implied by the bounds, but the
  // ground slab is a visible body the player can stand things on.
  const floor = makeBox((PLAY_LEFT + PLAY_RIGHT) / 2, GROUND_Y + 19, PLAY_RIGHT - PLAY_LEFT, 38, 'stone', { static: true });
  world.add(floor);
  return floor;
}

function plank(world, x, y, w, h, material, angle = 0) {
  const b = makeBox(x, y, w, h, material, { angle });
  world.add(b);
  return b;
}

// --- Scene: the tower with a golden star on top ---------------------------
export function buildTower(world) {
  clearWorld(world);
  groundAndWalls(world);
  const cx = 520;
  const base = GROUND_Y;
  // A pyramid of planks: 5, 4, 3, 2, 1 with cross-braces.
  const rows = [5, 4, 3, 2, 1];
  rows.forEach((count, row) => {
    const y = base - 14 - row * 30;
    for (let i = 0; i < count; i++) {
      const x = cx + (i - (count - 1) / 2) * 62;
      plank(world, x, y, 58, 26, row % 2 ? 'wood' : 'steel');
    }
    if (row < rows.length - 1) {
      // A long brace plank across the row below.
      plank(world, cx, base - 30 - row * 30 + 15, count * 62 + 20, 10, 'wood');
    }
  });
  // The golden star, balanced on the peak.
  const star = makeCircle(cx, base - 14 - 5 * 30 - 22, 16, 'rubber', { kind: 'star' });
  star.restitution = 0.4;
  world.add(star);
  // A couple of glass panes for drama, and a TNT crate at the base.
  plank(world, cx - 190, base - 26, 26, 52, 'glass');
  plank(world, cx + 190, base - 26, 26, 52, 'glass');
  const tnt = makeBox(cx + 260, base - 21, 42, 42, 'tnt');
  world.add(tnt);
  return { star };
}

// --- Scene: the bridge gap with a motor cart ------------------------------
export function buildBridge(world) {
  clearWorld(world);
  groundAndWalls(world);
  // Two cliffs with a gap in the middle.
  const left = makeBox(210, GROUND_Y - 60, 300, 120, 'stone', { static: true });
  const right = makeBox(880, GROUND_Y - 60, 300, 120, 'stone', { static: true });
  world.add(left);
  world.add(right);
  // Loose planks in a neat pile at the cliff's left edge, clear of the
  // cart's driving lane: the player's building stock. (No loose balls
  // here: bouncy balls rolling into the cart tip it over.)
  for (let i = 0; i < 5; i++) {
    plank(world, 105, GROUND_Y - 132 - i * 16, 90, 14, 'wood', (i % 2 ? 0.06 : -0.06));
  }
  // The cart: chassis + two wheels, pinned at the axles. Spawned so the
  // wheels just touch the cliff top (chassis centre 57 px above it).
  const cart = buildCart(world, 180, GROUND_Y - 177);
  // A flag on the far cliff: the goal.
  const flag = makeCircle(880, GROUND_Y - 150, 12, 'rubber', { kind: 'flag' });
  world.add(flag);
  return { cart, flag, gapX: 360, farX: 730 };
}

export function buildCart(world, x, y) {
  // Wheels sit below the chassis with a 2 px clearance (centres 37 px
  // down: half the chassis height plus the wheel radius plus the gap),
  // so nothing overlaps at spawn: a wheel embedded in the chassis, or
  // even exactly touching it, rubs the chassis bottom and brakes the
  // cart. The axle pins the wheel centre to the chassis frame above it.
  const chassis = makeBox(x, y, 92, 26, 'steel');
  world.add(chassis);
  // Big wheels (r 22): a 12 px step up at the far cliff is climbable.
  const wheelL = makeCircle(x - 30, y + 37, 22, 'rubber');
  const wheelR = makeCircle(x + 30, y + 37, 22, 'rubber');
  world.add(wheelL);
  world.add(wheelR);
  world.addJoint(makeJoint('axle', chassis, wheelL, -30, 37, 0, 0));
  world.addJoint(makeJoint('axle', chassis, wheelR, 30, 37, 0, 0));
  return { chassis, wheelL, wheelR };
}

// --- Scene: domino run ----------------------------------------------------
export function buildDominoes(world) {
  clearWorld(world);
  groundAndWalls(world);
  const base = GROUND_Y;
  // A ramp on the left, a ball on top of it. The ramp descends to the
  // right, toward the dominoes: angle +0.42 puts its low end there.
  const ramp = makeBox(180, base - 90, 220, 16, 'wood', { static: true, angle: 0.42 });
  world.add(ramp);
  const ball = makeCircle(120, base - 190, 24, 'rubber');
  world.add(ball);
  // Dominoes: 14 standing slabs, the last few bigger.
  for (let i = 0; i < 14; i++) {
    const x = 320 + i * 40;
    const h = 64 + (i > 10 ? 26 : 0);
    const d = makeBox(x, base - h / 2 - 2, 12, h, i % 3 === 0 ? 'steel' : 'wood');
    world.add(d);
  }
  // A glass tower at the end to smash into.
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3 - r; c++) {
      plank(world, 950 + (c - (2 - r) / 2) * 44, base - 16 - r * 32, 40, 30, 'glass');
    }
  }
  const star = makeCircle(950, base - 130, 15, 'rubber', { kind: 'star' });
  world.add(star);
  return { ball, star };
}

// --- Scene: the catapult --------------------------------------------------
export function buildCatapult(world) {
  clearWorld(world);
  groundAndWalls(world);
  const base = GROUND_Y;
  // Fulcrum + long lever arm. The lever rests exactly on the fulcrum's
  // top (no overlap: an embedded lever explodes out of the solver).
  const fulcrum = makeCircle(330, base - 26, 26, 'stone', { static: true });
  world.add(fulcrum);
  const lever = makeBox(330, base - 61, 300, 18, 'wood', { angle: -0.22 });
  world.add(lever);
  // A heavy counterweight ball resting on the short end, held there by
  // gravity alone — no weld, so it can fly off on launch, like it should.
  const weight = makeCircle(200, base - 90, 26, 'stone');
  world.add(weight);
  // The payload ball resting in the cup end.
  const payload = makeCircle(452, base - 118, 20, 'rubber', { kind: 'payload' });
  world.add(payload);
  // Target: a stack of crates + a star, far right.
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      plank(world, 880 + c * 46, base - 21 - r * 42, 42, 40, r === 0 ? 'stone' : 'wood');
    }
  }
  const star = makeCircle(903, base - 150, 15, 'rubber', { kind: 'star' });
  world.add(star);
  return { lever, payload, star };
}

// --- Scene: free-play ball pit -------------------------------------------
export function buildPlayground(world, rand) {
  clearWorld(world);
  groundAndWalls(world);
  const base = GROUND_Y;
  // A rope swing hanging from the top.
  const anchor = makeBox(760, PLAY_TOP + 8, 60, 16, 'steel', { static: true });
  world.add(anchor);
  const seat = makeBox(760, PLAY_TOP + 150, 90, 16, 'wood');
  world.add(seat);
  world.addJoint(makeJoint('rope', anchor, seat, -24, 0, -40, 0));
  world.addJoint(makeJoint('rope', anchor, seat, 24, 0, 40, 0));
  // A small house of planks the player can extend: four stacked planks
  // with a roof plank, each resting cleanly on the one below.
  for (let r = 0; r < 4; r++) {
    plank(world, 300, base - 13 - r * 26, 120, 26, r % 2 ? 'steel' : 'wood');
  }
  plank(world, 300, base - 122, 150, 12, 'wood', 0.1);
  // Ball pit: a jumble of bouncy balls.
  const colors = ['rubber', 'wood', 'steel', 'glass'];
  for (let i = 0; i < 16; i++) {
    const x = 620 + rand() * 320;
    const y = base - 40 - rand() * 260;
    const b = makeCircle(x, y, 13 + rand() * 12, colors[i % colors.length]);
    world.add(b);
  }
  // A TNT crate for fun.
  const tnt = makeBox(950, base - 21, 42, 42, 'tnt');
  world.add(tnt);
  return {};
}

export const SCENES = [
  { id: 'tower', label: 'Tower', build: buildTower },
  { id: 'bridge', label: 'Bridge', build: buildBridge },
  { id: 'dominoes', label: 'Dominoes', build: buildDominoes },
  { id: 'catapult', label: 'Catapult', build: buildCatapult },
  { id: 'playground', label: 'Ball Pit', build: (w) => buildPlayground(w, Math.random) },
];
