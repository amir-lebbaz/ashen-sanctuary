import type { InputManager } from '../engine/InputManager';
import type { ActionType } from '../engine/Types';

const SVG_SLASH = `<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>`;
const SVG_ROLL = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>`;
const SVG_PARRY = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`;
const SVG_FLASK = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"/><path d="M10 3v5l-5 8a3 3 0 0 0 2.6 4.5h8.8A3 3 0 0 0 19 16l-5-8V3"/></svg>`;

export class TouchControls {
  readonly root: HTMLDivElement;
  private readonly stickZone: HTMLDivElement;
  private readonly stickBase: HTMLDivElement;
  private readonly stickKnob: HTMLDivElement;
  private readonly flaskBadge: HTMLSpanElement;
  private readonly input: InputManager;

  private stickPointerId: number | null = null;
  private originX = 0;
  private originY = 0;
  private readonly maxRadius = 44;

  constructor(uiLayer: HTMLElement, input: InputManager) {
    this.input = input;

    this.root = document.createElement('div');
    this.root.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none;';

    // Left 45% floating virtual joystick zone
    this.stickZone = document.createElement('div');
    this.stickZone.style.cssText = 'position:absolute;left:0;top:0;width:45%;height:100%;pointer-events:auto;touch-action:none;';

    this.stickBase = document.createElement('div');
    this.stickBase.style.cssText =
      'position:absolute;width:96px;height:96px;border-radius:50%;border:1.5px solid rgba(234,170,0,0.45);background:rgba(12,10,16,0.35);transform:translate(-50%,-50%);display:none;pointer-events:none;';
    this.stickKnob = document.createElement('div');
    this.stickKnob.style.cssText =
      'position:absolute;left:50%;top:50%;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle,rgba(234,170,0,0.75),rgba(180,120,20,0.35));border:1px solid rgba(255,220,140,0.7);transform:translate(-50%,-50%);';
    this.stickBase.appendChild(this.stickKnob);
    this.stickZone.appendChild(this.stickBase);

    // Right thumb arc container
    const arc = document.createElement('div');
    arc.style.cssText =
      'position:absolute;right:max(14px, env(safe-area-inset-right));bottom:max(14px, env(safe-area-inset-bottom));width:190px;height:185px;pointer-events:none;';

    const slashBtn = this.makeButton('slash', SVG_SLASH, 74, 'right:6px;bottom:8px;border-color:rgba(234,170,0,0.75);color:#ffd166;');
    const rollBtn = this.makeButton('roll', SVG_ROLL, 64, 'right:94px;bottom:4px;border-color:rgba(165,180,200,0.5);color:#dce4f0;');
    const parryBtn = this.makeButton('parry', SVG_PARRY, 64, 'right:96px;bottom:82px;border-color:rgba(234,170,0,0.55);color:#f3d27a;');
    const flaskBtn = this.makeButton('flask', SVG_FLASK, 62, 'right:12px;bottom:98px;border-color:rgba(214,69,69,0.6);color:#f5a65b;');

    this.flaskBadge = document.createElement('span');
    this.flaskBadge.style.cssText =
      'position:absolute;top:-2px;right:-2px;min-width:18px;height:18px;border-radius:9px;background:#1a1520;border:1px solid #eaaa00;color:#ffd166;font-size:11px;font-weight:bold;display:flex;align-items:center;justify-content:center;font-family:sans-serif;';
    this.flaskBadge.textContent = '3';
    flaskBtn.appendChild(this.flaskBadge);

    arc.append(slashBtn, rollBtn, parryBtn, flaskBtn);
    this.root.append(this.stickZone, arc);
    uiLayer.appendChild(this.root);

    this.stickZone.addEventListener('pointerdown', this.onStickDown);
    this.stickZone.addEventListener('pointermove', this.onStickMove);
    this.stickZone.addEventListener('pointerup', this.onStickUp);
    this.stickZone.addEventListener('pointercancel', this.onStickUp);
  }

  setVisible(visible: boolean): void {
    this.root.style.display = visible ? 'block' : 'none';
    if (!visible) this.resetStick();
  }

  setFlaskCount(count: number): void {
    this.flaskBadge.textContent = String(count);
    this.flaskBadge.style.opacity = count > 0 ? '1' : '0.4';
  }

  private makeButton(action: ActionType, svg: string, size: number, posCss: string): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.setAttribute('aria-label', action);
    btn.style.cssText =
      `position:absolute;${posCss}width:${size}px;height:${size}px;border-radius:50%;background:rgba(14,12,18,0.68);border:2px solid;display:flex;align-items:center;justify-content:center;pointer-events:auto;touch-action:none;outline:none;cursor:pointer;box-shadow:0 4px 14px rgba(0,0,0,0.6);`;
    // +10px invisible hit-slop
    const slop = document.createElement('span');
    slop.style.cssText = 'position:absolute;inset:-10px;border-radius:50%;';
    btn.innerHTML = svg;
    btn.appendChild(slop);

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.style.transform = 'scale(0.91)';
      btn.style.boxShadow = '0 0 18px rgba(255, 209, 102, 0.75), inset 0 0 10px rgba(255, 209, 102, 0.35)';
      this.input.queueAction(action);
    });
    const resetScale = () => {
      btn.style.transform = 'scale(1)';
      btn.style.boxShadow = '0 4px 14px rgba(0,0,0,0.6)';
    };
    btn.addEventListener('pointerup', resetScale);
    btn.addEventListener('pointercancel', resetScale);
    return btn;
  }

  private readonly onStickDown = (e: PointerEvent): void => {
    if (this.stickPointerId !== null) return;
    e.preventDefault();
    this.input.notifyGesture();
    this.stickPointerId = e.pointerId;
    this.stickZone.setPointerCapture(e.pointerId);
    const rect = this.stickZone.getBoundingClientRect();
    this.originX = e.clientX - rect.left;
    this.originY = e.clientY - rect.top;
    this.stickBase.style.left = `${this.originX}px`;
    this.stickBase.style.top = `${this.originY}px`;
    this.stickBase.style.display = 'block';
    this.stickKnob.style.left = '50%';
    this.stickKnob.style.top = '50%';
    this.input.setJoystick(0, 0);
  };

  private readonly onStickMove = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickPointerId) return;
    const rect = this.stickZone.getBoundingClientRect();
    const dx = (e.clientX - rect.left) - this.originX;
    const dy = (e.clientY - rect.top) - this.originY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(this.maxRadius, dist);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;

    this.stickKnob.style.left = `${50 + (nx * clamped / 96) * 100}%`;
    this.stickKnob.style.top = `${50 + (ny * clamped / 96) * 100}%`;

    const deadzone = 8;
    if (dist < deadzone) {
      this.input.setJoystick(0, 0);
    } else {
      const mag = (clamped - deadzone) / (this.maxRadius - deadzone);
      this.input.setJoystick(nx * mag, ny * mag);
    }
  };

  private readonly onStickUp = (e: PointerEvent): void => {
    if (e.pointerId !== this.stickPointerId) return;
    this.resetStick();
  };

  private resetStick(): void {
    this.stickPointerId = null;
    this.stickBase.style.display = 'none';
    this.input.setJoystick(0, 0);
  }
}
