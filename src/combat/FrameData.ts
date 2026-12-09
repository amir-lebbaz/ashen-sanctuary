export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.05;

export const ARENA_RADIUS_X = 270;
export const ARENA_RADIUS_Y = 190;

export const KNIGHT_STATS = {
  maxHp: 120,
  maxStamina: 100,
  moveSpeed: 132,
  flaskWalkSpeed: 64,
  hurtboxRadius: 13,
  staminaRegenPerSec: 36,
  staminaRegenDelay: 0.55,
  exhaustDelay: 1.05,
  maxFlasks: 3,
  flaskHealRatio: 0.45
} as const;

export const KNIGHT_FRAMES = {
  slash1: {
    startup: 0.09,
    active: 0.11,
    recovery: 0.16,
    stamina: 16,
    hitStop: 0.06,
    damage: 18,
    poiseDamage: 18,
    reach: 52,
    cosHalfAngle: 0.3,
    stepSpeed: 155
  },
  slash2: {
    startup: 0.11,
    active: 0.13,
    recovery: 0.21,
    stamina: 20,
    hitStop: 0.06,
    damage: 24,
    poiseDamage: 24,
    reach: 58,
    cosHalfAngle: 0.15,
    stepSpeed: 175
  },
  roll: {
    iFrames: 0.28,
    recovery: 0.17,
    stamina: 22,
    speed: 255
  },
  parry: {
    startup: 0.035,
    active: 0.16,
    recovery: 0.24,
    stamina: 12,
    hitStop: 0.12
  },
  riposte: {
    startup: 0.08,
    active: 0.14,
    recovery: 0.26,
    hitStop: 0.12,
    damage: 58
  },
  flask: {
    windup: 0.25,
    channel: 0.65,
    recovery: 0.20
  },
  hitStun: 0.26
} as const;

export const BOSS_STATS = {
  maxHp: 560,
  maxPosture: 100,
  scale: 2.35,
  walkSpeedP1: 68,
  walkSpeedP2: 86,
  hurtboxRadius: 28,
  staggerDuration: 2.2,
  phase2Threshold: 0.5,
  phase2RoarDuration: 1.2,
  phase2TempoMult: 1.18
} as const;

export const BOSS_ATTACKS = {
  cleave1: {
    startup: 0.42,
    active: 0.14,
    recovery: 0.24,
    damage: 22,
    reach: 82,
    cosHalfAngle: 0.05,
    parryable: false
  },
  cleave2: {
    startup: 0.36,
    active: 0.14,
    recovery: 0.24,
    damage: 24,
    reach: 84,
    cosHalfAngle: 0.0,
    parryable: false
  },
  cleave3Delayed: {
    startup: 0.76,
    glintLead: 0.38,
    active: 0.16,
    recovery: 0.52,
    damage: 34,
    reach: 92,
    cosHalfAngle: 0.15,
    parryable: true
  },
  abyssalLunge: {
    startup: 0.56,
    glintLead: 0.38,
    active: 0.16,
    recovery: 0.48,
    damage: 30,
    reach: 96,
    cosHalfAngle: 0.35,
    lungeSpeed: 290,
    parryable: true
  },
  sigilCast: {
    castTime: 0.62,
    runeFuse: 0.75,
    recovery: 0.44,
    damage: 28,
    radius: 42
  },
  blinkStrike: {
    tetherTime: 0.52,
    startup: 0.24,
    active: 0.15,
    recovery: 0.45,
    damage: 32,
    reach: 86,
    cosHalfAngle: 0.1,
    parryable: true
  }
} as const;
