export class BossMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private padOsc: OscillatorNode | null = null;
  private padFilter: BiquadFilterNode | null = null;

  private playing = false;
  private muted = false;
  private phase: 1 | 2 = 1;
  private beatTimer = 0;
  private stepIdx = 0;

  private readonly bassNotes = [55, 55, 65.41, 58.27, 55, 55, 73.42, 61.74]; // A1 minor dark progression

  start(ctx: AudioContext): void {
    this.ctx = ctx;
    if (this.playing) this.stopImmediate();

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.14, ctx.currentTime);
    this.masterGain.connect(ctx.destination);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 340;
    this.padFilter.connect(this.masterGain);

    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 55; // A1
    const g1 = ctx.createGain();
    g1.gain.value = 0.25;
    this.droneOsc1.connect(g1).connect(this.padFilter);

    this.droneOsc2 = ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 82.41; // E2
    const g2 = ctx.createGain();
    g2.gain.value = 0.22;
    this.droneOsc2.connect(g2).connect(this.padFilter);

    this.padOsc = ctx.createOscillator();
    this.padOsc.type = 'sine';
    this.padOsc.frequency.value = 220; // A3 eerie pad
    const g3 = ctx.createGain();
    g3.gain.value = 0.12;
    this.padOsc.connect(g3).connect(this.padFilter);

    this.droneOsc1.start();
    this.droneOsc2.start();
    this.padOsc.start();

    this.phase = 1;
    this.beatTimer = 0;
    this.stepIdx = 0;
    this.playing = true;
  }

  setPhase(phase: 1 | 2): void {
    if (this.phase === phase || !this.ctx || !this.padFilter) return;
    this.phase = phase;
    this.padFilter.frequency.setTargetAtTime(phase === 2 ? 680 : 340, this.ctx.currentTime, 0.3);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : (this.playing ? 0.14 : 0), this.ctx.currentTime, 0.08);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(dt: number): void {
    if (!this.playing || !this.ctx || !this.masterGain || this.muted) return;
    const beatLen = this.phase === 2 ? 0.34 : 0.48;
    this.beatTimer += dt;
    if (this.beatTimer >= beatLen) {
      this.beatTimer -= beatLen;
      this.triggerBeat();
    }
  }

  fadeOut(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    this.playing = false;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(0, t, 0.35);
    const d1 = this.droneOsc1;
    const d2 = this.droneOsc2;
    const p = this.padOsc;
    setTimeout(() => {
      try { d1?.stop(); d2?.stop(); p?.stop(); } catch { /* ignore */ }
    }, 900);
  }

  private stopImmediate(): void {
    this.playing = false;
    try { this.droneOsc1?.stop(); this.droneOsc2?.stop(); this.padOsc?.stop(); } catch { /* ignore */ }
  }

  private triggerBeat(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const note = this.bassNotes[this.stepIdx % this.bassNotes.length];
    if (this.droneOsc1) this.droneOsc1.frequency.setTargetAtTime(note, t, 0.06);
    if (this.padOsc) this.padOsc.frequency.setTargetAtTime(note * (this.phase === 2 ? 3 : 4), t, 0.12);

    // War-drum pulse on downbeats (every step in Phase 2, every 2nd in Phase 1)
    if (this.phase === 2 || this.stepIdx % 2 === 0) {
      const drum = this.ctx.createOscillator();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(this.phase === 2 ? 105 : 85, t);
      drum.frequency.exponentialRampToValueAtTime(34, t + 0.16);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(this.phase === 2 ? 0.55 : 0.35, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

      drum.connect(g).connect(this.masterGain);
      drum.start(t);
      drum.stop(t + 0.19);
    }
    this.stepIdx += 1;
  }
}
