import type { RtcDescriptionPayload, RtcIceCandidatePayload } from '@aikya/shared';
import { buildIceServers } from '../../lib/config';
import { preferStereoOpusSdp } from '../sync/sdpHelpers';

export interface PeerManagerCallbacks {
  onSendOffer: (description: RtcDescriptionPayload) => void;
  onSendAnswer: (description: RtcDescriptionPayload) => void;
  onSendIceCandidate: (candidate: RtcIceCandidatePayload) => void;
  onRemoteTrack: (track: MediaStreamTrack, streams: readonly MediaStream[]) => void;
  onConnectionStateChange: (state: RTCPeerConnectionState) => void;
  onIceConnectionStateChange: (state: RTCIceConnectionState) => void;
}

let instanceSeq = 0;

/**
 * Pure WebRTC Communication Engine implementing W3C Perfect Negotiation.
 * Keeps camera/mic senders separate from screen-share senders on one persistent RTCPeerConnection.
 */
export class PeerManager {
  public readonly pcInstanceId: string;
  private pc: RTCPeerConnection;
  private polite: boolean;
  private makingOffer = false;
  private ignoreOffer = false;
  private isSettingRemoteAnswerPending = false;
  private pendingCandidates: RTCIceCandidateInit[] = [];
  private camSenders: Array<{ kind: 'audio' | 'video'; sender: RTCRtpSender }> = [];
  private screenSenders: RTCRtpSender[] = [];
  private screenAudioMid: string | null = null;
  private preferStereoMediaAudio = true;
  private mediaAudioBitrate = 128_000;
  private closed = false;
  private readonly callbacks: PeerManagerCallbacks;

  constructor(polite: boolean, callbacks: PeerManagerCallbacks) {
    instanceSeq += 1;
    this.pcInstanceId = `pc-${instanceSeq}`;
    this.polite = polite;
    this.callbacks = callbacks;

    this.pc = new RTCPeerConnection({
      iceServers: buildIceServers(),
      iceCandidatePoolSize: 2,
    });

    this.bindPeerEvents();
  }

  get rawConnection(): RTCPeerConnection {
    return this.pc;
  }

  get connectionState(): RTCPeerConnectionState {
    return this.pc.connectionState;
  }

  setPolite(polite: boolean): void {
    this.polite = polite;
  }

  setStereoMediaPreference(enableStereo: boolean, maxAverageBitrate = 128_000): void {
    this.preferStereoMediaAudio = enableStereo;
    this.mediaAudioBitrate = maxAverageBitrate;
  }

  getSenderTargets(): { cameraSenders: RTCRtpSender[]; screenSenders: RTCRtpSender[] } {
    return {
      cameraSenders: this.camSenders.map((c) => c.sender),
      screenSenders: [...this.screenSenders],
    };
  }

  private tuneSdpIfNeeded(sdp: string): string {
    return this.screenAudioMid && this.preferStereoMediaAudio
      ? preferStereoOpusSdp(sdp, {
          screenAudioMid: this.screenAudioMid,
          maxAverageBitrate: this.mediaAudioBitrate,
          enableStereo: true,
        })
      : sdp;
  }

  private bindPeerEvents(): void {
    this.pc.addEventListener('negotiationneeded', () => {
      void this.handleNegotiationNeeded();
    });

    this.pc.addEventListener('icecandidate', (event) => {
      if (this.closed || !event.candidate) return;
      this.callbacks.onSendIceCandidate({
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid,
        sdpMLineIndex: event.candidate.sdpMLineIndex,
        usernameFragment: event.candidate.usernameFragment,
      });
    });

    this.pc.addEventListener('track', (event) => {
      if (this.closed) return;
      this.callbacks.onRemoteTrack(event.track, event.streams);
    });

    this.pc.addEventListener('connectionstatechange', () => {
      if (this.closed) return;
      // ICE restart scheduling and retry caps are owned exclusively by CallProvider's
      // RecoveryStateMachine to prevent duplicate uncoordinated restart storms.
      this.callbacks.onConnectionStateChange(this.pc.connectionState);
    });

    this.pc.addEventListener('iceconnectionstatechange', () => {
      if (this.closed) return;
      this.callbacks.onIceConnectionStateChange(this.pc.iceConnectionState);
    });
  }

  attachCameraStream(stream: MediaStream): void {
    if (this.closed) return;
    // Remove previous camera senders if reattaching
    this.detachCameraSenders();
    for (const track of stream.getTracks()) {
      const sender = this.pc.addTrack(track, stream);
      const kind = track.kind === 'audio' ? 'audio' : 'video';
      this.camSenders.push({ kind, sender });
    }
  }

  async replaceCameraTrack(kind: 'audio' | 'video', newTrack: MediaStreamTrack | null): Promise<void> {
    if (this.closed) return;
    const entry = this.camSenders.find((s) => s.kind === kind);
    if (entry) {
      await entry.sender.replaceTrack(newTrack);
    }
  }

  attachScreenStream(stream: MediaStream): void {
    if (this.closed) return;
    this.detachScreenSenders();
    // Crucial: keep screen video + audio inside the SAME MediaStream for native RTP/RTCP lip-sync!
    for (const track of stream.getTracks()) {
      const sender = this.pc.addTrack(track, stream);
      this.screenSenders.push(sender);
      if (track.kind === 'audio') {
        const transceiver = this.pc.getTransceivers().find((t) => t.sender === sender);
        this.screenAudioMid = transceiver?.mid ?? null;
      }
    }
  }

  detachScreenSenders(): void {
    for (const sender of this.screenSenders) {
      try {
        this.pc.removeTrack(sender);
      } catch {
        // Ignore if connection already closed
      }
    }
    this.screenSenders = [];
    this.screenAudioMid = null;
  }

  private detachCameraSenders(): void {
    for (const entry of this.camSenders) {
      try {
        this.pc.removeTrack(entry.sender);
      } catch {
        // Ignore
      }
    }
    this.camSenders = [];
  }

  restartIce(): void {
    if (this.closed) return;
    try {
      this.pc.restartIce();
    } catch {
      // Fallback for older implementations
    }
  }

  private async handleNegotiationNeeded(): Promise<void> {
    if (this.closed) return;
    try {
      this.makingOffer = true;
      await this.pc.setLocalDescription();
      const desc = this.pc.localDescription;
      if (desc && (desc.type === 'offer' || desc.type === 'answer')) {
        const tunedSdp = this.tuneSdpIfNeeded(desc.sdp);
        if (desc.type === 'offer') {
          this.callbacks.onSendOffer({ type: 'offer', sdp: tunedSdp });
        } else {
          this.callbacks.onSendAnswer({ type: 'answer', sdp: tunedSdp });
        }
      }
    } catch (err) {
      console.warn('[aikya-rtc] Negotiation failed', err);
    } finally {
      this.makingOffer = false;
    }
  }

  async handleRemoteDescription(description: RtcDescriptionPayload): Promise<void> {
    if (this.closed) return;
    try {
      const readyForOffer =
        !this.makingOffer &&
        (this.pc.signalingState === 'stable' || this.isSettingRemoteAnswerPending);
      const offerCollision = description.type === 'offer' && !readyForOffer;

      this.ignoreOffer = !this.polite && offerCollision;
      if (this.ignoreOffer) {
        return;
      }

      this.isSettingRemoteAnswerPending = description.type === 'answer';
      await this.pc.setRemoteDescription(description);
      this.isSettingRemoteAnswerPending = false;

      // Flush queued ICE candidates once remote description is applied
      const queued = this.pendingCandidates.splice(0, this.pendingCandidates.length);
      for (const candidate of queued) {
        try {
          await this.pc.addIceCandidate(candidate);
        } catch (err) {
          if (!this.ignoreOffer) console.warn('[aikya-rtc] Queued ICE error', err);
        }
      }

      if (description.type === 'offer') {
        await this.pc.setLocalDescription();
        const answer = this.pc.localDescription;
        if (answer && answer.type === 'answer') {
          this.callbacks.onSendAnswer({ type: 'answer', sdp: this.tuneSdpIfNeeded(answer.sdp) });
        }
      }
    } catch (err) {
      this.isSettingRemoteAnswerPending = false;
      console.warn('[aikya-rtc] Remote description error', err);
    }
  }

  async handleRemoteIceCandidate(candidate: RtcIceCandidatePayload): Promise<void> {
    if (this.closed) return;
    const init: RTCIceCandidateInit = {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid,
      sdpMLineIndex: candidate.sdpMLineIndex,
      usernameFragment: candidate.usernameFragment ?? undefined,
    };

    if (!this.pc.remoteDescription) {
      this.pendingCandidates.push(init);
      return;
    }

    try {
      await this.pc.addIceCandidate(init);
    } catch (err) {
      if (!this.ignoreOffer) {
        console.warn('[aikya-rtc] ICE candidate add failed', err);
      }
    }
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.pendingCandidates = [];
    this.camSenders = [];
    this.screenSenders = [];
    try {
      this.pc.close();
    } catch {
      // Ignore
    }
  }
}
