export interface WebRtcStatsSnapshot {
  collectedAt: number;
  connectionType: string | null;
  protocol: string | null;
  rttMs: number | null;
  availableOutgoingKbps: number | null;
  outboundVideoKbps: number | null;
  inboundVideoKbps: number | null;
  outboundFps: number | null;
  inboundFps: number | null;
  outboundResolution: string | null;
  inboundResolution: string | null;
  framesEncoded: number | null;
  framesDecoded: number | null;
  framesDropped: number | null;
  freezeCount: number | null;
  totalFreezeDurationSec: number | null;
  videoJitterMs: number | null;
  audioJitterMs: number | null;
  videoPacketLossPct: number | null;
  audioPacketLossPct: number | null;
  videoJitterBufferDelayMs: number | null;
  audioJitterBufferDelayMs: number | null;
  qualityLimitationReason: string | null;
  audioChannels: number | null;
}

interface PreviousSample {
  timestamp: number;
  outVideoBytes: number;
  inVideoBytes: number;
  inVideoPacketsLost: number;
  inVideoPacketsRecv: number;
  inAudioPacketsLost: number;
  inAudioPacketsRecv: number;
  videoJbDelay: number;
  videoJbEmitted: number;
  audioJbDelay: number;
  audioJbEmitted: number;
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export class StatsCollector {
  private prev: PreviousSample | null = null;

  reset(): void {
    this.prev = null;
  }

  async collect(pc: RTCPeerConnection, localScreenAudioTrack?: MediaStreamTrack | null): Promise<WebRtcStatsSnapshot> {
    const report = await pc.getStats();
    const now = Date.now();

    let connectionType: string | null = null;
    let protocol: string | null = null;
    let rttMs: number | null = null;
    let availableOutgoingKbps: number | null = null;
    let selectedPairId: string | null = null;

    let outVideoBytes = 0;
    let inVideoBytes = 0;
    let outboundFps: number | null = null;
    let inboundFps: number | null = null;
    let outboundResolution: string | null = null;
    let inboundResolution: string | null = null;
    let framesEncoded: number | null = null;
    let framesDecoded: number | null = null;
    let framesDropped: number | null = null;
    let freezeCount: number | null = null;
    let totalFreezeDurationSec: number | null = null;
    let videoJitterMs: number | null = null;
    let audioJitterMs: number | null = null;
    let inVideoPacketsLost = 0;
    let inVideoPacketsRecv = 0;
    let inAudioPacketsLost = 0;
    let inAudioPacketsRecv = 0;
    let videoJbDelay = 0;
    let videoJbEmitted = 0;
    let audioJbDelay = 0;
    let audioJbEmitted = 0;
    let qualityLimitationReason: string | null = null;

    // Pass 1: find active transport / selected candidate pair
    report.forEach((stat) => {
      if (stat.type === 'transport' && typeof stat.selectedCandidatePairId === 'string') {
        selectedPairId = stat.selectedCandidatePairId;
      }
    });

    const localCandidates = new Map<string, { candidateType?: string; protocol?: string }>();

    report.forEach((stat) => {
      if (stat.type === 'local-candidate') {
        localCandidates.set(stat.id, {
          candidateType: stat.candidateType,
          protocol: stat.protocol,
        });
      }

      if (stat.type === 'candidate-pair') {
        const isSelected =
          (selectedPairId && stat.id === selectedPairId) ||
          (stat.state === 'succeeded' && stat.nominated === true);
        if (isSelected) {
          if (typeof stat.currentRoundTripTime === 'number') {
            rttMs = round1(stat.currentRoundTripTime * 1000);
          }
          if (typeof stat.availableOutgoingBitrate === 'number') {
            availableOutgoingKbps = Math.round(stat.availableOutgoingBitrate / 1000);
          }
          if (typeof stat.localCandidateId === 'string') {
            const lc = localCandidates.get(stat.localCandidateId);
            if (lc?.candidateType) connectionType = lc.candidateType;
            if (lc?.protocol) protocol = lc.protocol;
          }
        }
      }

      if (stat.type === 'outbound-rtp' && stat.kind === 'video') {
        if (typeof stat.bytesSent === 'number') outVideoBytes += stat.bytesSent;
        if (typeof stat.framesPerSecond === 'number') outboundFps = Math.max(outboundFps ?? 0, round1(stat.framesPerSecond));
        if (typeof stat.frameWidth === 'number' && typeof stat.frameHeight === 'number' && stat.frameWidth > 0) {
          outboundResolution = `${stat.frameWidth}×${stat.frameHeight}`;
        }
        if (typeof stat.framesEncoded === 'number') {
          framesEncoded = (framesEncoded ?? 0) + stat.framesEncoded;
        }
        if (typeof stat.qualityLimitationReason === 'string') {
          qualityLimitationReason = stat.qualityLimitationReason;
        }
      }

      if (stat.type === 'inbound-rtp' && stat.kind === 'video') {
        if (typeof stat.bytesReceived === 'number') inVideoBytes += stat.bytesReceived;
        if (typeof stat.framesPerSecond === 'number') inboundFps = Math.max(inboundFps ?? 0, round1(stat.framesPerSecond));
        if (typeof stat.frameWidth === 'number' && typeof stat.frameHeight === 'number' && stat.frameWidth > 0) {
          inboundResolution = `${stat.frameWidth}×${stat.frameHeight}`;
        }
        if (typeof stat.framesDecoded === 'number') framesDecoded = (framesDecoded ?? 0) + stat.framesDecoded;
        if (typeof stat.framesDropped === 'number') framesDropped = (framesDropped ?? 0) + stat.framesDropped;
        if (typeof stat.freezeCount === 'number') freezeCount = (freezeCount ?? 0) + stat.freezeCount;
        if (typeof stat.totalFreezeDuration === 'number') {
          totalFreezeDurationSec = round1((totalFreezeDurationSec ?? 0) + stat.totalFreezeDuration);
        }
        if (typeof stat.jitter === 'number') videoJitterMs = Math.max(videoJitterMs ?? 0, round1(stat.jitter * 1000));
        if (typeof stat.packetsLost === 'number') inVideoPacketsLost += stat.packetsLost;
        if (typeof stat.packetsReceived === 'number') inVideoPacketsRecv += stat.packetsReceived;
        if (typeof stat.jitterBufferDelay === 'number') videoJbDelay += stat.jitterBufferDelay;
        if (typeof stat.jitterBufferEmittedCount === 'number') videoJbEmitted += stat.jitterBufferEmittedCount;
      }

      if (stat.type === 'inbound-rtp' && stat.kind === 'audio') {
        if (typeof stat.jitter === 'number') audioJitterMs = Math.max(audioJitterMs ?? 0, round1(stat.jitter * 1000));
        if (typeof stat.packetsLost === 'number') inAudioPacketsLost += stat.packetsLost;
        if (typeof stat.packetsReceived === 'number') inAudioPacketsRecv += stat.packetsReceived;
        if (typeof stat.jitterBufferDelay === 'number') audioJbDelay += stat.jitterBufferDelay;
        if (typeof stat.jitterBufferEmittedCount === 'number') audioJbEmitted += stat.jitterBufferEmittedCount;
      }
    });

    // Resolve localCandidate info if candidate-pair came before local-candidate in iteration order
    if (!connectionType && selectedPairId) {
      const pair = report.get(selectedPairId);
      if (pair && typeof pair.localCandidateId === 'string') {
        const lc = localCandidates.get(pair.localCandidateId);
        if (lc?.candidateType) connectionType = lc.candidateType;
        if (lc?.protocol) protocol = lc.protocol;
      }
    }

    let outboundVideoKbps: number | null = null;
    let inboundVideoKbps: number | null = null;
    let videoPacketLossPct: number | null = null;
    let audioPacketLossPct: number | null = null;
    let videoJitterBufferDelayMs: number | null = null;
    let audioJitterBufferDelayMs: number | null = null;

    if (this.prev && now > this.prev.timestamp) {
      const dtSec = (now - this.prev.timestamp) / 1000;
      const dOut = Math.max(0, outVideoBytes - this.prev.outVideoBytes);
      const dIn = Math.max(0, inVideoBytes - this.prev.inVideoBytes);
      outboundVideoKbps = Math.round((dOut * 8) / (dtSec * 1000));
      inboundVideoKbps = Math.round((dIn * 8) / (dtSec * 1000));

      const dVLoss = Math.max(0, inVideoPacketsLost - this.prev.inVideoPacketsLost);
      const dVRecv = Math.max(0, inVideoPacketsRecv - this.prev.inVideoPacketsRecv);
      if (dVLoss + dVRecv > 0) videoPacketLossPct = round1((dVLoss / (dVLoss + dVRecv)) * 100);

      const dALoss = Math.max(0, inAudioPacketsLost - this.prev.inAudioPacketsLost);
      const dARecv = Math.max(0, inAudioPacketsRecv - this.prev.inAudioPacketsRecv);
      if (dALoss + dARecv > 0) audioPacketLossPct = round1((dALoss / (dALoss + dARecv)) * 100);

      const dVJb = Math.max(0, videoJbDelay - this.prev.videoJbDelay);
      const dVEm = Math.max(0, videoJbEmitted - this.prev.videoJbEmitted);
      if (dVEm > 0) videoJitterBufferDelayMs = round1((dVJb / dVEm) * 1000);

      const dAJb = Math.max(0, audioJbDelay - this.prev.audioJbDelay);
      const dAEm = Math.max(0, audioJbEmitted - this.prev.audioJbEmitted);
      if (dAEm > 0) audioJitterBufferDelayMs = round1((dAJb / dAEm) * 1000);
    }

    this.prev = {
      timestamp: now,
      outVideoBytes,
      inVideoBytes,
      inVideoPacketsLost,
      inVideoPacketsRecv,
      inAudioPacketsLost,
      inAudioPacketsRecv,
      videoJbDelay,
      videoJbEmitted,
      audioJbDelay,
      audioJbEmitted,
    };

    const audioChannels =
      localScreenAudioTrack && typeof localScreenAudioTrack.getSettings === 'function'
        ? (localScreenAudioTrack.getSettings().channelCount ?? null)
        : null;

    return {
      collectedAt: now,
      connectionType,
      protocol,
      rttMs,
      availableOutgoingKbps,
      outboundVideoKbps,
      inboundVideoKbps,
      outboundFps,
      inboundFps,
      outboundResolution,
      inboundResolution,
      framesEncoded,
      framesDecoded,
      framesDropped,
      freezeCount,
      totalFreezeDurationSec,
      videoJitterMs,
      audioJitterMs,
      videoPacketLossPct,
      audioPacketLossPct,
      videoJitterBufferDelayMs,
      audioJitterBufferDelayMs,
      qualityLimitationReason,
      audioChannels,
    };
  }
}
