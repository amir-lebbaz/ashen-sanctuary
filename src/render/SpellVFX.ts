import type { LoadedAssets } from '../engine/Types';
import type { Knight } from '../entities/Knight';

export interface ExplosionSprite {
  active: boolean;
  x: number;
  y: number;
  life: number;
  duration: number;
  scale: number;
}

export interface DangerSector {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  halfAngle: number;
  radius: number;
  progress: number;
}

export class SpellVFX {
  private readonly explosions: ExplosionSprite[] = [];
  private readonly explosionSheet: HTMLImageElement;
  private readonly cols: number;
  private readonly fw: number;
  private readonly fh: number;
  private readonly frameCount: number;

  readonly dangerSector: DangerSector = {
    active: false, x: 0, y: 0, angle: 0, halfAngle: 1.4, radius: 92, progress: 0
  };
  flashAlpha = 0;
  flashColor = '#ffd166';

  constructor(assets: LoadedAssets) {
    this.explosionSheet = assets.vfxExplosion;
    const meta = assets.manifest.vfx.explosionSmall;
    this.cols = meta.cols;
    this.fw = meta.frameWidth;
    this.fh = meta.frameHeight;
    this.frameCount = meta.frameCount;

    for (let i = 0; i < 16; i++) {
      this.explosions.push({ active: false, x: 0, y: 0, life: 0, duration: 0.55, scale: 1 });
    }
  }

  reset(): void {
    for (let i = 0; i < this.explosions.length; i++) this.explosions[i].active = false;
    this.dangerSector.active = false;
    this.flashAlpha = 0;
  }

  spawnExplosion(x: number, y: number, scale = 1.0, duration = 0.55): void {
    for (let i = 0; i < this.explosions.length; i++) {
      const e = this.explosions[i];
      if (!e.active) {
        e.active = true;
        e.x = x; e.y = y;
        e.life = 0; e.duration = duration;
        e.scale = scale;
        return;
      }
    }
  }

  triggerScreenFlash(color: string, alpha = 0.24): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  update(dt: number): void {
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.4);
    }
    for (let i = 0; i < this.explosions.length; i++) {
      const e = this.explosions[i];
      if (!e.active) continue;
      e.life += dt;
      if (e.life >= e.duration) e.active = false;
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

    // Sweeping inner fill radius indicating exact impact timing
    ctx.fillStyle = 'rgba(255, 209, 102, 0.22)';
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

  drawExplosions(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.explosions.length; i++) {
      const e = this.explosions[i];
      if (!e.active) continue;
      const t = Math.min(0.999, e.life / e.duration);
      const frame = Math.floor(t * this.frameCount);
      const col = frame % this.cols;
      const row = Math.floor(frame / this.cols);
      const dw = this.fw * e.scale;
      const dh = this.fh * e.scale;

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(
        this.explosionSheet,
        col * this.fw, row * this.fh, this.fw, this.fh,
        Math.round(e.x - dw * 0.5), Math.round(e.y - dh * 0.78), dw, dh
      );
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
