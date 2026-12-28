import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { ExperienceMode, MediaFlags, PlayableGameId, PublicParticipant, RoomControlsState } from '@aikya/shared';
import { createSignalingSocket, type SignalingSocket } from '../services/socket/signalingClient';
import { PeerManager } from '../services/webrtc/peerManager';
import { type WebRtcStatsSnapshot } from '../services/network/statsCollector';
import { SyncEngine } from '../services/sync/syncEngine';
import { RecoveryStateMachine } from '../services/sync/recoveryStateMachine';
import { AudioDuckingMonitor } from '../services/sync/audioDuckingEngine';
import { QUALITY_PROFILES } from '../services/sync/qualityProfiles';
import type { QualityProfileId } from '../services/sync/types';
import { acquireCameraAndMic, mapMediaError, stopStreamTracks } from '../services/media/deviceManager';
import { startScreenCapture } from '../services/media/screenShareManager';
import { getCachedAccessToken } from '../lib/supabase';
import { useRoomStore } from '../stores/useRoomStore';

export interface JoinCallOptions {
  roomId: string;
  displayName: string;
  audioEnabled: boolean;
  videoEnabled: boolean;
  audioDeviceId?: string;
  videoDeviceId?: string;
  previewStream?: MediaStream | null;
}

interface CallContextValue {
  localCamStream: MediaStream | null;
  remoteCamStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  remoteScreenStream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
  isSharingScreen: boolean;
  joinError: string | null;
  waitingForApproval: boolean;
  waitingMessage: string | null;
  joinRoom: (options: JoinCallOptions) => Promise<boolean>;
  cancelWaiting: () => void;
  setRoomControls: (patch: Partial<RoomControlsState>) => void;
  respondWaiting: (knockId: string, approve: boolean) => void;
  toggleMic: () => void;
  toggleCamera: () => void;
  switchDevice: (kind: 'audio' | 'video', deviceId: string) => Promise<void>;
  startScreenShare: () => Promise<void>;
  stopScreenShare: () => Promise<void>;
  setExperience: (experience: ExperienceMode) => void;
  selectQualityProfile: (profile: QualityProfileId) => void;
  subscribeDiagnosticsStats: (listener: (snapshot: WebRtcStatsSnapshot | null) => void) => () => void;
  sendGameInvite: (gameId: PlayableGameId) => void;
  respondGameInvite: (gameSessionId: string, accept: boolean) => void;
  cancelGameInvite: (gameSessionId: string) => void;
  sendGameAction: (action: Record<string, unknown>) => void;
  requestRematch: () => void;
  exitGame: () => void;
  sendChatMessage: (text: string) => void;
  leaveCall: () => void;
}

const CallContext = createContext<CallContextValue | null>(null);

export function CallProvider({ children }: { children: ReactNode }) {
  const socketRef = useRef<SignalingSocket | null>(null);
  const peerRef = useRef<PeerManager | null>(null);
  const recoveryRef = useRef(new RecoveryStateMachine(3));
  const restartTimerRef = useRef<number | null>(null);

  const syncEngineRef = useRef<SyncEngine | null>(null);
  if (!syncEngineRef.current) {
    syncEngineRef.current = new SyncEngine((summary) => {
      useRoomStore.getState().updateSyncStatus(summary);
      if (peerRef.current) {
        const cfg = QUALITY_PROFILES[summary.effectiveProfile];
        peerRef.current.setStereoMediaPreference(cfg.preferStereoMediaAudio, cfg.mediaAudioMaxAvgBitrate);
      }
    });
  }

  const duckingMonitorRef = useRef<AudioDuckingMonitor | null>(null);
  if (!duckingMonitorRef.current) {
    duckingMonitorRef.current = new AudioDuckingMonitor((speaking) => {
      useRoomStore.getState().updateSyncStatus({ duckingActive: speaking });
    });
  }

  const localCamRef = useRef<MediaStream | null>(null);
  const localScreenRef = useRef<MediaStream | null>(null);
  const remoteCamStreamRef = useRef<MediaStream | null>(null);
  const remoteScreenStreamRef = useRef<MediaStream | null>(null);
  const remoteCamIdRef = useRef<string | null>(null);
  const remoteScreenIdRef = useRef<string | null>(null);
  const reconnectTokenRef = useRef<string | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const activeDisplayNameRef = useRef<string>('');
  const audioEnabledRef = useRef(true);
  const videoEnabledRef = useRef(true);

  const [localCamStream, setLocalCamStream] = useState<MediaStream | null>(null);
  const [remoteCamStream, setRemoteCamStream] = useState<MediaStream | null>(null);
  const [localScreenStream, setLocalScreenStream] = useState<MediaStream | null>(null);
  const [remoteScreenStream, setRemoteScreenStream] = useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [isSharingScreen, setIsSharingScreen] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [waitingForApproval, setWaitingForApproval] = useState(false);
  const [waitingMessage, setWaitingMessage] = useState<string | null>(null);
  const waitingResolveRef = useRef<((ok: boolean) => void) | null>(null);

  const duckingEnabled = useRoomStore((s) => s.duckingEnabled);

  // Sync optional AudioDuckingMonitor lifecycle with user preference & live voice streams
  useEffect(() => {
    const monitor = duckingMonitorRef.current;
    if (!monitor) return;
    if (duckingEnabled && (localCamStream || remoteCamStream)) {
      monitor.start([localCamStream, remoteCamStream]);
    } else {
      monitor.stop();
    }
    return () => {
      monitor.stop();
    };
  }, [duckingEnabled, localCamStream, remoteCamStream]);

  const clearRestartTimer = useCallback(() => {
    if (restartTimerRef.current !== null) {
      window.clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
  }, []);

  const applyRecoveryEvent = useCallback(
    (event: Parameters<RecoveryStateMachine['transition']>[0]) => {
      const snap = recoveryRef.current.transition(event);
      useRoomStore.getState().updateSyncStatus({
        recoveryStatus: snap.phase,
        recoveryMessage: snap.message,
      });

      if (snap.shouldTriggerIceRestart && peerRef.current) {
        clearRestartTimer();
        restartTimerRef.current = window.setTimeout(() => {
          peerRef.current?.restartIce();
        }, snap.nextBackoffMs);
      }
      return snap;
    },
    [clearRestartTimer],
  );

  const emitMediaState = useCallback(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    const payload: MediaFlags = {
      audioEnabled: audioEnabledRef.current,
      videoEnabled: videoEnabledRef.current,
      camStreamId: localCamRef.current?.id ?? null,
    };
    socket.emit('rtc:media-state', payload);
  }, []);

  const teardownScreenStreamLocalOnly = useCallback(() => {
    const stream = localScreenRef.current;
    if (stream) {
      stopStreamTracks(stream);
      localScreenRef.current = null;
    }
    peerRef.current?.detachScreenSenders();
    setLocalScreenStream(null);
    setIsSharingScreen(false);
  }, []);

  const stopScreenShare = useCallback(async () => {
    teardownScreenStreamLocalOnly();
    const socket = socketRef.current;
    if (socket?.connected) {
      socket.emit('screen:stop');
    }
  }, [teardownScreenStreamLocalOnly]);

  const startSyncLoop = useCallback(() => {
    syncEngineRef.current?.setProfile(useRoomStore.getState().qualityProfile);
    syncEngineRef.current?.setExperience(useRoomStore.getState().activeExperience);
    syncEngineRef.current?.start(() => ({
      pc: peerRef.current?.rawConnection ?? null,
      senders: peerRef.current?.getSenderTargets() ?? { cameraSenders: [], screenSenders: [] },
      localScreenAudioTrack: localScreenRef.current?.getAudioTracks()[0] ?? null,
    }));
  }, []);

  const cleanupAll = useCallback(
    (sendLeave: boolean) => {
      clearRestartTimer();
      syncEngineRef.current?.stop();
      duckingMonitorRef.current?.stop();
      recoveryRef.current.transition({ type: 'RESET' });
      teardownScreenStreamLocalOnly();
      if (localCamRef.current) {
        stopStreamTracks(localCamRef.current);
        localCamRef.current = null;
      }
      if (peerRef.current) {
        peerRef.current.close();
        peerRef.current = null;
      }
      if (socketRef.current) {
        if (sendLeave && socketRef.current.connected) {
          socketRef.current.emit('room:leave');
        }
        socketRef.current.removeAllListeners();
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      remoteCamStreamRef.current = null;
      remoteScreenStreamRef.current = null;
      remoteCamIdRef.current = null;
      remoteScreenIdRef.current = null;
      activeRoomIdRef.current = null;
      reconnectTokenRef.current = null;
      setLocalCamStream(null);
      setRemoteCamStream(null);
      setRemoteScreenStream(null);
      setIsSharingScreen(false);
      setWaitingForApproval(false);
      setWaitingMessage(null);
      if (waitingResolveRef.current) {
        const res = waitingResolveRef.current;
        waitingResolveRef.current = null;
        res(false);
      }
      useRoomStore.getState().resetRoomState();
    },
    [clearRestartTimer, teardownScreenStreamLocalOnly],
  );

  const handleRemoteTrack = useCallback((track: MediaStreamTrack, streams: readonly MediaStream[]) => {
    const incomingStream = streams[0];
    const incomingId = incomingStream?.id ?? null;

    const isScreen =
      incomingId !== null &&
      remoteScreenIdRef.current !== null &&
      incomingId === remoteScreenIdRef.current;

    const targetIsScreen =
      isScreen ||
      (remoteCamIdRef.current !== null && incomingId !== null && incomingId !== remoteCamIdRef.current);

    if (targetIsScreen) {
      const next = incomingStream ?? remoteScreenStreamRef.current ?? new MediaStream();
      if (!next.getTracks().some((t) => t.id === track.id)) next.addTrack(track);
      remoteScreenStreamRef.current = next;
      setRemoteScreenStream(new MediaStream(next.getTracks()));
      track.addEventListener(
        'ended',
        () => {
          if (remoteScreenStreamRef.current) {
            const remaining = remoteScreenStreamRef.current.getTracks().filter((t) => t.id !== track.id);
            setRemoteScreenStream(remaining.length > 0 ? new MediaStream(remaining) : null);
          }
        },
        { once: true },
      );
    } else {
      const next = incomingStream ?? remoteCamStreamRef.current ?? new MediaStream();
      if (!next.getTracks().some((t) => t.id === track.id)) next.addTrack(track);
      remoteCamStreamRef.current = next;
      setRemoteCamStream(new MediaStream(next.getTracks()));
    }
  }, []);

  const ensurePeerConnection = useCallback(
    (polite: boolean, socket: SignalingSocket) => {
      if (peerRef.current) {
        peerRef.current.setPolite(polite);
        return peerRef.current;
      }

      applyRecoveryEvent({ type: 'CONNECT_START' });

      const peer = new PeerManager(polite, {
        onSendOffer: (description) => socket.emit('rtc:offer', { description }),
        onSendAnswer: (description) => socket.emit('rtc:answer', { description }),
        onSendIceCandidate: (candidate) => socket.emit('rtc:ice-candidate', { candidate }),
        onRemoteTrack: handleRemoteTrack,
        onConnectionStateChange: (state) => {
          useRoomStore.getState().setRoomSnapshot({ pcConnectionState: state });
          if (state === 'connected') {
            clearRestartTimer();
            useRoomStore.getState().markCallStarted();
            applyRecoveryEvent({ type: 'PC_CONNECTED' });
          } else if (state === 'disconnected') {
            applyRecoveryEvent({ type: 'ICE_DISCONNECTED' });
            clearRestartTimer();
            restartTimerRef.current = window.setTimeout(() => {
              if (peerRef.current?.connectionState === 'disconnected') {
                applyRecoveryEvent({ type: 'ICE_RESTART_TRIGGERED' });
              }
            }, 5_000);
          } else if (state === 'failed') {
            clearRestartTimer();
            applyRecoveryEvent({ type: 'ICE_FAILED' });
          }
        },
        onIceConnectionStateChange: (state) => {
          useRoomStore.getState().setRoomSnapshot({ iceConnectionState: state });
        },
      });

      if (localCamRef.current) {
        peer.attachCameraStream(localCamRef.current);
      }
      if (localScreenRef.current) {
        peer.attachScreenStream(localScreenRef.current);
      }

      peerRef.current = peer;
      useRoomStore.getState().setRoomSnapshot({
        pcInstanceId: peer.pcInstanceId,
        pcConnectionState: peer.connectionState,
        iceConnectionState: peer.rawConnection.iceConnectionState,
      });
      startSyncLoop();
      return peer;
    },
    [applyRecoveryEvent, clearRestartTimer, handleRemoteTrack, startSyncLoop],
  );

  const joinRoom = useCallback(
    async (options: JoinCallOptions): Promise<boolean> => {
      setJoinError(null);
      cleanupAll(false);

      let stream: MediaStream | null = options.previewStream ?? null;
      if (!stream) {
        try {
          stream = await acquireCameraAndMic({
            audioDeviceId: options.audioDeviceId,
            videoDeviceId: options.videoDeviceId,
            audioEnabled: true,
            videoEnabled: true,
          });
        } catch (err) {
          setJoinError(mapMediaError(err).message);
          return false;
        }
      }

      for (const t of stream.getAudioTracks()) t.enabled = options.audioEnabled;
      for (const t of stream.getVideoTracks()) t.enabled = options.videoEnabled;

      localCamRef.current = stream;
      audioEnabledRef.current = options.audioEnabled;
      videoEnabledRef.current = options.videoEnabled;
      setLocalCamStream(stream);
      setAudioEnabled(options.audioEnabled);
      setVideoEnabled(options.videoEnabled);

      const socket = createSignalingSocket(getCachedAccessToken());
      socketRef.current = socket;
      activeRoomIdRef.current = options.roomId;
      activeDisplayNameRef.current = options.displayName;

      const bindSignalingListeners = () => {
        socket.on('room:peer-joined', ({ participant }: { participant: PublicParticipant }) => {
          remoteCamIdRef.current = participant.media.camStreamId;
          useRoomStore.getState().setRoomSnapshot({ peer: participant });
          useRoomStore.getState().pushNotice(`${participant.displayName} popped in!`);
          const self = useRoomStore.getState().self;
          ensurePeerConnection(self?.polite ?? false, socket);
        });

        socket.on('room:peer-reconnected', ({ participant }: { participant: PublicParticipant }) => {
          remoteCamIdRef.current = participant.media.camStreamId;
          useRoomStore.getState().setRoomSnapshot({ peer: participant });
          useRoomStore.getState().pushNotice(`${participant.displayName} is back!`);
          peerRef.current?.restartIce();
        });

        socket.on('room:peer-updated', ({ participantId, media }) => {
          const peer = useRoomStore.getState().peer;
          if (peer && peer.id === participantId) {
            remoteCamIdRef.current = media.camStreamId;
            useRoomStore.getState().setRoomSnapshot({ peer: { ...peer, media } });
          }
        });

        socket.on('room:peer-left', ({ reason }) => {
          const peer = useRoomStore.getState().peer;
          if (reason === 'disconnected') {
            if (peer) useRoomStore.getState().setRoomSnapshot({ peer: { ...peer, connected: false } });
            applyRecoveryEvent({ type: 'ICE_DISCONNECTED' });
            useRoomStore.getState().pushNotice(`${peer?.displayName ?? 'Your person'} stepped out for a moment — trying to reconnect…`, 'warning');
            return;
          }
          useRoomStore.getState().setRoomSnapshot({ peer: null });
          applyRecoveryEvent({ type: reason === 'expired' ? 'ROOM_EXPIRED' : 'PEER_LEFT' });
          remoteCamStreamRef.current = null;
          remoteScreenStreamRef.current = null;
          setRemoteCamStream(null);
          setRemoteScreenStream(null);
          if (peerRef.current) {
            peerRef.current.close();
            peerRef.current = null;
            syncEngineRef.current?.stop();
          }
          useRoomStore.getState().setRoomSnapshot({ pcConnectionState: 'idle', iceConnectionState: 'idle', pcInstanceId: null });
          useRoomStore.getState().pushNotice(`${peer?.displayName ?? 'Your person'} left the room.`);
        });

        socket.on('room:screen-changed', (state) => {
          remoteScreenIdRef.current = state.active ? state.screenStreamId : null;
          useRoomStore.getState().setRoomSnapshot({
            screenShare: state,
            activeExperience: state.active
              ? 'aikya-cinema'
              : useRoomStore.getState().activeExperience === 'aikya-cinema'
                ? 'just-talk'
                : useRoomStore.getState().activeExperience,
          });
          if (!state.active) {
            remoteScreenStreamRef.current = null;
            setRemoteScreenStream(null);
          }
        });

        socket.on('room:experience-changed', ({ experience }) => {
          useRoomStore.getState().setRoomSnapshot({ activeExperience: experience });
          syncEngineRef.current?.setExperience(experience, peerRef.current?.getSenderTargets());
        });

        socket.on('game:invited', (invite) => {
          useRoomStore.getState().setPendingInvite(invite);
          useRoomStore.getState().pushNotice(`${invite.fromDisplayName} invited you to ${invite.gameName}.`);
        });

        socket.on('game:invite-resolved', ({ gameSessionId, status }) => {
          const cur = useRoomStore.getState().pendingInvite;
          if (cur?.gameSessionId === gameSessionId) {
            useRoomStore.getState().setPendingInvite(null);
          }
          if (status === 'declined') {
            useRoomStore.getState().pushNotice('Invitation declined.');
          } else if (status === 'cancelled') {
            useRoomStore.getState().pushNotice('Invitation cancelled.');
          }
        });

        socket.on('game:snapshot', (snap) => {
          useRoomStore.getState().setActiveGame(snap);
          useRoomStore.getState().setPendingInvite(null);
          if (useRoomStore.getState().activeExperience !== 'aikya-play') {
            useRoomStore.getState().setRoomSnapshot({ activeExperience: 'aikya-play' });
          }
        });

        socket.on('game:ended', ({ reason }) => {
          useRoomStore.getState().setActiveGame(null);
          useRoomStore.getState().setPendingInvite(null);
          if (reason === 'exited') {
            useRoomStore.getState().pushNotice('All done — you’re still on the call!');
          } else if (reason === 'peer-left') {
            useRoomStore.getState().pushNotice('The activity wrapped up because the other person left.');
          }
          if (useRoomStore.getState().activeExperience === 'aikya-play') {
            useRoomStore.getState().setRoomSnapshot({ activeExperience: 'just-talk' });
          }
        });

        socket.on('chat:message', (msg) => {
          useRoomStore.getState().addChatMessage(msg);
        });

        socket.on('room:controls-changed', (controls) => {
          useRoomStore.getState().setRoomControls(controls);
          useRoomStore
            .getState()
            .pushNotice(
              controls.locked ? 'The host locked the door for now.' : 'Room settings updated.',
            );
        });

        socket.on('room:waiting-list', ({ waiting }) => {
          useRoomStore.getState().setWaitingList(waiting);
        });

        socket.on('rtc:offer', ({ description }) => {
          const self = useRoomStore.getState().self;
          const peer = ensurePeerConnection(self?.polite ?? true, socket);
          void peer.handleRemoteDescription(description);
        });

        socket.on('rtc:answer', ({ description }) => {
          void peerRef.current?.handleRemoteDescription(description);
        });

        socket.on('rtc:ice-candidate', ({ candidate }) => {
          void peerRef.current?.handleRemoteIceCandidate(candidate);
        });

        socket.on('room:error', (err) => {
          if (err.code === 'ROOM_EXPIRED') {
            applyRecoveryEvent({ type: 'ROOM_EXPIRED' });
          }
          useRoomStore.getState().pushNotice(err.message, 'error');
        });

        socket.on('disconnect', () => {
          useRoomStore.getState().setRoomSnapshot({ socketConnected: false });
          // Do NOT destroy live WebRTC media during temporary signalling drop!
          applyRecoveryEvent({ type: 'SIGNALLING_LOST' });
        });

        socket.on('connect', () => {
          useRoomStore.getState().setRoomSnapshot({ socketConnected: true });
          applyRecoveryEvent({ type: 'SIGNALLING_RESTORED' });
          if (activeRoomIdRef.current && reconnectTokenRef.current) {
            socket.emit(
              'room:join',
              {
                roomId: activeRoomIdRef.current,
                displayName: activeDisplayNameRef.current,
                reconnectToken: reconnectTokenRef.current,
                media: {
                  audioEnabled: audioEnabledRef.current,
                  videoEnabled: videoEnabledRef.current,
                  camStreamId: localCamRef.current?.id ?? null,
                },
              },
              (res) => {
                if (!res.ok) {
                  if (res.error?.code === 'ROOM_EXPIRED') {
                    applyRecoveryEvent({ type: 'ROOM_EXPIRED' });
                  }
                  return;
                }
                if (res.data) {
                  reconnectTokenRef.current = res.data.reconnectToken;
                  useRoomStore.getState().setRoomSnapshot({
                    self: res.data.self,
                    peer: res.data.peer,
                    screenShare: res.data.screenShare,
                    activeGame: res.data.activeGame,
                    pendingInvite: res.data.pendingInvite,
                  });
                }
              },
            );
          }
        });
      };

      bindSignalingListeners();

      return new Promise<boolean>((resolve) => {
        const finishJoinSuccess = (data: {
          roomId: string;
          roomName: string | null;
          expiresAt: string;
          self: PublicParticipant;
          peer: PublicParticipant | null;
          screenShare: ReturnType<typeof useRoomStore.getState>['screenShare'];
          activeExperience: ExperienceMode;
          reconnectToken: string;
          controls?: RoomControlsState;
          activeGame: ReturnType<typeof useRoomStore.getState>['activeGame'];
          pendingInvite: ReturnType<typeof useRoomStore.getState>['pendingInvite'];
        }) => {
          setWaitingForApproval(false);
          setWaitingMessage(null);
          waitingResolveRef.current = null;
          reconnectTokenRef.current = data.reconnectToken;
          remoteCamIdRef.current = data.peer?.media.camStreamId ?? null;
          remoteScreenIdRef.current = data.screenShare.active ? data.screenShare.screenStreamId : null;

          useRoomStore.getState().setRoomSnapshot({
            roomId: data.roomId,
            roomName: data.roomName,
            expiresAt: data.expiresAt,
            self: data.self,
            peer: data.peer,
            screenShare: data.screenShare,
            activeExperience: data.activeExperience,
            socketConnected: true,
            activeGame: data.activeGame,
            pendingInvite: data.pendingInvite,
            roomControls: data.controls ?? { locked: false, waitingRoomEnabled: false },
          });

          if (data.peer) {
            ensurePeerConnection(data.self.polite, socket);
          }
          resolve(true);
        };

        const timeout = window.setTimeout(() => {
          setJoinError('We couldn’t reach Aikya right now. Check your connection and give it another try.');
          cleanupAll(false);
          resolve(false);
        }, 10_000);

        const attemptJoin = (approvalToken?: string) => {
          socket.emit(
            'room:join',
            {
              roomId: options.roomId,
              displayName: options.displayName,
              ...(approvalToken ? { approvalToken } : {}),
              media: {
                audioEnabled: options.audioEnabled,
                videoEnabled: options.videoEnabled,
                camStreamId: stream?.id ?? null,
              },
            },
            (res) => {
              window.clearTimeout(timeout);
              if (res.ok && res.data) {
                finishJoinSuccess(res.data);
                return;
              }
              if (res.error?.code === 'APPROVAL_REQUIRED') {
                setWaitingForApproval(true);
                setWaitingMessage(res.error.message);
                waitingResolveRef.current = resolve;
                return;
              }
              setJoinError(res.error?.message ?? 'Could not join this room.');
              cleanupAll(false);
              resolve(false);
            },
          );
        };

        socket.on('room:waiting-resolved', (payload) => {
          if (payload.status === 'approved' && payload.approvalToken) {
            setWaitingMessage('Approved — joining room…');
            attemptJoin(payload.approvalToken);
            return;
          }
          setWaitingForApproval(false);
          setWaitingMessage(null);
          waitingResolveRef.current = null;
          setJoinError(payload.message ?? 'Your join request was not approved.');
          cleanupAll(false);
          resolve(false);
        });

        socket.once('connect', () => {
          attemptJoin();
        });

        socket.once('connect_error', () => {
          window.clearTimeout(timeout);
          setJoinError('We couldn’t connect right now. Check your internet and try again.');
          cleanupAll(false);
          resolve(false);
        });

        socket.connect();
      });
    },
    [applyRecoveryEvent, cleanupAll, ensurePeerConnection],
  );

  const toggleMic = useCallback(() => {
    const next = !audioEnabledRef.current;
    audioEnabledRef.current = next;
    setAudioEnabled(next);
    for (const t of localCamRef.current?.getAudioTracks() ?? []) t.enabled = next;
    emitMediaState();
  }, [emitMediaState]);

  const toggleCamera = useCallback(() => {
    const next = !videoEnabledRef.current;
    videoEnabledRef.current = next;
    setVideoEnabled(next);
    for (const t of localCamRef.current?.getVideoTracks() ?? []) t.enabled = next;
    emitMediaState();
  }, [emitMediaState]);

  const switchDevice = useCallback(async (kind: 'audio' | 'video', deviceId: string) => {
    try {
      const fresh = await navigator.mediaDevices.getUserMedia(
        kind === 'audio'
          ? { audio: { deviceId: { exact: deviceId }, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }
          : { video: { deviceId: { exact: deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } },
      );
      const newTrack = kind === 'audio' ? fresh.getAudioTracks()[0] : fresh.getVideoTracks()[0];
      if (!newTrack) return;
      newTrack.enabled = kind === 'audio' ? audioEnabledRef.current : videoEnabledRef.current;

      const cam = localCamRef.current;
      if (cam) {
        const oldTracks = kind === 'audio' ? cam.getAudioTracks() : cam.getVideoTracks();
        for (const old of oldTracks) {
          cam.removeTrack(old);
          old.stop();
        }
        cam.addTrack(newTrack);
        setLocalCamStream(new MediaStream(cam.getTracks()));
      }
      await peerRef.current?.replaceCameraTrack(kind, newTrack);
    } catch (err) {
      useRoomStore.getState().pushNotice(mapMediaError(err).message, 'error');
    }
  }, []);

  const startScreenShare = useCallback(async () => {
    const socket = socketRef.current;
    if (!socket?.connected) return;

    const currentShare = useRoomStore.getState().screenShare;
    const selfId = useRoomStore.getState().self?.id;
    if (currentShare.active && currentShare.presenterId !== selfId) {
      useRoomStore.getState().pushNotice('Your person is already sharing their screen.', 'warning');
      return;
    }

    let capture;
    try {
      capture = await startScreenCapture(() => {
        void stopScreenShare();
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        useRoomStore.getState().pushNotice('Screen sharing was cancelled.', 'info');
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to start screen sharing.';
        useRoomStore.getState().pushNotice(msg, 'error');
      }
      return;
    }

    socket.emit(
      'screen:request-start',
      {
        screenStreamId: capture.stream.id,
        hasAudio: capture.hasAudio,
        surface: capture.surface,
      },
      (res) => {
        if (!res.ok) {
          stopStreamTracks(capture.stream);
          useRoomStore.getState().pushNotice(res.error?.message ?? 'Could not start screen sharing.', 'warning');
          return;
        }
        localScreenRef.current = capture.stream;
        setLocalScreenStream(capture.stream);
        setIsSharingScreen(true);
        peerRef.current?.attachScreenStream(capture.stream);

        // Apply active Aikya Sync profile constraints to screen & camera senders immediately
        const profile = useRoomStore.getState().qualityProfile;
        syncEngineRef.current?.setExperience('aikya-cinema', peerRef.current?.getSenderTargets());
        syncEngineRef.current?.setProfile(profile, peerRef.current?.getSenderTargets());

        if (!capture.hasAudio) {
          useRoomStore.getState().pushNotice(
            'Your screen is live without sound. To share audio, pick a browser tab and turn on "Share tab audio".',
            'warning',
          );
        }
      },
    );
  }, [stopScreenShare]);

  const setExperience = useCallback((experience: ExperienceMode) => {
    useRoomStore.getState().setRoomSnapshot({ activeExperience: experience });
    syncEngineRef.current?.setExperience(experience, peerRef.current?.getSenderTargets());
    if (socketRef.current?.connected) {
      socketRef.current.emit('room:set-experience', { experience });
    }
  }, []);

  const selectQualityProfile = useCallback((profile: QualityProfileId) => {
    useRoomStore.getState().setQualityProfile(profile);
    syncEngineRef.current?.setProfile(profile, peerRef.current?.getSenderTargets());
    if (peerRef.current && profile !== 'auto') {
      const cfg = QUALITY_PROFILES[profile];
      peerRef.current.setStereoMediaPreference(cfg.preferStereoMediaAudio, cfg.mediaAudioMaxAvgBitrate);
    }
  }, []);

  const subscribeDiagnosticsStats = useCallback(
    (listener: (snapshot: WebRtcStatsSnapshot | null) => void) => {
      return syncEngineRef.current?.subscribeStats(listener) ?? (() => undefined);
    },
    [],
  );

  const sendGameInvite = useCallback((gameId: PlayableGameId) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('game:invite', { gameId }, (res) => {
      if (!res.ok || !res.data) {
        useRoomStore.getState().pushNotice(res.error?.message ?? 'Could not send invitation.', 'warning');
        return;
      }
      useRoomStore.getState().setPendingInvite(res.data);
      useRoomStore.getState().pushNotice(`Invitation sent for ${res.data.gameName}.`);
    });
  }, []);

  const respondGameInvite = useCallback((gameSessionId: string, accept: boolean) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('game:respond-invite', { gameSessionId, accept }, (res) => {
      if (!res.ok) {
        useRoomStore.getState().pushNotice(res.error?.message ?? 'Could not respond to invitation.', 'warning');
        useRoomStore.getState().setPendingInvite(null);
        return;
      }
      useRoomStore.getState().setPendingInvite(null);
      if (accept && res.data) {
        useRoomStore.getState().setActiveGame(res.data);
        useRoomStore.getState().setRoomSnapshot({ activeExperience: 'aikya-play' });
      }
    });
  }, []);

  const cancelGameInvite = useCallback((gameSessionId: string) => {
    socketRef.current?.emit('game:cancel-invite', { gameSessionId });
    useRoomStore.getState().setPendingInvite(null);
  }, []);

  const sendGameAction = useCallback((action: Record<string, unknown>) => {
    const socket = socketRef.current;
    const game = useRoomStore.getState().activeGame;
    if (!socket?.connected || !game) return;
    const eventId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    socket.emit(
      'game:action',
      { gameSessionId: game.gameSessionId, eventId, expectedVersion: game.version, action },
      (res) => {
        if (!res.ok) {
          if (res.error?.code !== 'GAME_STALE_VERSION') {
            useRoomStore.getState().pushNotice(res.error?.message ?? 'Move rejected.', 'warning');
          }
          return;
        }
        if (res.data) useRoomStore.getState().setActiveGame(res.data);
      },
    );
  }, []);

  const requestRematch = useCallback(() => {
    const socket = socketRef.current;
    const game = useRoomStore.getState().activeGame;
    if (!socket?.connected || !game) return;
    const eventId = `rm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    socket.emit('game:rematch', { gameSessionId: game.gameSessionId, eventId }, (res) => {
      if (res.ok && res.data) useRoomStore.getState().setActiveGame(res.data);
    });
  }, []);

  const exitGame = useCallback(() => {
    const game = useRoomStore.getState().activeGame;
    socketRef.current?.emit('game:exit', { gameSessionId: game?.gameSessionId });
    useRoomStore.getState().setActiveGame(null);
    useRoomStore.getState().setRoomSnapshot({ activeExperience: 'just-talk' });
  }, []);

  const sendChatMessage = useCallback((text: string) => {
    const socket = socketRef.current;
    if (!socket?.connected) {
      useRoomStore.getState().pushNotice('Cannot send message while reconnecting.', 'warning');
      return;
    }
    socket.emit('chat:send', { text }, (res) => {
      if (!res.ok) {
        useRoomStore.getState().pushNotice(res.error?.message ?? 'Could not send message.', 'warning');
      } else if (res.data) {
        useRoomStore.getState().addChatMessage(res.data);
      }
    });
  }, []);

  const cancelWaiting = useCallback(() => {
    socketRef.current?.emit('room:cancel-waiting');
    cleanupAll(false);
  }, [cleanupAll]);

  const setRoomControls = useCallback((patch: Partial<RoomControlsState>) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('room:set-controls', patch, (res) => {
      if (!res.ok) {
        useRoomStore.getState().pushNotice(res.error?.message ?? 'Could not update room controls.', 'warning');
      } else if (res.data) {
        useRoomStore.getState().setRoomControls(res.data);
      }
    });
  }, []);

  const respondWaiting = useCallback((knockId: string, approve: boolean) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    socket.emit('room:respond-waiting', { knockId, approve }, (res) => {
      if (!res.ok) {
        useRoomStore.getState().pushNotice(res.error?.message ?? 'Could not update waiting request.', 'warning');
      }
    });
  }, []);

  const leaveCall = useCallback(() => {
    useRoomStore.getState().recordCallEnded();
    cleanupAll(true);
  }, [cleanupAll]);

  useEffect(() => {
    return () => {
      cleanupAll(true);
    };
  }, [cleanupAll]);

  return (
    <CallContext.Provider
      value={{
        localCamStream,
        remoteCamStream,
        localScreenStream,
        remoteScreenStream,
        audioEnabled,
        videoEnabled,
        isSharingScreen,
        joinError,
        waitingForApproval,
        waitingMessage,
        joinRoom,
        cancelWaiting,
        setRoomControls,
        respondWaiting,
        toggleMic,
        toggleCamera,
        switchDevice,
        startScreenShare,
        stopScreenShare,
        setExperience,
        selectQualityProfile,
        subscribeDiagnosticsStats,
        sendGameInvite,
        respondGameInvite,
        cancelGameInvite,
        sendGameAction,
        requestRematch,
        exitGame,
        sendChatMessage,
        leaveCall,
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export function useCall(): CallContextValue {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used inside CallProvider');
  return ctx;
}
