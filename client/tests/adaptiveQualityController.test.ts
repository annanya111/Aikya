import { describe, expect, it, vi } from 'vitest';
import { AdaptiveQualityController } from '../src/services/sync/adaptiveQualityController';
import { preferStereoOpusSdp } from '../src/services/sync/sdpHelpers';

function makeMockSender(kind: 'audio' | 'video') {
  const params: RTCRtpSendParameters = {
    transactionId: 't1',
    codecs: [],
    headerExtensions: [],
    rtcp: {},
    encodings: [{}],
  };
  const track = { kind, contentHint: '' } as unknown as MediaStreamTrack;
  const setParameters = vi.fn(async (next: RTCRtpSendParameters) => {
    Object.assign(params, next);
  });
  return {
    sender: {
      track,
      getParameters: vi.fn(() => params),
      setParameters,
    } as unknown as RTCRtpSender,
    track,
    setParameters,
    params,
  };
}

describe('AdaptiveQualityController', () => {
  it('downgrades under poor quality, enforces cooldown, and recovers gradually', () => {
    const ctrl = new AdaptiveQualityController({ downgradeCooldownMs: 5_000, upgradeCooldownMs: 12_000 });
    expect(ctrl.tier).toBe('high');

    const step1 = ctrl.computeNextTier('poor', null, 1_000);
    expect(step1.changed).toBe(true);
    expect(step1.tier).toBe('balanced');

    // Inside cooldown -> stays at balanced
    const blocked = ctrl.computeNextTier('poor', null, 2_000);
    expect(blocked.changed).toBe(false);
    expect(blocked.tier).toBe('balanced');

    // After cooldown -> drops one step to low
    const step2 = ctrl.computeNextTier('poor', null, 7_000);
    expect(step2.changed).toBe(true);
    expect(step2.tier).toBe('low');

    // Recovery after upgrade cooldown -> single gradual step back up to balanced
    const blockedUp = ctrl.computeNextTier('excellent', null, 10_000);
    expect(blockedUp.changed).toBe(false);
    const up = ctrl.computeNextTier('excellent', null, 20_000);
    expect(up.changed).toBe(true);
    expect(up.tier).toBe('balanced');
  });

  it('reduces camera bitrate during screen share and handles setParameters rejection gracefully', async () => {
    const ctrl = new AdaptiveQualityController();
    const cam = makeMockSender('video');
    const scr = makeMockSender('video');

    const decision = await ctrl.apply({
      profile: 'cinema',
      experience: 'aikya-cinema',
      grade: 'excellent',
      snapshot: null,
      senders: { cameraSenders: [cam.sender], screenSenders: [scr.sender] },
      forceApply: true,
    });

    expect(decision.effectiveProfile).toBe('cinema');
    expect(cam.setParameters).toHaveBeenCalledTimes(1);
    expect(scr.setParameters).toHaveBeenCalledTimes(1);
    // Camera during cinema screen share is capped much lower than screen video
    expect(cam.params.encodings[0]?.maxBitrate).toBeLessThan(scr.params.encodings[0]?.maxBitrate ?? 0);
    expect(scr.track.contentHint).toBe('motion');

    // Rejecting setParameters should NOT throw
    (scr.sender.setParameters as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('Not supported'));
    await expect(
      ctrl.apply({
        profile: 'lite',
        experience: 'aikya-cinema',
        grade: 'poor',
        snapshot: null,
        senders: { cameraSenders: [cam.sender], screenSenders: [scr.sender] },
        forceApply: true,
      }),
    ).resolves.toBeDefined();
  });
});

describe('preferStereoOpusSdp', () => {
  it('enables stereo=1 and maxaveragebitrate only for targeted media audio mid', () => {
    const sdp = [
      'v=0',
      'm=audio 9 UDP/TLS/RTP/SAVPF 111',
      'a=mid:0',
      'a=rtpmap:111 opus/48000/2',
      'a=fmtp:111 minptime=10;useinbandfec=1',
      'm=audio 9 UDP/TLS/RTP/SAVPF 111',
      'a=mid:2',
      'a=rtpmap:111 opus/48000/2',
      'a=fmtp:111 minptime=10;useinbandfec=1',
    ].join('\r\n');

    const out = preferStereoOpusSdp(sdp, { screenAudioMid: '2', maxAverageBitrate: 128_000, enableStereo: true });
    const sections = out.split(/\r?\n(?=m=)/);
    expect(sections[1]).not.toContain('stereo=1'); // mid:0 mic untouched!
    expect(sections[2]).toContain('stereo=1'); // mid:2 shared media tuned!
    expect(sections[2]).toContain('sprop-stereo=1');
    expect(sections[2]).toContain('maxaveragebitrate=128000');
  });
});
