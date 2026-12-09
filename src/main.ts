import { GameLoop } from './engine/GameLoop';
import type { AssetManifest, LoadedAssets } from './engine/Types';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function createWhiteFlashSheet(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff5e6';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

async function loadAllAssets(): Promise<LoadedAssets> {
  const res = await fetch('./assets/manifest.json');
  if (!res.ok) throw new Error('Failed to load assets/manifest.json');
  const manifest = (await res.json()) as AssetManifest;

  const knightSheets: Record<string, HTMLImageElement> = {};
  const knightFlashSheets: Record<string, HTMLCanvasElement> = {};

  const animEntries = Object.entries(manifest.knight.animations);
  const knightPromises = animEntries.map(async ([name, meta]) => {
    const img = await loadImage(`./${meta.sheet}`);
    knightSheets[name] = img;
    knightFlashSheets[name] = createWhiteFlashSheet(img);
  });

  const [
    bossSheet,
    dungeonFloor,
    dungeonTileset,
    vfxExplosion,
    vfxDarkBurst,
    vfxDarkPillar,
    vfxImpactGold,
    vfxImpactPurple
  ] = await Promise.all([
    loadImage(`./${manifest.boss.sheet}`),
    loadImage(`./${manifest.dungeon.floor.sheet}`),
    loadImage(`./${manifest.dungeon.tileset.sheet}`),
    loadImage(`./${manifest.vfx.explosionSmall.sheet}`),
    loadImage(`./${manifest.vfx.darkBurst.sheet}`),
    loadImage(`./${manifest.vfx.darkPillar.sheet}`),
    loadImage(`./${manifest.vfx.impactGold.sheet}`),
    loadImage(`./${manifest.vfx.impactPurple.sheet}`),
    ...knightPromises
  ]);

  return {
    manifest,
    knightSheets,
    knightFlashSheets,
    bossSheet,
    bossFlashSheet: createWhiteFlashSheet(bossSheet),
    dungeonFloor,
    dungeonTileset,
    vfxExplosion,
    vfxDarkBurst,
    vfxDarkPillar,
    vfxImpactGold,
    vfxImpactPurple
  };
}

async function boot(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
  const uiLayer = document.getElementById('ui-layer') as HTMLElement | null;
  if (!canvas || !uiLayer) throw new Error('Missing #game-canvas or #ui-layer');

  const assets = await loadAllAssets();
  new GameLoop(canvas, uiLayer, assets);
}

void boot();
