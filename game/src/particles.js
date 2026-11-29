// Hit sparks, embers, snowflakes, dust and floating damage numbers.
// Purely cosmetic: particles never change the simulation.

export class Particles {
  constructor() {
    this.list = [];
    this.floaters = [];
  }

  burst(x, y, { count = 14, color = '#ffd23f', speed = 420, size = 5, life = 0.45, gravity = 900, up = -120 } = {}) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.3 + Math.random() * 0.7);
      this.list.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s + up,
        life: life * (0.6 + Math.random() * 0.7),
        maxLife: life,
        size: size * (0.6 + Math.random() * 0.8),
        color, gravity,
      });
    }
  }

  spark(x, y, color) {
    // Star-shaped hit spark: a few long streaks plus a bright core.
    this.burst(x, y, { count: 10, color, speed: 520, size: 4, life: 0.3, gravity: 300 });
    this.burst(x, y, { count: 6, color: '#ffffff', speed: 240, size: 6, life: 0.18, gravity: 0 });
  }

  dust(x, y, n = 6) {
    this.burst(x, y, { count: n, color: '#c9a37e', speed: 90, size: 7, life: 0.6, gravity: -60, up: -30 });
  }

  embers(x, y, color, n = 3) {
    this.burst(x, y, { count: n, color, speed: 60, size: 3.5, life: 1.1, gravity: -260, up: -80 });
  }

  damageNumber(x, y, text, color = '#ffffff') {
    this.floaters.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.gravity * dt;
      p.vx *= 0.98;
    }
    this.list = this.list.filter((p) => p.life > 0);
    for (const f of this.floaters) {
      f.life -= dt;
      f.y -= 55 * dt;
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }

  draw(ctx) {
    for (const p of this.list) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px "Arial Black", Arial, sans-serif';
    for (const f of this.floaters) {
      const a = Math.max(0, f.life / f.maxLife);
      ctx.globalAlpha = a;
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#1a0a00';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }
}
