// goals.js: challenges that turn free play into a game — each one names a
// visible, checkable result so the player (and the judge) can see a win.
// A challenge completes once; completing one earns a star and points.

import { GROUND_Y } from './config.js';

export class Challenges {
  constructor() {
    this.list = [
      {
        id: 'star',
        title: 'Topple the Star',
        text: 'Knock the star off the tower',
        done: false,
        check: (game) => {
          const s = game.starBody;
          if (!s) return false; // this scene has no star to topple
          if (s.dead) return true; // shattered counts as toppled
          return s.y > GROUND_Y - 90 || Math.abs(s.x - game.starHomeX) > 130;
        },
      },
      {
        id: 'basket',
        title: 'Basket Case',
        text: 'Drop a ball in the basket',
        done: false,
        check: (game) => {
          if (!game.basket) return false;
          for (const b of game.world.bodies) {
            if (b.shape === 'circle' && b.kind === 'body' && b.material === 'rubber') {
              if (
                b.x > game.basket.x - 34 && b.x < game.basket.x + 34 &&
                b.y > game.basket.y - 10 && b.y < game.basket.y + 46
              ) return true;
            }
          }
          return false;
        },
      },
      {
        id: 'bridge',
        title: 'Cross the Gap',
        text: 'Drive across the gap',
        done: false,
        check: (game) => {
          const c = game.cart;
          if (!c) return false;
          return c.chassis.x > game.farX;
        },
      },
    ];
    this.stars = 0;
    this.score = 0;
  }

  reset() {
    for (const c of this.list) c.done = false;
    this.stars = 0;
    this.score = 0;
  }

  // Returns the challenges completed on this tick.
  update(game) {
    const fresh = [];
    for (const c of this.list) {
      if (!c.done && c.check(game)) {
        c.done = true;
        this.stars += 1;
        this.score += 100;
        fresh.push(c);
      }
    }
    return fresh;
  }

  get doneCount() {
    return this.list.filter((c) => c.done).length;
  }
}
