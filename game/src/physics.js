// physics.js: a small 2D rigid-body engine written for this game.
// Circles and oriented boxes, SAT collision, sequential impulses,
// distance joints (rope), weld joints and a mouse spring.
// Deterministic: fixed step, no wall clock, no Math.random inside.

import {
  GRAVITY,
  STEP,
  MAX_BODIES,
  AIR_DRAG,
  ANG_DRAG,
  SLEEP_SPEED,
  CONTACT_ITERS,
  POS_CORRECTION,
  SLOP,
  PLAY_LEFT,
  PLAY_RIGHT,
  PLAY_TOP,
  GROUND_Y,
} from './config.js';
import { materialOf } from './materials.js';

let nextId = 1;

export function makeCircle(x, y, r, materialId, opts = {}) {
  const m = materialOf(materialId);
  const mass = m.density * Math.PI * r * r;
  return {
    id: nextId++,
    shape: 'circle',
    kind: opts.kind || 'body',
    material: materialId,
    x, y, vx: 0, vy: 0,
    angle: opts.angle || 0, angVel: 0,
    r,
    mass,
    invMass: opts.static ? 0 : 1 / mass,
    inertia: 0.5 * mass * r * r,
    invInertia: opts.static ? 0 : 1 / (0.5 * mass * r * r),
    restitution: m.restitution,
    friction: m.friction,
    breakImpulse: m.breakImpulse,
    static: !!opts.static,
    dead: false,
    maxImpact: 0,
  };
}

export function makeBox(x, y, w, h, materialId, opts = {}) {
  const m = materialOf(materialId);
  const mass = m.density * w * h;
  return {
    id: nextId++,
    shape: 'box',
    kind: opts.kind || 'body',
    material: materialId,
    x, y, vx: 0, vy: 0,
    angle: opts.angle || 0, angVel: 0,
    hw: w / 2, hh: h / 2,
    mass,
    invMass: opts.static ? 0 : 1 / mass,
    inertia: (mass * (w * w + h * h)) / 12,
    invInertia: opts.static ? 0 : 12 / (mass * (w * w + h * h)),
    restitution: m.restitution,
    friction: m.friction,
    breakImpulse: m.breakImpulse,
    static: !!opts.static,
    dead: false,
    maxImpact: 0,
  };
}

export function bodyCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const hw = b.hw;
  const hh = b.hh;
  return [
    { x: b.x + (-hw * c - -hh * s), y: b.y + (-hw * s + -hh * c) },
    { x: b.x + (hw * c - -hh * s), y: b.y + (hw * s + -hh * c) },
    { x: b.x + (hw * c - hh * s), y: b.y + (hw * s + hh * c) },
    { x: b.x + (-hw * c - hh * s), y: b.y + (-hw * s + hh * c) },
  ];
}

function boxAxes(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectBox(corners, ax) {
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * ax.x + p.y * ax.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// One contact: normal points from A to B, pen is overlap depth.
function collideCircleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const rr = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= rr * rr || d2 === 0) return null;
  const d = Math.sqrt(d2);
  return {
    nx: dx / d, ny: dy / d, pen: rr - d,
    px: a.x + (dx / d) * a.r, py: a.y + (dy / d) * a.r,
  };
}

function collideCircleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (circle.x - box.x) * c - (circle.y - box.y) * s;
  const ly = (circle.x - box.x) * s + (circle.y - box.y) * c;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  let dx = lx - cx;
  let dy = ly - cy;
  const d2 = dx * dx + dy * dy;
  if (d2 >= circle.r * circle.r) return null;
  // Circle centre inside the box: push out along the shallowest axis.
  if (d2 === 0) {
    const ox = box.hw - Math.abs(lx);
    const oy = box.hh - Math.abs(ly);
    if (ox < oy) {
      dx = lx >= 0 ? ox : -ox;
      dy = 0;
    } else {
      dx = 0;
      dy = ly >= 0 ? oy : -oy;
    }
    const d = Math.sqrt(dx * dx + dy * dy);
    const cc = Math.cos(box.angle);
    const ss = Math.sin(box.angle);
    return {
      nx: (dx * cc - dy * ss) / d, ny: (dx * ss + dy * cc) / d,
      pen: d + circle.r,
      px: circle.x, py: circle.y,
    };
  }
  const d = Math.sqrt(d2);
  const cc = Math.cos(box.angle);
  const ss = Math.sin(box.angle);
  const nx = (dx / d) * cc - (dy / d) * ss;
  const ny = (dx / d) * ss + (dy / d) * cc;
  return {
    nx, ny, pen: circle.r - d,
    px: box.x + (cx * cc - cy * ss), py: box.y + (cx * ss + cy * cc),
  };
}

function collideBoxBox(a, b) {
  const ca = bodyCorners(a);
  const cb = bodyCorners(b);
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let bestOverlap = Infinity;
  let bestAxis = null;
  for (const ax of axes) {
    const pa = projectBox(ca, ax);
    const pb = projectBox(cb, ax);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= 0) return null;
    if (overlap < bestOverlap) {
      bestOverlap = overlap;
      bestAxis = ax;
    }
  }
  // Normal must point from A to B.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx * bestAxis.x + dy * bestAxis.y < 0) {
    bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  }
  // Contact point: average of the deepest vertices of each box in the other.
  const pts = [];
  for (const p of ca) {
    if (pointInBox(p, b)) pts.push(p);
  }
  for (const p of cb) {
    if (pointInBox(p, a)) pts.push(p);
  }
  let px;
  let py;
  if (pts.length === 0) {
    px = (a.x + b.x) / 2;
    py = (a.y + b.y) / 2;
  } else {
    px = pts.reduce((s, p) => s + p.x, 0) / pts.length;
    py = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  }
  return { nx: bestAxis.x, ny: bestAxis.y, pen: bestOverlap, px, py };
}

function pointInBox(p, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const lx = (p.x - box.x) * c - (p.y - box.y) * s;
  const ly = (p.x - box.x) * s + (p.y - box.y) * c;
  return Math.abs(lx) <= box.hw + 0.5 && Math.abs(ly) <= box.hh + 0.5;
}

function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') return collideCircleCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'box') {
    const c = collideCircleBox(a, b);
    return c ? { nx: -c.nx, ny: -c.ny, pen: c.pen, px: c.px, py: c.py } : null;
  }
  if (a.shape === 'box' && b.shape === 'circle') return collideCircleBox(b, a);
  return collideBoxBox(a, b);
}

function applyImpulse(body, ix, iy, px, py) {
  if (body.invMass === 0) return;
  body.vx += ix * body.invMass;
  body.vy += iy * body.invMass;
  const rx = px - body.x;
  const ry = py - body.y;
  body.angVel += body.invInertia * (rx * iy - ry * ix);
}

function velocityAt(body, px, py) {
  const rx = px - body.x;
  const ry = py - body.y;
  return {
    vx: body.vx - body.angVel * ry,
    vy: body.vy + body.angVel * rx,
  };
}

export class World {
  constructor() {
    this.bodies = [];
    this.joints = [];
    this.gravityScale = 1; // 1 = down, -1 = flipped
    this.wind = 0; // px/s^2 sideways push, decays
    this.time = 0;
    this.events = []; // {type:'break'|'explode'|'impact', body, x, y, power}
    this.groundShake = 0;
  }

  add(body) {
    if (this.bodies.length >= MAX_BODIES) return null;
    this.bodies.push(body);
    return body;
  }

  remove(body) {
    body.dead = true;
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  removeJointsOf(body) {
    this.joints = this.joints.filter((j) => j.a !== body && j.b !== body);
  }

  bodyAt(x, y) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.dead || b.static) continue;
      if (b.shape === 'circle') {
        const dx = x - b.x;
        const dy = y - b.y;
        if (dx * dx + dy * dy <= b.r * b.r) return b;
      } else if (pointInBox({ x, y }, b)) {
        return b;
      }
    }
    return null;
  }

  explode(x, y, radius, power) {
    this.events.push({ type: 'explode', x, y, radius, power });
    for (const b of this.bodies) {
      if (b.dead || b.static) continue;
      const dx = b.x - x;
      const dy = b.y - y;
      const d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        b.vx += (dx / d) * f;
        b.vy += (dy / d) * f - f * 0.35;
        b.angVel += ((dx > 0 ? 1 : -1) * f * 0.004);
        b.maxImpact = Math.max(b.maxImpact, f);
      }
    }
    this.groundShake = Math.max(this.groundShake, 9);
  }

  step() {
    const dt = STEP;
    this.time += dt;
    if (this.wind !== 0) this.wind *= 0.985;
    if (this.groundShake > 0) this.groundShake *= 0.88;

    // Integrate forces.
    for (const b of this.bodies) {
      if (b.dead || b.static) continue;
      b.vy += GRAVITY * this.gravityScale * dt;
      b.vx += this.wind * dt;
      b.vx *= AIR_DRAG;
      b.vy *= AIR_DRAG;
      b.angVel *= ANG_DRAG;
      const sp = Math.abs(b.vx) + Math.abs(b.vy);
      if (sp < SLEEP_SPEED && Math.abs(b.angVel) < 0.03) {
        b.vx *= 0.86;
        b.vy *= 0.86;
        b.angVel *= 0.86;
      }
    }

    // Solve contacts + joints, several iterations.
    for (let iter = 0; iter < CONTACT_ITERS; iter++) {
      const contacts = this.findContacts();
      for (const c of contacts) this.solveContact(c, iter === 0);
      for (const j of this.joints) this.solveJoint(j);
    }

    // Integrate positions.
    for (const b of this.bodies) {
      if (b.dead || b.static) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.angVel * dt;
    }

    // World bounds: floor, ceiling, side walls. The extents are the
    // body's own projected half-sizes — using max(hw, hh) for a box pins
    // a flat plank 16 px above the floor and steals its contacts with
    // the ground slab, so its wheels (and everything resting) lose
    // friction. The bounds are a backstop below the slab, never the
    // floor the bodies rest on.
    for (const b of this.bodies) {
      if (b.dead || b.static) continue;
      let ex;
      let ey;
      if (b.shape === 'circle') {
        ex = b.r;
        ey = b.r;
      } else {
        const c = Math.abs(Math.cos(b.angle));
        const s = Math.abs(Math.sin(b.angle));
        ex = b.hw * c + b.hh * s;
        ey = b.hw * s + b.hh * c;
      }
      if (b.y + ey > GROUND_Y) {
        b.y = GROUND_Y - ey;
        if (b.vy > 0) {
          if (b.vy > 420) b.maxImpact = Math.max(b.maxImpact, b.vy);
          b.vy = -b.vy * b.restitution;
          if (Math.abs(b.vy) < 12) b.vy = 0;
          b.vx *= 0.94;
          b.angVel *= 0.9;
        }
      }
      if (b.y - ey < PLAY_TOP) {
        b.y = PLAY_TOP + ey;
        if (b.vy < 0) b.vy = -b.vy * b.restitution;
      }
      if (b.x - ex < PLAY_LEFT) {
        b.x = PLAY_LEFT + ex;
        if (b.vx < 0) b.vx = -b.vx * b.restitution;
      }
      if (b.x + ex > PLAY_RIGHT) {
        b.x = PLAY_RIGHT - ex;
        if (b.vx > 0) b.vx = -b.vx * b.restitution;
      }
    }

    // Breakable bodies: a hard hit shatters them.
    for (const b of this.bodies) {
      if (b.dead || b.static) continue;
      if (b.breakImpulse !== Infinity && b.maxImpact > b.breakImpulse) {
        this.events.push({ type: 'break', body: b, x: b.x, y: b.y, power: b.maxImpact });
        if (b.material === 'tnt') {
          this.explode(b.x, b.y, 190, 900);
        }
        this.remove(b);
        this.removeJointsOf(b);
      }
      b.maxImpact *= 0.92;
    }

    this.bodies = this.bodies.filter((b) => !b.dead);
    this.joints = this.joints.filter((j) => !j.a.dead && !j.b.dead);
  }

  findContacts() {
    const out = [];
    const list = this.bodies;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead) continue;
      for (let k = i + 1; k < list.length; k++) {
        const b = list[k];
        if (b.dead) continue;
        if (a.static && b.static) continue;
        // Cheap AABB reject.
        const ra = a.shape === 'circle' ? a.r : Math.max(a.hw, a.hh) * 1.42;
        const rb = b.shape === 'circle' ? b.r : Math.max(b.hw, b.hh) * 1.42;
        if (Math.abs(a.x - b.x) > ra + rb || Math.abs(a.y - b.y) > ra + rb) continue;
        const c = collide(a, b);
        if (c) out.push({ a, b, ...c });
      }
    }
    return out;
  }

  solveContact(c, firstPass) {
    const { a, b } = c;
    const invMass = a.invMass + b.invMass;
    if (invMass === 0) return;
    const va = velocityAt(a, c.px, c.py);
    const vb = velocityAt(b, c.px, c.py);
    let rvx = vb.vx - va.vx;
    let rvy = vb.vy - va.vy;
    const vn = rvx * c.nx + rvy * c.ny;
    // Track hard hits for breakage + sound.
    if (firstPass && vn < -160) {
      const hit = -vn;
      a.maxImpact = Math.max(a.maxImpact, hit);
      b.maxImpact = Math.max(b.maxImpact, hit);
      if (hit > 300) {
        this.events.push({ type: 'impact', x: c.px, y: c.py, power: hit });
      }
    }
    if (vn < 0) {
      const e = Math.min(a.restitution, b.restitution);
      let jn = -(1 + e) * vn / invMass;
      // Angular leverage at the contact point.
      const raX = c.px - a.x;
      const raY = c.py - a.y;
      const rbX = c.px - b.x;
      const rbY = c.py - b.y;
      const raCn = raX * c.ny - raY * c.nx;
      const rbCn = rbX * c.ny - rbY * c.nx;
      const kn = invMass + a.invInertia * raCn * raCn + b.invInertia * rbCn * rbCn;
      jn = -(1 + e) * vn / kn;
      const ix = jn * c.nx;
      const iy = jn * c.ny;
      applyImpulse(a, -ix, -iy, c.px, c.py);
      applyImpulse(b, ix, iy, c.px, c.py);
      // Friction.
      const tx = -c.ny;
      const ty = c.nx;
      const va2 = velocityAt(a, c.px, c.py);
      const vb2 = velocityAt(b, c.px, c.py);
      const vt = (vb2.vx - va2.vx) * tx + (vb2.vy - va2.vy) * ty;
      const mu = Math.sqrt(a.friction * b.friction);
      let jt = -vt / kn;
      jt = Math.max(-jn * mu, Math.min(jn * mu, jt));
      applyImpulse(a, -jt * tx, -jt * ty, c.px, c.py);
      applyImpulse(b, jt * tx, jt * ty, c.px, c.py);
    }
    // Positional correction (split by inverse mass).
    const corr = (Math.max(c.pen - SLOP, 0) * POS_CORRECTION) / invMass;
    a.x -= c.nx * corr * a.invMass;
    a.y -= c.ny * corr * a.invMass;
    b.x += c.nx * corr * b.invMass;
    b.y += c.ny * corr * b.invMass;
  }

  solveJoint(j) {
    const a = j.a;
    const b = j.b;
    const ax = a.x + (j.ax * Math.cos(a.angle) - j.ay * Math.sin(a.angle));
    const ay = a.y + (j.ax * Math.sin(a.angle) + j.ay * Math.cos(a.angle));
    const bx = b.x + (j.bx * Math.cos(b.angle) - j.by * Math.sin(b.angle));
    const by = b.y + (j.bx * Math.sin(b.angle) + j.by * Math.cos(b.angle));
    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.sqrt(dx * dx + dy * dy) || 0.0001;
    if (j.type === 'rope' && dist <= j.rest) return;
    const nx = dx / dist;
    const ny = dy / dist;
    const err = dist - j.rest;
    // Effective mass at the anchors, rotation included: an impulse at a
    // body's edge mostly spins it, so the lever arms belong in the
    // divisor. Dividing by linear mass alone over-corrects, spins bodies
    // and shakes joints apart.
    const rax = ax - a.x;
    const ray = ay - a.y;
    const rbx = bx - b.x;
    const rby = by - b.y;
    const rna = rax * ny - ray * nx;
    const rnb = rbx * ny - rby * nx;
    const kn = a.invMass + b.invMass + a.invInertia * rna * rna + b.invInertia * rnb * rnb;
    if (kn === 0) return;
    const va = velocityAt(a, ax, ay);
    const vb = velocityAt(b, bx, by);
    const vn = (vb.vx - va.vx) * nx + (vb.vy - va.vy) * ny;
    // Baumgarte bias: close 15% of the position error per step, with the
    // error clamped — a raw bias re-derived every iteration yanks bodies
    // together at hundreds of px/s when the error is large, and the
    // iterations multiply it into a launch.
    const errC = Math.max(-12, Math.min(12, err));
    const bias = (0.15 / STEP) * errC;
    let lambda = -(vn + bias) / kn;
    if (j.type === 'rope') lambda = Math.min(0, lambda); // a rope only pulls
    applyImpulse(a, -lambda * nx, -lambda * ny, ax, ay);
    applyImpulse(b, lambda * nx, lambda * ny, bx, by);
    if (j.type === 'weld') {
      // Keep the two bodies' relative angle: a proper angular impulse
      // that drives the relative angle back to angle0. (A weak torque
      // term lets a welded deck hinge into a V under load.)
      let diff = b.angle - a.angle - j.angle0;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const invSum = a.invInertia + b.invInertia;
      if (invSum > 0) {
        const relAngVel = b.angVel - a.angVel;
        // Gentle bias: close the gap over ~a fifth of a second. A large
        // gain re-applied over 10 iterations per step injects energy and
        // the joint shakes itself apart — but too gentle a gain lets a
        // loaded deck hinge: under the cart the welds need real bite.
        const target = -diff * 5;
        let lambda = (target - relAngVel) / invSum;
        lambda = Math.max(-120, Math.min(120, lambda));
        a.angVel -= lambda * a.invInertia;
        b.angVel += lambda * b.invInertia;
      }
    }
  }
}

export function makeJoint(type, a, b, ax, ay, bx, by) {
  const dx = (b.x + bx) - (a.x + ax);
  const dy = (b.y + by) - (a.y + ay);
  return {
    type,
    a, b,
    ax, ay, bx, by,
    rest: Math.sqrt(dx * dx + dy * dy),
    angle0: b.angle - a.angle,
  };
}
