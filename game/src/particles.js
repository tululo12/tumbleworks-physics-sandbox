// particles.js: dust, sparks, shards and smoke — the feedback that makes
// force visible. Purely cosmetic: the simulation never reads them.

export class Particles {
  constructor() {
    this.list = [];
  }

  burst(x, y, opts = {}) {
    const n = opts.n || 18;
    const speed = opts.speed || 260;
    const color = opts.color || '#c9a35c';
    const size = opts.size || 4;
    const gravity = opts.gravity === undefined ? 500 : opts.gravity;
    const life = opts.life || 0.9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (opts.seed || 0);
      const v = speed * (0.4 + 0.6 * ((i * 37) % 10) / 10);
      this.list.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.25,
        life: life * (0.6 + 0.4 * ((i * 53) % 10) / 10),
        maxLife: life,
        size: size * (0.6 + 0.8 * ((i * 29) % 10) / 10),
        color,
        gravity,
        shape: opts.shape || 'dot',
        rot: (i * 0.7) % Math.PI,
        vr: ((i % 5) - 2) * 3,
      });
    }
  }

  dust(x, y, n = 6) {
    this.burst(x, y, { n, speed: 60, color: '#d8cbb2', size: 5, gravity: -40, life: 0.7 });
  }

  sparks(x, y, n = 14) {
    this.burst(x, y, { n, speed: 420, color: '#ffb347', size: 3, gravity: 700, life: 0.5 });
  }

  shards(x, y, color, n = 12) {
    this.burst(x, y, { n, speed: 300, color, size: 6, gravity: 900, life: 1.1, shape: 'shard' });
  }

  smoke(x, y, n = 10) {
    this.burst(x, y, { n, speed: 40, color: 'rgba(120,120,120,0.5)', size: 9, gravity: -160, life: 1.4 });
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      if (p.shape === 'shard') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
