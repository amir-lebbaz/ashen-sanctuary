import { KNIGHT_FRAMES } from '../combat/FrameData';
import type { StripAnimMeta } from '../engine/Types';
import type { Knight } from '../entities/Knight';

export function getKnightFrame(knight: Knight, animName: string, meta: StripAnimMeta): number {
  if (animName === 'attack1' || animName === 'attack2') {
    const f = knight.state === 'riposte'
      ? KNIGHT_FRAMES.riposte
      : animName === 'attack2'
        ? KNIGHT_FRAMES.slash2
        : KNIGHT_FRAMES.slash1;
    const total = f.startup + f.active + f.recovery;
    const p = Math.min(0.999, knight.stateTimer / total);
    // Non-linear snappy pacing: 30% windup, 25% ultra-fast strike, 45% grounded follow-through
    const last = meta.frameCount - 1;
    if (p < 0.30) return 0;
    if (p < 0.55) {
      const sp = (p - 0.30) / 0.25;
      return Math.min(last, 1 + Math.floor(sp * Math.max(1, last - 1)));
    }
    const rp = (p - 0.55) / 0.45;
    return Math.min(last, Math.max(1, last - 1) + Math.floor(rp * 2));
  }

  const fps = animName === 'roll' ? 24 : 10;
  const rawFrame = Math.floor(knight.animTime * fps);
  return (animName === 'death' || animName === 'roll')
    ? Math.min(meta.frameCount - 1, rawFrame)
    : rawFrame % meta.frameCount;
}

export function drawKnightWeaponSmear(ctx: CanvasRenderingContext2D, knight: Knight): void {
  if (knight.state !== 'slash1' && knight.state !== 'slash2' && knight.state !== 'riposte') return;
  const f = knight.state === 'riposte'
    ? KNIGHT_FRAMES.riposte
    : knight.state === 'slash2'
      ? KNIGHT_FRAMES.slash2
      : KNIGHT_FRAMES.slash1;
  if (knight.stateTimer < f.startup || knight.stateTimer > f.startup + f.active + 0.08) return;

  const p = (knight.stateTimer - f.startup) / (f.active + 0.08);
  const alpha = Math.max(0, 1 - p) * 0.78;
  const ang = Math.atan2(knight.aimY, knight.aimX);
  const rad = knight.state === 'slash2' ? 40 : 35;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = knight.state === 'riposte' ? '#fff6d6' : '#e6eef8';
  ctx.lineWidth = (1 - p) * 7 + 2;
  ctx.beginPath();
  ctx.arc(knight.x + knight.aimX * 10, knight.y - 18 + knight.aimY * 6, rad, ang - 1.15, ang + 1.15);
  ctx.stroke();
  ctx.restore();
}
