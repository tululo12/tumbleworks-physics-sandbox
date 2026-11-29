// shots.js: the staged scenes the screenshots are taken in.
// Each one builds a scene through the game's own code, runs the real
// simulation a fixed number of steps, and freezes mid-action — so the
// picture is a true render of the game, caught at its most dramatic
// moment. No hand-placed pixels: every body you see was simulated there.

import { GROUND_Y, mulberry32 } from './config.js';
import { makeBox, makeCircle, makeJoint } from './physics.js';
import { buildPlayground } from './scenes.js';

function settle(game, steps) {
  for (let i = 0; i < steps; i++) game.simulateStep();
}

// Tower, mid-collapse: a fuse blows at the base and the star is flying.
function shotCollapse(game) {
  game.loadScene('tower');
  settle(game, 170); // let the pyramid settle
  game.world.explode(520, GROUND_Y - 60, 230, 820);
  game.plantBomb(300, GROUND_Y - 120); // a second fuse, mid-air
  settle(game, 62); // ~half a second of tumbling debris
  game.toast('💥 BOOM! The tower comes down!');
}

// Bridge, mid-crossing: a welded plank deck spans the gap, roped to the
// cliffs, cart driving over it.
function shotBridge(game) {
  game.loadScene('bridge');
  // Two stone piers in the gap: the deck rests on the cliffs and the
  // piers, so the joints only align the planks instead of carrying the
  // whole deck as a hanging chain. One pier left the middle span sagging
  // 13 px under the cart; two piers (spans ~110 px) keep it level.
  const pier1 = makeBox(470, GROUND_Y - 60, 60, 120, 'stone', { static: true });
  const pier2 = makeBox(620, GROUND_Y - 60, 60, 120, 'stone', { static: true });
  game.world.add(pier1);
  game.world.add(pier2);
  // A small stone approach ramp at the deck entrance: the deck top sits
  // 6 px above the cliff top, and a wheel meets that step as a corner
  // that pushes it back as hard as it lifts it — the cart wedged there
  // and stalled. A gentle slope rolls the wheel up onto the deck
  // instead. The ramp ends 1 px before the first plank: reaching under
  // the plank lifted it out of the deck.
  const ramp = makeBox(320, GROUND_Y - 121, 30, 6, 'stone', { static: true, angle: -0.15 });
  game.world.add(ramp);
  const deckY = GROUND_Y - 123; // plank bottoms rest on the cliff tops
  const leftAnchor = game.world.bodies.find((b) => b.static && b.x < 400);
  const rightAnchor = game.world.bodies.find((b) => b.static && b.x > 700);
  let prev = null;
  let first = null;
  let last = null;
  for (let i = 0; i < 6; i++) {
    // Spacing equals the plank width (70): edge to edge, no overlap.
    // Overlapping planks at spawn explode out of the contact solver.
    // The first plank overlaps the left cliff top, so the deck rests on
    // the cliff instead of cantilevering off it.
    // Planks are 6 px thick, so the deck top sits only 6 px above the
    // cliff tops: an 8 px plank was a step the wheel wedged against —
    // the step's corner pushed the wheel back harder than it lifted it,
    // and the cart stalled at the deck edge. At 6 px the corner normal
    // points up more than back, and the wheel climbs it.
    const x = 370 + i * 70;
    const p = makeBox(x, deckY, 70, 6, 'wood');
    game.world.add(p);
    if (!first) first = p;
    last = p;
    // A weld (rigid angle) plus two axle pins per seam (top and bottom
    // edge) so the deck cannot hinge: a single centre pin sags into a V
    // under load.
    if (prev) {
      game.world.addJoint(makeJoint('weld', prev, p, 30, 0, -30, 0));
      game.world.addJoint(makeJoint('axle', prev, p, 30, -2, -30, -2));
      game.world.addJoint(makeJoint('axle', prev, p, 30, 2, -30, 2));
    }
    prev = p;
  }
  // Rope the deck ends to the cliffs so it cannot slide away.
  if (leftAnchor && first) game.world.addJoint(makeJoint('rope', leftAnchor, first, 140, -52, -30, 0));
  if (rightAnchor && last) game.world.addJoint(makeJoint('rope', rightAnchor, last, -140, -52, 30, 0));
  // Pin the deck ends to the cliff tops (two pins per end, top and
  // bottom edge): a rope only stops sliding, it does not stop the cart
  // knocking the end plank down into the gap. Two pins lock the end
  // plank in place without freezing the middle of the deck.
  if (leftAnchor && first) {
    game.world.addJoint(makeJoint('axle', leftAnchor, first, 150, -60, -35, -2));
    game.world.addJoint(makeJoint('axle', leftAnchor, first, 150, -58, -35, 2));
  }
  if (rightAnchor && last) {
    game.world.addJoint(makeJoint('axle', rightAnchor, last, -150, -60, 35, -2));
    game.world.addJoint(makeJoint('axle', rightAnchor, last, -150, -58, 35, 2));
  }
  game.driveOn = true;
  settle(game, 540);
  game.toast('🌉 The bridge holds… barely!');
}

// Dominoes, mid-topple: the ball is rolling, the chain is falling.
function shotDomino(game) {
  game.loadScene('dominoes');
  const ball = game.world.bodies.find((b) => b.kind === 'body' && b.shape === 'circle' && b.r === 24);
  if (ball) {
    // A heavy, dead-bounce ball plows through the run instead of bouncing back.
    ball.restitution = 0.08;
    ball.vx = 420;
    ball.vy = 40;
  }
  settle(game, 150);
  game.toast('🎲 Dominoes are falling!');
}

// Free play, built up: a mixed-material crane-house, swing, ball pit,
// and one challenge already starred — the sandbox at its richest.
function shotBuild(game) {
  game.loadScene('playground');
  const rand = mulberry32(99);
  // A little crane on a stone footing: mast welded to the footing, jib
  // welded to the mast, a stone load hanging from the jib by rope.
  const footing = makeBox(430, GROUND_Y - 14, 130, 28, 'stone', { static: true });
  game.world.add(footing);
  const mast = makeBox(430, GROUND_Y - 128, 26, 200, 'steel');
  game.world.add(mast);
  game.world.addJoint(makeJoint('weld', footing, mast, 0, -14, 0, 100));
  const jib = makeBox(480, GROUND_Y - 232, 190, 14, 'wood');
  game.world.add(jib);
  game.world.addJoint(makeJoint('weld', mast, jib, 0, -96, -80, 0));
  const load = makeBox(560, GROUND_Y - 190, 44, 44, 'stone');
  game.world.add(load);
  game.world.addJoint(makeJoint('rope', jib, load, 80, 0, 0, -20));
  // A glass pyramid and a rubber tower beside it.
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3 - r; c++) {
      const g = makeBox(170 + (c - (2 - r) / 2) * 46, GROUND_Y - 17 - r * 34, 42, 32, 'glass');
      game.world.add(g);
    }
  }
  for (let i = 0; i < 4; i++) {
    const b = makeCircle(880 + (i % 2) * 46, GROUND_Y - 22 - Math.floor(i / 2) * 46, 21, 'rubber');
    game.world.add(b);
  }
  // A few extra balls for the pit.
  for (let i = 0; i < 6; i++) {
    const b = makeCircle(640 + rand() * 220, GROUND_Y - 120 - rand() * 200, 14 + rand() * 10, 'rubber');
    game.world.add(b);
  }
  settle(game, 100);
  game.challenges.list[0].done = true;
  game.challenges.stars = 1;
  game.challenges.score = 100;
  game.toast('★ Topple the Star! +100');
  game.tool = 'plank';
  game.material = 'wood';
}

export function runShot(game, name) {
  const shots = { collapse: shotCollapse, bridge: shotBridge, domino: shotDomino, build: shotBuild };
  const fn = shots[name] || shotCollapse;
  fn(game);
}
