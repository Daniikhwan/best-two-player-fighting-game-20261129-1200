// One fighter: physics, a state machine, and the move table.
// A fighter is always one state: idle, walk, jump, crouch, block, an attack
// (jab / kick / fireball / uppercut / dash), hit, blockstun, ko, win.
// Attacks are frame windows from config: startup -> active -> recovery.
// During `active`, the attack box is live exactly once per swing.

import { GRAVITY, GROUND_Y, MOVES, STAGE_LEFT, STAGE_RIGHT, WALK_SPEED } from './config.js';

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.id = def.id;
    this.name = def.name;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // +1 faces right (P1), -1 faces left (P2)
    this.w = def.width;
    this.h = def.height;
    this.health = 100;
    this.meter = 0;
    this.state = 'idle';
    this.stateTime = 0; // seconds in this state
    this.move = null; // active move key
    this.moveTime = 0; // seconds into the move
    this.hasHit = false;
    this.roundsWon = 0;
    this.animTime = Math.random() * 10;
    this.lungeVx = 0;
    this.launched = false;
  }

  get onGround() {
    return this.y >= GROUND_Y;
  }

  get busy() {
    return ['jab', 'kick', 'fireball', 'uppercut', 'dash', 'hit', 'blockstun', 'ko', 'win'].includes(this.state);
  }

  get blocking() {
    return this.state === 'block';
  }

  hurtBox() {
    const crouch = this.state === 'crouch' || this.state === 'block';
    const h = crouch ? this.h * 0.72 : this.h;
    const ko = this.state === 'ko';
    return {
      x: this.x - this.w / 2,
      y: this.y - (ko ? this.h * 0.35 : h),
      w: this.w,
      h: ko ? this.h * 0.35 : h,
    };
  }

  attackBox() {
    if (!this.move || !this.isActive()) return null;
    const m = MOVES[this.move];
    const reach = m.reach;
    const front = this.x + (this.facing * this.w) / 2;
    const boxH = this.move === 'uppercut' ? m.height : 30;
    return {
      x: this.facing > 0 ? front : front - reach,
      y: this.y - (this.move === 'uppercut' ? m.height + 40 : 108),
      w: reach,
      h: boxH,
    };
  }

  isActive() {
    if (!this.move) return false;
    const m = MOVES[this.move];
    const f = this.moveTime * 60;
    return f >= m.startup && f < m.startup + m.active;
  }

  moveFrames() {
    if (!this.move) return 0;
    const m = MOVES[this.move];
    return m.startup + m.active + m.recovery;
  }

  setState(state) {
    this.state = state;
    this.stateTime = 0;
  }

  startMove(key) {
    const m = MOVES[key];
    if (this.meter < m.meterCost) return false;
    this.meter -= m.meterCost;
    // A move is grounded: cancel a just-started jump so Up+Light reads as
    // an uppercut, not a jump that happens to punch. Stop walk momentum too.
    this.vx = 0;
    this.vy = 0;
    this.y = GROUND_Y;
    this.launched = false;
    this.move = key;
    this.moveTime = 0;
    this.hasHit = false;
    this.projectileSpawned = false;
    this.lungeVx = key === 'dash' ? this.facing * m.lunge : 0;
    this.setState(key);
    return true;
  }

  // True while the fighter may start a ground move: on the ground, or in
  // the first moments of a jump (jump-cancel into an uppercut).
  get canAttack() {
    return this.onGround || (this.state === 'jump' && this.stateTime < 0.12);
  }

  takeHit(moveKey, attacker) {
    const m = MOVES[moveKey];
    const blocked = this.blocking && this.onGround;
    if (blocked) {
      this.health = Math.max(0, this.health - m.chip);
      this.setState('blockstun');
      this.stateTime = 0;
      this.hitstunLeft = m.blockstun / 60;
      this.vx = attacker.facing * m.pushback * 0.4;
      this.meter = Math.min(100, this.meter + 4);
      return { blocked: true, damage: m.chip };
    }
    this.health = Math.max(0, this.health - m.damage);
    this.setState('hit');
    this.stateTime = 0;
    this.hitstunLeft = m.hitstun / 60;
    this.vx = attacker.facing * m.pushback;
    if (m.launch) {
      this.vy = m.launch;
      this.launched = true;
    }
    this.meter = Math.min(100, this.meter + 4);
    return { blocked: false, damage: m.damage };
  }

  update(dt, input) {
    this.animTime += dt;
    this.stateTime += dt;
    if (this.move) this.moveTime += dt;

    // Hitstop is handled by the game freezing both fighters; here we just
    // advance timers. Attack windows finish on their own frame count.
    if (this.state === 'hit' || this.state === 'blockstun') {
      this.hitstunLeft -= dt;
      if (this.hitstunLeft <= 0 && this.health > 0) {
        this.setState('idle');
        this.vx = 0;
      }
    } else if (this.move) {
      const total = this.moveFrames() / 60;
      if (this.move === 'dash') {
        // Lunge only while the strike is live; stop dead in recovery so
        // the fighter does not slide across the stage after the hit.
        this.vx = this.isActive() ? this.lungeVx : 0;
      }
      if (this.moveTime >= total) {
        this.move = null;
        this.lungeVx = 0;
        this.setState('idle');
        this.vx = 0;
      }
    } else if (this.state === 'ko' || this.state === 'win') {
      this.vx = 0;
    } else if (input) {
      // Free movement. Air control only steers; the state stays 'jump'.
      if (!this.onGround) {
        if (input.left) this.vx = -WALK_SPEED * 0.7;
        else if (input.right) this.vx = WALK_SPEED * 0.7;
      } else if (input.back) {
        this.setState('block');
        this.vx = 0;
      } else if (input.down) {
        this.setState('crouch');
        this.vx = 0;
      } else if (input.left || input.right) {
        this.setState('walk');
        const dir = input.left ? -1 : 1;
        this.vx = dir * WALK_SPEED;
        // Don't jump on a frame where an attack button went down: the
        // attack pick below decides (Up+Light is an uppercut, not a jump).
        if (input.up && !input.light && !input.heavy) {
          this.vy = -820;
          this.setState('jump');
        }
      } else if (input.up && !input.light && !input.heavy) {
        this.vy = -820;
        this.setState('jump');
      } else {
        this.setState('idle');
        this.vx = 0;
      }
    }

    // Attacks: pick a move from the input, only from a neutral state.
    if (input && !this.busy && this.canAttack) {
      let want = null;
      if (input.light && input.down) want = 'fireball';
      else if (input.light && input.up) want = 'uppercut';
      else if (input.heavy && input.forward) want = 'dash';
      else if (input.light) want = 'jab';
      else if (input.heavy) want = 'kick';
      if (want) this.startMove(want);
    }

    // Physics. Grounded means standing on the floor and not moving up;
    // anything else is airborne and falls until the floor catches it.
    this.x += this.vx * dt;
    if (this.y >= GROUND_Y && this.vy >= 0) {
      this.y = GROUND_Y;
      this.vy = 0;
      this.launched = false;
    } else {
      this.vy += GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.launched = false;
        if (this.state === 'jump') this.setState('idle');
      }
    }
    this.x = Math.max(STAGE_LEFT + this.w / 2, Math.min(STAGE_RIGHT - this.w / 2, this.x));
    // Friction for knockback slides.
    if (this.state === 'hit' || this.state === 'blockstun') {
      this.vx *= Math.pow(0.02, dt);
    }
  }

  reset(x, facing) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.health = 100;
    this.meter = 0;
    this.move = null;
    this.hasHit = false;
    this.launched = false;
    this.setState('idle');
  }

  winRound() {
    this.roundsWon += 1;
  }
}
