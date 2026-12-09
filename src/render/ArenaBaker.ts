import { ARENA_RADIUS_X, ARENA_RADIUS_Y } from '../combat/FrameData';
import type { LoadedAssets } from '../engine/Types';

export interface BrazierPos {
  x: number;
  y: number;
}

export const BRAZIERS: readonly BrazierPos[] = [
  { x: -195, y: -125 },
  { x: 195, y: -125 },
  { x: -195, y: 125 },
  { x: 195, y: 125 }
];

export const ARENA_BAKE_W = 720;
export const ARENA_BAKE_H = 520;

export function bakeSanctuaryArena(assets: LoadedAssets): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = ARENA_BAKE_W;
  canvas.height = ARENA_BAKE_H;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const cx = ARENA_BAKE_W / 2;
  const cy = ARENA_BAKE_H / 2;

  // Deep abyss void background
  ctx.fillStyle = '#09080c';
  ctx.fillRect(0, 0, ARENA_BAKE_W, ARENA_BAKE_H);

  // Octagonal/elliptical obsidian-stone floor mask
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, ARENA_RADIUS_X + 26, ARENA_RADIUS_Y + 26, 0, 0, Math.PI * 2);
  ctx.clip();

  // Tile 0x72 floor tiles (16x16 at 16,64..48,96) scaled 2x -> 32x32
  const ts = assets.dungeonTileset;
  const floorCoords = [
    [16, 64], [32, 64], [48, 64],
    [16, 80], [32, 80], [48, 80],
    [16, 96], [32, 96]
  ];
  const tileDraw = 32;
  let seed = 1337;
  for (let y = 0; y < ARENA_BAKE_H; y += tileDraw) {
    for (let x = 0; x < ARENA_BAKE_W; x += tileDraw) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const idx = (seed % 10 < 7) ? 0 : (seed % floorCoords.length);
      const [sx, sy] = floorCoords[idx];
      ctx.drawImage(ts, sx, sy, 16, 16, x, y, tileDraw, tileDraw);
    }
  }

  // Darken & desaturate floor (~18% darker, softer seam contrast)
  ctx.fillStyle = 'rgba(8, 8, 13, 0.70)';
  ctx.fillRect(0, 0, ARENA_BAKE_W, ARENA_BAKE_H);

  // Subtle radial darkness falloff toward outer rim (pre-baked once at startup)
  const rimGrad = ctx.createRadialGradient(cx, cy, 70, cx, cy, ARENA_RADIUS_X + 26);
  rimGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  rimGrad.addColorStop(0.65, 'rgba(6, 5, 10, 0.25)');
  rimGrad.addColorStop(1, 'rgba(4, 3, 7, 0.72)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(0, 0, ARENA_BAKE_W, ARENA_BAKE_H);

  // Subtle carved ritual ring in center of sanctuary
  ctx.strokeStyle = 'rgba(195, 160, 90, 0.10)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 130, 88, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(195, 160, 90, 0.06)';
  ctx.beginPath();
  ctx.ellipse(cx, cy, 195, 132, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Outer stone rim border
  ctx.strokeStyle = '#25222d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.ellipse(cx, cy, ARENA_RADIUS_X + 26, ARENA_RADIUS_Y + 26, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#14121a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(cx, cy, ARENA_RADIUS_X + 33, ARENA_RADIUS_Y + 33, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4 Corner stone columns/braziers from 0x72 tileset (80, 80, 16, 48)
  for (let i = 0; i < BRAZIERS.length; i++) {
    const b = BRAZIERS[i];
    const bx = cx + b.x;
    const by = cy + b.y;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(bx, by + 2, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(ts, 80, 80, 16, 48, bx - 12, by - 46, 24, 52);
  }

  return canvas;
}
