import { ARENA_RADIUS_X, ARENA_RADIUS_Y } from '../combat/FrameData';
import type { AttackSector, FacingDir } from '../engine/Types';

export interface ArenaBody {
  x: number;
  y: number;
  aimX: number;
  aimY: number;
  facing: FacingDir;
}

export function clampToArena(body: ArenaBody): void {
  const nx = body.x / ARENA_RADIUS_X;
  const ny = body.y / ARENA_RADIUS_Y;
  const d = Math.hypot(nx, ny);
  if (d > 1) {
    body.x = (nx / d) * ARENA_RADIUS_X;
    body.y = (ny / d) * ARENA_RADIUS_Y;
  }
}

export function faceTarget(body: ArenaBody, tx: number, ty: number, minDist = 4): void {
  const dx = tx - body.x;
  const dy = ty - body.y;
  const len = Math.hypot(dx, dy);
  if (len > minDist) {
    body.aimX = dx / len;
    body.aimY = dy / len;
    body.facing = dx >= 0 ? 1 : -1;
  }
}

export function setAttackSector(
  sector: AttackSector,
  originX: number,
  originY: number,
  dirX: number,
  dirY: number,
  radius: number,
  cosHalfAngle: number,
  damage: number,
  poiseDamage: number,
  parryable: boolean,
  hitId: number
): void {
  sector.active = true;
  sector.originX = originX;
  sector.originY = originY;
  sector.dirX = dirX;
  sector.dirY = dirY;
  sector.radius = radius;
  sector.cosHalfAngle = cosHalfAngle;
  sector.damage = damage;
  sector.poiseDamage = poiseDamage;
  sector.parryable = parryable;
  sector.hitId = hitId;
}
