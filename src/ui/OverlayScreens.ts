import type { DuelStats, GamePhase } from '../engine/Types';

export class OverlayScreens {
  private readonly titleEl: HTMLDivElement;
  private readonly endEl: HTMLDivElement;
  private readonly endTitle: HTMLHeadingElement;
  private readonly endStats: HTMLDivElement;

  constructor(uiLayer: HTMLElement, onStart: () => void, onRematch: () => void) {
    // Minimalist atmospheric Title screen
    this.titleEl = document.createElement('div');
    this.titleEl.style.cssText =
      'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(12,10,16,0.55),rgba(6,5,9,0.92));pointer-events:auto;cursor:pointer;text-align:center;padding:24px;';
    this.titleEl.innerHTML = `
      <div style="font-size:11px;letter-spacing:4px;color:#b89b5e;margin-bottom:10px;">SANCTUARY OF CINDERS</div>
      <h1 style="font-size:clamp(28px,6vw,48px);letter-spacing:5px;color:#efe7d6;text-shadow:0 4px 18px #000;font-weight:normal;">ASHEN SANCTUARY</h1>
      <div style="width:140px;height:1px;background:linear-gradient(90deg,transparent,#eaaa00,transparent);margin:18px 0;"></div>
      <div style="font-size:13px;letter-spacing:3px;color:#eaaa00;">TAP TO ENTER THE SANCTUARY</div>
      <div style="margin-top:22px;font-size:11px;letter-spacing:1.2px;color:#8e867a;font-family:sans-serif;max-width:380px;line-height:1.6;">
        PC: WASD Move · J / Click Slash · Space Roll · K / R-Click Parry · R Flask
      </div>
    `;
    this.titleEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onStart();
    });

    // Death / Victory Overlay (400ms dramatic fade-in)
    this.endEl = document.createElement('div');
    this.endEl.style.cssText =
      'position:absolute;inset:0;display:none;opacity:0;transition:opacity 400ms ease-out;flex-direction:column;align-items:center;justify-content:center;background:rgba(6,5,9,0.84);pointer-events:auto;text-align:center;padding:24px;';

    this.endTitle = document.createElement('h2');
    this.endTitle.style.cssText = 'font-size:clamp(30px,6vw,50px);letter-spacing:6px;font-weight:normal;margin-bottom:12px;';

    this.endStats = document.createElement('div');
    this.endStats.style.cssText = 'font-size:13px;letter-spacing:1.5px;color:#b9b0a2;font-family:sans-serif;margin-bottom:24px;line-height:1.8;';

    const rematchBtn = document.createElement('button');
    rematchBtn.type = 'button';
    rematchBtn.textContent = 'REMATCH';
    rematchBtn.style.cssText =
      'padding:14px 36px;font-size:14px;letter-spacing:3px;font-family:Georgia,serif;color:#ffd166;background:rgba(22,18,26,0.92);border:1.5px solid #eaaa00;cursor:pointer;touch-action:manipulation;';
    rematchBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onRematch();
    });

    this.endEl.append(this.endTitle, this.endStats, rematchBtn);
    uiLayer.append(this.titleEl, this.endEl);
  }

  setPhase(phase: GamePhase, stats?: DuelStats): void {
    this.titleEl.style.display = phase === 'title' ? 'flex' : 'none';
    if (phase === 'victory' || phase === 'death') {
      this.endEl.style.display = 'flex';
      this.endEl.style.opacity = '0';
      requestAnimationFrame(() => { this.endEl.style.opacity = '1'; });
      if (phase === 'victory') {
        this.endTitle.textContent = 'ASHES CLAIMED';
        this.endTitle.style.color = '#eaaa00';
      } else {
        this.endTitle.textContent = 'YOU FELL';
        this.endTitle.style.color = '#c9343e';
      }
      if (stats) {
        this.endStats.textContent =
          `Time: ${stats.elapsedSec.toFixed(1)}s  ·  Parries: ${stats.parries}  ·  Ripostes: ${stats.ripostes}  ·  Flasks Used: ${stats.flasksUsed}`;
      }
    } else {
      this.endEl.style.display = 'none';
    }
  }
}
