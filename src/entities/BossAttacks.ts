import { BOSS_ATTACKS } from '../combat/FrameData';
import type { SoundEngine } from '../audio/SoundEngine';
import type { WorldPools } from '../engine/ObjectPool';
import type { AshenBringer } from './AshenBringer';
import { faceTarget } from './EntityUtils';

function syncAttackPose(boss: AshenBringer, t: number, startup: number, active: number, recovery: number, px: number, py: number): void {
  if (t < startup) {
    const p = t / startup;
    if (p < 0.35) {
      boss.attackFrame = Math.min(3, Math.floor((p / 0.35) * 4));
      boss.tremorX = 0;
      faceTarget(boss, px, py);
    } else {
      boss.attackFrame = 4; // Peak raised-cleaver anticipation hold
      boss.tremorX = Math.sin(t * 68) * 1.5;
    }
  } else if (t < startup + active) {
    const p = (t - startup) / active;
    boss.attackFrame = 5 + Math.min(2, Math.floor(p * 3));
    boss.tremorX = 0;
  } else {
    const p = Math.min(0.999, (t - startup - active) / Math.max(0.01, recovery));
    boss.attackFrame = 8 + Math.min(1, Math.floor(p * 2));
    boss.tremorX = 0;
  }
}

export function stepBossCleave(
  boss: AshenBringer,
  tempo: number,
  px: number,
  py: number,
  pools: WorldPools,
  sound: SoundEngine
): void {
  const cfg =
    boss.state === 'cleave3'
      ? BOSS_ATTACKS.cleave3Delayed
      : boss.state === 'cleave2'
        ? BOSS_ATTACKS.cleave2
        : BOSS_ATTACKS.cleave1;
  const startup = cfg.startup / tempo;
  const active = cfg.active / tempo;
  const recovery = cfg.recovery / tempo;
  const isCleave3 = boss.state === 'cleave3';

  syncAttackPose(boss, boss.stateTimer, startup, active, recovery, px, py);

  if (isCleave3) {
    const glintStart = Math.max(0.05, startup - BOSS_ATTACKS.cleave3Delayed.glintLead);
    boss.glintActive = boss.stateTimer >= glintStart && boss.stateTimer < startup + active;
    if (boss.glintActive && !boss.glintPlayed) {
      boss.glintPlayed = true;
      sound.playGlintChime();
    }
    boss.dangerProgress = boss.stateTimer < startup ? Math.min(1, boss.stateTimer / startup) : 0;
  }

  if (boss.stateTimer < startup) {
    boss.vx = boss.aimX * 18;
    boss.vy = boss.aimY * 14;
    boss.attack.active = false;
  } else if (boss.stateTimer < startup + active) {
    boss.vx = boss.aimX * 72;
    boss.vy = boss.aimY * 52;
    if (!boss.attackSpawned) {
      boss.attackSpawned = true;
      const dmg = Math.round(cfg.damage * (boss.phase === 2 ? 1.15 : 1));
      boss.activateSector(cfg.reach, cfg.cosHalfAngle, dmg, cfg.parryable);
      sound.playSlash(2);
      pools.spawnSlashArc(
        boss.x + boss.aimX * 26,
        boss.y - 26,
        Math.atan2(boss.aimY, boss.aimX),
        2.3,
        cfg.reach * 0.85,
        isCleave3 ? '#ff2a4b' : '#c94a4a',
        boss.facing
      );
      if (isCleave3) {
        boss.cleave3Slammed = true;
        sound.playStoneSlam();
        pools.spawnHazard('crack', boss.x + boss.aimX * 48, boss.y + boss.aimY * 32, 0, 0, 26, 3.0, 0);
      }
      if (boss.phase === 2) {
        pools.spawnHazard('ashline', boss.x, boss.y, boss.x + boss.aimX * 92, boss.y + boss.aimY * 62, 18, 0.55, 18);
      }
    }
  } else {
    boss.attack.active = false;
    boss.glintActive = false;
    boss.dangerProgress = 0;
    boss.vx = 0;
    boss.vy = 0;
    if (boss.stateTimer >= startup + active + recovery) {
      if (boss.state === 'cleave1') {
        boss.enterState('cleave2');
        faceTarget(boss, px, py);
      } else if (boss.state === 'cleave2') {
        boss.enterState('cleave3');
        boss.glintPlayed = false;
        faceTarget(boss, px, py);
      } else {
        boss.enterState('idle');
        boss.aiCooldown = boss.phase === 2 ? 0.45 : 0.65;
      }
    }
  }
}

export function stepBossLunge(boss: AshenBringer, tempo: number, px: number, py: number, sound: SoundEngine): void {
  const cfg = BOSS_ATTACKS.abyssalLunge;
  const startup = cfg.startup / tempo;
  const active = cfg.active / tempo;
  const recovery = cfg.recovery / tempo;
  const glintStart = Math.max(0.05, startup - cfg.glintLead);

  syncAttackPose(boss, boss.stateTimer, startup, active, recovery, px, py);

  boss.glintActive = boss.stateTimer >= glintStart && boss.stateTimer < startup + active;
  if (boss.glintActive && !boss.glintPlayed) {
    boss.glintPlayed = true;
    sound.playGlintChime();
  }

  if (boss.stateTimer < startup) {
    boss.vx = -boss.aimX * 18;
    boss.vy = -boss.aimY * 12;
    boss.attack.active = false;
  } else if (boss.stateTimer < startup + active) {
    boss.vx = boss.aimX * cfg.lungeSpeed;
    boss.vy = boss.aimY * cfg.lungeSpeed * 0.78;
    if (!boss.attackSpawned) {
      boss.attackSpawned = true;
      boss.activateSector(cfg.reach, cfg.cosHalfAngle, cfg.damage, true);
      sound.playSlash(2);
    }
  } else {
    boss.attack.active = false;
    boss.glintActive = false;
    boss.vx *= 0.8;
    boss.vy *= 0.8;
    if (boss.stateTimer >= startup + active + recovery) {
      boss.enterState('idle');
      boss.aiCooldown = 0.65;
    }
  }
}

export function stepBossCast(boss: AshenBringer, px: number, py: number, pools: WorldPools): void {
  const cfg = BOSS_ATTACKS.sigilCast;
  boss.vx = 0;
  boss.vy = 0;
  boss.attack.active = false;

  if (boss.stateTimer >= cfg.castTime * 0.45 && !boss.sigilSpawned) {
    boss.sigilSpawned = true;
    pools.spawnHazard('sigil', px, py, 0, 0, cfg.radius, cfg.runeFuse, cfg.damage);
    if (boss.phase === 2) {
      pools.spawnHazard(
        'sigil',
        px + (Math.random() - 0.5) * 90,
        py + (Math.random() - 0.5) * 60,
        0,
        0,
        cfg.radius * 0.85,
        cfg.runeFuse + 0.15,
        cfg.damage
      );
    }
  }
  if (boss.stateTimer >= cfg.castTime + cfg.recovery) {
    boss.enterState('idle');
    boss.aiCooldown = 0.75;
  }
}

export function stepBossBlink(boss: AshenBringer, px: number, py: number, pools: WorldPools, sound: SoundEngine): void {
  const cfg = BOSS_ATTACKS.blinkStrike;
  if (!boss.blinkTeleported) {
    if (!boss.sigilSpawned) {
      boss.sigilSpawned = true;
      boss.blinkVanished = true;
      const tx = px + (px > boss.x ? 48 : -48);
      pools.spawnHazard('tether', boss.x, boss.y, tx, py, 20, cfg.tetherTime, 0);
    }
    boss.vx = 0;
    boss.vy = 0;
    if (boss.stateTimer >= cfg.tetherTime) {
      boss.blinkTeleported = true;
      boss.blinkAppeared = true;
      boss.x = px + (px > boss.x ? 48 : -48);
      boss.y = py;
      faceTarget(boss, px, py);
      boss.glintActive = true;
      sound.playGlintChime();
    }
    return;
  }

  const t = boss.stateTimer - cfg.tetherTime;
  syncAttackPose(boss, t, cfg.startup, cfg.active, cfg.recovery, px, py);
  boss.glintActive = t < cfg.startup + cfg.active;
  if (t >= cfg.startup && t < cfg.startup + cfg.active) {
    if (!boss.attackSpawned) {
      boss.attackSpawned = true;
      boss.activateSector(cfg.reach, cfg.cosHalfAngle, cfg.damage, true);
      sound.playSlash(2);
    }
  } else if (t >= cfg.startup + cfg.active) {
    boss.attack.active = false;
    boss.glintActive = false;
    if (t >= cfg.startup + cfg.active + cfg.recovery) {
      boss.enterState('idle');
      boss.aiCooldown = 0.55;
    }
  }
}
