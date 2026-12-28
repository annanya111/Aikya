import { describe, expect, it } from 'vitest';
import { NetworkQualityClassifier } from '../src/services/sync/networkQualityClassifier';
import type { WebRtcStatsSnapshot } from '../src/services/network/statsCollector';

function makeSnapshot(overrides: Partial<WebRtcStatsSnapshot> = {}): WebRtcStatsSnapshot {
  return {
    collectedAt: 1000,
    connectionType: 'srflx',
    protocol: 'udp',
    rttMs: 35,
    availableOutgoingKbps: 3000,
    outboundVideoKbps: 1500,
    inboundVideoKbps: 1400,
    outboundFps: 30,
    inboundFps: 30,
    outboundResolution: '1280×720',
    inboundResolution: '1280×720',
    framesEncoded: 100,
    framesDecoded: 100,
    framesDropped: 0,
    freezeCount: 0,
    totalFreezeDurationSec: 0,
    videoJitterMs: 5,
    audioJitterMs: 4,
    videoPacketLossPct: 0.2,
    audioPacketLossPct: 0.1,
    videoJitterBufferDelayMs: 25,
    audioJitterBufferDelayMs: 18,
    qualityLimitationReason: 'none',
    audioChannels: 2,
    ...overrides,
  };
}

describe('NetworkQualityClassifier', () => {
  it('returns idle before connection and reconnecting on drop/failure', () => {
    const clf = new NetworkQualityClassifier();
    expect(clf.classify(null, 'idle').grade).toBe('idle');
    expect(clf.classify(makeSnapshot(), 'disconnected').grade).toBe('reconnecting');
    expect(clf.classify(makeSnapshot(), 'failed').grade).toBe('reconnecting');
  });

  it('classifies stable low-RTT stream as excellent and applies asymmetric hysteresis', () => {
    const clf = new NetworkQualityClassifier({ downgradeSamples: 2, upgradeSamples: 3 });
    expect(clf.classify(makeSnapshot({ rttMs: 40, videoPacketLossPct: 0 }), 'connected').grade).toBe('excellent');

    // Single transient bad sample must NOT downgrade immediately
    const poor1 = clf.classify(makeSnapshot({ collectedAt: 2500, rttMs: 800, videoPacketLossPct: 18 }), 'connected');
    expect(poor1.grade).toBe('excellent');

    // Sustained poor samples trigger downgrade
    const poor2 = clf.classify(makeSnapshot({ collectedAt: 4000, rttMs: 900, videoPacketLossPct: 20 }), 'connected');
    expect(poor2.grade).toBe('poor');
    expect(poor2.reasons.some((r) => r.includes('High round-trip time'))).toBe(true);

    // Recovery requires sustained good samples while EMA cools down gradually
    let t = 5500;
    let latest = poor2;
    for (let i = 0; i < 14; i++) {
      latest = clf.classify(makeSnapshot({ collectedAt: t, rttMs: 30, videoPacketLossPct: 0 }), 'connected');
      t += 1500;
    }
    expect(latest.grade).toBe('excellent');
  });

  it('handles unsupported/null browser telemetry honestly without throwing', () => {
    const clf = new NetworkQualityClassifier();
    const res = clf.classify(
      makeSnapshot({
        rttMs: null,
        videoPacketLossPct: null,
        audioPacketLossPct: null,
        freezeCount: null,
      }),
      'connected',
    );
    expect(res.grade).toBe('good');
    expect(res.reasons[0]).toContain('limited browser telemetry');
  });
});
