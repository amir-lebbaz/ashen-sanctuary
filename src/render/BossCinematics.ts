export class BossCinematics {
  introActive = false;
  introTimer = 0;
  readonly introDuration = 1.6;
  litBraziers = 4;
  lightningAlpha = 0;

  private phase2BarTimer = 0;
  private readonly bannerEl: HTMLDivElement;
  private readonly topBar: HTMLDivElement;
  private readonly bottomBar: HTMLDivElement;

  constructor(uiLayer: HTMLElement) {
    this.topBar = document.createElement('div');
    this.topBar.style.cssText =
      'position:absolute;top:0;left:0;right:0;height:10dvh;background:#050408;transform:translateY(-100%);transition:transform 300ms ease-out;pointer-events:none;z-index:14;';
    this.bottomBar = document.createElement('div');
    this.bottomBar.style.cssText =
      'position:absolute;bottom:0;left:0;right:0;height:10dvh;background:#050408;transform:translateY(100%);transition:transform 300ms ease-out;pointer-events:none;z-index:14;';

    this.bannerEl = document.createElement('div');
    this.bannerEl.style.cssText =
      'position:absolute;top:max(18px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);text-align:center;pointer-events:none;opacity:0;transition:opacity 280ms ease;z-index:15;';
    this.bannerEl.innerHTML = `
      <div style="font-size:clamp(18px,3.5vw,28px);letter-spacing:5px;color:#f2e8cf;text-shadow:0 3px 14px #000;">THE ASHEN BRINGER</div>
      <div style="width:180px;height:1px;margin:6px auto;background:linear-gradient(90deg,transparent,#eaaa00,transparent);"></div>
      <div style="font-size:11px;letter-spacing:3px;color:#c9a65b;text-shadow:0 2px 6px #000;">WARDEN OF THE HOLLOW FLAME</div>
    `;
    uiLayer.append(this.topBar, this.bottomBar, this.bannerEl);
  }

  startIntro(): void {
    this.introActive = true;
    this.introTimer = 0;
    this.litBraziers = 0;
    this.lightningAlpha = 0;
    this.phase2BarTimer = 0;
    this.bannerEl.style.opacity = '1';
    this.setLetterbox(true);
  }

  skipIntro(): void {
    if (!this.introActive) return;
    this.introActive = false;
    this.litBraziers = 4;
    this.bannerEl.style.opacity = '0';
    if (this.phase2BarTimer <= 0) this.setLetterbox(false);
  }

  triggerPhase2Lightning(): void {
    this.lightningAlpha = 0.72;
    this.phase2BarTimer = 1.3;
    this.setLetterbox(true);
  }

  update(dt: number): void {
    if (this.lightningAlpha > 0) {
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.2);
    }
    if (this.phase2BarTimer > 0) {
      this.phase2BarTimer -= dt;
      if (this.phase2BarTimer <= 0 && !this.introActive) {
        this.setLetterbox(false);
      }
    }
    if (!this.introActive) return;

    this.introTimer += dt;
    this.litBraziers = Math.min(4, Math.floor(this.introTimer / 0.25) + 1);
    if (this.introTimer >= this.introDuration - 0.28) {
      this.bannerEl.style.opacity = '0';
    }
    if (this.introTimer >= this.introDuration) {
      this.skipIntro();
    }
  }

  drawLightning(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    if (this.lightningAlpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = this.lightningAlpha;
    ctx.fillStyle = '#e8d8ff';
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  private setLetterbox(active: boolean): void {
    this.topBar.style.transform = active ? 'translateY(0)' : 'translateY(-100%)';
    this.bottomBar.style.transform = active ? 'translateY(0)' : 'translateY(100%)';
  }
}
