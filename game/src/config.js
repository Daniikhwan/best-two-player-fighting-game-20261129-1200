// Ember Clash — tuning constants. One place for every number that shapes
// how the fight feels: speeds, damage, frame windows, meter costs.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const GROUND_Y = 620;
export const STAGE_LEFT = 60;
export const STAGE_RIGHT = VIEW_W - 60;

export const GRAVITY = 2400;
export const WALK_SPEED = 280;
export const JUMP_VELOCITY = -820;
export const MAX_HEALTH = 100;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

// Fixed timestep: the whole simulation advances in 1/60 s steps so a
// replayed input sequence always produces the same fight.
export const STEP = 1 / 60;

export const METER_MAX = 100;
export const METER_ON_HIT_DEALT = 7;
export const METER_ON_HIT_TAKEN = 4;
export const METER_PASSIVE_PER_SEC = 2.5;

// Move table. Frames are 1/60 s. `reach` is the attack box length in px
// measured from the fighter's front edge; `damage` is health lost on hit.
export const MOVES = {
  jab: {
    startup: 5, active: 4, recovery: 9,
    reach: 92, height: 26, damage: 5,
    hitstun: 13, blockstun: 8, hitstop: 4, pushback: 90, chip: 0,
    meterCost: 0, lunge: 0,
  },
  kick: {
    startup: 11, active: 5, recovery: 17,
    reach: 132, height: 30, damage: 9,
    hitstun: 18, blockstun: 11, hitstop: 6, pushback: 170, chip: 1,
    meterCost: 0, lunge: 0,
  },
  // Special 1 — projectile. Down + light.
  fireball: {
    startup: 14, active: 3, recovery: 22,
    reach: 70, height: 30, damage: 8,
    hitstun: 16, blockstun: 10, hitstop: 5, pushback: 130, chip: 2,
    meterCost: 30, lunge: 0, projectileSpeed: 540,
  },
  // Special 2 — rising uppercut, launches. Up + light.
  uppercut: {
    startup: 8, active: 7, recovery: 21,
    reach: 84, height: 120, damage: 12,
    hitstun: 22, blockstun: 12, hitstop: 7, pushback: 120, chip: 2,
    meterCost: 25, lunge: 0, launch: -640,
  },
  // Special 3 — lunging dash strike. Forward + heavy.
  dash: {
    startup: 10, active: 8, recovery: 18,
    reach: 96, height: 30, damage: 10,
    hitstun: 20, blockstun: 12, hitstop: 6, pushback: 200, chip: 2,
    meterCost: 20, lunge: 560,
  },
};

// Fighter look: two silhouettes that read at a glance — Ember is broad and
// warm, Frost is slim and cold. Nothing here copies an existing character.
export const FIGHTERS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'The Living Furnace',
    primary: '#ff5a1f',
    secondary: '#ffb347',
    dark: '#7a1e05',
    glow: '#ff8c42',
    skin: '#f2b183',
    width: 78,
    height: 178,
    accent: 'flame',
  },
  frost: {
    id: 'frost',
    name: 'FROST',
    title: 'The Winter Oath',
    primary: '#2fd4ff',
    secondary: '#b8f1ff',
    dark: '#0a3d5c',
    glow: '#7fe7ff',
    skin: '#cfe8f5',
    width: 66,
    height: 186,
    accent: 'ice',
  },
};
