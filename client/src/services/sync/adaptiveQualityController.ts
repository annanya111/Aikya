import type { WebRtcStatsSnapshot } from '../network/statsCollector';
import { QUALITY_PROFILES, resolveAutoProfile, TIER_ORDER } from './qualityProfiles';
import type {
  AdaptationDecision,
  AdaptiveTier,
  NetworkQualityGrade,
  QualityProfileId,
  VideoEncodingTarget,
} from './types';

export interface SenderTargets {
  cameraSenders: RTCRtpSender[];
  screenSenders: RTCRtpSender[];
}

/**
 * Applies adaptive upper-bound encoding constraints safely via RTCRtpSender.setParameters().
 * - Never triggers unnecessary SDP renegotiation.
 * - Uses cooldowns + single-step gradual recovery to prevent oscillation.
 * - Never disables media tracks silently.
 */
export class AdaptiveQualityController {
  private currentTier: AdaptiveTier = 'high';
  private lastChangeAt = 0;
  private lastReason = 'Starting at full quality preference';
  private readonly downgradeCooldownMs: number;
  private readonly upgradeCooldownMs: number;

  constructor(options?: { downgradeCooldownMs?: number; upgradeCooldownMs?: number }) {
    this.downgradeCooldownMs = options?.downgradeCooldownMs ?? 5_000;
    this.upgradeCooldownMs = options?.upgradeCooldownMs ?? 12_000;
  }

  get tier(): AdaptiveTier {
    return this.currentTier;
  }

  reset(): void {
    this.currentTier = 'high';
    this.lastChangeAt = 0;
    this.lastReason = 'Starting at full quality preference';
  }

  computeNextTier(
    grade: NetworkQualityGrade,
    snapshot: WebRtcStatsSnapshot | null,
    now = Date.now(),
  ): { tier: AdaptiveTier; reason: string; changed: boolean } {
    if (grade === 'idle' || grade === 'reconnecting') {
      return { tier: this.currentTier, reason: this.lastReason, changed: false };
    }

    const idx = TIER_ORDER.indexOf(this.currentTier);
    let desiredIdx = idx;
    let reason = this.lastReason;

    if (grade === 'poor' || snapshot?.qualityLimitationReason === 'cpu') {
      desiredIdx = Math.min(TIER_ORDER.length - 1, idx + 1);
      reason =
        snapshot?.qualityLimitationReason === 'cpu'
          ? 'Lowered video target to reduce device CPU load'
          : 'Lowered video target to protect voice clarity';
    } else if (grade === 'fair') {
      desiredIdx = Math.max(idx, 1); // At most 'balanced' or worse
      if (snapshot?.availableOutgoingKbps !== null && snapshot?.availableOutgoingKbps !== undefined && snapshot.availableOutgoingKbps < 900) {
        desiredIdx = Math.max(desiredIdx, 2);
      }
      reason = 'Adjusted video bitrate for fluctuating network conditions';
    } else if (grade === 'excellent' || grade === 'good') {
      const canStepUp =
        grade === 'excellent' ||
        (grade === 'good' && idx > 1);
      if (canStepUp && idx > 0) {
        desiredIdx = idx - 1;
        reason = 'Restoring video quality gradually as connection stabilised';
      }
    }

    if (desiredIdx === idx) {
      return { tier: this.currentTier, reason: this.lastReason, changed: false };
    }

    const isDowngrade = desiredIdx > idx;
    const cooldown = isDowngrade ? this.downgradeCooldownMs : this.upgradeCooldownMs;
    if (this.lastChangeAt > 0 && now - this.lastChangeAt < cooldown) {
      return { tier: this.currentTier, reason: this.lastReason, changed: false };
    }

    this.currentTier = TIER_ORDER[desiredIdx] ?? 'balanced';
    this.lastChangeAt = now;
    this.lastReason = reason;
    return { tier: this.currentTier, reason, changed: true };
  }

  async apply(params: {
    profile: QualityProfileId;
    experience: 'just-talk' | 'aikya-play' | 'aikya-cinema';
    grade: NetworkQualityGrade;
    snapshot: WebRtcStatsSnapshot | null;
    senders: SenderTargets;
    forceApply?: boolean;
    now?: number;
  }): Promise<AdaptationDecision> {
    const now = params.now ?? Date.now();
    const step = this.computeNextTier(params.grade, params.snapshot, now);
    const isSharingScreen = params.senders.screenSenders.some((s) => s.track?.kind === 'video');

    const effectiveProfile =
      params.profile === 'auto'
        ? resolveAutoProfile(params.experience, step.tier, isSharingScreen)
        : params.profile;

    const config = QUALITY_PROFILES[effectiveProfile];

    if (step.changed || params.forceApply) {
      const camTarget = isSharingScreen
        ? config.cameraDuringShareTiers[step.tier]
        : config.cameraNormalTiers[step.tier];
      const screenTarget = config.screenTiers[step.tier];

      await Promise.all([
        ...params.senders.cameraSenders
          .filter((s) => s.track?.kind === 'video')
          .map((s) => applyVideoSenderParams(s, camTarget, 'motion', 'maintain-framerate')),
        ...params.senders.screenSenders
          .filter((s) => s.track?.kind === 'video')
          .map((s) => applyVideoSenderParams(s, screenTarget, config.contentHint, config.degradationPreference)),
      ]);
    }

    return {
      changed: step.changed,
      tier: step.tier,
      effectiveProfile,
      reason: step.reason,
      appliedAt: now,
    };
  }
}

async function applyVideoSenderParams(
  sender: RTCRtpSender,
  target: VideoEncodingTarget,
  contentHint: 'motion' | 'detail',
  degradationPreference: RTCDegradationPreference,
): Promise<void> {
  if (sender.track && 'contentHint' in sender.track) {
    try {
      sender.track.contentHint = contentHint;
    } catch {
      // Advisory property — ignore on browsers blocking mutation
    }
  }

  if (typeof sender.getParameters !== 'function' || typeof sender.setParameters !== 'function') {
    return;
  }

  try {
    const current = sender.getParameters();
    if (!current.encodings || current.encodings.length === 0) {
      current.encodings = [{}];
    }
    const enc = current.encodings[0];
    if (!enc) return;

    enc.maxBitrate = target.maxBitrateBps;
    enc.maxFramerate = target.maxFramerate;
    enc.scaleResolutionDownBy = target.scaleResolutionDownBy;
    current.degradationPreference = degradationPreference;

    await sender.setParameters(current);
  } catch {
    // Graceful no-op when browser rejects specific parameters
  }
}
