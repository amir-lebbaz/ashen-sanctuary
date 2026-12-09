import type { ActionType } from './Types';

const BUFFER_WINDOW = 0.14; // 140ms input buffering

export class InputManager {
  moveX = 0;
  moveY = 0;

  private joyX = 0;
  private joyY = 0;
  private readonly keys = new Set<string>();
  private bufferedAction: ActionType | null = null;
  private bufferTimer = 0;
  private onFirstGestureCb: (() => void) | null = null;
  private gestureFired = false;

  constructor(onFirstGesture?: () => void) {
    this.onFirstGestureCb = onFirstGesture ?? null;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('contextmenu', this.handleContextMenu);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('contextmenu', this.handleContextMenu);
  }

  notifyGesture(): void {
    if (!this.gestureFired) {
      this.gestureFired = true;
      this.onFirstGestureCb?.();
    }
  }

  setJoystick(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
    this.recomputeMove();
  }

  queueAction(action: ActionType): void {
    this.notifyGesture();
    this.bufferedAction = action;
    this.bufferTimer = BUFFER_WINDOW;
  }

  peekBuffered(): ActionType | null {
    return this.bufferTimer > 0 ? this.bufferedAction : null;
  }

  consumeBuffered(expected?: ActionType): ActionType | null {
    if (this.bufferTimer <= 0 || !this.bufferedAction) return null;
    if (expected && this.bufferedAction !== expected) return null;
    const act = this.bufferedAction;
    this.bufferedAction = null;
    this.bufferTimer = 0;
    return act;
  }

  update(dt: number): void {
    if (this.bufferTimer > 0) {
      this.bufferTimer -= dt;
      if (this.bufferTimer <= 0) {
        this.bufferedAction = null;
        this.bufferTimer = 0;
      }
    }
  }

  private recomputeMove(): void {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      this.moveX = kx / len;
      this.moveY = ky / len;
    } else {
      this.moveX = this.joyX;
      this.moveY = this.joyY;
    }
  }

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    this.notifyGesture();
    if (e.repeat) return;
    this.keys.add(e.code);
    this.recomputeMove();

    if (e.code === 'KeyJ') this.queueAction('slash');
    else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      e.preventDefault();
      this.queueAction('roll');
    } else if (e.code === 'KeyK') this.queueAction('parry');
    else if (e.code === 'KeyR') this.queueAction('flask');
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    this.recomputeMove();
  };

  private readonly handleMouseDown = (e: MouseEvent): void => {
    this.notifyGesture();
    const target = e.target as HTMLElement | null;
    if (target && target.closest('#ui-layer')) return;
    if (e.button === 0) this.queueAction('slash');
    else if (e.button === 2) this.queueAction('parry');
  };

  private readonly handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };
}
