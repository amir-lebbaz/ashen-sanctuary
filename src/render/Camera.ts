export class Camera {
  x = 0;
  y = 0;
  zoom = 1.5;
  baseZoom = 1.5;
  zoomPunch = 0;
  shakeX = 0;
  shakeY = 0;
  private shakeMag = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;

  resize(viewW: number, viewH: number): void {
    // Keep full sanctuary arena (~630x440 world units) readable in both 844x390 and 390x844
    const zoomX = viewW / 630;
    const zoomY = viewH / 440;
    const rawZoom = Math.min(zoomX, zoomY);
    this.baseZoom = Math.max(0.55, Math.min(2.2, rawZoom));
    this.zoom = this.baseZoom + this.zoomPunch;
  }

  addPunch(amount = 0.03): void {
    this.zoomPunch = Math.max(this.zoomPunch, amount);
  }

  addShake(mag: number, dirX: number, dirY: number): void {
    if (mag > this.shakeMag) {
      this.shakeMag = mag;
      this.shakeDirX = dirX;
      this.shakeDirY = dirY;
    }
  }

  update(dt: number, knightX: number, knightY: number, bossX: number, bossY: number): void {
    // Subtle framing between Knight & Boss, biased slightly toward Knight
    const targetX = knightX * 0.55 + bossX * 0.45;
    const targetY = (knightY * 0.55 + bossY * 0.45) - 12;
    this.x += (targetX - this.x) * Math.min(1, dt * 6);
    this.y += (targetY - this.y) * Math.min(1, dt * 6);

    if (this.zoomPunch > 0.0005) {
      this.zoomPunch *= Math.pow(0.0004, dt);
    } else {
      this.zoomPunch = 0;
    }
    this.zoom = this.baseZoom + this.zoomPunch;

    if (this.shakeMag > 0.1) {
      const jitter = (Math.random() - 0.5) * 2;
      this.shakeX = (this.shakeDirX * 0.7 + jitter * 0.3) * this.shakeMag;
      this.shakeY = (this.shakeDirY * 0.7 + jitter * 0.3) * this.shakeMag;
      this.shakeMag *= Math.pow(0.001, dt);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }
}
