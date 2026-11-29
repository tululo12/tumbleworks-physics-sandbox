// main.js: the game itself — state, the fixed-step loop, scene loading,
// spawning, actions, toasts and the deterministic shot mode the
// screenshots are taken in (?shot=collapse|launch|domino|build).

import { VIEW_W, VIEW_H, STEP, TOOLS, GROUND_Y, PLAY_TOP, PANEL_X, mulberry32 } from './config.js';
import { World, makeBox, makeCircle } from './physics.js';
import { Particles } from './particles.js';
import { SoundBank } from './audio.js';
import { Challenges } from './goals.js';
import { SCENES, buildTower, buildBridge, buildDominoes, buildCatapult, buildPlayground } from './scenes.js';
import { render } from './render.js';
import { Input, applyGrabSpring } from './input.js';

const SCENE_BUILDERS = { tower: buildTower, bridge: buildBridge, dominoes: buildDominoes, catapult: buildCatapult, playground: buildPlayground };

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.world = new World();
    this.particles = new Particles();
    this.sounds = new SoundBank();
    this.challenges = new Challenges();
    this.tool = 'grab';
    this.material = 'wood';
    this.mouse = { x: 600, y: 400 };
    this.grabbed = null;
    this.grabOffset = { x: 0, y: 0 };
    this.linkFrom = null;
    this.ghost = null;
    this.toasts = [];
    this.timers = [];
    this.paused = false;
    this.driveOn = false;
    this.sceneId = 'tower';
    this.starBody = null;
    this.starHomeX = 0;
    this.basket = null;
    this.cart = null;
    this.farX = 0;
    this.acc = 0;
    this.last = 0;
    this.shotMode = null;
    new Input(this, canvas);
  }

  setTool(id) {
    this.tool = id;
    this.linkFrom = null;
    this.ghost = null;
    this.sounds.click();
  }

  setMaterial(id) {
    this.material = id;
    this.sounds.click();
  }

  toolByKey(k) {
    const t = TOOLS.find((t) => t.key === k);
    return t ? t.id : null;
  }

  toast(text) {
    this.toasts.push({ text, life: 2.4 });
    if (this.toasts.length > 3) this.toasts.shift();
  }

  loadScene(id) {
    const build = SCENE_BUILDERS[id];
    if (!build) return;
    this.sceneId = id;
    this.cart = null;
    this.starBody = null;
    this.basket = null;
    this.driveOn = false;
    this.linkFrom = null;
    this.grabbed = null;
    this.ghost = null;
    const rand = mulberry32(20261129);
    const out = id === 'playground' ? build(this.world, rand) : build(this.world);
    if (out && out.star) {
      this.starBody = out.star;
      this.starHomeX = out.star.x;
    }
    if (out && out.cart) {
      this.cart = out.cart;
      this.farX = out.farX || 800;
    }
    // The basket hangs on the right side in open scenes — a target for balls.
    if (id === 'tower' || id === 'playground' || id === 'dominoes') {
      this.basket = { x: 985, y: 420 };
    }
    this.challenges.reset();
    this.sounds.click();
  }

  removeBody(b) {
    this.world.remove(b);
    this.world.removeJointsOf(b);
    this.particles.dust(b.x, b.y, 8);
    if (b === this.starBody) this.starBody = null;
  }

  spawnAt(x, y) {
    if (this.world.bodies.length >= 235) {
      this.toast('Too many parts — erase some!');
      return;
    }
    let b = null;
    if (this.tool === 'box') b = makeBox(x, y, 54, 54, this.material);
    else if (this.tool === 'plank') b = makeBox(x, y, 116, 16, this.material);
    else if (this.tool === 'ball') b = makeCircle(x, y, 22, this.material);
    else if (this.tool === 'wheel') b = makeCircle(x, y, 26, this.material);
    if (!b) return;
    // Never spawn on top of the toolbar or panel.
    if (b.y < PLAY_TOP + 30) b.y = PLAY_TOP + 30;
    if (b.x > PANEL_X - 30) b.x = PANEL_X - 30;
    this.world.add(b);
    this.particles.dust(x, y, 4);
    this.sounds.click();
  }

  updateGhost(x, y) {
    let g = null;
    if (this.tool === 'box') g = makeBox(x, y, 54, 54, this.material);
    else if (this.tool === 'plank') g = makeBox(x, y, 116, 16, this.material);
    else if (this.tool === 'ball') g = makeCircle(x, y, 22, this.material);
    else if (this.tool === 'wheel') g = makeCircle(x, y, 26, this.material);
    this.ghost = g;
  }

  plantBomb(x, y) {
    if (this.world.bodies.length >= 235) {
      this.toast('Too many parts — erase some!');
      return;
    }
    const b = makeBox(x, y, 42, 42, 'tnt');
    this.world.add(b);
    this.sounds.click();
    // Fuse: it blows on its own a second later, or sooner on a hard hit.
    this.timers.push({
      t: 1.1,
      fn: () => {
        if (!b.dead) {
          this.world.explode(b.x, b.y, 200, 950);
          this.world.remove(b);
        }
      },
    });
    this.toast('Fuse lit… stand back!');
  }

  doAction(id) {
    if (id === 'quake') {
      for (const b of this.world.bodies) {
        if (b.dead || b.static) continue;
        b.vy -= 260;
        b.vx += (b.x < 530 ? 1 : -1) * 60;
        b.angVel += (b.x % 7 - 3) * 0.1;
      }
      this.world.groundShake = 10;
      this.sounds.thud(900);
      this.toast('EARTHQUAKE!');
    } else if (id === 'wind') {
      this.world.wind = this.world.wind >= 0 ? -650 : 650;
      this.toast(this.world.wind < 0 ? 'Wind ← blowing left!' : 'Wind → blowing right!');
      this.sounds.noise(0.4, 0.1, 800);
    } else if (id === 'gravity') {
      this.world.gravityScale *= -1;
      this.toast(this.world.gravityScale < 0 ? 'Gravity flipped — up is down!' : 'Gravity back to normal');
      this.sounds.click();
    }
  }

  doPanelAction(id) {
    if (id === 'drive') {
      this.driveOn = !this.driveOn;
      this.toast(this.driveOn ? 'Driving! Hold on tight…' : 'Engine off');
      this.sounds.click();
    } else if (id === 'launch') {
      this.launchCatapult();
    } else if (id === 'clear') {
      this.loadScene(this.sceneId);
      this.toast('Scene reset');
    } else if (id === 'sound') {
      this.sounds.muted = !this.sounds.muted;
    }
  }

  launchCatapult() {
    const lever = this.world.bodies.find((b) => b.shape === 'box' && b.hw > 140);
    const payload = this.world.bodies.find((b) => b.kind === 'payload');
    if (lever) {
      lever.angVel += 9;
      lever.vy -= 120;
    }
    if (payload) {
      payload.vx += 320;
      payload.vy -= 620;
    }
    this.sounds.noise(0.3, 0.15, 1500);
    this.toast('LAUNCH!');
  }

  // One fixed physics step plus all the feedback around it.
  simulateStep() {
    applyGrabSpring(this, STEP);
    if (this.driveOn && this.cart) {
      // The cart's engine: a velocity servo on the chassis, and the
      // wheels are motor-driven to the matching rolling speed. Driving
      // the wheels by spin alone stalls — the contact friction per step
      // is capped by that step's small normal impulse, so a spinning
      // wheel slips and its sliding friction brakes the cart instead of
      // moving it. A motor that turns the wheels at the chassis speed
      // rolls them in sync: no slip, no brake, and the wheels visibly
      // spin at the right rate for the speed.
      const c = this.cart.chassis;
      if (!c.dead) {
        c.vx += (95 - c.vx) * 0.04;
        for (const w of [this.cart.wheelL, this.cart.wheelR]) {
          if (!w.dead) w.angVel += (Math.min(c.vx, 100) / 22 - w.angVel) * 0.3;
        }
      }
    }
    this.world.step();
    for (const t of this.timers) t.t -= STEP;
    const due = this.timers.filter((t) => t.t <= 0);
    this.timers = this.timers.filter((t) => t.t > 0);
    for (const t of due) t.fn();

    for (const ev of this.world.events) {
      if (ev.type === 'break') {
        this.particles.shards(ev.x, ev.y, ev.body.material === 'glass' ? '#9fd4e8' : '#c9a35c', 14);
        this.sounds.shatter();
      } else if (ev.type === 'explode') {
        this.particles.sparks(ev.x, ev.y, 26);
        this.particles.smoke(ev.x, ev.y, 12);
        this.particles.burst(ev.x, ev.y, { n: 20, speed: 500, color: '#ff7b2f', size: 5, life: 0.6 });
        this.sounds.explosion();
        this.challenges.score += 5;
      } else if (ev.type === 'impact') {
        this.particles.dust(ev.x, ev.y, 3);
        this.sounds.thud(ev.power);
      }
    }
    this.world.events.length = 0;
    this.particles.update(STEP);
    for (const t of this.toasts) t.life -= STEP;
    this.toasts = this.toasts.filter((t) => t.life > 0);

    const fresh = this.challenges.update(this);
    for (const c of fresh) {
      this.toast(`★ ${c.title}! +100`);
      this.particles.burst(530, 300, { n: 30, speed: 320, color: '#ffd94d', size: 5, life: 1.2 });
      this.sounds.star();
    }
  }

  frame(now) {
    if (!this.last) this.last = now;
    let dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= STEP && n < 12) {
        this.simulateStep();
        this.acc -= STEP;
        n++;
      }
      if (n === 12) this.acc = 0;
    }
    render(this.ctx, this);
    if (!this.shotMode) requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    this.loadScene('tower');
    const params = new URLSearchParams(location.search);
    const shot = params.get('shot');
    if (shot) {
      this.shotMode = shot;
      // Deterministic staged scene, frozen for the screenshot.
      import('./shots.js').then(({ runShot }) => {
        runShot(this, shot);
        this.paused = true;
        render(this.ctx, this);
        document.title = `TUMBLEWORKS — shot ${shot}`;
      });
      return;
    }
    requestAnimationFrame((t) => this.frame(t));
  }
}

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const game = new Game(canvas);
window.__game = game;
game.start();
