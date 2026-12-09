import { KNIGHT_FRAMES, KNIGHT_STATS } from '../combat/FrameData';
import type { SoundEngine } from '../audio/SoundEngine';
import type { InputManager } from '../engine/InputManager';
import type { WorldPools } from '../engine/ObjectPool';
import type { AttackSector, FacingDir } from '../engine/Types';
import { clampToArena, faceTarget, setAttackSector } from './EntityUtils';

export type KnightState =
  | 'idle' | 'run' | 'slash1' | 'slash2' | 'roll'
  | 'parry' | 'riposte' | 'flask' | 'hit' | 'death';

export class Knight {
  x = -120;
  y = 20;
  vx = 0;
  vy = 0;
  facing: FacingDir = 1;
  aimX = 1;
  aimY = 0;

  hp: number = KNIGHT_STATS.maxHp;
  drainHp: number = KNIGHT_STATS.maxHp;
  drainHoldTimer = 0;
  stamina: number = KNIGHT_STATS.maxStamina;
  staminaDelay = 0;
  flasks: number = KNIGHT_STATS.maxFlasks;

  state: KnightState = 'idle';
  stateTimer = 0;
  animTime = 0;
  flashTimer = 0;
  iFrameTimer = 0;
  parryActive = false;
  parrySucceeded = false;

  private rollDirX = 1;
  private rollDirY = 0;
  private afterimageAccum = 0;
  private flaskHealed = false;
  private hitCounter = 1;
  private attackSpawned = false;
  squashX = 1;
  squashY = 1;
  leanRad = 0;

  readonly attack: AttackSector = {
    active: false, originX: 0, originY: 0, dirX: 1, dirY: 0,
    radius: 52, cosHalfAngle: 0.3, damage: 18, poiseDamage: 18, parryable: false, hitId: 0
  };

  reset(): void {
    this.x = -120; this.y = 20; this.vx = 0; this.vy = 0;
    this.facing = 1; this.aimX = 1; this.aimY = 0;
    this.hp = KNIGHT_STATS.maxHp; this.drainHp = KNIGHT_STATS.maxHp;
    this.drainHoldTimer = 0; this.stamina = KNIGHT_STATS.maxStamina;
    this.staminaDelay = 0; this.flasks = KNIGHT_STATS.maxFlasks;
    this.state = 'idle'; this.stateTimer = 0; this.animTime = 0;
    this.flashTimer = 0; this.iFrameTimer = 0;
    this.squashX = 1; this.squashY = 1; this.leanRad = 0;
    this.parryActive = false; this.parrySucceeded = false; this.attack.active = false;
  }

  update(dt: number, input: InputManager, pools: WorldPools, sound: SoundEngine, bossX: number, bossY: number, bossStaggered: boolean): void {
    this.animTime += dt;
    this.stateTimer += dt;
    if (this.flashTimer > 0) this.flashTimer -= dt;
    if (this.iFrameTimer > 0) this.iFrameTimer -= dt;
    const spring = Math.min(1, dt * 16);
    this.squashX += (1 - this.squashX) * spring;
    this.squashY += (1 - this.squashY) * spring;
    const targetLean = this.state === 'run' ? (this.vx / KNIGHT_STATS.moveSpeed) * 0.087 : 0;
    this.leanRad += (targetLean - this.leanRad) * Math.min(1, dt * 14);

    if (this.drainHoldTimer > 0) this.drainHoldTimer -= dt;
    else if (this.drainHp > this.hp) this.drainHp = Math.max(this.hp, this.drainHp - 42 * dt);

    if (this.staminaDelay > 0) this.staminaDelay -= dt;
    else if (this.state === 'idle' || this.state === 'run') {
      this.stamina = Math.min(KNIGHT_STATS.maxStamina, this.stamina + KNIGHT_STATS.staminaRegenPerSec * dt);
    }

    if (this.state === 'death') { this.attack.active = false; return; }

    if (this.state === 'idle' || this.state === 'run') {
      this.handleLocomotion(input, pools);
      this.tryConsumeAction(input, pools, sound, bossX, bossY, bossStaggered);
    } else if (this.state === 'slash1' || this.state === 'slash2' || this.state === 'riposte') {
      this.updateSlash(input, pools, sound, bossX, bossY, bossStaggered);
    } else if (this.state === 'roll') {
      this.updateRoll(dt, pools, bossX, bossY);
    } else if (this.state === 'parry') {
      this.updateParry();
    } else if (this.state === 'flask') {
      this.updateFlask(dt, input, pools);
    } else if (this.state === 'hit') {
      this.vx *= 0.85; this.vy *= 0.85;
      if (this.stateTimer >= KNIGHT_FRAMES.hitStun) this.enterState('idle');
    }

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    clampToArena(this);
  }

  takeDamage(amount: number, knockX: number, knockY: number, sound: SoundEngine): boolean {
    if (this.iFrameTimer > 0 || this.state === 'death') return false;
    this.hp = Math.max(0, this.hp - amount);
    this.drainHoldTimer = 0.35;
    this.flashTimer = 0.07;
    this.attack.active = false;
    this.parryActive = false;

    if (this.hp <= 0) {
      this.enterState('death');
      this.vx = 0; this.vy = 0;
      sound.playHit(true);
      return true;
    }

    this.enterState('hit');
    this.squashX = 0.90; this.squashY = 1.10;
    this.iFrameTimer = 0.25;
    this.vx = knockX * 140;
    this.vy = knockY * 140;
    sound.playHit(amount >= 28);
    return true;
  }

  onParrySuccess(): void {
    this.parrySucceeded = true;
    this.parryActive = false;
    this.stamina = KNIGHT_STATS.maxStamina;
    this.staminaDelay = 0;
    this.iFrameTimer = 0.35;
  }

  getAnimName(): string {
    if (this.state === 'slash1') return 'attack1';
    if (this.state === 'slash2' || this.state === 'riposte') return 'attack2';
    if (this.state === 'parry') return 'dash';
    if (this.state === 'flask') return 'idle';
    return this.state;
  }

  private handleLocomotion(input: InputManager, pools: WorldPools): void {
    const mx = input.moveX;
    const my = input.moveY;
    if (Math.abs(mx) > 0.05 || Math.abs(my) > 0.05) {
      const prevFacing = this.facing;
      this.state = 'run';
      this.vx = mx * KNIGHT_STATS.moveSpeed;
      this.vy = my * KNIGHT_STATS.moveSpeed * 0.82;
      const len = Math.hypot(mx, my);
      this.aimX = mx / len;
      this.aimY = my / len;
      if (Math.abs(mx) > 0.1) {
        this.facing = mx >= 0 ? 1 : -1;
        if (this.facing !== prevFacing) pools.spawnParticle(this.x, this.y, 1, -this.facing * 24, 0, 14, 0.28, 2.5, '#6a645c');
      }
    } else {
      this.state = 'idle';
      this.vx *= 0.72; this.vy *= 0.72;
      if (Math.hypot(this.vx, this.vy) < 4) { this.vx = 0; this.vy = 0; }
    }
  }

  private tryConsumeAction(input: InputManager, pools: WorldPools, sound: SoundEngine, bossX: number, bossY: number, bossStaggered: boolean): void {
    const act = input.peekBuffered();
    if (!act) return;

    if (act === 'roll' && this.stamina > 0) {
      input.consumeBuffered();
      this.spendStamina(KNIGHT_FRAMES.roll.stamina);
      this.enterState('roll');
      this.squashX = 1.12; this.squashY = 0.88;
      this.iFrameTimer = KNIGHT_FRAMES.roll.iFrames;
      const moving = Math.abs(input.moveX) > 0.05 || Math.abs(input.moveY) > 0.05;
      const rx = moving ? this.aimX : this.facing;
      const ry = moving ? this.aimY : 0;
      const len = Math.hypot(rx, ry) || 1;
      this.rollDirX = rx / len; this.rollDirY = ry / len;
      this.facing = this.rollDirX >= 0 ? 1 : -1;
      this.afterimageAccum = 0;
      pools.spawnParticle(this.x, this.y, 1, -this.rollDirX * 30, -this.rollDirY * 18, 16, 0.32, 3, '#7b7369');
      sound.playRoll();
    } else if (act === 'parry' && this.stamina >= KNIGHT_FRAMES.parry.stamina) {
      input.consumeBuffered();
      this.spendStamina(KNIGHT_FRAMES.parry.stamina);
      faceTarget(this, bossX, bossY);
      this.enterState('parry');
      this.parrySucceeded = false; this.vx = 0; this.vy = 0;
    } else if (act === 'flask' && this.flasks > 0 && this.hp < KNIGHT_STATS.maxHp) {
      input.consumeBuffered();
      this.flasks -= 1; this.flaskHealed = false;
      this.enterState('flask');
      sound.playFlask();
    } else if (act === 'slash') {
      const dist = Math.hypot(bossX - this.x, bossY - this.y);
      if (bossStaggered && dist < 80) {
        input.consumeBuffered();
        faceTarget(this, bossX, bossY);
        this.enterState('riposte');
        this.squashX = 1.12; this.squashY = 0.88;
        sound.playSlash(2);
      } else if (this.stamina >= KNIGHT_FRAMES.slash1.stamina) {
        input.consumeBuffered();
        this.spendStamina(KNIGHT_FRAMES.slash1.stamina);
        faceTarget(this, bossX, bossY);
        this.enterState('slash1');
        this.squashX = 1.10; this.squashY = 0.90;
        sound.playSlash(1);
      }
    }
  }

  private updateSlash(input: InputManager, pools: WorldPools, sound: SoundEngine, bossX: number, bossY: number, bossStaggered: boolean): void {
    const isRiposte = this.state === 'riposte';
    const isS2 = this.state === 'slash2';
    const f = isRiposte ? KNIGHT_FRAMES.riposte : isS2 ? KNIGHT_FRAMES.slash2 : KNIGHT_FRAMES.slash1;
    if (this.stateTimer < f.startup) {
      const step = isRiposte ? 190 : isS2 ? KNIGHT_FRAMES.slash2.stepSpeed : KNIGHT_FRAMES.slash1.stepSpeed;
      this.vx = this.aimX * step; this.vy = this.aimY * step * 0.7;
      this.attack.active = false;
    } else if (this.stateTimer < f.startup + f.active) {
      this.vx *= 0.72; this.vy *= 0.72;
      if (!this.attackSpawned) {
        this.attackSpawned = true; this.hitCounter += 1;
        const rad = isRiposte ? 66 : isS2 ? KNIGHT_FRAMES.slash2.reach : KNIGHT_FRAMES.slash1.reach;
        const cos = isRiposte ? 0.1 : isS2 ? KNIGHT_FRAMES.slash2.cosHalfAngle : KNIGHT_FRAMES.slash1.cosHalfAngle;
        const poise = isRiposte ? 0 : isS2 ? KNIGHT_FRAMES.slash2.poiseDamage : KNIGHT_FRAMES.slash1.poiseDamage;
        setAttackSector(this.attack, this.x, this.y, this.aimX, this.aimY, rad, cos, f.damage, poise, false, this.hitCounter);
      }
    } else {
      this.attack.active = false; this.vx = 0; this.vy = 0;
      if (this.state === 'slash1' && input.peekBuffered() === 'slash' && this.stamina >= KNIGHT_FRAMES.slash2.stamina) {
        input.consumeBuffered(); this.spendStamina(KNIGHT_FRAMES.slash2.stamina);
        faceTarget(this, bossX, bossY); this.enterState('slash2'); sound.playSlash(2); return;
      }
      if (this.stateTimer >= f.startup + f.active + f.recovery) {
        this.enterState('idle');
        this.tryConsumeAction(input, pools, sound, bossX, bossY, bossStaggered);
      }
    }
  }

  private updateRoll(dt: number, pools: WorldPools, bossX: number, bossY: number): void {
    if (this.stateTimer < KNIGHT_FRAMES.roll.iFrames) {
      this.vx = this.rollDirX * KNIGHT_FRAMES.roll.speed;
      this.vy = this.rollDirY * KNIGHT_FRAMES.roll.speed * 0.82;
      this.afterimageAccum += dt;
      if (this.afterimageAccum >= 0.042) {
        this.afterimageAccum = 0;
        const frame = Math.min(11, Math.floor((this.animTime / 0.45) * 12));
        pools.spawnAfterimage(this.x, this.y, this.facing, 'roll', frame);
        pools.spawnParticle(this.x, this.y, 1, (Math.random() - 0.5) * 28, (Math.random() - 0.5) * 16, 12, 0.35, 2.5, '#6a645c');
      }
    } else {
      this.vx *= 0.8; this.vy *= 0.8;
    }
    if (this.stateTimer >= KNIGHT_FRAMES.roll.iFrames + KNIGHT_FRAMES.roll.recovery) {
      faceTarget(this, bossX, bossY);
      this.enterState('idle');
    }
  }

  private updateParry(): void {
    const f = KNIGHT_FRAMES.parry;
    this.parryActive = this.stateTimer >= f.startup && this.stateTimer <= f.startup + f.active && !this.parrySucceeded;
    const total = this.parrySucceeded ? f.startup + 0.14 : f.startup + f.active + f.recovery;
    if (this.stateTimer >= total) { this.parryActive = false; this.enterState('idle'); }
  }

  private updateFlask(dt: number, input: InputManager, pools: WorldPools): void {
    this.vx = input.moveX * KNIGHT_STATS.flaskWalkSpeed;
    this.vy = input.moveY * KNIGHT_STATS.flaskWalkSpeed * 0.82;
    const f = KNIGHT_FRAMES.flask;
    if (this.stateTimer >= f.windup && !this.flaskHealed) {
      this.flaskHealed = true;
      this.hp = Math.min(KNIGHT_STATS.maxHp, this.hp + Math.round(KNIGHT_STATS.maxHp * KNIGHT_STATS.flaskHealRatio));
    }
    if (this.stateTimer >= f.windup && this.stateTimer <= f.windup + f.channel && Math.random() < dt * 28) {
      pools.spawnParticle(this.x + (Math.random() - 0.5) * 20, this.y + (Math.random() - 0.5) * 10, 4, 0, -6, 38 + Math.random() * 25, 0.55, 2.4, '#eaaa00', true);
    }
    if (this.stateTimer >= f.windup + f.channel + f.recovery) this.enterState('idle');
  }

  private spendStamina(cost: number): void {
    this.stamina = Math.max(0, this.stamina - cost);
    this.staminaDelay = this.stamina <= 0 ? KNIGHT_STATS.exhaustDelay : KNIGHT_STATS.staminaRegenDelay;
  }

  private enterState(next: KnightState): void {
    this.state = next;
    this.stateTimer = 0;
    this.animTime = 0;
    this.attackSpawned = false;
  }
}
