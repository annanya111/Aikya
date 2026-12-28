import { describe, expect, it } from 'vitest';
import { computeDuckGain, computeRms } from '../src/services/sync/audioDuckingEngine';
import { StatsCollector } from '../src/services/network/statsCollector';

describe('audioDuckingEngine pure helpers', () => {
  it('computes RMS safely including empty arrays', () => {
    expect(computeRms(new Float32Array([]))).toBe(0);
    expect(computeRms(new Float32Array([0, 0, 0]))).toBe(0);
    expect(computeRms(new Float32Array([0.5, -0.5, 0.5, -0.5]))).toBeCloseTo(0.5, 4);
  });

  it('attenuates shared media only when enabled, speaking, and unmuted', () => {
    expect(computeDuckGain({ enabled: false, isSpeaking: true, baseVolume: 0.8, muted: false })).toBe(0.8);
    expect(computeDuckGain({ enabled: true, isSpeaking: false, baseVolume: 0.8, muted: false })).toBe(0.8);
    expect(computeDuckGain({ enabled: true, isSpeaking: true, baseVolume: 0.8, muted: false, duckLevel: 0.35 })).toBeCloseTo(0.28, 4);
    expect(computeDuckGain({ enabled: true, isSpeaking: true, baseVolume: 0.8, muted: true })).toBe(0);
    // Clamps out-of-range volumes safely
    expect(computeDuckGain({ enabled: false, isSpeaking: false, baseVolume: 2.5, muted: false })).toBe(1);
  });
});

describe('StatsCollector delta calculations', () => {
  it('computes bitrate, packet loss %, and jitter buffer delay across consecutive samples honestly', async () => {
    const collector = new StatsCollector();

    let call = 0;
    const makeReport = (outBytes: number, inBytes: number, lost: number, recv: number, jbDelay: number, jbEmit: number) => {
      const map = new Map<string, Record<string, unknown>>();
      map.set('t1', { id: 't1', type: 'transport', selectedCandidatePairId: 'cp1' });
      map.set('lc1', { id: 'lc1', type: 'local-candidate', candidateType: 'host', protocol: 'udp' });
      map.set('cp1', {
        id: 'cp1',
        type: 'candidate-pair',
        state: 'succeeded',
        nominated: true,
        localCandidateId: 'lc1',
        currentRoundTripTime: 0.042,
        availableOutgoingBitrate: 2_500_000,
      });
      map.set('outv', {
        id: 'outv',
        type: 'outbound-rtp',
        kind: 'video',
        bytesSent: outBytes,
        framesPerSecond: 30,
        frameWidth: 1280,
        frameHeight: 720,
        framesEncoded: 30,
        qualityLimitationReason: 'none',
      });
      map.set('inv', {
        id: 'inv',
        type: 'inbound-rtp',
        kind: 'video',
        bytesReceived: inBytes,
        packetsLost: lost,
        packetsReceived: recv,
        jitter: 0.008,
        jitterBufferDelay: jbDelay,
        jitterBufferEmittedCount: jbEmit,
      });
      return map as unknown as RTCStatsReport;
    };

    const origNow = Date.now;
    let fakeNow = 1000;
    Date.now = () => fakeNow;
    try {
      const pc = {
        getStats: async () => (call++ === 0 ? makeReport(1000, 2000, 0, 100, 1, 10) : makeReport(126000, 127000, 5, 195, 3, 50)),
      } as unknown as RTCPeerConnection;

      const s1 = await collector.collect(pc, null);
      expect(s1.rttMs).toBe(42);
      expect(s1.connectionType).toBe('host');
      expect(s1.outboundVideoKbps).toBeNull(); // First sample has no delta yet!

      fakeNow = 2000;
      const s2 = await collector.collect(pc, null);
      expect(s2.outboundVideoKbps).toBe(1000); // 125000 bytes * 8 / 1s / 1000 = 1000 kbps
      expect(s2.videoPacketLossPct).toBe(5); // 5 / (5 + 95) = 5%
      expect(s2.videoJitterBufferDelayMs).toBe(50); // (2 / 40) * 1000 = 50 ms
      expect(s2.audioChannels).toBeNull(); // Unsupported/absent stays null
    } finally {
      Date.now = origNow;
    }
  });
});
