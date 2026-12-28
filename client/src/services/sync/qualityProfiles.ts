import type { AdaptiveTier, QualityProfileConfig, QualityProfileId } from './types';

/**
 * Adaptive quality preferences (never guaranteed resolutions or frame rates).
 * Upper-bound caps avoid fighting native WebRTC congestion control (GCC).
 */
export const QUALITY_PROFILES: Record<Exclude<QualityProfileId, 'auto'>, QualityProfileConfig> = {
  cinema: {
    id: 'cinema',
    label: 'Aikya Cinema',
    shortDescription: 'Smooth motion and high-fidelity shared audio',
    contentHint: 'motion',
    degradationPreference: 'maintain-framerate',
    preferStereoMediaAudio: true,
    mediaAudioMaxAvgBitrate: 128_000,
    screenTiers: {
      high: { maxBitrateBps: 3_200_000, maxFramerate: 30, scaleResolutionDownBy: 1 },
      balanced: { maxBitrateBps: 2_000_000, maxFramerate: 30, scaleResolutionDownBy: 1.25 },
      low: { maxBitrateBps: 1_100_000, maxFramerate: 24, scaleResolutionDownBy: 1.5 },
      minimal: { maxBitrateBps: 600_000, maxFramerate: 15, scaleResolutionDownBy: 2 },
    },
    cameraNormalTiers: {
      high: { maxBitrateBps: 900_000, maxFramerate: 30, scaleResolutionDownBy: 1 },
      balanced: { maxBitrateBps: 600_000, maxFramerate: 24, scaleResolutionDownBy: 1.25 },
      low: { maxBitrateBps: 350_000, maxFramerate: 18, scaleResolutionDownBy: 1.5 },
      minimal: { maxBitrateBps: 180_000, maxFramerate: 12, scaleResolutionDownBy: 2 },
    },
    cameraDuringShareTiers: {
      high: { maxBitrateBps: 350_000, maxFramerate: 15, scaleResolutionDownBy: 1.5 },
      balanced: { maxBitrateBps: 250_000, maxFramerate: 15, scaleResolutionDownBy: 1.75 },
      low: { maxBitrateBps: 160_000, maxFramerate: 12, scaleResolutionDownBy: 2 },
      minimal: { maxBitrateBps: 100_000, maxFramerate: 8, scaleResolutionDownBy: 2.5 },
    },
  },

  gaming: {
    id: 'gaming',
    label: 'Gaming Mode',
    shortDescription: 'Low latency and responsive interaction',
    contentHint: 'motion',
    degradationPreference: 'maintain-framerate',
    preferStereoMediaAudio: true,
    mediaAudioMaxAvgBitrate: 96_000,
    screenTiers: {
      high: { maxBitrateBps: 2_800_000, maxFramerate: 60, scaleResolutionDownBy: 1.25 },
      balanced: { maxBitrateBps: 1_800_000, maxFramerate: 30, scaleResolutionDownBy: 1.5 },
      low: { maxBitrateBps: 1_000_000, maxFramerate: 30, scaleResolutionDownBy: 2 },
      minimal: { maxBitrateBps: 550_000, maxFramerate: 20, scaleResolutionDownBy: 2.5 },
    },
    cameraNormalTiers: {
      high: { maxBitrateBps: 750_000, maxFramerate: 24, scaleResolutionDownBy: 1 },
      balanced: { maxBitrateBps: 450_000, maxFramerate: 20, scaleResolutionDownBy: 1.5 },
      low: { maxBitrateBps: 250_000, maxFramerate: 15, scaleResolutionDownBy: 2 },
      minimal: { maxBitrateBps: 120_000, maxFramerate: 10, scaleResolutionDownBy: 2.5 },
    },
    cameraDuringShareTiers: {
      high: { maxBitrateBps: 280_000, maxFramerate: 15, scaleResolutionDownBy: 1.5 },
      balanced: { maxBitrateBps: 180_000, maxFramerate: 12, scaleResolutionDownBy: 2 },
      low: { maxBitrateBps: 120_000, maxFramerate: 10, scaleResolutionDownBy: 2.5 },
      minimal: { maxBitrateBps: 80_000, maxFramerate: 8, scaleResolutionDownBy: 3 },
    },
  },

  meeting: {
    id: 'meeting',
    label: 'Meeting Mode',
    shortDescription: 'Crisp text, readable docs, clear voice',
    contentHint: 'detail',
    degradationPreference: 'maintain-resolution',
    preferStereoMediaAudio: false,
    mediaAudioMaxAvgBitrate: 64_000,
    screenTiers: {
      high: { maxBitrateBps: 1_800_000, maxFramerate: 15, scaleResolutionDownBy: 1 },
      balanced: { maxBitrateBps: 1_200_000, maxFramerate: 12, scaleResolutionDownBy: 1 },
      low: { maxBitrateBps: 750_000, maxFramerate: 8, scaleResolutionDownBy: 1.25 },
      minimal: { maxBitrateBps: 400_000, maxFramerate: 5, scaleResolutionDownBy: 1.5 },
    },
    cameraNormalTiers: {
      high: { maxBitrateBps: 1_100_000, maxFramerate: 30, scaleResolutionDownBy: 1 },
      balanced: { maxBitrateBps: 700_000, maxFramerate: 24, scaleResolutionDownBy: 1.25 },
      low: { maxBitrateBps: 400_000, maxFramerate: 15, scaleResolutionDownBy: 1.5 },
      minimal: { maxBitrateBps: 180_000, maxFramerate: 10, scaleResolutionDownBy: 2 },
    },
    cameraDuringShareTiers: {
      high: { maxBitrateBps: 500_000, maxFramerate: 20, scaleResolutionDownBy: 1.25 },
      balanced: { maxBitrateBps: 320_000, maxFramerate: 15, scaleResolutionDownBy: 1.5 },
      low: { maxBitrateBps: 180_000, maxFramerate: 12, scaleResolutionDownBy: 2 },
      minimal: { maxBitrateBps: 100_000, maxFramerate: 8, scaleResolutionDownBy: 2.5 },
    },
  },

  lite: {
    id: 'lite',
    label: 'Aikya Lite',
    shortDescription: 'Saves bandwidth and keeps voice steady',
    contentHint: 'detail',
    degradationPreference: 'balanced',
    preferStereoMediaAudio: false,
    mediaAudioMaxAvgBitrate: 48_000,
    screenTiers: {
      high: { maxBitrateBps: 850_000, maxFramerate: 12, scaleResolutionDownBy: 1.5 },
      balanced: { maxBitrateBps: 600_000, maxFramerate: 10, scaleResolutionDownBy: 1.75 },
      low: { maxBitrateBps: 400_000, maxFramerate: 8, scaleResolutionDownBy: 2 },
      minimal: { maxBitrateBps: 250_000, maxFramerate: 5, scaleResolutionDownBy: 2.5 },
    },
    cameraNormalTiers: {
      high: { maxBitrateBps: 350_000, maxFramerate: 15, scaleResolutionDownBy: 1.5 },
      balanced: { maxBitrateBps: 220_000, maxFramerate: 12, scaleResolutionDownBy: 2 },
      low: { maxBitrateBps: 140_000, maxFramerate: 10, scaleResolutionDownBy: 2.5 },
      minimal: { maxBitrateBps: 80_000, maxFramerate: 6, scaleResolutionDownBy: 3 },
    },
    cameraDuringShareTiers: {
      high: { maxBitrateBps: 160_000, maxFramerate: 10, scaleResolutionDownBy: 2 },
      balanced: { maxBitrateBps: 120_000, maxFramerate: 8, scaleResolutionDownBy: 2.5 },
      low: { maxBitrateBps: 80_000, maxFramerate: 6, scaleResolutionDownBy: 3 },
      minimal: { maxBitrateBps: 60_000, maxFramerate: 5, scaleResolutionDownBy: 3 },
    },
  },
};

export const PROFILE_OPTIONS: Array<{ id: QualityProfileId; label: string; hint: string }> = [
  { id: 'auto', label: 'Auto', hint: 'Quietly adjusts to your internet and what you’re doing' },
  { id: 'cinema', label: 'Cinema', hint: 'Smoother video and richer sound for watching together' },
  { id: 'gaming', label: 'Gaming', hint: 'Snappy response while keeping both cameras on' },
  { id: 'meeting', label: 'Meeting', hint: 'Sharper text for docs, slides, and clear voice' },
  { id: 'lite', label: 'Lite', hint: 'Lighter on data so your voice stays steady' },
];

export const TIER_ORDER: AdaptiveTier[] = ['high', 'balanced', 'low', 'minimal'];

export function resolveAutoProfile(
  experience: 'just-talk' | 'aikya-play' | 'aikya-cinema',
  tier: AdaptiveTier,
  isSharingScreen: boolean,
): Exclude<QualityProfileId, 'auto'> {
  if (tier === 'minimal') return 'lite';
  if (experience === 'aikya-cinema' || isSharingScreen) return 'cinema';
  if (experience === 'aikya-play') return 'gaming';
  return 'meeting';
}
