export interface Particle {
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
  color: string;
  glow: boolean;
}

export interface Afterimage {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  anim: string;
  frame: number;
  life: number;
  maxLife: number;
}

export interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

export interface SplashRing {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxR: number;
  color: string;
  lineWidth: number;
}

export interface SlashArc {
  active: boolean;
  x: number;
  y: number;
  angle: number;
  arcSpan: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  dir: 1 | -1;
}

export interface GroundHazard {
  active: boolean;
  kind: 'sigil' | 'ashline' | 'tether' | 'crack';
  x: number;
  y: number;
  x2: number;
  y2: number;
  radius: number;
  timer: number;
  duration: number;
  detonated: boolean;
  damage: number;
}

export class WorldPools {
  readonly particles: Particle[] = [];
  readonly afterimages: Afterimage[] = [];
  readonly rain: RainDrop[] = [];
  readonly rings: SplashRing[] = [];
  readonly slashArcs: SlashArc[] = [];
  readonly hazards: GroundHazard[] = [];

  constructor() {
    for (let i = 0; i < 160; i++) {
      this.particles.push({
        active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
        life: 0, maxLife: 1, size: 2, color: '#eaaa00', glow: false
      });
    }
    for (let i = 0; i < 24; i++) {
      this.afterimages.push({
        active: false, x: 0, y: 0, facing: 1, anim: 'roll', frame: 0, life: 0, maxLife: 0.22
      });
    }
    for (let i = 0; i < 90; i++) {
      this.rain.push({
        x: (Math.random() - 0.5) * 900,
        y: (Math.random() - 0.5) * 600,
        len: 10 + Math.random() * 10,
        speed: 440 + Math.random() * 160,
        alpha: 0.14 + Math.random() * 0.16
      });
    }
    for (let i = 0; i < 48; i++) {
      this.rings.push({
        active: false, x: 0, y: 0, life: 0, maxLife: 0.35, maxR: 12, color: '#8aa4b8', lineWidth: 1.5
      });
    }
    for (let i = 0; i < 12; i++) {
      this.slashArcs.push({
        active: false, x: 0, y: 0, angle: 0, arcSpan: 1.8, radius: 48, life: 0, maxLife: 0.16, color: '#f2e8cf', dir: 1
      });
    }
    for (let i = 0; i < 36; i++) {
      this.hazards.push({
        active: false, kind: 'sigil', x: 0, y: 0, x2: 0, y2: 0,
        radius: 36, timer: 0, duration: 0.75, detonated: false, damage: 28
      });
    }
  }

  reset(): void {
    for (let i = 0; i < this.particles.length; i++) this.particles[i].active = false;
    for (let i = 0; i < this.afterimages.length; i++) this.afterimages[i].active = false;
    for (let i = 0; i < this.rings.length; i++) this.rings[i].active = false;
    for (let i = 0; i < this.slashArcs.length; i++) this.slashArcs[i].active = false;
    for (let i = 0; i < this.hazards.length; i++) this.hazards[i].active = false;
  }

  spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    maxLife: number, size: number, color: string, glow = false
  ): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) {
        p.active = true;
        p.x = x; p.y = y; p.z = z;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.life = 0; p.maxLife = maxLife;
        p.size = size; p.color = color; p.glow = glow;
        return;
      }
    }
  }

  spawnAfterimage(x: number, y: number, facing: 1 | -1, anim: string, frame: number): void {
    for (let i = 0; i < this.afterimages.length; i++) {
      const a = this.afterimages[i];
      if (!a.active) {
        a.active = true;
        a.x = x; a.y = y; a.facing = facing;
        a.anim = anim; a.frame = frame;
        a.life = 0; a.maxLife = 0.22;
        return;
      }
    }
  }

  spawnRing(x: number, y: number, maxR: number, maxLife: number, color: string, lineWidth = 1.5): void {
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) {
        r.active = true;
        r.x = x; r.y = y; r.maxR = maxR;
        r.life = 0; r.maxLife = maxLife;
        r.color = color; r.lineWidth = lineWidth;
        return;
      }
    }
  }

  spawnSlashArc(x: number, y: number, angle: number, arcSpan: number, radius: number, color: string, dir: 1 | -1): void {
    for (let i = 0; i < this.slashArcs.length; i++) {
      const s = this.slashArcs[i];
      if (!s.active) {
        s.active = true;
        s.x = x; s.y = y; s.angle = angle;
        s.arcSpan = arcSpan; s.radius = radius;
        s.life = 0; s.maxLife = 0.16;
        s.color = color; s.dir = dir;
        return;
      }
    }
  }

  spawnHazard(
    kind: 'sigil' | 'ashline' | 'tether' | 'crack',
    x: number, y: number, x2: number, y2: number,
    radius: number, duration: number, damage: number
  ): void {
    for (let i = 0; i < this.hazards.length; i++) {
      const h = this.hazards[i];
      if (!h.active) {
        h.active = true;
        h.kind = kind;
        h.x = x; h.y = y; h.x2 = x2; h.y2 = y2;
        h.radius = radius; h.timer = 0; h.duration = duration;
        h.detonated = false; h.damage = damage;
        return;
      }
    }
  }
}
