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
  settle(game, 38); // freeze at the blast's peak: fireballs still burning,
  // debris still clustered around the tower, star just flying off
  game.toast('💥 BOOM! The tower comes down!');
}

// Catapult, mid-flight: the lever has just kicked and the payload ball
// is free in the air, arcing toward the crate stack and its star — the
// one criterion-1 moment v1 never showed (a body mid-flight). The
// counterweight flies off the short end, like it should.
function shotLaunch(game) {
  game.loadScene('catapult');
  settle(game, 60); // let the lever rest on the fulcrum
  game.launchCatapult(); // its own 'LAUNCH!' toast fires here
  settle(game, 36); // v4: back to 36 after the zoom sweep — under the 1.6x
  // shot zoom the diagonal lever + ball at its tip reads as a catapult
  // launch at cell scale; freeze 44's separated ball left a horizontal
  // plank that reads as floating lumber, and its "gap" never materialised
  // in the cell (0-3px). Ball is high in its arc toward the crates.
}

// Dominoes, mid-topple: the ball is rolling, the chain is falling.
function shotDomino(game) {
  game.loadScene('dominoes');
  const ball = game.world.bodies.find((b) => b.kind === 'body' && b.shape === 'circle' && b.r === 24);
  if (ball) {
    // A heavy, dead-bounce ball plows through the run instead of bouncing back.
    // Faster than v1 (650 vs 420): it drives deeper into the chain, so more
    // dominoes are leaning/falling when the picture freezes.
    ball.restitution = 0.08;
    ball.vx = 650;
    ball.vy = 40;
  }
  settle(game, 200);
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
  const shots = { collapse: shotCollapse, launch: shotLaunch, domino: shotDomino, build: shotBuild };
  const fn = shots[name] || shotCollapse;
  fn(game);
}
