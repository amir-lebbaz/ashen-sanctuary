export class SoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private rainGain: GainNode | null = null;
  private unlocked = false;
  private muted = false;
  private readonly sfxBuffers: Record<string, AudioBuffer> = {};

  unlock(sfxMap?: Record<string, string>): void {
    if (this.unlocked) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    this.noiseBuf = this.createNoiseBuffer(this.ctx);
    this.startRainAmbience();
    this.unlocked = true;
    if (sfxMap) void this.preloadSfx(sfxMap);
  }

  getContext(): AudioContext | null {
    return this.ctx;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.rainGain) {
      this.rainGain.gain.setTargetAtTime(muted ? 0 : 0.025, this.ctx.currentTime, 0.1);
    }
  }

  setRainIntensity(level: number): void {
    if (!this.ctx || !this.rainGain || this.muted) return;
    this.rainGain.gain.setTargetAtTime(0.028 * level, this.ctx.currentTime, 0.4);
  }

  playSlash(comboStep: 1 | 2): void {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    this.playBuffer('slash_steel', 0.28, comboStep === 1 ? 1.05 : 0.88);
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(comboStep === 1 ? 1200 : 950, t);
    filter.frequency.exponentialRampToValueAtTime(320, t + 0.14);
    filter.Q.value = 1.8;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
    src.stop(t + 0.16);
  }

  playHit(heavy = false): void {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    this.playBuffer(heavy ? 'impact_heavy' : 'impact_light', heavy ? 0.42 : 0.32, heavy ? 0.85 : 1.0);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 115 : 165, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + (heavy ? 0.22 : 0.11));
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.34 : 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.23 : 0.12));
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  playStoneSlam(): void {
    if (!this.ctx || this.muted) return;
    this.playBuffer('impact_stone', 0.45, 0.78);
    this.playHit(true);
  }

  playParryBell(): void {
    if (!this.ctx || this.muted) return;
    this.playBuffer('parry_bell', 0.48, 0.92);
    const t = this.ctx.currentTime;
    const freqs = [587.33, 880, 1318.5, 1760];
    for (let i = 0; i < freqs.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freqs[i], t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.16 / (i + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.95);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 1.0);
    }
  }

  playGlintChime(): void {
    if (!this.ctx || this.muted) return;
    this.playBuffer('blade_draw', 0.26, 1.15);
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1480, t);
    osc.frequency.exponentialRampToValueAtTime(2093, t + 0.08);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.13, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  playRoll(): void {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    this.playBuffer('roll_cloth', 0.32, 1.05);
    this.playBuffer('step_stone', 0.22, 0.95);
  }

  playFlask(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    for (let i = 0; i < notes.length; i++) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], t + i * 0.08);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, t + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.08 + 0.35);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t + i * 0.08);
      osc.stop(t + i * 0.08 + 0.36);
    }
  }

  playBossRoar(): void {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, t);
    osc.frequency.exponentialRampToValueAtTime(40, t + 0.95);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 240;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
    osc.connect(lp).connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 1.1);
  }

  private async preloadSfx(sfxMap: Record<string, string>): Promise<void> {
    if (!this.ctx) return;
    await Promise.all(
      Object.entries(sfxMap).map(async ([key, url]) => {
        try {
          const res = await fetch(`./${url}`);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (this.ctx) this.sfxBuffers[key] = await this.ctx.decodeAudioData(arr);
        } catch {
          /* fallback to synthesis */
        }
      })
    );
  }

  private playBuffer(key: string, volume: number, rate: number): void {
    const buf = this.sfxBuffers[key];
    if (!this.ctx || !buf || this.muted) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(this.ctx.destination);
    src.start();
  }

  private startRainAmbience(): void {
    if (!this.ctx || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1800;
    hp.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.025;
    this.rainGain = gain;
    src.connect(hp).connect(gain).connect(this.ctx.destination);
    src.start();
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = ctx.sampleRate * 1.5;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }
}
