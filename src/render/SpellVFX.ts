import type { GridVfxMeta, LoadedAssets } from '../engine/Types';
import type { AshenBringer } from '../entities/AshenBringer';
import type { Knight } from '../entities/Knight';

interface SpriteBurst {
  active: boolean;
  kind: 'pillar' | 'darkBurst' | 'goldImpact' | 'purpleImpact' | 'explosion';
  x: number;
  y: number;
  life: number;
  duration: number;
  scale: number;
}

interface DebrisChunk {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
}

interface BossGhost {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  anim: string;
  animTime: number;
  life: number;
  maxLife: number;
}

export class SpellVFX {
  private readonly bursts: SpriteBurst[] = [];
  private readonly debris: DebrisChunk[] = [];
  readonly bossGhosts: BossGhost[] = [];
  private readonly assets: LoadedAssets;

  readonly dangerSector = { active: false, x: 0, y: 0, angle: 0, halfAngle: 1.4, radius: 92, progress: 0 };
  flashAlpha = 0;
  flashColor = '#ffd166';

  constructor(assets: LoadedAssets) {
    this.assets = assets;
    for (let i = 0; i < 28; i++) {
      this.bursts.push({ active: false, kind: 'pillar', x: 0, y: 0, life: 0, duration: 0.5, scale: 1 });
    }
    for (let i = 0; i < 48; i++) {
      this.debris.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5, size: 3 });
    }
    for (let i = 0; i < 14; i++) {
      this.bossGhosts.push({ active: false, x: 0, y: 0, facing: -1, anim: 'attack', animTime: 0, life: 0, maxLife: 0.24 });
    }
  }

  reset(): void {
    for (let i = 0; i < this.bursts.length; i++) this.bursts[i].active = false;
    for (let i = 0; i < this.debris.length; i++) this.debris[i].active = false;
    for (let i = 0; i < this.bossGhosts.length; i++) this.bossGhosts[i].active = false;
    this.dangerSector.active = false;
    this.flashAlpha = 0;
  }

  spawnBurst(kind: SpriteBurst['kind'], x: number, y: number, scale = 1.0, duration = 0.5): void {
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      if (!b.active) {
        b.active = true; b.kind = kind; b.x = x; b.y = y;
        b.life = 0; b.duration = duration; b.scale = scale;
        return;
      }
    }
  }

  spawnDebris(x: number, y: number, count: number): void {
    let spawned = 0;
    for (let i = 0; i < this.debris.length && spawned < count; i++) {
      const d = this.debris[i];
      if (d.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 95;
      d.active = true; d.x = x; d.y = y; d.z = 4;
      d.vx = Math.cos(ang) * spd; d.vy = Math.sin(ang) * spd * 0.65;
      d.vz = 75 + Math.random() * 95;
      d.life = 0; d.maxLife = 0.45 + Math.random() * 0.25;
      d.size = 2.5 + Math.random() * 2.5;
      spawned++;
    }
  }

  spawnBossGhost(x: number, y: number, facing: 1 | -1, anim: string, animTime: number): void {
    for (let i = 0; i < this.bossGhosts.length; i++) {
      const g = this.bossGhosts[i];
      if (!g.active) {
        g.active = true; g.x = x; g.y = y; g.facing = facing;
        g.anim = anim; g.animTime = animTime; g.life = 0; g.maxLife = 0.24;
        return;
      }
    }
  }

  triggerScreenFlash(color: string, alpha = 0.24): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  update(dt: number): void {
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      if (b.active && (b.life += dt) >= b.duration) b.active = false;
    }
    for (let i = 0; i < this.bossGhosts.length; i++) {
      const g = this.bossGhosts[i];
      if (g.active && (g.life += dt) >= g.maxLife) g.active = false;
    }
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      if ((d.life += dt) >= d.maxLife) { d.active = false; continue; }
      d.x += d.vx * dt; d.y += d.vy * dt;
      d.z = Math.max(0, d.z + d.vz * dt);
      d.vz -= 290 * dt;
    }
  }

  drawDangerSector(ctx: CanvasRenderingContext2D): void {
    const d = this.dangerSector;
    if (!d.active) return;
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.scale(1, 0.72);
    ctx.fillStyle = `rgba(214, 69, 69, ${0.12 + d.progress * 0.22})`;
    ctx.strokeStyle = d.progress > 0.5 ? '#ffd166' : 'rgba(255, 148, 46, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, d.radius, d.angle - d.halfAngle, d.angle + d.halfAngle);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 209, 102, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, d.radius * d.progress, d.angle - d.halfAngle, d.angle + d.halfAngle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawFlaskAura(ctx: CanvasRenderingContext2D, knight: Knight): void {
    if (knight.state !== 'flask') return;
    const p = Math.min(1, knight.stateTimer / 0.9);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffd166';
    ctx.globalAlpha = 0.75 * (1 - p * 0.4);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(knight.x, knight.y - p * 18, 16 + p * 6, 8 + p * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawRiposteReticle(ctx: CanvasRenderingContext2D, boss: AshenBringer, time: number): void {
    if (boss.state !== 'stagger') return;
    const rx = boss.x;
    const ry = boss.y - 46;
    const r = 15 + Math.sin(time * 16) * 2.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, r, 0, Math.PI * 2);
    ctx.moveTo(rx - r - 5, ry); ctx.lineTo(rx - r + 4, ry);
    ctx.moveTo(rx + r - 4, ry); ctx.lineTo(rx + r + 5, ry);
    ctx.moveTo(rx, ry - r - 5); ctx.lineTo(rx, ry - r + 4);
    ctx.moveTo(rx, ry + r - 4); ctx.lineTo(rx, ry + r + 5);
    ctx.stroke();
    ctx.restore();
  }

  drawForegroundBursts(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.debris.length; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      ctx.fillStyle = '#3b3544';
      ctx.fillRect(Math.round(d.x - d.size * 0.5), Math.round(d.y - d.z - d.size * 0.5), d.size, d.size);
    }
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      if (!b.active) continue;
      const t = Math.min(0.999, b.life / b.duration);
      let sheet: HTMLImageElement;
      let meta: GridVfxMeta;
      let count: number;
      if (b.kind === 'pillar') { sheet = this.assets.vfxDarkPillar; meta = this.assets.manifest.vfx.darkPillar; count = meta.frameCount; }
      else if (b.kind === 'darkBurst') { sheet = this.assets.vfxDarkBurst; meta = this.assets.manifest.vfx.darkBurst; count = meta.frameCount; }
      else if (b.kind === 'goldImpact') { sheet = this.assets.vfxImpactGold; meta = this.assets.manifest.vfx.impactGold; count = 16; }
      else if (b.kind === 'purpleImpact') { sheet = this.assets.vfxImpactPurple; meta = this.assets.manifest.vfx.impactPurple; count = 16; }
      else { sheet = this.assets.vfxExplosion; meta = this.assets.manifest.vfx.explosionSmall; count = meta.frameCount; }

      const frame = Math.floor(t * count);
      const col = frame % meta.cols;
      const row = Math.floor(frame / meta.cols);
      const dw = meta.frameWidth * b.scale;
      const dh = meta.frameHeight * b.scale;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(sheet, col * meta.frameWidth, row * meta.frameHeight, meta.frameWidth, meta.frameHeight, Math.round(b.x - dw * 0.5), Math.round(b.y - dh * 0.8), dw, dh);
      ctx.restore();
    }
  }

  drawScreenFlash(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.flashAlpha <= 0.005) return;
    ctx.save();
    ctx.globalAlpha = this.flashAlpha;
    ctx.fillStyle = this.flashColor;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}
