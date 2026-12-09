import { BOSS_STATS, KNIGHT_STATS } from '../combat/FrameData';
import type { AshenBringer } from '../entities/AshenBringer';
import type { Knight } from '../entities/Knight';

const SVG_VOL_ON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
const SVG_VOL_OFF = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;

export class HudRenderer {
  readonly root: HTMLDivElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly hpFill: HTMLDivElement;
  private readonly hpDrain: HTMLDivElement;
  private readonly stamFill: HTMLDivElement;
  private readonly flaskPips: HTMLSpanElement[] = [];

  private readonly bossContainer: HTMLDivElement;
  private readonly bossHpFill: HTMLDivElement;
  private readonly bossHpDrain: HTMLDivElement;
  private readonly bossPostureFill: HTMLDivElement;

  private lastHpPct = -1;
  private lastDrainPct = -1;
  private lastStamPct = -1;
  private lastFlasks = -1;
  private lastBossHpPct = -1;
  private lastBossDrainPct = -1;
  private lastPosturePct = -1;

  constructor(uiLayer: HTMLElement, onToggleMute?: () => boolean) {
    this.root = document.createElement('div');
    this.root.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none;';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.setAttribute('aria-label', 'Toggle Audio');
    this.muteBtn.style.cssText =
      'position:absolute;top:max(14px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));width:36px;height:36px;border-radius:50%;background:rgba(12,10,16,0.72);border:1px solid rgba(234,170,0,0.45);color:#e6dfd3;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;touch-action:manipulation;';
    this.muteBtn.innerHTML = SVG_VOL_ON;
    this.muteBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!onToggleMute) return;
      const muted = onToggleMute();
      this.muteBtn.innerHTML = muted ? SVG_VOL_OFF : SVG_VOL_ON;
      this.muteBtn.style.opacity = muted ? '0.6' : '1';
    });

    // Top-left Player HUD
    const playerBox = document.createElement('div');
    playerBox.style.cssText =
      'position:absolute;top:max(14px, env(safe-area-inset-top));left:max(14px, env(safe-area-inset-left));width:min(220px, 48vw);';

    const hpTrack = document.createElement('div');
    hpTrack.style.cssText = 'position:relative;height:12px;background:rgba(12,10,14,0.82);border:1px solid #594a36;overflow:hidden;';
    this.hpDrain = document.createElement('div');
    this.hpDrain.style.cssText = 'position:absolute;inset:0;width:100%;background:#e3b341;';
    this.hpFill = document.createElement('div');
    this.hpFill.style.cssText = 'position:absolute;inset:0;width:100%;background:linear-gradient(90deg,#7b1e26,#b82b37);';
    hpTrack.append(this.hpDrain, this.hpFill);

    const stamTrack = document.createElement('div');
    stamTrack.style.cssText = 'position:relative;height:7px;margin-top:4px;width:85%;background:rgba(12,10,14,0.82);border:1px solid #3f4a3c;overflow:hidden;';
    this.stamFill = document.createElement('div');
    this.stamFill.style.cssText = 'position:absolute;inset:0;width:100%;background:linear-gradient(90deg,#3d6b47,#88a84f);';
    stamTrack.appendChild(this.stamFill);

    const pipsRow = document.createElement('div');
    pipsRow.style.cssText = 'display:flex;gap:6px;margin-top:6px;';
    for (let i = 0; i < KNIGHT_STATS.maxFlasks; i++) {
      const pip = document.createElement('span');
      pip.style.cssText =
        'width:11px;height:14px;border-radius:2px 2px 5px 5px;background:radial-gradient(circle at 50% 35%,#ffd166,#d97706);border:1px solid #785522;box-shadow:0 0 6px rgba(234,170,0,0.45);';
      this.flaskPips.push(pip);
      pipsRow.appendChild(pip);
    }

    playerBox.append(hpTrack, stamTrack, pipsRow);

    // Boss Nameplate + HP/Drain + Posture Bar (kept clear of right-hand touch arc)
    this.bossContainer = document.createElement('div');
    this.bossContainer.className = 'boss-hud';
    const style = document.createElement('style');
    style.textContent = `
      .boss-hud {
        position: absolute;
        left: 50%;
        bottom: max(16px, env(safe-area-inset-bottom));
        transform: translateX(-50%);
        width: min(400px, calc(100vw - 440px));
        min-width: 240px;
      }
      @media (max-width: 700px) and (orientation: portrait) {
        .boss-hud {
          top: calc(max(14px, env(safe-area-inset-top)) + 64px);
          bottom: auto;
          width: min(350px, 90vw);
        }
      }
      @media (max-width: 920px) and (orientation: landscape) {
        .boss-hud {
          left: calc(50% - 35px);
          width: min(360px, 42vw);
        }
      }
    `;
    document.head.appendChild(style);

    const bossName = document.createElement('div');
    bossName.textContent = 'THE ASHEN BRINGER';
    bossName.style.cssText =
      'font-size:12px;letter-spacing:2.4px;color:#e6dfd3;text-shadow:0 2px 4px #000;margin-bottom:4px;text-align:center;';

    const bossHpTrack = document.createElement('div');
    bossHpTrack.style.cssText = 'position:relative;height:10px;background:rgba(10,8,14,0.86);border:1px solid #6b563a;overflow:hidden;';
    this.bossHpDrain = document.createElement('div');
    this.bossHpDrain.style.cssText = 'position:absolute;inset:0;width:100%;background:#e3b341;';
    this.bossHpFill = document.createElement('div');
    this.bossHpFill.style.cssText = 'position:absolute;inset:0;width:100%;background:linear-gradient(90deg,#6e1620,#b02230);';
    bossHpTrack.append(this.bossHpDrain, this.bossHpFill);

    const postureTrack = document.createElement('div');
    postureTrack.style.cssText = 'position:relative;height:4px;margin-top:3px;background:rgba(10,8,14,0.75);border:1px solid rgba(160,130,60,0.4);overflow:hidden;';
    this.bossPostureFill = document.createElement('div');
    this.bossPostureFill.style.cssText = 'position:absolute;left:50%;top:0;bottom:0;width:0%;transform:translateX(-50%);background:#ffd166;';
    postureTrack.appendChild(this.bossPostureFill);

    this.bossContainer.append(bossName, bossHpTrack, postureTrack);
    this.root.append(playerBox, this.muteBtn, this.bossContainer);
    uiLayer.appendChild(this.root);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'block' : 'none';
  }

  update(knight: Knight, boss: AshenBringer): void {
    const hpPct = Math.round((knight.hp / KNIGHT_STATS.maxHp) * 1000) / 10;
    const drainPct = Math.round((knight.drainHp / KNIGHT_STATS.maxHp) * 1000) / 10;
    const stamPct = Math.round((knight.stamina / KNIGHT_STATS.maxStamina) * 1000) / 10;

    if (hpPct !== this.lastHpPct) { this.lastHpPct = hpPct; this.hpFill.style.width = `${hpPct}%`; }
    if (drainPct !== this.lastDrainPct) { this.lastDrainPct = drainPct; this.hpDrain.style.width = `${drainPct}%`; }
    if (stamPct !== this.lastStamPct) { this.lastStamPct = stamPct; this.stamFill.style.width = `${stamPct}%`; }

    if (knight.flasks !== this.lastFlasks) {
      this.lastFlasks = knight.flasks;
      for (let i = 0; i < this.flaskPips.length; i++) {
        this.flaskPips[i].style.opacity = i < knight.flasks ? '1' : '0.2';
      }
    }

    const bossHpPct = Math.round((boss.hp / BOSS_STATS.maxHp) * 1000) / 10;
    const bossDrainPct = Math.round((boss.drainHp / BOSS_STATS.maxHp) * 1000) / 10;
    const posturePct = Math.round((boss.posture / BOSS_STATS.maxPosture) * 1000) / 10;

    if (bossHpPct !== this.lastBossHpPct) { this.lastBossHpPct = bossHpPct; this.bossHpFill.style.width = `${bossHpPct}%`; }
    if (bossDrainPct !== this.lastBossDrainPct) { this.lastBossDrainPct = bossDrainPct; this.bossHpDrain.style.width = `${bossDrainPct}%`; }
    if (posturePct !== this.lastPosturePct) { this.lastPosturePct = posturePct; this.bossPostureFill.style.width = `${posturePct}%`; }
  }
}
