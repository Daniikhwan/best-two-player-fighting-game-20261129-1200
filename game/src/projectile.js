// Projectiles: fireballs and ice shards. They fly straight, carry their
// owner's damage, and die on a hit, a block, or leaving the stage.

export class Projectile {
  constructor({ x, y, dir, owner, kind, damage, speed, color, glow }) {
    this.x = x;
    this.y = y;
    this.dir = dir; // +1 right, -1 left
    this.owner = owner; // 'ember' | 'frost'
    this.kind = kind; // 'fireball' | 'shard'
    this.damage = damage;
    this.speed = speed;
    this.color = color;
    this.glow = glow;
    this.radius = kind === 'fireball' ? 26 : 20;
    this.w = 46;
    this.h = 40;
    this.dead = false;
    this.trail = [];
    this.age = 0;
  }

  update(dt) {
    this.age += dt;
    this.x += this.dir * this.speed * dt;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 8) this.trail.shift();
  }

  // Hurt box for collision with the opposing fighter.
  box() {
    return { x: this.x - this.w / 2, y: this.y - this.h / 2, w: this.w, h: this.h };
  }

  offStage() {
    return this.x < -80 || this.x > 1360;
  }

  draw(ctx) {
    // Trail, fading back.
    for (let i = 0; i < this.trail.length; i++) {
      const t = this.trail[i];
      ctx.globalAlpha = (i / this.trail.length) * 0.45;
      ctx.fillStyle = this.color;
      const r = this.radius * (0.4 + 0.6 * (i / this.trail.length));
      ctx.beginPath();
      ctx.arc(t.x, t.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Core.
    const flicker = 1 + Math.sin(this.age * 30) * 0.12;
    ctx.save();
    ctx.shadowColor = this.glow;
    ctx.shadowBlur = 22;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (this.kind === 'shard') {
      // Ice shard: a pointed crystal inside the glow.
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.dir > 0 ? 0 : Math.PI);
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-8, -11);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-8, 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}
