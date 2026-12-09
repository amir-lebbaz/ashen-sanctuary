export class BossMusic {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private duckGain: GainNode | null = null;
  private padFilter: BiquadFilterNode | null = null;

  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private choirOscA: OscillatorNode | null = null;
  private choirOscB: OscillatorNode | null = null;
  private p2LayerGain: GainNode | null = null;

  private playing = false;
  private muted = false;
  private phase: 1 | 2 = 1;
  private beatTimer = 0;
  private stepIdx = 0;

  private readonly bassNotes = [55, 55, 65.41, 58.27, 55, 55, 73.42, 61.74]; // A1 Phrygian/minor
  private readonly choirNotes = [220, 261.63, 233.08, 220, 293.66, 261.63, 246.94, 220];

  start(ctx: AudioContext): void {
    this.ctx = ctx;
    if (this.playing) this.stopImmediate();

    this.masterGain = ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.16, ctx.currentTime);
    this.masterGain.connect(ctx.destination);

    this.duckGain = ctx.createGain();
    this.duckGain.gain.setValueAtTime(1.0, ctx.currentTime);
    this.duckGain.connect(this.masterGain);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 360;
    this.padFilter.connect(this.duckGain);

    // Low cello/organ drone
    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 55;
    const g1 = ctx.createGain();
    g1.gain.value = 0.26;
    this.droneOsc1.connect(g1).connect(this.padFilter);

    this.droneOsc2 = ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 82.41;
    const g2 = ctx.createGain();
    g2.gain.value = 0.24;
    this.droneOsc2.connect(g2).connect(this.padFilter);

    // Haunting minor choir pad (detuned pair)
    this.choirOscA = ctx.createOscillator();
    this.choirOscA.type = 'sine';
    this.choirOscA.frequency.value = 220;
    this.choirOscB = ctx.createOscillator();
    this.choirOscB.type = 'triangle';
    this.choirOscB.frequency.value = 221.2;
    const gChoir = ctx.createGain();
    gChoir.gain.value = 0.14;
    this.choirOscA.connect(gChoir).connect(this.padFilter);
    this.choirOscB.connect(gChoir);

    // Phase 2 tension layer (faded in over 1.2s at <50% HP)
    this.p2LayerGain = ctx.createGain();
    this.p2LayerGain.gain.setValueAtTime(0.0, ctx.currentTime);
    this.p2LayerGain.connect(this.duckGain);

    this.droneOsc1.start();
    this.droneOsc2.start();
    this.choirOscA.start();
    this.choirOscB.start();

    this.phase = 1;
    this.beatTimer = 0;
    this.stepIdx = 0;
    this.playing = true;
  }

  setPhase(phase: 1 | 2): void {
    if (this.phase === phase || !this.ctx || !this.padFilter || !this.p2LayerGain) return;
    this.phase = phase;
    const t = this.ctx.currentTime;
    // 1.2s smooth crossfade into faster, brighter Phase 2 orchestral layer
    this.padFilter.frequency.setTargetAtTime(phase === 2 ? 780 : 360, t, 0.4);
    this.p2LayerGain.gain.setTargetAtTime(phase === 2 ? 0.85 : 0.0, t, 0.4);
  }

  duck(): void {
    if (!this.ctx || !this.duckGain || this.muted || !this.playing) return;
    const t = this.ctx.currentTime;
    this.duckGain.gain.cancelScheduledValues(t);
    this.duckGain.gain.setValueAtTime(this.duckGain.gain.value, t);
    // Drop -65% (to 0.35) in 40ms, then swell smoothly back to 1.0 over 350ms
    this.duckGain.gain.linearRampToValueAtTime(0.35, t + 0.04);
    this.duckGain.gain.linearRampToValueAtTime(0.35, t + 0.12);
    this.duckGain.gain.linearRampToValueAtTime(1.0, t + 0.47);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : (this.playing ? 0.16 : 0), this.ctx.currentTime, 0.08);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  update(dt: number): void {
    if (!this.playing || !this.ctx || !this.duckGain || this.muted) return;
    const beatLen = this.phase === 2 ? 0.33 : 0.48;
    this.beatTimer += dt;
    if (this.beatTimer >= beatLen) {
      this.beatTimer -= beatLen;
      this.triggerBeat();
    }
  }

  fadeOut(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    this.playing = false;
    this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
    const nodes = [this.droneOsc1, this.droneOsc2, this.choirOscA, this.choirOscB];
    setTimeout(() => {
      for (let i = 0; i < nodes.length; i++) {
        try { nodes[i]?.stop(); } catch { /* ignore */ }
      }
    }, 950);
  }

  private stopImmediate(): void {
    this.playing = false;
    const nodes = [this.droneOsc1, this.droneOsc2, this.choirOscA, this.choirOscB];
    for (let i = 0; i < nodes.length; i++) {
      try { nodes[i]?.stop(); } catch { /* ignore */ }
    }
  }

  private triggerBeat(): void {
    if (!this.ctx || !this.duckGain) return;
    const t = this.ctx.currentTime;
    const bass = this.bassNotes[this.stepIdx % this.bassNotes.length];
    const choir = this.choirNotes[this.stepIdx % this.choirNotes.length];
    if (this.droneOsc1) this.droneOsc1.frequency.setTargetAtTime(bass, t, 0.06);
    if (this.choirOscA) this.choirOscA.frequency.setTargetAtTime(choir, t, 0.14);
    if (this.choirOscB) this.choirOscB.frequency.setTargetAtTime(choir * 1.005, t, 0.14);

    // Timpani war-drum pulse
    if (this.phase === 2 || this.stepIdx % 2 === 0) {
      const drum = this.ctx.createOscillator();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(this.phase === 2 ? 110 : 88, t);
      drum.frequency.exponentialRampToValueAtTime(34, t + 0.17);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(this.phase === 2 ? 0.56 : 0.36, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      drum.connect(g).connect(this.duckGain);
      drum.start(t);
      drum.stop(t + 0.2);
    }

    // Phase 2 urgent string/brass stabs on offbeats
    if (this.phase === 2 && this.p2LayerGain && this.stepIdx % 2 === 1) {
      const stab = this.ctx.createOscillator();
      stab.type = 'sawtooth';
      stab.frequency.setValueAtTime(bass * 4, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 920;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.14, t);
      sg.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      stab.connect(lp).connect(sg).connect(this.p2LayerGain);
      stab.start(t);
      stab.stop(t + 0.15);
    }
    this.stepIdx += 1;
  }
}
