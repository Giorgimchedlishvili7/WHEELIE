export class SoundEngine {
  private ctx: AudioContext | null = null;
  private osc: OscillatorNode | null = null;
  private subOsc: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private gain: GainNode | null = null;
  public muted = false;
  private initialized = false;

  init(): void {
    if (this.initialized) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      this.osc = this.ctx.createOscillator();
      this.osc.type = 'sine';
      this.osc.frequency.value = 120;

      this.subOsc = this.ctx.createOscillator();
      this.subOsc.type = 'triangle';
      this.subOsc.frequency.value = 60;

      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 320;

      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0.0;

      this.osc.connect(this.filter);
      this.subOsc.connect(this.filter);
      this.filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);

      this.osc.start();
      this.subOsc.start();
      this.initialized = true;
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  updateEngine(rpmRatio: number, isPlaying: boolean, soundType: 'electric' | 'gas' | 'ebox'): void {
    if (!this.initialized || !this.ctx || !this.osc || !this.subOsc || !this.filter || !this.gain) return;
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    const now = this.ctx.currentTime;
    if (this.muted || !isPlaying) {
      this.gain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    if (soundType === 'gas') {
      if (this.osc.type !== 'sawtooth') this.osc.type = 'sawtooth';
      const baseFreq = 46 + rpmRatio * 110;
      this.osc.frequency.setTargetAtTime(baseFreq, now, 0.035);
      this.subOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.035);
      this.filter.frequency.setTargetAtTime(220 + rpmRatio * 540, now, 0.04);
      this.gain.gain.setTargetAtTime(0.055 + rpmRatio * 0.045, now, 0.04);
    } else {
      if (this.osc.type !== 'sine') this.osc.type = 'sine';
      const pitchBoost = soundType === 'ebox' ? 1.25 : 1.0;
      const baseFreq = (145 + rpmRatio * 430) * pitchBoost;
      this.osc.frequency.setTargetAtTime(baseFreq, now, 0.03);
      this.subOsc.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.03);
      this.filter.frequency.setTargetAtTime(620 + rpmRatio * 1200, now, 0.04);
      this.gain.gain.setTargetAtTime(0.025 + rpmRatio * 0.045, now, 0.04);
    }
  }

  playSwitchBlip(): void {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(460, now);
    o.frequency.exponentialRampToValueAtTime(920, now + 0.09);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.11);
  }

  playBankChime(): void {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now + i * 0.055);
      g.gain.setValueAtTime(0.12, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.25);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now + i * 0.055);
      o.stop(now + i * 0.055 + 0.26);
    });
  }

  playCrashSound(): void {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(130, now);
    o.frequency.exponentialRampToValueAtTime(28, now + 0.45);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.48);
  }

  playScrapeSpark(): void {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(1450 + Math.random() * 900, now);
    o.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.055);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }
}
