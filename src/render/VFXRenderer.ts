import { ARENA_RADIUS_X, ARENA_RADIUS_Y } from '../combat/FrameData';
import type { WorldPools } from '../engine/ObjectPool';
import type { AshenBringer } from '../entities/AshenBringer';
import type { Knight } from '../entities/Knight';
import { BRAZIERS } from './ArenaBaker';

export class VFXRenderer {
  private readonly lightSprite: HTMLCanvasElement;
  private readonly crimsonLightSprite: HTMLCanvasElement;
  private readonly vignetteSprite: HTMLCanvasElement;
  private vigW = 0;
  private vigH = 0;

  constructor() {
    this.lightSprite = this.createTorchLightCanvas(false);
    this.crimsonLightSprite = this.createTorchLightCanvas(true);
    this.vignetteSprite = document.createElement('canvas');
  }

  updateAmbient(dt: number, pools: WorldPools, phase: 1 | 2): void {
    // Update rain streaks
    const wind = phase === 2 ? -95 : -65;
    const mult = phase === 2 ? 1.25 : 1;
    for (let i = 0; i < pools.rain.length; i++) {
      const r = pools.rain[i];
      r.x += wind * dt;
      r.y += r.speed * mult * dt;
      if (r.y > ARENA_RADIUS_Y + 60) {
        if (Math.abs(r.x) < ARENA_RADIUS_X && Math.random() < 0.35) {
          pools.spawnRing(r.x, (Math.random() - 0.5) * ARENA_RADIUS_Y * 1.6, 7, 0.25, 'rgba(165, 190, 215, 0.45)', 1);
        }
        r.y = -ARENA_RADIUS_Y - 80 - Math.random() * 80;
        r.x = (Math.random() - 0.5) * 760;
      }
    }

    // Spawn drifting embers from braziers (gold P1 -> crimson-violet ember-storm P2)
    if (Math.random() < dt * (phase === 2 ? 36 : 13)) {
      const b = BRAZIERS[Math.floor(Math.random() * BRAZIERS.length)];
      const col = phase === 2
        ? (Math.random() < 0.65 ? '#ff3b2e' : '#a855f7')
        : (Math.random() < 0.5 ? '#eaaa00' : '#ff942e');
      pools.spawnParticle(
        b.x + (Math.random() - 0.5) * 14,
        b.y - 36,
        10,
        (phase === 2 ? -35 : 0) + (Math.random() - 0.5) * 22,
        -12 - Math.random() * 14,
        24 + Math.random() * 24,
        1.2 + Math.random() * 0.8,
        phase === 2 ? 2.4 : 2.0,
        col,
        true
      );
    }

    // Update pooled particles, rings, slash arcs, afterimages
    for (let i = 0; i < pools.particles.length; i++) {
      const p = pools.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) { p.active = false; continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.z = Math.max(0, p.z + p.vz * dt); p.vz -= 120 * dt;
    }
    for (let i = 0; i < pools.rings.length; i++) {
      const r = pools.rings[i];
      if (!r.active) continue;
      r.life += dt;
      if (r.life >= r.maxLife) r.active = false;
    }
    for (let i = 0; i < pools.slashArcs.length; i++) {
      const s = pools.slashArcs[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) s.active = false;
    }
    for (let i = 0; i < pools.afterimages.length; i++) {
      const a = pools.afterimages[i];
      if (!a.active) continue;
      a.life += dt;
      if (a.life >= a.maxLife) a.active = false;
    }
  }

  drawGroundLayer(ctx: CanvasRenderingContext2D, pools: WorldPools, time: number, phase: 1 | 2, litBraziers = 4): void {
    // Cracks, sigils, ashlines, tethers
    for (let i = 0; i < pools.hazards.length; i++) {
      const h = pools.hazards[i];
      if (!h.active) continue;
      const p = Math.min(1, h.timer / h.duration);

      if (h.kind === 'crack') {
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p) * 0.55;
        ctx.strokeStyle = '#120f16';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(h.x - 16, h.y - 4);
        ctx.lineTo(h.x, h.y + 3);
        ctx.lineTo(h.x + 18, h.y - 6);
        ctx.moveTo(h.x - 6, h.y + 10);
        ctx.lineTo(h.x + 8, h.y - 8);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'sigil') {
        ctx.save();
        ctx.strokeStyle = '#ff2a4b';
        ctx.fillStyle = `rgba(255, 42, 75, ${0.12 + p * 0.22})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(h.x, h.y, h.radius, h.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Inner crimson countdown expanding 0% -> 100% to exact detonation frame
        ctx.beginPath();
        ctx.ellipse(h.x, h.y, h.radius * p, h.radius * 0.72 * p, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'ashline') {
        ctx.save();
        ctx.strokeStyle = h.detonated ? '#ff2a4b' : `rgba(255, 42, 75, ${0.32 + p * 0.55})`;
        ctx.lineWidth = h.detonated ? 12 : 4 + p * 4;
        ctx.beginPath();
        ctx.moveTo(h.x, h.y);
        ctx.lineTo(h.x2, h.y2);
        ctx.stroke();
        ctx.restore();
      } else if (h.kind === 'tether') {
        ctx.save();
        ctx.strokeStyle = `rgba(199, 125, 255, ${0.4 + p * 0.5})`;
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(h.x, h.y - 12);
        ctx.lineTo(h.x2, h.y2 - 12);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Rain splash rings & parry shockwaves
    for (let i = 0; i < pools.rings.length; i++) {
      const r = pools.rings[i];
      if (!r.active) continue;
      const t = r.life / r.maxLife;
      const rad = r.maxR * t;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.beginPath();
      ctx.ellipse(r.x, r.y, rad, rad * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Torch floor light pools (pre-baked radial sprite, zero per-frame CanvasGradient)
    const sprite = phase === 2 ? this.crimsonLightSprite : this.lightSprite;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < Math.min(litBraziers, BRAZIERS.length); i++) {
      const b = BRAZIERS[i];
      const flick = 0.88 + Math.sin(time * 9 + i * 2.1) * 0.12;
      const size = (phase === 2 ? 195 : 160) * flick;
      ctx.globalAlpha = phase === 2 ? 0.48 : 0.36;
      ctx.drawImage(sprite, b.x - size * 0.5, b.y - size * 0.38, size, size * 0.72);
    }
    ctx.restore();
  }

  drawShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBossGlint(ctx: CanvasRenderingContext2D, boss: AshenBringer, time: number): void {
    if (!boss.glintActive) return;
    // Anchored strictly to Boss's raised blade tip
    const gx = boss.x + boss.facing * 52 + boss.tremorX;
    const gy = boss.y - 108;
    const pulse = 11 + Math.sin(time * 36) * 4;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#eaaa00';
    ctx.fillStyle = '#fff6d6';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(gx - pulse * 1.5, gy);
    ctx.lineTo(gx + pulse * 1.5, gy);
    ctx.moveTo(gx, gy - pulse * 1.5);
    ctx.lineTo(gx, gy + pulse * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawKnightParryShield(ctx: CanvasRenderingContext2D, knight: Knight): void {
    if (!knight.parryActive) return;
    ctx.save();
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(knight.x + knight.facing * 10, knight.y - 22, 18, knight.facing === 1 ? -1.1 : Math.PI - 1.1, knight.facing === 1 ? 1.1 : Math.PI + 1.1);
    ctx.stroke();
    ctx.restore();
  }

  drawForegroundVFX(ctx: CanvasRenderingContext2D, pools: WorldPools): void {
    // Slash crescent trails
    for (let i = 0; i < pools.slashArcs.length; i++) {
      const s = pools.slashArcs[i];
      if (!s.active) continue;
      const t = s.life / s.maxLife;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 5 * (1 - t) + 1.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, s.angle - s.arcSpan * 0.5, s.angle + s.arcSpan * 0.5);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (let i = 0; i < pools.particles.length; i++) {
      const p = pools.particles[i];
      if (!p.active) continue;
      const alpha = 1 - p.life / p.maxLife;
      ctx.save();
      if (p.glow) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.z - p.size * 0.5, p.size, p.size);
      ctx.restore();
    }

    // Diagonal rain streaks
    ctx.save();
    ctx.strokeStyle = '#9bb5cc';
    ctx.lineWidth = 1;
    for (let i = 0; i < pools.rain.length; i++) {
      const r = pools.rain[i];
      ctx.globalAlpha = r.alpha;
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 2.5, r.y + r.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawVignette(ctx: CanvasRenderingContext2D, w: number, h: number, phase: 1 | 2): void {
    if (this.vigW !== w || this.vigH !== h) {
      this.vigW = w;
      this.vigH = h;
      this.vignetteSprite.width = w;
      this.vignetteSprite.height = h;
      const vctx = this.vignetteSprite.getContext('2d')!;
      const grad = vctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(5,4,8,0.82)');
      vctx.fillStyle = grad;
      vctx.fillRect(0, 0, w, h);
    }
    ctx.save();
    ctx.globalAlpha = phase === 2 ? 1.0 : 0.88;
    ctx.drawImage(this.vignetteSprite, 0, 0);
    ctx.restore();
  }

  private createTorchLightCanvas(crimson: boolean): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    if (crimson) {
      g.addColorStop(0, 'rgba(255, 59, 46, 0.95)');
      g.addColorStop(0.5, 'rgba(168, 85, 247, 0.36)');
      g.addColorStop(1, 'rgba(168, 85, 247, 0)');
    } else {
      g.addColorStop(0, 'rgba(255, 175, 64, 0.95)');
      g.addColorStop(0.45, 'rgba(234, 170, 0, 0.35)');
      g.addColorStop(1, 'rgba(234, 170, 0, 0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return c;
  }
}
