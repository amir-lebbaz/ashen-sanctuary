import { BOSS_STATS } from '../combat/FrameData';
import type { SoundEngine } from '../audio/SoundEngine';
import type { WorldPools } from '../engine/ObjectPool';
import type { AttackSector, FacingDir } from '../engine/Types';
import { stepBossBlink, stepBossCast, stepBossCleave, stepBossLunge } from './BossAttacks';
import { clampToArena, faceTarget, setAttackSector } from './EntityUtils';

export type BossState =
  | 'idle'
  | 'walk'
  | 'cleave1'
  | 'cleave2'
  | 'cleave3'
  | 'lunge'
  | 'cast'
  | 'blink'
  | 'stagger'
  | 'phase2Roar'
  | 'death';

export class AshenBringer {
  x = 120;
  y = -10;
  vx = 0;
  vy = 0;
  facing: FacingDir = -1;
  aimX = -1;
  aimY = 0;

  hp: number = BOSS_STATS.maxHp;
  drainHp: number = BOSS_STATS.maxHp;
  drainHoldTimer = 0;
  posture = 0;
  phase: 1 | 2 = 1;

  state: BossState = 'idle';
  stateTimer = 0;
  animTime = 0;
  flashTimer = 0;
  glintActive = false;
  dangerProgress = 0;
  phase2JustTriggered = false;
  cleave3Slammed = false;
  blinkVanished = false;
  blinkAppeared = false;
  attackFrame = -1;
  tremorX = 0;
  private turnCooldown = 0;

  aiCooldown = 0.7;
  glintPlayed = false;
  attackSpawned = false;
  blinkTeleported = false;
  sigilSpawned = false;

  private patternIndex = 0;
  private hitCounter = 1000;
  private lastPlayerHitId = -1;

  readonly attack: AttackSector = {
    active: false, originX: 0, originY: 0, dirX: -1, dirY: 0,
    radius: 82, cosHalfAngle: 0.05, damage: 22, poiseDamage: 0, parryable: false, hitId: 0
  };

  reset(): void {
    this.x = 120; this.y = -10; this.vx = 0; this.vy = 0;
    this.facing = -1; this.aimX = -1; this.aimY = 0;
    this.hp = BOSS_STATS.maxHp; this.drainHp = BOSS_STATS.maxHp;
    this.drainHoldTimer = 0; this.posture = 0; this.phase = 1;
    this.state = 'idle'; this.stateTimer = 0; this.animTime = 0;
    this.flashTimer = 0; this.glintActive = false; this.dangerProgress = 0; this.phase2JustTriggered = false;
    this.attackFrame = -1; this.tremorX = 0; this.turnCooldown = 0;
    this.aiCooldown = 0.7;
    this.patternIndex = 0; this.lastPlayerHitId = -1; this.attack.active = false;
  }

  update(dt: number, px: number, py: number, pools: WorldPools, sound: SoundEngine): void {
    const tempo = this.phase === 2 ? BOSS_STATS.phase2TempoMult : 1;
    const baseWalk = this.phase === 2 ? BOSS_STATS.walkSpeedP2 : BOSS_STATS.walkSpeedP1;
    if (this.state === 'walk') {
      const dispSpeed = Math.hypot(this.vx, this.vy);
      if (dispSpeed < 8) this.state = 'idle';
      else this.animTime += dt * (dispSpeed / baseWalk);
    } else {
      this.animTime += dt * (this.state.startsWith('cleave') || this.state === 'lunge' ? tempo : 1);
    }
    this.stateTimer += dt;
    if (this.turnCooldown > 0) this.turnCooldown -= dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;

    if (this.drainHoldTimer > 0) this.drainHoldTimer -= dt;
    else if (this.drainHp > this.hp) this.drainHp = Math.max(this.hp, this.drainHp - 80 * dt);

    if (this.state === 'death') {
      this.attack.active = false;
      this.glintActive = false;
      return;
    }

    if (this.phase === 1 && this.hp <= BOSS_STATS.maxHp * BOSS_STATS.phase2Threshold && this.state !== 'stagger') {
      this.triggerPhase2(pools, sound);
      return;
    }

    if (this.state === 'phase2Roar') {
      this.vx = 0; this.vy = 0; this.attack.active = false;
      if (Math.random() < dt * 40) {
        const ang = Math.random() * Math.PI * 2;
        pools.spawnParticle(this.x + Math.cos(ang) * 20, this.y + Math.sin(ang) * 12, 8, Math.cos(ang) * 90, Math.sin(ang) * 55, 60, 0.5, 3, '#ff942e', true);
      }
      if (this.stateTimer >= BOSS_STATS.phase2RoarDuration) {
        this.enterState('idle');
        this.aiCooldown = 0.25;
      }
      return;
    }

    if (this.state === 'stagger') {
      this.vx *= 0.82; this.vy *= 0.82;
      this.attack.active = false; this.glintActive = false;
      if (this.stateTimer >= BOSS_STATS.staggerDuration) {
        this.posture = 0;
        this.enterState('idle');
        this.aiCooldown = 0.35;
      }
      return;
    }

    if (this.state === 'idle' || this.state === 'walk') this.updateNeutralAI(dt, px, py, sound);
    else if (this.state === 'cleave1' || this.state === 'cleave2' || this.state === 'cleave3') stepBossCleave(this, tempo, px, py, pools, sound);
    else if (this.state === 'lunge') stepBossLunge(this, tempo, px, py, sound);
    else if (this.state === 'cast') stepBossCast(this, px, py, pools);
    else if (this.state === 'blink') stepBossBlink(this, px, py, pools, sound);

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    clampToArena(this);

    if (this.phase === 2 && Math.random() < dt * 28) {
      pools.spawnParticle(
        this.x + (Math.random() - 0.5) * 24,
        this.y + (Math.random() - 0.5) * 10,
        12 + Math.random() * 24,
        -this.vx * 0.25 + (Math.random() - 0.5) * 20,
        -8,
        22 + Math.random() * 24,
        0.48,
        Math.random() < 0.5 ? 3.2 : 2.2,
        Math.random() < 0.65 ? '#ff3b2e' : '#2a1829',
        true
      );
    }
  }

  receiveHit(damage: number, poiseDmg: number, hitId: number, isRiposte: boolean, pools: WorldPools, sound: SoundEngine): boolean {
    if (this.state === 'death' || this.state === 'phase2Roar' || hitId === this.lastPlayerHitId) return false;
    this.lastPlayerHitId = hitId;
    this.hp = Math.max(0, this.hp - damage);
    this.drainHoldTimer = 0.35;
    this.flashTimer = 0.07;

    if (isRiposte) {
      this.posture = 0;
      this.enterState('idle');
      this.aiCooldown = 0.55;
      pools.spawnRing(this.x, this.y, 70, 0.38, '#eaaa00', 2.5);
    } else if (this.state !== 'stagger') {
      this.posture = Math.min(BOSS_STATS.maxPosture, this.posture + poiseDmg);
      if (this.posture >= BOSS_STATS.maxPosture) this.triggerStagger();
    }

    sound.playHit(isRiposte);
    if (this.hp <= 0) {
      this.enterState('death');
      this.vx = 0; this.vy = 0;
      this.attack.active = false; this.glintActive = false;
      sound.playBossRoar();
    }
    return true;
  }

  triggerStagger(): void {
    this.enterState('stagger');
    this.attack.active = false;
    this.glintActive = false;
    this.vx = -this.aimX * 65;
    this.vy = -this.aimY * 45;
  }

  activateSector(reach: number, cosHalfAngle: number, damage: number, parryable: boolean): void {
    this.hitCounter += 1;
    setAttackSector(this.attack, this.x, this.y, this.aimX, this.aimY, reach, cosHalfAngle, damage, 0, parryable, this.hitCounter);
  }

  enterState(next: BossState): void {
    this.state = next;
    this.stateTimer = 0;
    this.animTime = 0;
    this.attackFrame = -1;
    this.tremorX = 0;
    this.attackSpawned = false;
    this.sigilSpawned = false;
  }

  tryTurnFacing(px: number, force = false): void {
    const dx = px - this.x;
    if (Math.abs(dx) <= 26 && !force) return;
    const next: FacingDir = dx >= 0 ? 1 : -1;
    if (next !== this.facing && (force || this.turnCooldown <= 0)) {
      this.facing = next;
      this.turnCooldown = 0.22;
    }
  }

  getAnimName(): string {
    if (this.state === 'cleave1' || this.state === 'cleave2' || this.state === 'cleave3' || this.state === 'lunge' || this.state === 'blink') {
      return 'attack';
    }
    if (this.state === 'stagger') return 'hurt';
    if (this.state === 'phase2Roar') return 'cast';
    return this.state;
  }

  private triggerPhase2(pools: WorldPools, sound: SoundEngine): void {
    this.phase = 2;
    this.phase2JustTriggered = true;
    this.dangerProgress = 0;
    this.enterState('phase2Roar');
    this.attack.active = false;
    this.glintActive = false;
    sound.playBossRoar();
    sound.setRainIntensity(1.9);
    pools.spawnRing(this.x, this.y, 130, 0.6, '#ff4d2e', 3);
  }

  private updateNeutralAI(dt: number, px: number, py: number, sound: SoundEngine): void {
    const dx = px - this.x;
    const dy = py - this.y;
    const dist = Math.hypot(dx, dy) || 1;
    this.aimX = dx / dist;
    this.aimY = dy / dist;
    this.tryTurnFacing(px);

    this.aiCooldown -= dt;
    const speed = this.phase === 2 ? BOSS_STATS.walkSpeedP2 : BOSS_STATS.walkSpeedP1;
    if (dist > 74) {
      this.state = 'walk';
      this.vx = this.aimX * speed;
      this.vy = this.aimY * speed * 0.8;
    } else {
      this.state = 'idle';
      this.vx = 0;
      this.vy = 0;
    }

    if (this.aiCooldown > 0) return;

    this.patternIndex = (this.patternIndex + 1) % 4;
    if (dist < 92 && this.patternIndex !== 2) {
      this.enterState('cleave1');
      faceTarget(this, px, py);
    } else if (dist < 160 && this.patternIndex === 1) {
      this.enterState('lunge');
      faceTarget(this, px, py);
      this.glintPlayed = false;
    } else if (this.phase === 2 && this.patternIndex === 3) {
      this.enterState('blink');
      this.blinkTeleported = false;
      faceTarget(this, px, py);
    } else {
      this.enterState('cast');
      faceTarget(this, px, py);
      sound.playBossRoar();
    }
  }
}
