// The match: two fighters, projectiles, particles, a timer, and rounds.
// Phases: 'title' -> 'intro' -> 'fight' -> 'roundEnd' -> ('intro' | 'matchEnd').
// The simulation runs on a fixed 1/60 s step; hitstop freezes it briefly
// after a clean hit so impacts read.

import {
  GROUND_Y, MAX_HEALTH, METER_MAX, METER_ON_HIT_DEALT, METER_ON_HIT_TAKEN,
  METER_PASSIVE_PER_SEC, MOVES, ROUND_TIME, ROUNDS_TO_WIN, STEP, VIEW_W,
} from './config.js';
import { Fighter } from './fighter.js';
import { Projectile } from './projectile.js';
import { Particles } from './particles.js';

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.p1 = null;
    this.p2 = null;
    this.particles = new Particles();
    this.projectiles = [];
    this.phase = 'title';
    this.phaseTime = 0;
    this.round = 1;
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.hitstop = 0;
    this.shake = 0;
    this.winner = null;
    this.matchWinner = null;
    this.banner = '';
    this.bannerSub = '';
    this.time = 0;
    this.demo = false; // attract mode on the title screen
    this.frozen = false; // shots mode: hold a composed frame still
  }

  startMatch(p1def, p2def) {
    this.p1 = new Fighter(p1def, 420, 1);
    this.p2 = new Fighter(p2def, 860, -1);
    this.round = 1;
    this.winner = null;
    this.matchWinner = null;
    this.projectiles = [];
    this.beginRound();
  }

  beginRound() {
    const cx = VIEW_W / 2;
    this.p1.reset(cx - 220, 1);
    this.p2.reset(cx + 220, -1);
    this.projectiles = [];
    this.timer = ROUND_TIME;
    this.timerAcc = 0;
    this.phase = 'intro';
    this.phaseTime = 0;
    this.banner = `ROUND ${this.round}`;
    this.bannerSub = this.round === 1 ? 'First to 2 round wins' : '';
    this.sound.round();
  }

  startFight() {
    this.phase = 'fight';
    this.phaseTime = 0;
    this.banner = 'FIGHT!';
    this.bannerSub = '';
    this.sound.bell();
  }

  endRound(winner, reason) {
    this.phase = 'roundEnd';
    this.phaseTime = 0;
    this.winner = winner;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    loser.setState('ko');
    loser.move = null;
    winner.setState('win');
    winner.move = null;
    winner.winRound();
    this.banner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
    this.bannerSub = `${winner.name} takes round ${this.round}`;
    this.shake = 10;
    this.sound.ko();
    if (winner.roundsWon >= ROUNDS_TO_WIN) {
      this.matchWinner = winner;
    }
  }

  endMatch() {
    this.phase = 'matchEnd';
    this.phaseTime = 0;
    this.banner = `${this.matchWinner.name} WINS!`;
    this.bannerSub = 'Press R to rematch — Enter for a new match';
  }

  update(dt, in1, in2) {
    this.time += dt;
    this.phaseTime += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);

    // Title screen: idle fighters spar in the background (attract mode).
    if (this.phase === 'title') {
      if (!this.p1) return;
      this.idleFight(dt);
      this.particles.update(dt);
      return;
    }

    if (this.phase === 'intro') {
      this.p1.update(dt, null);
      this.p2.update(dt, null);
      if (this.phaseTime > 1.4) this.startFight();
      this.particles.update(dt);
      return;
    }

    if (this.phase === 'roundEnd') {
      this.p1.update(dt, null);
      this.p2.update(dt, null);
      this.particles.update(dt);
      this.updateProjectiles(dt);
      if (this.phaseTime > 2.4) {
        if (this.matchWinner) this.endMatch();
        else {
          this.round += 1;
          this.beginRound();
        }
      }
      return;
    }

    if (this.phase === 'matchEnd') {
      this.p1.update(dt, null);
      this.p2.update(dt, null);
      this.particles.update(dt);
      return;
    }

    // Fight phase.
    if (this.hitstop > 0) {
      this.hitstop -= dt;
      return; // frozen frame: nothing moves, impact reads
    }

    // Timer counts whole seconds.
    this.timerAcc += dt;
    if (this.timerAcc >= 1) {
      this.timerAcc -= 1;
      this.timer -= 1;
      if (this.timer <= 0) {
        this.timer = 0;
        const winner = this.p1.health === this.p2.health
          ? (this.p1.health >= this.p2.health ? this.p1 : this.p2)
          : (this.p1.health > this.p2.health ? this.p1 : this.p2);
        this.endRound(winner, 'time');
        return;
      }
    }

    // Passive meter gain.
    for (const f of [this.p1, this.p2]) {
      f.meter = Math.min(METER_MAX, f.meter + METER_PASSIVE_PER_SEC * dt);
    }

    this.p1.update(dt, in1);
    this.p2.update(dt, in2);
    [this.prevMove1, this.prevMove2] = this.moveSounds(this.prevMove1, this.prevMove2);
    this.maybeSpawnProjectiles();
    this.separateBodies();
    this.resolveMelee(this.p1, this.p2);
    this.resolveMelee(this.p2, this.p1);
    this.updateProjectiles(dt);
    this.resolveProjectiles();
    this.particles.update(dt);

    // Ambient embers / snow drifting off the fighters.
    if (Math.random() < dt * 6) {
      const f = Math.random() < 0.5 ? this.p1 : this.p2;
      this.particles.embers(f.x, f.y - f.h * 0.6, f.def.glow, 1);
    }

    if (this.p1.health <= 0) this.endRound(this.p2, 'ko');
    else if (this.p2.health <= 0) this.endRound(this.p1, 'ko');
  }

  idleFight(dt) {
    // Attract mode: the two fighters drift and throw the occasional jab so
    // the title screen is alive. No health changes, no rounds.
    const step = (f, other, input) => {
      f.update(dt, input);
      if (f.state === 'idle' && Math.random() < dt * 0.25) {
        f.startMove(Math.random() < 0.5 ? 'jab' : 'kick');
      }
    };
    step(this.p1, this.p2, {
      left: this.p1.x > 420, right: this.p1.x < 340, up: false, down: false,
      forward: false, back: false, light: false, heavy: false,
    });
    step(this.p2, this.p1, {
      left: this.p2.x > 940, right: this.p2.x < 860, up: false, down: false,
      forward: false, back: false, light: false, heavy: false,
    });
    this.separateBodies();
  }

  separateBodies() {
    // Fighters cannot pass through each other.
    const a = this.p1;
    const b = this.p2;
    const minDist = (a.w + b.w) / 2 - 6;
    const overlap = minDist - Math.abs(a.x - b.x);
    if (overlap > 0 && a.y > GROUND_Y - 120 && b.y > GROUND_Y - 120) {
      const push = overlap / 2;
      const dir = a.x < b.x ? -1 : 1;
      a.x += dir * push;
      b.x -= dir * push;
    }
  }

  resolveMelee(attacker, defender) {
    const box = attacker.attackBox();
    if (!box || attacker.hasHit) return;
    if (defender.state === 'ko') return;
    const hb = defender.hurtBox();
    if (box.x < hb.x + hb.w && box.x + box.w > hb.x && box.y < hb.y + hb.h && box.y + box.h > hb.y) {
      attacker.hasHit = true;
      this.applyHit(attacker, defender, attacker.move, box);
    }
  }

  applyHit(attacker, defender, moveKey, box) {
    const m = MOVES[moveKey];
    const result = defender.takeHit(moveKey, attacker);
    attacker.meter = Math.min(METER_MAX, attacker.meter + METER_ON_HIT_DEALT);
    defender.meter = Math.min(METER_MAX, defender.meter + METER_ON_HIT_TAKEN);
    const hx = defender.x - defender.facing * defender.w * 0.3;
    const hy = defender.y - defender.h * 0.62;
    if (result.blocked) {
      this.particles.burst(hx, hy, { count: 8, color: '#9fd8ff', speed: 260, size: 4, life: 0.25, gravity: 200 });
      this.sound.block();
    } else {
      this.hitstop = m.hitstop / 60;
      this.shake = Math.max(this.shake, m.damage >= 10 ? 7 : 4);
      this.particles.spark(hx, hy, attacker.def.glow);
      this.particles.damageNumber(hx, hy - 30, `${result.damage}`, attacker.def.secondary);
      if (m.damage >= 10) this.sound.kick();
      else this.sound.punch();
    }
  }

  // A fireball leaves the hands on its startup frame whether or not the
  // point-blank swing connected.
  maybeSpawnProjectiles() {
    for (const f of [this.p1, this.p2]) {
      if (f.move === 'fireball' && !f.projectileSpawned && f.moveTime * 60 >= MOVES.fireball.startup) {
        f.projectileSpawned = true;
        this.spawnProjectile(f);
      }
    }
  }

  // Play a whoosh on the frame a move starts.
  moveSounds(prev1, prev2) {
    const check = (f, prev) => {
      if (f.move && f.move !== prev) {
        if (f.move === 'jab' || f.move === 'kick') this.sound.whiff();
        else if (f.move === 'uppercut') this.sound.uppercut();
        else if (f.move === 'dash') this.sound.dash();
      }
      return f.move;
    };
    return [check(this.p1, prev1), check(this.p2, prev2)];
  }

  spawnProjectile(attacker) {
    const m = MOVES.fireball;
    const def = attacker.def;
    const px = attacker.x + attacker.facing * (attacker.w / 2 + 30);
    this.projectiles.push(new Projectile({
      x: px,
      y: attacker.y - 118,
      dir: attacker.facing,
      owner: attacker.id,
      kind: def.accent === 'flame' ? 'fireball' : 'shard',
      damage: m.damage,
      speed: m.projectileSpeed,
      color: def.primary,
      glow: def.glow,
    }));
    this.sound.fireball();
  }

  updateProjectiles(dt) {
    for (const p of this.projectiles) p.update(dt);
    this.projectiles = this.projectiles.filter((p) => !p.dead && !p.offStage());
  }

  resolveProjectiles() {
    for (const p of this.projectiles) {
      const defender = p.owner === this.p1.id ? this.p2 : this.p1;
      if (defender.state === 'ko') continue;
      const hb = defender.hurtBox();
      const b = p.box();
      if (b.x < hb.x + hb.w && b.x + b.w > hb.x && b.y < hb.y + hb.h && b.y + b.h > hb.y) {
        p.dead = true;
        const result = defender.takeHit('fireball', p.owner === this.p1.id ? this.p1 : this.p2);
        const hx = defender.x - defender.facing * defender.w * 0.3;
        const hy = defender.y - defender.h * 0.62;
        if (result.blocked) {
          this.particles.burst(hx, hy, { count: 8, color: '#9fd8ff', speed: 260, size: 4, life: 0.25, gravity: 200 });
          this.sound.block();
        } else {
          this.hitstop = MOVES.fireball.hitstop / 60;
          this.shake = Math.max(this.shake, 5);
          this.particles.spark(hx, hy, p.glow);
          this.particles.damageNumber(hx, hy - 30, `${result.damage}`, p.color);
          this.sound.punch();
        }
      }
    }
  }
}
