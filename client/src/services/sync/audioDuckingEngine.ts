/**
 * Pure RMS computation helper (exported for unit tests).
 */
export function computeRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] ?? 0;
    sumSq += v * v;
  }
  return Math.sqrt(sumSq / samples.length);
}

/**
 * Pure ducking factor calculation (exported for unit tests).
 * Gently attenuates shared media volume to duckLevel when speech is detected.
 */
export function computeDuckGain(params: {
  enabled: boolean;
  isSpeaking: boolean;
  baseVolume: number;
  muted: boolean;
  duckLevel?: number;
}): number {
  if (params.muted) return 0;
  const clampedBase = Math.max(0, Math.min(1, params.baseVolume));
  if (!params.enabled || !params.isSpeaking) return clampedBase;
  const level = params.duckLevel ?? 0.35;
  return Math.max(0, Math.min(1, clampedBase * level));
}

/**
 * Optional Web Audio API voice-activity ducking monitor.
 * Does NOT route or play microphone/remote voice audio through AudioContext,
 * guaranteeing ZERO duplicate playback and ZERO added latency to voice calls!
 */
export class AudioDuckingMonitor {
  private ctx: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timer: number | null = null;
  private speaking = false;
  private holdUntil = 0;
  private readonly onSpeakingChange: (speaking: boolean) => void;

  constructor(onSpeakingChange: (speaking: boolean) => void) {
    this.onSpeakingChange = onSpeakingChange;
  }

  start(streams: Array<MediaStream | null>): void {
    this.stop();
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const audioTracks = streams
      .flatMap((s) => s?.getAudioTracks() ?? [])
      .filter((t) => t.readyState === 'live');
    if (audioTracks.length === 0) return;

    try {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      const monitorStream = new MediaStream(audioTracks);
      const source = ctx.createMediaStreamSource(monitorStream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      // Intentionally NOT connected to ctx.destination -> zero duplicate playback!
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      this.ctx = ctx;
      this.source = source;
      this.analyser = analyser;

      this.timer = window.setInterval(() => {
        if (!this.analyser) return;
        this.analyser.getFloatTimeDomainData(buffer);
        const rms = computeRms(buffer);
        const now = Date.now();
        if (rms > 0.045) {
          this.holdUntil = now + 750;
        }
        const nextSpeaking = now < this.holdUntil;
        if (nextSpeaking !== this.speaking) {
          this.speaking = nextSpeaking;
          this.onSpeakingChange(nextSpeaking);
        }
      }, 120);
    } catch {
      this.stop();
    }
  }

  resumeIfSuspended(): void {
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    try {
      this.source?.disconnect();
    } catch {
      // Ignore
    }
    try {
      this.analyser?.disconnect();
    } catch {
      // Ignore
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined);
    }
    this.ctx = null;
    this.source = null;
    this.analyser = null;
    if (this.speaking) {
      this.speaking = false;
      this.onSpeakingChange(false);
    }
    this.holdUntil = 0;
  }
}
