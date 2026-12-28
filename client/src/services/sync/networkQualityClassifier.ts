import type { WebRtcStatsSnapshot } from '../network/statsCollector';
import type { NetworkQualityGrade, QualityClassification } from './types';

/**
 * Documented classification thresholds (empirical starting hypotheses — never A/V sync offset):
 * - Excellent: RTT <= 80ms, loss <= 1%, freeze delta == 0
 * - Good:      RTT <= 160ms, loss <= 3%, freeze delta <= 0.1/s
 * - Fair:      RTT <= 300ms, loss <= 7%, freeze delta <= 0.3/s
 * - Poor:      RTT > 300ms OR loss > 7% OR frequent freezes OR CPU-limited + very low fps
 *
 * Asymmetric hysteresis prevents flickering:
 * - Downgrade after 2 consecutive worse samples (~3s)
 * - Upgrade after 6 consecutive better samples (~9s)
 */
const GRADE_SEVERITY: Record<NetworkQualityGrade, number> = {
  idle: -1,
  excellent: 0,
  good: 1,
  fair: 2,
  poor: 3,
  reconnecting: 4,
};

function ema(prev: number | null, next: number | null, alpha = 0.35): number | null {
  if (next === null || !Number.isFinite(next)) return prev;
  if (prev === null) return next;
  return prev + alpha * (next - prev);
}

export class NetworkQualityClassifier {
  private smoothedRttMs: number | null = null;
  private smoothedLossPct: number | null = null;
  private smoothedFreezeRate: number | null = null;
  private lastFreezeCount: number | null = null;
  private lastSampleAt: number | null = null;

  private stableGrade: NetworkQualityGrade = 'idle';
  private pendingGrade: NetworkQualityGrade | null = null;
  private pendingCount = 0;

  private readonly downgradeSamples: number;
  private readonly upgradeSamples: number;

  constructor(options?: { downgradeSamples?: number; upgradeSamples?: number }) {
    this.downgradeSamples = options?.downgradeSamples ?? 2;
    this.upgradeSamples = options?.upgradeSamples ?? 6;
  }

  reset(): void {
    this.smoothedRttMs = null;
    this.smoothedLossPct = null;
    this.smoothedFreezeRate = null;
    this.lastFreezeCount = null;
    this.lastSampleAt = null;
    this.stableGrade = 'idle';
    this.pendingGrade = null;
    this.pendingCount = 0;
  }

  classify(
    snapshot: WebRtcStatsSnapshot | null,
    pcState: RTCPeerConnectionState | 'idle',
  ): QualityClassification {
    if (pcState === 'disconnected' || pcState === 'failed') {
      this.stableGrade = 'reconnecting';
      this.pendingGrade = null;
      this.pendingCount = 0;
      return {
        grade: 'reconnecting',
        reasons: [pcState === 'failed' ? 'Connection lost — attempting recovery' : 'Connection interrupted'],
        smoothedRttMs: this.smoothedRttMs,
        smoothedLossPct: this.smoothedLossPct,
        smoothedFreezeRate: this.smoothedFreezeRate,
      };
    }

    if (pcState !== 'connected' || !snapshot) {
      return {
        grade: 'idle',
        reasons: ['Waiting for peer connection'],
        smoothedRttMs: null,
        smoothedLossPct: null,
        smoothedFreezeRate: null,
      };
    }

    // Update EMA-smoothed inputs (only when browser exposes them)
    this.smoothedRttMs = ema(this.smoothedRttMs, snapshot.rttMs);
    const worstLoss =
      snapshot.videoPacketLossPct !== null || snapshot.audioPacketLossPct !== null
        ? Math.max(snapshot.videoPacketLossPct ?? 0, snapshot.audioPacketLossPct ?? 0)
        : null;
    this.smoothedLossPct = ema(this.smoothedLossPct, worstLoss);

    let freezeRate: number | null = null;
    if (snapshot.freezeCount !== null && this.lastFreezeCount !== null && this.lastSampleAt !== null) {
      const dtSec = (snapshot.collectedAt - this.lastSampleAt) / 1000;
      if (dtSec > 0) {
        freezeRate = Math.max(0, (snapshot.freezeCount - this.lastFreezeCount) / dtSec);
      }
    }
    if (snapshot.freezeCount !== null) this.lastFreezeCount = snapshot.freezeCount;
    this.lastSampleAt = snapshot.collectedAt;
    this.smoothedFreezeRate = ema(this.smoothedFreezeRate, freezeRate);

    const reasons: string[] = [];
    let rawGrade: NetworkQualityGrade = 'excellent';

    const bump = (target: NetworkQualityGrade, reason: string) => {
      if (GRADE_SEVERITY[target] > GRADE_SEVERITY[rawGrade]) {
        rawGrade = target;
      }
      reasons.push(reason);
    };

    if (this.smoothedRttMs !== null) {
      if (this.smoothedRttMs > 300) bump('poor', `High round-trip time (${Math.round(this.smoothedRttMs)} ms)`);
      else if (this.smoothedRttMs > 160) bump('fair', `Elevated round-trip time (${Math.round(this.smoothedRttMs)} ms)`);
      else if (this.smoothedRttMs > 80) bump('good', `Moderate round-trip time (${Math.round(this.smoothedRttMs)} ms)`);
    }

    if (this.smoothedLossPct !== null) {
      if (this.smoothedLossPct > 7) bump('poor', `Heavy packet loss (${this.smoothedLossPct.toFixed(1)}%)`);
      else if (this.smoothedLossPct > 3) bump('fair', `Noticeable packet loss (${this.smoothedLossPct.toFixed(1)}%)`);
      else if (this.smoothedLossPct > 1) bump('good', `Light packet loss (${this.smoothedLossPct.toFixed(1)}%)`);
    }

    if (this.smoothedFreezeRate !== null) {
      if (this.smoothedFreezeRate > 0.3) bump('poor', 'Frequent video freezes');
      else if (this.smoothedFreezeRate > 0.1) bump('fair', 'Occasional video freezes');
    }

    if (snapshot.qualityLimitationReason === 'cpu') {
      bump('fair', 'Device CPU is limiting video encoding');
    } else if (snapshot.qualityLimitationReason === 'bandwidth' && rawGrade === 'excellent') {
      bump('good', 'Bandwidth is limiting video quality');
    }

    if (this.smoothedRttMs === null && this.smoothedLossPct === null && this.smoothedFreezeRate === null) {
      rawGrade = 'good';
      reasons.push('Connected (limited browser telemetry available)');
    } else if (reasons.length === 0) {
      reasons.push('Stable latency and minimal packet loss');
    }

    // Immediate initialization from idle / reconnecting
    if (this.stableGrade === 'idle' || this.stableGrade === 'reconnecting') {
      this.stableGrade = rawGrade;
      this.pendingGrade = null;
      this.pendingCount = 0;
    } else if (rawGrade !== this.stableGrade) {
      const isDowngrade = GRADE_SEVERITY[rawGrade] > GRADE_SEVERITY[this.stableGrade];
      const threshold = isDowngrade ? this.downgradeSamples : this.upgradeSamples;
      if (this.pendingGrade === rawGrade) {
        this.pendingCount += 1;
      } else {
        this.pendingGrade = rawGrade;
        this.pendingCount = 1;
      }
      if (this.pendingCount >= threshold) {
        this.stableGrade = rawGrade;
        this.pendingGrade = null;
        this.pendingCount = 0;
      }
    } else {
      this.pendingGrade = null;
      this.pendingCount = 0;
    }

    return {
      grade: this.stableGrade,
      reasons,
      smoothedRttMs: this.smoothedRttMs !== null ? Math.round(this.smoothedRttMs * 10) / 10 : null,
      smoothedLossPct: this.smoothedLossPct !== null ? Math.round(this.smoothedLossPct * 10) / 10 : null,
      smoothedFreezeRate: this.smoothedFreezeRate !== null ? Math.round(this.smoothedFreezeRate * 100) / 100 : null,
    };
  }
}
