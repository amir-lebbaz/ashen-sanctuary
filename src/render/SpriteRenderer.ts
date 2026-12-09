import { BOSS_STATS } from '../combat/FrameData';
import type { LoadedAssets } from '../engine/Types';
import type { AshenBringer } from '../entities/AshenBringer';
import type { Knight } from '../entities/Knight';

export class SpriteRenderer {
  private readonly assets: LoadedAssets;

  constructor(assets: LoadedAssets) {
    this.assets = assets;
  }

  drawKnight(ctx: CanvasRenderingContext2D, knight: Knight): void {
    const animName = knight.getAnimName();
    const meta = this.assets.manifest.knight.animations[animName] ?? this.assets.manifest.knight.animations.idle;
    const isFlash = knight.flashTimer > 0;
    const sheet = isFlash ? this.assets.knightFlashSheets[animName] : this.assets.knightSheets[animName];
    if (!sheet) return;

    const fps = animName === 'roll' ? 24 : animName === 'attack1' || animName === 'attack2' ? 18 : 10;
    const rawFrame = Math.floor(knight.animTime * fps);
    const frame = (animName === 'death' || animName === 'attack1' || animName === 'attack2' || animName === 'roll')
      ? Math.min(meta.frameCount - 1, rawFrame)
      : rawFrame % meta.frameCount;

    const scale = 1.65;
    const flip = (this.assets.manifest.knight.defaultFacing === 'right' ? 1 : -1) * knight.facing;

    ctx.save();
    ctx.translate(Math.round(knight.x), Math.round(knight.y));
    ctx.scale(flip * scale, scale);
    ctx.drawImage(
      sheet,
      frame * meta.frameWidth, 0, meta.frameWidth, meta.frameHeight,
      -meta.anchorX, -meta.anchorY, meta.frameWidth, meta.frameHeight
    );
    ctx.restore();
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

    const fps = animName === 'attack' ? 14 : animName === 'cast' ? 12 : 9;
    const rawFrame = Math.floor(boss.animTime * fps);
    const frameOffset = (animName === 'death' || animName === 'attack' || animName === 'hurt')
      ? Math.min(animMeta.frameCount - 1, rawFrame)
      : rawFrame % animMeta.frameCount;

    const idx = animMeta.startIndex + frameOffset;
    const col = idx % bossMeta.cols;
    const row = Math.floor(idx / bossMeta.cols);

    const scale = BOSS_STATS.scale;
    const defaultDir = bossMeta.defaultFacing === 'right' ? 1 : -1;
    const flip = defaultDir * boss.facing;

    ctx.save();
    ctx.translate(Math.round(boss.x), Math.round(boss.y));
    if (boss.state === 'blink' && !boss.attack.active) {
      ctx.globalAlpha = 0.55;
    }
    ctx.scale(flip * scale, scale);
    ctx.drawImage(
      sheet,
      col * bossMeta.frameWidth, row * bossMeta.frameHeight, bossMeta.frameWidth, bossMeta.frameHeight,
      -animMeta.anchorX, -animMeta.anchorY, bossMeta.frameWidth, bossMeta.frameHeight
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
      -animMeta.anchorX, -animMeta.anchorY, bossMeta.frameWidth, bossMeta.frameHeight
    );
    ctx.restore();
  }
}
