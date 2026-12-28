/**
 * Lightweight synthesized Web Audio game SFX (zero external asset weight, respects gameSfxVolume).
 * Never routed into the microphone stream.
 */
class GameSfx {
  private ctx: AudioContext | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new Ctx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  play(kind: 'tap' | 'dice' | 'win' | 'alert', volume: number): void {
    const v = Math.max(0, Math.min(1, volume));
    if (v <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const tone = (freq: number, offset: number, dur: number, peak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(peak * v, now + offset + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.01);
    };

    if (kind === 'tap') tone(520, 0, 0.06, 0.14);
    else if (kind === 'dice') {
      tone(340, 0, 0.05, 0.12);
      tone(440, 0.05, 0.05, 0.12);
      tone(580, 0.1, 0.07, 0.14);
    } else if (kind === 'win') {
      tone(523.25, 0, 0.14, 0.16);
      tone(659.25, 0.11, 0.16, 0.16);
      tone(783.99, 0.22, 0.28, 0.18);
    } else {
      tone(420, 0, 0.12, 0.12);
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }
}

export const gameSfx = new GameSfx();
