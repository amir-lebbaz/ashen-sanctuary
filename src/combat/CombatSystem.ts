import { BOSS_STATS, KNIGHT_FRAMES, KNIGHT_STATS } from './FrameData';
import type { SoundEngine } from '../audio/SoundEngine';
import type { WorldPools } from '../engine/ObjectPool';
import type { AttackSector, DuelStats } from '../engine/Types';
import type { AshenBringer } from '../entities/AshenBringer';
import type { Knight } from '../entities/Knight';

import type { BattleScars } from '../render/BattleScars';
import type { SpellVFX } from '../render/SpellVFX';

export interface CombatEvents {
  hitStop: number;
  shakeMag: number;
  shakeX: number;
  shakeY: number;
  punch: number;
  vibrate: number | number[] | null;
  duckAudio: boolean;
}

export class CombatSystem {
  private lastBossHitId = -1;

  reset(): void {
    this.lastBossHitId = -1;
  }

  resolve(
    dt: number,
    knight: Knight,
    boss: AshenBringer,
    pools: WorldPools,
    spellVfx: SpellVFX,
    scars: BattleScars,
    sound: SoundEngine,
    stats: DuelStats,
    events: CombatEvents
  ): void {
    if (boss.phase2JustTriggered) {
      boss.phase2JustTriggered = false;
      spellVfx.spawnBurst('explosion', boss.x, boss.y, 1.9, 0.7);
      spellVfx.spawnDebris(boss.x, boss.y, 18);
      spellVfx.triggerScreenFlash('#ff3b2e', 0.34);
      scars.stampScorch(boss.x, boss.y, 68, true);
      scars.stampFissure(boss.x, boss.y, 1, 0.3, 62);
      scars.stampFissure(boss.x, boss.y, -1, -0.4, 54);
      events.shakeMag = 11;
      events.punch = 0.05;
    }

    if (boss.cleave3Slammed) {
      boss.cleave3Slammed = false;
      const sx = boss.x + boss.aimX * 48;
      const sy = boss.y + boss.aimY * 32;
      scars.stampFissure(sx, sy, boss.aimX, boss.aimY, 44);
      scars.stampScorch(sx, sy, 28, boss.phase === 2);
      spellVfx.spawnDebris(sx, sy, 12);
      events.shakeMag = Math.max(events.shakeMag, 6.5);
    }

    if (boss.blinkVanished) {
      boss.blinkVanished = false;
      spellVfx.spawnBurst('darkBurst', boss.x, boss.y - 12, 1.8, 0.4);
    }
    if (boss.blinkAppeared) {
      boss.blinkAppeared = false;
      spellVfx.spawnBurst('darkBurst', boss.x, boss.y - 12, 2.0, 0.42);
      pools.spawnRing(boss.x, boss.y, 65, 0.35, '#a855f7', 2.5);
    }

    // 1. Knight attack vs Boss
    if (knight.attack.active && this.sectorHitsCircle(knight.attack, boss.x, boss.y, BOSS_STATS.hurtboxRadius)) {
      const isRiposte = knight.state === 'riposte';
      const landed = boss.receiveHit(
        knight.attack.damage,
        knight.attack.poiseDamage,
        knight.attack.hitId,
        isRiposte,
        pools,
        sound
      );
      if (landed) {
        if (isRiposte) stats.ripostes += 1;
        events.hitStop = isRiposte ? 0.09 : KNIGHT_FRAMES.slash1.hitStop;
        events.shakeMag = isRiposte ? 11 : 4.8;
        events.shakeX = knight.attack.dirX;
        events.shakeY = knight.attack.dirY;
        events.punch = isRiposte ? 0.08 : 0.02;
        events.vibrate = isRiposte ? [18, 30, 28] : 12;
        if (isRiposte) {
          events.duckAudio = true;
          sound.playStoneSlam();
          spellVfx.triggerScreenFlash('#ffd166', 0.28);
          spellVfx.spawnBurst('goldImpact', boss.x, boss.y - 22, 2.8, 0.45);
          spellVfx.spawnDebris(boss.x, boss.y, 10);
        } else {
          spellVfx.spawnBurst('goldImpact', boss.x - knight.attack.dirX * 14, boss.y - 24, 1.6, 0.32);
        }
        const hx = boss.x - knight.attack.dirX * 14;
        const hy = boss.y - 24;
        this.spawnImpactSparks(pools, hx, hy, isRiposte ? '#eaaa00' : '#ff942e', isRiposte ? 20 : 11);
        pools.spawnSlashArc(
          knight.x + knight.attack.dirX * 18,
          knight.y - 18,
          Math.atan2(knight.attack.dirY, knight.attack.dirX),
          1.9,
          44,
          isRiposte ? '#eaaa00' : '#f2e8cf',
          knight.facing
        );
      }
    }

    // 2. Boss attack vs Knight (Parry check first!)
    if (boss.attack.active && boss.attack.hitId !== this.lastBossHitId) {
      const hitsKnight = this.sectorHitsCircle(boss.attack, knight.x, knight.y, KNIGHT_STATS.hurtboxRadius);
      if (hitsKnight) {
        if (boss.attack.parryable && knight.parryActive) {
          this.lastBossHitId = boss.attack.hitId;
          boss.attack.active = false;
          knight.onParrySuccess();
          boss.triggerStagger();
          stats.parries += 1;
          sound.playParryBell();
          events.hitStop = KNIGHT_FRAMES.parry.hitStop;
          events.shakeMag = 10;
          events.shakeX = -boss.attack.dirX;
          events.shakeY = -boss.attack.dirY;
          events.punch = 0.045;
          events.vibrate = [18, 30, 28];
          events.duckAudio = true;
          spellVfx.triggerScreenFlash('#ffd166', 0.28);
          spellVfx.spawnBurst('goldImpact', knight.x + knight.facing * 14, knight.y - 18, 2.2, 0.4);
          pools.spawnRing(knight.x + knight.facing * 14, knight.y - 16, 85, 0.42, '#eaaa00', 3);
          this.spawnImpactSparks(pools, knight.x + knight.facing * 14, knight.y - 18, '#ffd166', 18);
          return;
        }

        const took = knight.takeDamage(boss.attack.damage, boss.attack.dirX, boss.attack.dirY, sound);
        if (took) {
          this.lastBossHitId = boss.attack.hitId;
          events.hitStop = 0.06;
          events.shakeMag = 7;
          events.shakeX = boss.attack.dirX;
          events.shakeY = boss.attack.dirY;
          events.vibrate = 25;
          spellVfx.spawnBurst('purpleImpact', knight.x, knight.y - 18, 1.7, 0.35);
          this.spawnImpactSparks(pools, knight.x, knight.y - 18, '#d64545', 10);
        }
      }
    }

    // 3. Update & resolve ground hazards (Sigils, Ash lines, Tethers, Cracks)
    for (let i = 0; i < pools.hazards.length; i++) {
      const h = pools.hazards[i];
      if (!h.active) continue;
      h.timer += dt;

      if (h.kind === 'sigil' && !h.detonated && h.timer >= h.duration) {
        h.detonated = true;
        spellVfx.spawnBurst('pillar', h.x, h.y + 8, 1.8, 0.55);
        spellVfx.triggerScreenFlash('#a855f7', 0.16);
        scars.stampScorch(h.x, h.y, h.radius * 0.72, true);
        this.spawnImpactSparks(pools, h.x, h.y - 10, '#c77dff', 12);
        const dist = Math.hypot(knight.x - h.x, (knight.y - h.y) * 1.25);
        if (dist <= h.radius) {
          const took = knight.takeDamage(h.damage, 0, 1, sound);
          if (took) {
            events.shakeMag = 6;
            events.shakeX = 0;
            events.shakeY = 1;
            events.vibrate = 25;
          }
        }
      } else if (h.kind === 'ashline' && !h.detonated && h.timer >= h.duration) {
        h.detonated = true;
        spellVfx.spawnBurst('darkBurst', (h.x + h.x2) * 0.5, (h.y + h.y2) * 0.5, 1.7, 0.45);
        this.spawnImpactSparks(pools, (h.x + h.x2) * 0.5, (h.y + h.y2) * 0.5, '#ff942e', 10);
        if (this.pointToSegmentDist(knight.x, knight.y, h.x, h.y, h.x2, h.y2) <= h.radius + KNIGHT_STATS.hurtboxRadius) {
          if (knight.takeDamage(h.damage, 0, 1, sound)) events.vibrate = 25;
        }
      }

      const expire = h.kind === 'sigil' ? h.duration + 0.35 : h.kind === 'ashline' ? h.duration + 0.25 : h.duration;
      if (h.timer >= expire) {
        h.active = false;
      }
    }
  }

  private sectorHitsCircle(sector: AttackSector, cx: number, cy: number, r: number): boolean {
    const dx = cx - sector.originX;
    const dy = (cy - sector.originY) * 1.25; // slight 2.5D vertical compression
    const dist = Math.hypot(dx, dy);
    if (dist > sector.radius + r) return false;
    if (dist < 14) return true;
    const dot = (dx / dist) * sector.dirX + (dy / dist) * sector.dirY;
    return dot >= sector.cosHalfAngle;
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const vx = x2 - x1;
    const vy = y2 - y1;
    const wx = px - x1;
    const wy = py - y1;
    const lenSq = vx * vx + vy * vy || 1;
    const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
    return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
  }

  private spawnImpactSparks(pools: WorldPools, x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 140;
      pools.spawnParticle(x, y, 10, Math.cos(ang) * spd, Math.sin(ang) * spd * 0.65, 35 + Math.random() * 75, 0.26 + Math.random() * 0.16, 2.2, color, true);
    }
  }
}
