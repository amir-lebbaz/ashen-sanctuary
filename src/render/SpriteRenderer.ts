import { BOSS_STATS } from '../combat/FrameData';
import type { LoadedAssets } from '../engine/Types';
import type { AshenBringer } from '../entities/AshenBringer';
import type { Knight } from '../entities/Knight';
import { drawKnightWeaponSmear, getKnightFrame } from './KnightSmear';

export class SpriteRenderer {
  private readonly assets: LoadedAssets;
  private readonly knightRim: HTMLCanvasElement;
  private readonly bossRimP1: HTMLCanvasElement;
  private readonly bossRimP2: HTMLCanvasElement;

  constructor(assets: LoadedAssets) {
    this.assets = assets;
    this.knightRim = this.createRimCanvas('rgba(155, 180, 220, 0.34)', 'rgba(120, 145, 185, 0)');
    this.bossRimP1 = this.createRimCanvas('rgba(234, 170, 0, 0.32)', 'rgba(180, 110, 0, 0)');
    this.bossRimP2 = this.createRimCanvas('rgba(255, 59, 46, 0.38)', 'rgba(168, 85, 247, 0)');
  }

  private createRimCanvas(innerColor: string, outerColor: string): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(48, 48, 6, 48, 48, 46);
    g.addColorStop(0, innerColor);
    g.addColorStop(1, outerColor);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
    return c;
  }

  drawKnight(ctx: CanvasRenderingContext2D, knight: Knight): void {
    const animName = knight.getAnimName();
    const meta = this.assets.manifest.knight.animations[animName] ?? this.assets.manifest.knight.animations.idle;
    const isFlash = knight.flashTimer > 0;
    const sheet = isFlash ? this.assets.knightFlashSheets[animName] : this.assets.knightSheets[animName];
    if (!sheet) return;

    const frame = getKnightFrame(knight, animName, meta);

    const scale = 1.65;
    const flip = (this.assets.manifest.knight.defaultFacing === 'right' ? 1 : -1) * knight.facing;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.knightRim, Math.round(knight.x - 28), Math.round(knight.y - 54), 56, 62);
    ctx.restore();

    ctx.save();
    ctx.translate(Math.round(knight.x), Math.round(knight.y));
    ctx.rotate(knight.leanRad);
    ctx.scale(flip * scale * knight.squashX, scale * knight.squashY);
    ctx.drawImage(
      sheet,
      frame * meta.frameWidth, 0, meta.frameWidth, meta.frameHeight,
      -meta.anchorX, -meta.anchorY, meta.frameWidth, meta.frameHeight
    );
    ctx.restore();
    drawKnightWeaponSmear(ctx, knight);
  }

  drawKnightAfterimage(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: 1 | -1,
    anim: string,
    frame: number,
    alpha: number
  ): void {
    const meta = this.assets.manifest.knight.animations[anim];
    const sheet = this.assets.knightFlashSheets[anim];
    if (!meta || !sheet) return;

    const scale = 1.65;
    const flip = (this.assets.manifest.knight.defaultFacing === 'right' ? 1 : -1) * facing;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(flip * scale, scale);
    ctx.drawImage(
      sheet,
      frame * meta.frameWidth, 0, meta.frameWidth, meta.frameHeight,
      -meta.anchorX, -meta.anchorY, meta.frameWidth, meta.frameHeight
    );
    ctx.restore();
  }

  drawBoss(ctx: CanvasRenderingContext2D, boss: AshenBringer): void {
    const animName = boss.getAnimName();
    const bossMeta = this.assets.manifest.boss;
    const animMeta = bossMeta.animations[animName] ?? bossMeta.animations.idle;
    const sheet = boss.flashTimer > 0 ? this.assets.bossFlashSheet : this.assets.bossSheet;

    let frameOffset: number;
    if (animName === 'attack' && boss.attackFrame >= 0) {
      frameOffset = boss.attackFrame;
    } else {
      const fps = animName === 'cast' ? 12 : animName === 'walk' ? 10 : 9;
      const rawFrame = Math.floor(boss.animTime * fps);
      frameOffset = (animName === 'death' || animName === 'hurt')
        ? Math.min(animMeta.frameCount - 1, rawFrame)
        : rawFrame % animMeta.frameCount;
    }

    const idx = animMeta.startIndex + frameOffset;
    const col = idx % bossMeta.cols;
    const row = Math.floor(idx / bossMeta.cols);

    // True feet pivot (106, 92) across all Boss body animations so horizontal flips never jump
    const feetX = 106;
    const feetY = 92;
    const scale = BOSS_STATS.scale;
    const defaultDir = bossMeta.defaultFacing === 'right' ? 1 : -1;
    const flip = defaultDir * boss.facing;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(boss.phase === 2 ? this.bossRimP2 : this.bossRimP1, Math.round(boss.x - 56), Math.round(boss.y - 118), 112, 126);
    ctx.restore();

    ctx.save();
    ctx.translate(Math.round(boss.x + boss.tremorX), Math.round(boss.y));
    if (boss.state === 'blink' && !boss.attack.active) {
      ctx.globalAlpha = 0.55;
    }
    ctx.scale(flip * scale, scale);
    ctx.drawImage(
      sheet,
      col * bossMeta.frameWidth, row * bossMeta.frameHeight, bossMeta.frameWidth, bossMeta.frameHeight,
      -feetX, -feetY, bossMeta.frameWidth, bossMeta.frameHeight
    );
    ctx.restore();
  }

  drawBossGhost(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: 1 | -1,
    animName: string,
    animTime: number,
    alpha: number
  ): void {
    const bossMeta = this.assets.manifest.boss;
    const animMeta = bossMeta.animations[animName] ?? bossMeta.animations.attack;
    const rawFrame = Math.floor(animTime * 14);
    const frameOffset = Math.min(animMeta.frameCount - 1, rawFrame);
    const idx = animMeta.startIndex + frameOffset;
    const col = idx % bossMeta.cols;
    const row = Math.floor(idx / bossMeta.cols);
    const flip = (bossMeta.defaultFacing === 'right' ? 1 : -1) * facing;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = alpha * 0.45;
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(flip * BOSS_STATS.scale, BOSS_STATS.scale);
    ctx.drawImage(
      this.assets.bossSheet,
      col * bossMeta.frameWidth, row * bossMeta.frameHeight, bossMeta.frameWidth, bossMeta.frameHeight,
      -106, -92, bossMeta.frameWidth, bossMeta.frameHeight
    );
    ctx.restore();
  }
}
