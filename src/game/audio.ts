class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.08,
    slide = 1,
    delay = 0,
  ): void {
    const c = this.ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide !== 1) {
      o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.02);
  }

  public jump(): void {
    this.tone(220, 0.14, 'triangle', 0.08, 1.9);
  }

  public flip(): void {
    this.tone(320, 0.24, 'sawtooth', 0.055, 1.5);
    this.tone(180, 0.18, 'triangle', 0.05, 0.85, 0.04);
  }

  public hit(speed: number): void {
    const vol = Math.min(0.16, 0.04 + speed * 0.0022);
    this.tone(85 + Math.min(180, speed * 1.9), 0.13, 'triangle', vol, 0.45);
  }

  public goal(): void {
    this.tone(175, 0.55, 'sawtooth', 0.11, 0.42);
    this.tone(440, 0.35, 'triangle', 0.09, 1.35, 0.08);
    this.tone(660, 0.42, 'sine', 0.08, 1.15, 0.18);
  }

  public beep(high: boolean): void {
    this.tone(high ? 880 : 440, high ? 0.26 : 0.12, 'sine', high ? 0.09 : 0.075);
  }

  public coin(): void {
    this.tone(987, 0.11, 'sine', 0.085);
    this.tone(1318, 0.24, 'sine', 0.085, 1.02, 0.08);
  }

  public pad(big: boolean): void {
    this.tone(big ? 520 : 640, big ? 0.18 : 0.11, 'sine', big ? 0.08 : 0.055, big ? 1.85 : 1.45);
    if (big) this.tone(880, 0.16, 'triangle', 0.05, 1.4, 0.05);
  }

  public tick(): void {
    this.tone(720, 0.032, 'triangle', 0.035);
  }

  public boostPulse(): void {
    this.tone(135, 0.09, 'sawtooth', 0.018, 1.12);
  }
}

export const audioFX = new AudioSynthesizer();
