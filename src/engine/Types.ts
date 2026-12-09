export type GamePhase = 'title' | 'playing' | 'victory' | 'death';

export type ActionType = 'slash' | 'roll' | 'parry' | 'flask';

export type FacingDir = 1 | -1;

export interface StripAnimMeta {
  sheet: string;
  sheetWidth: number;
  sheetHeight: number;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  anchorX: number;
  anchorY: number;
}

export interface GridAnimMeta {
  startIndex: number;
  frameCount: number;
  anchorX: number;
  anchorY: number;
}

export interface GridVfxMeta {
  sheet: string;
  sheetWidth: number;
  sheetHeight: number;
  cols: number;
  rows: number;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
}

export interface AssetManifest {
  knight: {
    defaultFacing: 'right' | 'left';
    animations: Record<string, StripAnimMeta>;
  };
  boss: {
    defaultFacing: 'right' | 'left';
    sheet: string;
    sheetWidth: number;
    sheetHeight: number;
    cols: number;
    rows: number;
    frameWidth: number;
    frameHeight: number;
    animations: Record<string, GridAnimMeta>;
  };
  dungeon: {
    floor: { sheet: string; width: number; height: number };
    walls: { sheet: string; width: number; height: number };
    tileset: { sheet: string; width: number; height: number };
  };
  vfx: {
    explosionSmall: GridVfxMeta;
    darkBurst: GridVfxMeta;
    darkPillar: GridVfxMeta;
    impactGold: GridVfxMeta;
    impactPurple: GridVfxMeta;
  };
  sfx: Record<string, string>;
}

export interface LoadedAssets {
  manifest: AssetManifest;
  knightSheets: Record<string, HTMLImageElement>;
  knightFlashSheets: Record<string, HTMLCanvasElement>;
  bossSheet: HTMLImageElement;
  bossFlashSheet: HTMLCanvasElement;
  dungeonFloor: HTMLImageElement;
  dungeonTileset: HTMLImageElement;
  vfxExplosion: HTMLImageElement;
  vfxDarkBurst: HTMLImageElement;
  vfxDarkPillar: HTMLImageElement;
  vfxImpactGold: HTMLImageElement;
  vfxImpactPurple: HTMLImageElement;
}

export interface AttackSector {
  active: boolean;
  originX: number;
  originY: number;
  dirX: number;
  dirY: number;
  radius: number;
  cosHalfAngle: number;
  damage: number;
  poiseDamage: number;
  parryable: boolean;
  hitId: number;
}

export interface DuelStats {
  elapsedSec: number;
  parries: number;
  flasksUsed: number;
  ripostes: number;
}
