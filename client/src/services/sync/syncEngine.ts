import { StatsCollector, type WebRtcStatsSnapshot } from '../network/statsCollector';
import { AdaptiveQualityController, type SenderTargets } from './adaptiveQualityController';
import { NetworkQualityClassifier } from './networkQualityClassifier';
import { QUALITY_PROFILES } from './qualityProfiles';
import type { AdaptiveTier, QualityProfileId, SyncStatusSummary } from './types';

export type StatsListener = (snapshot: WebRtcStatsSnapshot | null) => void;
export type StatusListener = (summary: Pick<SyncStatusSummary, 'grade' | 'tier' | 'effectiveProfile' | 'reason' | 'reasons' | 'audioChannels' | 'stereoRequested'>) => void;

/**
 * Thin Aikya Sync Engine coordinator.
 * Keeps rapidly changing raw getStats() snapshots in a local pub/sub stream
 * so React video components do NOT re-render every polling tick.
 */
export class SyncEngine {
  private readonly collector = new StatsCollector();
  private readonly classifier = new NetworkQualityClassifier();
  private readonly controller = new AdaptiveQualityController();
  private readonly statsListeners = new Set<StatsListener>();

  private pollTimer: number | null = null;
  private latestSnapshot: WebRtcStatsSnapshot | null = null;
  private lastPublishedKey = '';
  private profile: QualityProfileId = 'auto';
  private experience: 'just-talk' | 'aikya-play' | 'aikya-cinema' = 'just-talk';
  private readonly onSemanticStatus: StatusListener;

  constructor(onSemanticStatus: StatusListener) {
    this.onSemanticStatus = onSemanticStatus;
  }

  get currentSnapshot(): WebRtcStatsSnapshot | null {
    return this.latestSnapshot;
  }

  subscribeStats(listener: StatsListener): () => void {
    this.statsListeners.add(listener);
    listener(this.latestSnapshot);
    return () => {
      this.statsListeners.delete(listener);
    };
  }

  setProfile(profile: QualityProfileId, senders?: SenderTargets): void {
    this.profile = profile;
    this.lastPublishedKey = '';
    if (senders) {
      void this.controller.apply({
        profile: this.profile,
        experience: this.experience,
        grade: 'good',
        snapshot: this.latestSnapshot,
        senders,
        forceApply: true,
      }).then((decision) => {
        this.emitSemantic(
          this.classifier.classify(this.latestSnapshot, 'connected'),
          decision.tier,
          decision.effectiveProfile,
          decision.reason,
        );
      });
    }
  }

  setExperience(experience: 'just-talk' | 'aikya-play' | 'aikya-cinema', senders?: SenderTargets): void {
    this.experience = experience;
    if (senders && this.profile === 'auto') {
      void this.controller.apply({
        profile: 'auto',
        experience,
        grade: 'good',
        snapshot: this.latestSnapshot,
        senders,
        forceApply: true,
      });
    }
  }

  start(getContext: () => {
    pc: RTCPeerConnection | null;
    senders: SenderTargets;
    localScreenAudioTrack: MediaStreamTrack | null;
  }): void {
    this.stop();
    this.pollTimer = window.setInterval(() => {
      const ctx = getContext();
      if (!ctx.pc) return;
      const pc = ctx.pc;

      void this.collector
        .collect(pc, ctx.localScreenAudioTrack)
        .then(async (snapshot) => {
          this.latestSnapshot = snapshot;
          for (const listener of this.statsListeners) {
            listener(snapshot);
          }

          const classification = this.classifier.classify(snapshot, pc.connectionState);
          const decision = await this.controller.apply({
            profile: this.profile,
            experience: this.experience,
            grade: classification.grade,
            snapshot,
            senders: ctx.senders,
          });

          this.emitSemantic(classification, decision.tier, decision.effectiveProfile, decision.reason);
        })
        .catch(() => undefined);
    }, 1500);
  }

  stop(): void {
    if (this.pollTimer !== null) {
      window.clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.collector.reset();
    this.classifier.reset();
    this.controller.reset();
    this.latestSnapshot = null;
    this.lastPublishedKey = '';
    for (const listener of this.statsListeners) {
      listener(null);
    }
  }

  private emitSemantic(
    classification: ReturnType<NetworkQualityClassifier['classify']>,
    tier: AdaptiveTier,
    effectiveProfile: Exclude<QualityProfileId, 'auto'>,
    reason: string,
  ): void {
    const stereoRequested = QUALITY_PROFILES[effectiveProfile].preferStereoMediaAudio;
    const audioChannels = this.latestSnapshot?.audioChannels ?? null;
    const key = `${classification.grade}|${tier}|${effectiveProfile}|${reason}|${audioChannels}|${stereoRequested}`;
    if (key === this.lastPublishedKey) return;
    this.lastPublishedKey = key;

    this.onSemanticStatus({
      grade: classification.grade,
      tier,
      effectiveProfile,
      reason,
      reasons: classification.reasons,
      audioChannels,
      stereoRequested,
    });
  }
}
