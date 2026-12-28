import { useEffect, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { computeRms } from '../../services/sync/audioDuckingEngine';

interface MicLevelMeterProps {
  stream: MediaStream | null;
  muted: boolean;
}

/**
 * Real Web Audio API microphone activity indicator for Pre-Join Lobby.
 * Never simulates fake levels — shows flat 0 when muted or when AudioContext is unavailable.
 */
export function MicLevelMeter({ stream, muted }: MicLevelMeterProps) {
  const [level, setLevel] = useState(0);

  useEffect(() => {
    const audioTrack = stream?.getAudioTracks()[0];
    if (!audioTrack || audioTrack.readyState !== 'live' || muted) {
      setLevel(0);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      setLevel(0);
      return;
    }

    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let timer: number | null = null;

    try {
      ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      // Not connected to destination -> zero local mic playback/feedback!
      source.connect(analyser);

      const buf = new Float32Array(analyser.fftSize);
      timer = window.setInterval(() => {
        if (!analyser) return;
        analyser.getFloatTimeDomainData(buf);
        const rms = computeRms(buf);
        // Scale gently into 0..100 for readable visual meter
        setLevel(Math.min(100, Math.round(rms * 360)));
      }, 90);
    } catch {
      setLevel(0);
    }

    return () => {
      if (timer !== null) window.clearInterval(timer);
      try { source?.disconnect(); } catch { /* ignore */ }
      try { analyser?.disconnect(); } catch { /* ignore */ }
      if (ctx) void ctx.close().catch(() => undefined);
    };
  }, [stream, muted]);

  return (
    <div className="flex items-center gap-2.5 text-xs" style={{ color: 'var(--text-muted)' }}>
      {muted ? <MicOff size={14} aria-hidden="true" /> : <Mic size={14} aria-hidden="true" style={{ color: 'var(--accent-sage-text)' }} />}
      <div
        role="meter"
        aria-label="Live microphone input level"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={level}
        className="h-1.5 flex-1 overflow-hidden rounded-full"
        style={{ backgroundColor: 'var(--border-subtle)' }}
      >
        <div
          className="h-full rounded-full transition-[width] duration-75"
          style={{
            width: `${muted ? 0 : level}%`,
            backgroundColor: 'var(--aikya-sage)',
          }}
        />
      </div>
      <span className="w-16 text-right">{muted ? 'Muted' : level > 8 ? 'Hearing you' : 'Listening'}</span>
    </div>
  );
}
