import { BossMusic } from '../audio/BossMusic';
import { SoundEngine } from '../audio/SoundEngine';
import { CombatSystem, type CombatEvents } from '../combat/CombatSystem';
import { BOSS_ATTACKS, FIXED_DT, KNIGHT_STATS, MAX_FRAME_DT } from '../combat/FrameData';
import { AshenBringer } from '../entities/AshenBringer';
import { Knight } from '../entities/Knight';
import { ARENA_BAKE_H, ARENA_BAKE_W, bakeSanctuaryArena } from '../render/ArenaBaker';
import { BattleScars } from '../render/BattleScars';
import { BossCinematics } from '../render/BossCinematics';
import { Camera } from '../render/Camera';
import { SpellVFX } from '../render/SpellVFX';
import { SpriteRenderer } from '../render/SpriteRenderer';
import { VFXRenderer } from '../render/VFXRenderer';
import { HudRenderer } from '../ui/HudRenderer';
import { OverlayScreens } from '../ui/OverlayScreens';
import { TouchControls } from '../ui/TouchControls';
import { InputManager } from './InputManager';
import { WorldPools } from './ObjectPool';
import type { DuelStats, GamePhase, LoadedAssets } from './Types';

export class GameLoop {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: LoadedAssets;
  private arenaCanvas: HTMLCanvasElement;
  private scars: BattleScars;
  private readonly camera = new Camera();
  private readonly pools = new WorldPools();
  private readonly sound = new SoundEngine();
  private readonly music = new BossMusic();
  private readonly input: InputManager;
  private readonly knight = new Knight();
  private readonly boss = new AshenBringer();
  private readonly combat = new CombatSystem();
  private readonly sprites: SpriteRenderer;
  private readonly vfx = new VFXRenderer();
  private readonly spellVfx: SpellVFX;
  private readonly cinematics: BossCinematics;
  private readonly touch: TouchControls;
  private readonly hud: HudRenderer;
  private readonly overlays: OverlayScreens;

  private phase: GamePhase = 'title';
  private accumulator = 0;
  private lastTime = 0;
  private worldTime = 0;
  private endDelay = 0;
  private timeScale = 1.0;
  private lungeGhostAccum = 0;
  private viewW = 844;
  private viewH = 390;
  private dpr = 1;

  private readonly stats: DuelStats = { elapsedSec: 0, parries: 0, flasksUsed: 0, ripostes: 0 };
  private readonly combatEvents: CombatEvents = { hitStop: 0, shakeMag: 0, shakeX: 0, shakeY: 0, punch: 0, vibrate: null, duckAudio: false };

  constructor(canvas: HTMLCanvasElement, uiLayer: HTMLElement, assets: LoadedAssets) {
    this.canvas = canvas;
    this.assets = assets;
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.arenaCanvas = bakeSanctuaryArena(assets);
    this.scars = new BattleScars(this.arenaCanvas);
    this.sprites = new SpriteRenderer(assets);
    this.spellVfx = new SpellVFX(assets);
    this.cinematics = new BossCinematics(uiLayer);
    this.input = new InputManager(() => this.sound.unlock(this.assets.manifest.sfx));
    this.touch = new TouchControls(uiLayer, this.input);
    this.hud = new HudRenderer(uiLayer, () => {
      const nextMuted = !this.music.isMuted();
      this.music.setMuted(nextMuted);
      this.sound.setMuted(nextMuted);
      return nextMuted;
    });
    this.overlays = new OverlayScreens(
      uiLayer,
      () => this.startDuel(),
      () => this.startDuel()
    );

    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => this.resize());
    window.visualViewport?.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => {
      if (this.phase === 'playing' && this.cinematics.introActive && this.cinematics.introTimer > 0.25) {
        this.cinematics.skipIntro();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (this.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        this.startDuel();
      } else if (this.phase === 'playing' && this.cinematics.introActive && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        this.cinematics.skipIntro();
      }
    });

    this.overlays.setPhase('title');
    this.lastTime = performance.now();
    requestAnimationFrame(this.frame);
  }

  resize(): void {
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.camera.resize(this.viewW, this.viewH);
  }

  private startDuel(): void {
    this.sound.unlock(this.assets.manifest.sfx);
    this.sound.setRainIntensity(1);
    const actx = this.sound.getContext();
    if (actx) this.music.start(actx);

    this.arenaCanvas = bakeSanctuaryArena(this.assets);
    this.scars = new BattleScars(this.arenaCanvas);
    this.knight.reset();
    this.boss.reset();
    this.combat.reset();
    this.pools.reset();
    this.spellVfx.reset();
    this.cinematics.startIntro();
    this.sound.playGlintChime();

    this.stats.elapsedSec = 0; this.stats.parries = 0; this.stats.flasksUsed = 0; this.stats.ripostes = 0;
    this.endDelay = 0; this.timeScale = 1.0; this.combatEvents.hitStop = 0;
    this.phase = 'playing';
    this.overlays.setPhase('playing');
    this.hud.setVisible(true);
    this.touch.setVisible(true);
    this.touch.setFlaskCount(KNIGHT_STATS.maxFlasks);
  }

  private readonly frame = (now: number): void => {
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(MAX_FRAME_DT, Math.max(0, rawDt));
    this.accumulator += dt;
    while (this.accumulator >= FIXED_DT) {
      this.step(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }
    this.render();
    requestAnimationFrame(this.frame);
  };

  private step(rawDt: number): void {
    const isDying = this.phase === 'playing' && (this.boss.state === 'death' || this.knight.state === 'death');
    this.timeScale = isDying ? 0.30 : 1.0;
    const dt = rawDt * this.timeScale;

    this.worldTime += dt;
    this.vfx.updateAmbient(dt, this.pools, this.boss.phase);
    this.spellVfx.update(dt);
    this.cinematics.update(rawDt);
    this.music.update(rawDt);

    if (this.phase !== 'playing') {
      this.camera.update(rawDt, this.knight.x, this.knight.y, this.boss.x, this.boss.y);
      return;
    }

    if (this.cinematics.introActive) {
      this.camera.addPunch(0.12 * (1 - this.cinematics.introTimer / this.cinematics.introDuration));
      this.camera.update(rawDt, this.boss.x, this.boss.y, this.boss.x, this.boss.y);
      this.hud.update(this.knight, this.boss);
      return;
    }

    if (this.combatEvents.hitStop > 0) {
      this.combatEvents.hitStop -= rawDt;
      this.camera.update(rawDt, this.knight.x, this.knight.y, this.boss.x, this.boss.y);
      return;
    }

    this.stats.elapsedSec += dt;
    this.input.update(dt);

    const prevFlasks = this.knight.flasks;
    this.knight.update(dt, this.input, this.pools, this.sound, this.boss.x, this.boss.y, this.boss.state === 'stagger');
    if (this.knight.flasks < prevFlasks) {
      this.stats.flasksUsed += 1;
      this.touch.setFlaskCount(this.knight.flasks);
    }

    this.boss.update(dt, this.knight.x, this.knight.y, this.pools, this.sound);
    if (this.boss.phase2JustTriggered) {
      this.cinematics.triggerPhase2Lightning();
      this.music.setPhase(2);
    }
    if (this.boss.state === 'lunge' && this.boss.attack.active) {
      this.lungeGhostAccum += dt;
      if (this.lungeGhostAccum >= 0.03) {
        this.lungeGhostAccum = 0;
        this.spellVfx.spawnBossGhost(this.boss.x, this.boss.y, this.boss.facing, 'attack', this.boss.animTime);
      }
    }

    if (this.boss.state === 'cleave3' && this.boss.dangerProgress > 0) {
      const ds = this.spellVfx.dangerSector;
      ds.active = true; ds.x = this.boss.x; ds.y = this.boss.y;
      ds.angle = Math.atan2(this.boss.aimY, this.boss.aimX);
      ds.halfAngle = Math.acos(BOSS_ATTACKS.cleave3Delayed.cosHalfAngle);
      ds.radius = BOSS_ATTACKS.cleave3Delayed.reach;
      ds.progress = this.boss.dangerProgress;
    } else {
      this.spellVfx.dangerSector.active = false;
    }

    this.combatEvents.shakeMag = 0; this.combatEvents.punch = 0; this.combatEvents.vibrate = null; this.combatEvents.duckAudio = false;
    this.combat.resolve(dt, this.knight, this.boss, this.pools, this.spellVfx, this.scars, this.sound, this.stats, this.combatEvents);
    if (this.combatEvents.duckAudio) this.music.duck();
    if (this.combatEvents.shakeMag > 0) this.camera.addShake(this.combatEvents.shakeMag, this.combatEvents.shakeX, this.combatEvents.shakeY);
    if (this.combatEvents.punch > 0) this.camera.addPunch(this.combatEvents.punch);
    if (this.combatEvents.vibrate !== null) {
      try { navigator.vibrate?.(this.combatEvents.vibrate); } catch { /* ignore */ }
    }

    const wideView = this.boss.state === 'cleave3' || this.boss.state === 'cast' || this.boss.state === 'phase2Roar';
    this.camera.update(rawDt, this.knight.x, this.knight.y, this.boss.x, this.boss.y, wideView);
    this.hud.update(this.knight, this.boss);

    if (isDying) {
      if (this.endDelay === 0) this.music.fadeOut();
      this.endDelay += rawDt;
      if (this.endDelay >= 1.15) {
        this.timeScale = 1.0;
        this.phase = this.boss.state === 'death' ? 'victory' : 'death';
        this.touch.setVisible(false);
        this.hud.setVisible(false);
        this.overlays.setPhase(this.phase, this.stats);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#09080c';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.save();
    ctx.translate(Math.round(this.viewW * 0.5 + this.camera.shakeX), Math.round(this.viewH * 0.5 + this.camera.shakeY));
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-Math.round(this.camera.x), -Math.round(this.camera.y));

    ctx.drawImage(this.arenaCanvas, -ARENA_BAKE_W * 0.5, -ARENA_BAKE_H * 0.5);
    this.vfx.drawGroundLayer(ctx, this.pools, this.worldTime, this.boss.phase, this.cinematics.litBraziers);
    this.spellVfx.drawDangerSector(ctx);
    this.spellVfx.drawFlaskAura(ctx, this.knight);

    for (let i = 0; i < this.pools.afterimages.length; i++) {
      const a = this.pools.afterimages[i];
      if (a.active) this.sprites.drawKnightAfterimage(ctx, a.x, a.y, a.facing, a.anim, a.frame, (1 - a.life / a.maxLife) * 0.58);
    }
    for (let i = 0; i < this.spellVfx.bossGhosts.length; i++) {
      const g = this.spellVfx.bossGhosts[i];
      if (g.active) this.sprites.drawBossGhost(ctx, g.x, g.y, g.facing, g.anim, g.animTime, 1 - g.life / g.maxLife);
    }

    this.vfx.drawShadow(ctx, this.knight.x, this.knight.y + 1, 14, 6);
    this.vfx.drawShadow(ctx, this.boss.x, this.boss.y + 2, 34, 13);

    if (this.knight.y <= this.boss.y) {
      this.sprites.drawKnight(ctx, this.knight);
      this.vfx.drawKnightParryShield(ctx, this.knight);
      this.sprites.drawBoss(ctx, this.boss);
      this.vfx.drawBossGlint(ctx, this.boss, this.worldTime);
    } else {
      this.sprites.drawBoss(ctx, this.boss);
      this.vfx.drawBossGlint(ctx, this.boss, this.worldTime);
      this.sprites.drawKnight(ctx, this.knight);
      this.vfx.drawKnightParryShield(ctx, this.knight);
    }

    this.spellVfx.drawRiposteReticle(ctx, this.boss, this.worldTime);
    this.vfx.drawForegroundVFX(ctx, this.pools);
    this.spellVfx.drawForegroundBursts(ctx);
    ctx.restore();

    this.vfx.drawVignette(ctx, this.viewW, this.viewH, this.boss.phase);
    this.spellVfx.drawScreenFlash(ctx, this.viewW, this.viewH);
    this.cinematics.drawLightning(ctx, this.viewW, this.viewH);
  }
}
