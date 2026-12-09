import { ARENA_BAKE_H, ARENA_BAKE_W } from './ArenaBaker';

export class BattleScars {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(arenaCanvas: HTMLCanvasElement) {
    this.ctx = arenaCanvas.getContext('2d')!;
  }

  stampScorch(worldX: number, worldY: number, radius: number, emberGlow = false): void {
    const cx = ARENA_BAKE_W * 0.5 + worldX;
    const cy = ARENA_BAKE_H * 0.5 + worldY;
    const ctx = this.ctx;

    ctx.save();
    ctx.fillStyle = 'rgba(7, 5, 10, 0.52)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius, radius * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(18, 12, 18, 0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 0.58, radius * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    if (emberGlow) {
      ctx.strokeStyle = 'rgba(255, 105, 36, 0.28)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const a = i * 1.55 + (worldX * 0.03);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a) * radius * 0.72, cy + Math.sin(a) * radius * 0.46);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  stampFissure(worldX: number, worldY: number, dirX: number, dirY: number, len = 48): void {
    const cx = ARENA_BAKE_W * 0.5 + worldX;
    const cy = ARENA_BAKE_H * 0.5 + worldY;
    const ctx = this.ctx;

    ctx.save();
    ctx.strokeStyle = '#08060c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - dirX * 8, cy - dirY * 6);
    const midX = cx + dirX * len * 0.45 + (Math.random() - 0.5) * 12;
    const midY = cy + dirY * len * 0.32 + (Math.random() - 0.5) * 8;
    const endX = cx + dirX * len;
    const endY = cy + dirY * len * 0.68;
    ctx.lineTo(midX, midY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    // Faint glowing ember vein inside fissure
    ctx.strokeStyle = 'rgba(255, 92, 32, 0.34)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(midX, midY);
    ctx.stroke();

    // Side branch cracks
    ctx.strokeStyle = 'rgba(10, 8, 14, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(midX, midY);
    ctx.lineTo(midX + dirY * 14, midY - dirX * 10);
    ctx.moveTo(midX, midY);
    ctx.lineTo(midX - dirY * 12, midY + dirX * 9);
    ctx.stroke();
    ctx.restore();
  }
}
