class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    volume: number = 0.09,
    delay: number = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDiceRoll() {
    for (let i = 0; i < 4; i++) {
      this.tone(180 + Math.random() * 140, 0.05, 'square', 0.045, i * 0.055, 110);
    }
    this.tone(130, 0.14, 'triangle', 0.09, 0.24, 70);
  }

  playResourceCollect() {
    this.tone(523.25, 0.11, 'sine', 0.075, 0);
    this.tone(659.25, 0.14, 'sine', 0.07, 0.07);
    this.tone(783.99, 0.18, 'triangle', 0.06, 0.13);
  }

  playBuild(kind: 'road' | 'node' | 'cluster') {
    if (kind === 'road') {
      this.tone(240, 0.09, 'triangle', 0.09, 0, 320);
      this.tone(360, 0.12, 'triangle', 0.08, 0.06);
    } else if (kind === 'node') {
      this.tone(329.63, 0.1, 'triangle', 0.09, 0);
      this.tone(440, 0.12, 'triangle', 0.09, 0.06);
      this.tone(554.37, 0.18, 'sine', 0.08, 0.12);
    } else {
      this.tone(293.66, 0.12, 'sawtooth', 0.05, 0);
      this.tone(440, 0.15, 'triangle', 0.09, 0.06);
      this.tone(587.33, 0.2, 'triangle', 0.09, 0.12);
      this.tone(880, 0.28, 'sine', 0.07, 0.18);
    }
  }

  playDdosAlert() {
    this.tone(420, 0.18, 'sawtooth', 0.07, 0, 220);
    this.tone(380, 0.18, 'sawtooth', 0.07, 0.2, 180);
    this.tone(180, 0.35, 'square', 0.06, 0.4, 95);
  }

  playTrade() {
    this.tone(493.88, 0.09, 'sine', 0.08, 0);
    this.tone(659.25, 0.16, 'sine', 0.08, 0.07);
  }

  playDevCard() {
    this.tone(392, 0.12, 'triangle', 0.07, 0);
    this.tone(523.25, 0.14, 'triangle', 0.07, 0.06);
    this.tone(698.46, 0.22, 'sine', 0.08, 0.12);
  }

  playVictory() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.tone(n, idx === notes.length - 1 ? 0.55 : 0.16, 'triangle', 0.1, idx * 0.11);
    });
    this.tone(523.25, 0.6, 'sine', 0.06, 0.33);
    this.tone(659.25, 0.6, 'sine', 0.06, 0.33);
  }

  playError() {
    this.tone(160, 0.12, 'sawtooth', 0.05, 0, 120);
  }
}

export const soundEngine = new SoundEngine();
