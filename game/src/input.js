// input.js: mouse + keyboard. Tools live in the toolbar; the play area is
// the sandbox. Clicking a body with Grab springs it to the cursor;
// spawn tools drop a shape; Rope/Weld link two bodies; Bomb plants TNT.

import { PLAY_TOP, PANEL_X, GROUND_Y } from './config.js';
import { makeBox, makeCircle, makeJoint } from './physics.js';
import { uiHit } from './render.js';

export class Input {
  constructor(game, canvas) {
    this.game = game;
    this.canvas = canvas;
    this.mouseDown = false;
    this.spawnDrag = null;

    canvas.addEventListener('mousedown', (e) => this.onDown(e));
    canvas.addEventListener('mousemove', (e) => this.onMove(e));
    window.addEventListener('mouseup', () => this.onUp());
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * this.canvas.width,
      y: ((e.clientY - r.top) / r.height) * this.canvas.height,
    };
  }

  onDown(e) {
    const game = this.game;
    game.sounds.unlock();
    const p = this.pos(e);
    game.mouse.x = p.x;
    game.mouse.y = p.y;
    this.mouseDown = true;

    const hit = uiHit(p.x, p.y);
    if (hit) {
      if (hit.kind === 'tool') game.setTool(hit.id);
      else if (hit.kind === 'material') game.setMaterial(hit.id);
      else if (hit.kind === 'action') game.doAction(hit.id);
      else if (hit.kind === 'scene') game.loadScene(hit.id);
      else if (hit.kind === 'panelAction') game.doPanelAction(hit.id);
      return;
    }

    const tool = game.tool;
    if (tool === 'grab') {
      const b = game.world.bodyAt(p.x, p.y);
      if (b) {
        game.grabbed = b;
        game.grabOffset = { x: b.x - p.x, y: b.y - p.y };
      }
    } else if (tool === 'rope' || tool === 'weld') {
      const b = game.world.bodyAt(p.x, p.y);
      if (!b) return;
      if (!game.linkFrom) {
        game.linkFrom = { body: b, x: p.x, y: p.y };
        game.sounds.click();
      } else if (game.linkFrom.body !== b) {
        const a = game.linkFrom.body;
        const ax = game.linkFrom.x - a.x;
        const ay = game.linkFrom.y - a.y;
        const bx = p.x - b.x;
        const by = p.y - b.y;
        game.world.addJoint(makeJoint(tool, a, b, ax, ay, bx, by));
        game.toast(tool === 'rope' ? 'Tied with rope!' : 'Welded solid!');
        game.sounds.click();
        game.linkFrom = null;
      }
    } else if (tool === 'erase') {
      const b = game.world.bodyAt(p.x, p.y);
      if (b && !b.static) {
        game.removeBody(b);
        game.sounds.click();
      }
    } else if (tool === 'bomb') {
      game.plantBomb(p.x, p.y);
    } else {
      // Spawn tools: press to preview, release to drop.
      this.spawnDrag = { x: p.x, y: p.y };
      game.updateGhost(p.x, p.y);
    }
  }

  onMove(e) {
    const p = this.pos(e);
    this.game.mouse.x = p.x;
    this.game.mouse.y = p.y;
    if (this.spawnDrag) {
      this.game.updateGhost(p.x, p.y);
    }
  }

  onUp() {
    const game = this.game;
    if (this.spawnDrag) {
      game.spawnAt(this.spawnDrag.x, this.spawnDrag.y);
      this.spawnDrag = null;
      game.ghost = null;
    }
    game.grabbed = null;
    this.mouseDown = false;
  }

  onKey(e) {
    const game = this.game;
    const k = e.key.toLowerCase();
    const tool = game.toolByKey(k);
    if (tool) {
      game.setTool(tool);
      return;
    }
    if (k === ' ') {
      e.preventDefault();
      game.paused = !game.paused;
    } else if (k === 'g') {
      game.doAction('gravity');
    } else if (k === 'c') {
      game.doPanelAction('clear');
    } else if (k === 'q') {
      game.doAction('quake');
    } else if (k === 'w') {
      game.doAction('wind');
    }
  }
}

// Mouse spring: applied by main.js every step while a body is grabbed.
export function applyGrabSpring(game, dt) {
  const b = game.grabbed;
  if (!b || b.dead) return;
  const tx = game.mouse.x + (game.grabOffset?.x || 0);
  const ty = game.mouse.y + (game.grabOffset?.y || 0);
  const k = 0.35;
  const dx = tx - b.x;
  const dy = ty - b.y;
  b.vx += dx * k * 60 * dt * 2;
  b.vy += dy * k * 60 * dt * 2;
  b.vx *= 0.94;
  b.vy *= 0.94;
  b.angVel *= 0.92;
}
