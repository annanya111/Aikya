export type NetworkQualityGrade =
  | 'idle'
  | 'excellent'
  | 'good'
  | 'fair'
  | 'poor'
  | 'reconnecting';

export type QualityProfileId =
  | 'auto'
  | 'cinema'
  | 'gaming'
  | 'meeting'
  | 'lite';

export type AdaptiveTier = 'high' | 'balanced' | 'low' | 'minimal';

export interface QualityClassification {
  grade: NetworkQualityGrade;
  reasons: string[];
  smoothedRttMs: number | null;
  smoothedLossPct: number | null;
  smoothedFreezeRate: number | null;
}

export interface VideoEncodingTarget {
  maxBitrateBps: number;
  maxFramerate: number;
  scaleResolutionDownBy: number;
}

export interface QualityProfileConfig {
  id: QualityProfileId;
  label: string;
  shortDescription: string;
  contentHint: 'motion' | 'detail';
  degradationPreference: RTCDegradationPreference;
  preferStereoMediaAudio: boolean;
  mediaAudioMaxAvgBitrate: number;
  screenTiers: Record<AdaptiveTier, VideoEncodingTarget>;
  cameraNormalTiers: Record<AdaptiveTier, VideoEncodingTarget>;
  /** Lower camera budget when screen sharing is active so shared video & voice stay stable. */
  cameraDuringShareTiers: Record<AdaptiveTier, VideoEncodingTarget>;
}

export interface AdaptationDecision {
  changed: boolean;
  tier: AdaptiveTier;
  effectiveProfile: Exclude<QualityProfileId, 'auto'>;
  reason: string;
  appliedAt: number;
}

export interface SyncStatusSummary {
  grade: NetworkQualityGrade;
  tier: AdaptiveTier;
  effectiveProfile: Exclude<QualityProfileId, 'auto'>;
  reason: string;
  reasons: string[];
  recoveryStatus: RecoveryPhase;
  recoveryMessage: string | null;
  audioChannels: number | null;
  stereoRequested: boolean;
  duckingActive: boolean;
}

export type RecoveryPhase =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'signalling-reconnecting'
  | 'ice-disconnected'
  | 'ice-restarting'
  | 'failed'
  | 'peer-left'
  | 'expired';
