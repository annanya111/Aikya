import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import {
  Activity,
  Check,
  Copy,
  Eye,
  EyeOff,
  Gauge,
  Lock,
  Maximize,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PanelRight,
  PhoneOff,
  Settings,
  SlidersHorizontal,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type { ExperienceMode } from '@aikya/shared';
import { useCall } from '../providers/CallProvider';
import { useRoomStore } from '../stores/useRoomStore';
import { detectBrowserCapabilities } from '../lib/browserSupport';
import { computeDuckGain } from '../services/sync/audioDuckingEngine';
import type { NetworkQualityGrade } from '../services/sync/types';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';
import { VideoTile } from '../components/calls/VideoTile';
import { FloatingCameraTile } from '../components/calls/FloatingCameraTile';
import { DiagnosticsPanel } from '../components/calls/DiagnosticsPanel';
import { AudioMixerPopover } from '../components/calls/AudioMixerPopover';
import { QualityProfilePopover } from '../components/calls/QualityProfilePopover';
import { RoomDrawer } from '../components/calls/RoomDrawer';
import { PlayLobbyView } from '../components/games/PlayLobbyView';
import { GameInviteBanner } from '../components/games/GameInviteBanner';
import { SettingsDrawer } from '../components/settings/SettingsDrawer';

// Lazy-load active multiplayer game boards & arcade views (zero impact on Landing/Just Talk)
const ActiveGameStage = lazy(() =>
  import('../components/games/ActiveGameStage').then((m) => ({ default: m.ActiveGameStage })),
);

function qualityBadge(grade: NetworkQualityGrade, hasPeer: boolean): { label: string; color: string } {
  if (!hasPeer) return { label: 'Waiting for your person', color: 'var(--aikya-sage)' };
  switch (grade) {
    case 'excellent': return { label: 'Excellent', color: 'var(--aikya-sage)' };
    case 'good': return { label: 'Good', color: 'var(--aikya-sage)' };
    case 'fair': return { label: 'Fair', color: 'var(--accent-terracotta-text)' };
    case 'poor': return { label: 'Poor', color: 'var(--accent-rose-text)' };
    case 'reconnecting': return { label: 'Reconnecting', color: 'var(--accent-terracotta-text)' };
    default: return { label: 'Connecting', color: 'var(--aikya-sage)' };
  }
}

function experienceAccent(mode: ExperienceMode): { bg: string; fg: string } {
  if (mode === 'aikya-cinema') return { bg: 'var(--aikya-terracotta-deep)', fg: '#FAF7F2' };
  if (mode === 'aikya-play') return { bg: 'var(--aikya-dusty-rose-deep)', fg: '#FAF7F2' };
  return { bg: 'var(--action-primary-bg)', fg: 'var(--action-primary-fg)' };
}

export function RoomPage() {
  const { roomId = '' } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const {
    localCamStream,
    remoteCamStream,
    localScreenStream,
    remoteScreenStream,
    audioEnabled,
    videoEnabled,
    isSharingScreen,
    toggleMic,
    toggleCamera,
    startScreenShare,
    stopScreenShare,
    setExperience,
    respondWaiting,
    leaveCall,
  } = useCall();

  const self = useRoomStore((s) => s.self);
  const peer = useRoomStore((s) => s.peer);
  const roomName = useRoomStore((s) => s.roomName);
  const activeExperience = useRoomStore((s) => s.activeExperience);
  const screenShare = useRoomStore((s) => s.screenShare);
  const syncStatus = useRoomStore((s) => s.syncStatus);
  const duckingEnabled = useRoomStore((s) => s.duckingEnabled);
  const qualityProfile = useRoomStore((s) => s.qualityProfile);
  const diagnosticsOpen = useRoomStore((s) => s.diagnosticsOpen);
  const setDiagnosticsOpen = useRoomStore((s) => s.setDiagnosticsOpen);
  const remoteVoiceVolume = useRoomStore((s) => s.remoteVoiceVolume);
  const sharedMediaVolume = useRoomStore((s) => s.sharedMediaVolume);
  const sharedAudioMuted = useRoomStore((s) => s.sharedAudioMuted);
  const hideSelfPreview = useRoomStore((s) => s.hideSelfPreview);
  const hideRemoteVideo = useRoomStore((s) => s.hideRemoteVideo);
  const activeGame = useRoomStore((s) => s.activeGame);
  const unreadChatCount = useRoomStore((s) => s.unreadChatCount);
  const roomDrawerOpen = useRoomStore((s) => s.roomDrawerOpen);
  const roomDrawerTab = useRoomStore((s) => s.roomDrawerTab);
  const openRoomDrawer = useRoomStore((s) => s.openRoomDrawer);
  const closeRoomDrawer = useRoomStore((s) => s.closeRoomDrawer);
  const roomControls = useRoomStore((s) => s.roomControls);
  const waitingList = useRoomStore((s) => s.waitingList);
  const setHideSelfPreview = useRoomStore((s) => s.setHideSelfPreview);
  const notices = useRoomStore((s) => s.notices);
  const dismissNotice = useRoomStore((s) => s.dismissNotice);
  const pushNotice = useRoomStore((s) => s.pushNotice);

  const [copied, setCopied] = useState(false);
  const [mixerOpen, setMixerOpen] = useState(false);
  const [qualityOpen, setQualityOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusRemote, setFocusRemote] = useState(false);
  const [dockedCams, setDockedCams] = useState(true);
  const leavingRef = useRef(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const remoteVoiceAudioRef = useRef<HTMLAudioElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const capabilities = detectBrowserCapabilities();

  useEffect(() => {
    const el = remoteVoiceAudioRef.current;
    if (!el) return;
    const audioTracks = remoteCamStream?.getAudioTracks() ?? [];
    const voiceStream = audioTracks.length > 0 ? new MediaStream(audioTracks) : null;
    if (el.srcObject !== voiceStream) el.srcObject = voiceStream;
    el.volume = remoteVoiceVolume;
    if (voiceStream) void el.play().catch(() => undefined);
  }, [remoteCamStream, remoteVoiceVolume]);

  const activeScreenStream = isSharingScreen ? localScreenStream : remoteScreenStream;
  const effectiveMediaVolume = computeDuckGain({
    enabled: duckingEnabled,
    isSpeaking: syncStatus.duckingActive,
    baseVolume: sharedMediaVolume,
    muted: sharedAudioMuted,
  });
  useEffect(() => {
    const el = screenVideoRef.current;
    if (!el) return;
    if (el.srcObject !== activeScreenStream) el.srcObject = activeScreenStream;
    el.muted = isSharingScreen || sharedAudioMuted;
    el.volume = isSharingScreen ? 0 : effectiveMediaVolume;
    if (activeScreenStream) void el.play().catch(() => undefined);
  }, [activeScreenStream, isSharingScreen, sharedAudioMuted, effectiveMediaVolume]);

  if (!self && !leavingRef.current) {
    return <Navigate to={`/room/${roomId}`} replace />;
  }

  const inviteUrl = `${window.location.origin}/room/${roomId}`;
  const status = qualityBadge(syncStatus.grade, Boolean(peer));
  const presenterName = screenShare.presenterId === self?.id ? 'You' : (peer?.displayName ?? 'Participant');
  const hasScreenToDisplay = Boolean(activeScreenStream) || screenShare.active;

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      pushNotice('Invite link copied — send it to your person!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushNotice('Couldn’t copy automatically. Share the link from your address bar!', 'warning');
    }
  };

  const handleLeave = () => {
    leavingRef.current = true;
    navigate(`/post-call/${roomId}`, { replace: true });
    leaveCall();
  };

  const handleFullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => undefined);
    }
  };

  const handleSwitchExperience = (mode: ExperienceMode) => {
    if (mode === 'aikya-cinema' && !screenShare.active && !capabilities.hasGetDisplayMedia) {
      pushNotice('Screen sharing isn’t supported in this browser. Try desktop Chrome or Edge.', 'warning');
    }
    setExperience(mode);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <audio ref={remoteVoiceAudioRef} autoPlay playsInline />

      {/* Minimal Unified Top Room Header */}
      <header
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2.5 md:px-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <BrandLogo compact />
          <div className="hidden h-4 w-px sm:block" style={{ backgroundColor: 'var(--border-subtle)' }} />
          <div className="flex flex-col">
            <span className="max-w-[160px] truncate text-sm font-medium leading-tight sm:max-w-[220px]">
              {roomName ?? 'Private Room'}
            </span>
            <span className="flex items-center gap-1.5 text-[11px]" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ backgroundColor: status.color }} />
              {status.label}
              {roomControls.locked && (
                <span className="ml-1 inline-flex items-center gap-1 font-medium" style={{ color: 'var(--accent-sage-text)' }}>
                  <Lock size={10} aria-hidden="true" /> Locked
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Experience Switcher — zero RTCPeerConnection teardown */}
        <nav
          aria-label="Room experiences"
          className="flex items-center rounded-full border p-0.5 text-xs font-medium"
          style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)' }}
        >
          {(
            [
              ['just-talk', 'Just Talk'],
              ['aikya-play', 'Play'],
              ['aikya-cinema', 'Cinema'],
            ] as const
          ).map(([mode, label]) => {
            const active = activeExperience === mode;
            const accent = experienceAccent(mode);
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleSwitchExperience(mode)}
                aria-pressed={active}
                className="rounded-full px-3.5 py-1.5 transition-colors"
                style={{
                  backgroundColor: active ? accent.bg : 'transparent',
                  color: active ? accent.fg : 'var(--text-primary)',
                }}
              >
                {label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="aikya-btn-ghost flex h-10 min-w-[40px] items-center justify-center gap-1.5 px-3 text-xs sm:h-9"
            aria-label="Copy room invitation link"
          >
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
            <span className="hidden sm:inline">{copied ? 'Copied' : 'Invite'}</span>
          </button>
          <button
            type="button"
            onClick={() => (roomDrawerOpen && roomDrawerTab === 'chat' ? closeRoomDrawer() : openRoomDrawer('chat'))}
            className="aikya-btn-ghost relative flex h-10 min-w-[40px] items-center justify-center gap-1.5 px-2.5 text-xs sm:h-9"
            aria-pressed={roomDrawerOpen && roomDrawerTab === 'chat'}
            aria-label="Toggle room chat"
            title="Chat"
          >
            <MessageSquare size={14} aria-hidden="true" />
            {unreadChatCount > 0 && (
              <span
                className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--aikya-terracotta-deep)', color: '#FAF7F2' }}
              >
                {unreadChatCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => (roomDrawerOpen && roomDrawerTab === 'participants' ? closeRoomDrawer() : openRoomDrawer('participants'))}
            className="aikya-btn-ghost relative flex h-10 min-w-[40px] items-center justify-center gap-1.5 px-2.5 text-xs sm:h-9"
            aria-pressed={roomDrawerOpen && roomDrawerTab === 'participants'}
            aria-label="Toggle participants and host controls"
            title="People & controls"
          >
            <Users size={14} aria-hidden="true" />
            {self?.role === 'host' && waitingList.length > 0 && (
              <span
                className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--aikya-sage)', color: 'var(--text-on-sage)' }}
              >
                {waitingList.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setDiagnosticsOpen(!diagnosticsOpen)}
            className="aikya-btn-ghost flex h-10 min-w-[40px] items-center justify-center gap-1.5 px-2.5 text-xs sm:h-9"
            aria-pressed={diagnosticsOpen}
            aria-label="Toggle connection details"
            title="Connection details"
          >
            <Activity size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="aikya-btn-ghost flex h-10 min-w-[40px] items-center justify-center px-2.5 text-xs sm:h-9"
            aria-label="Open settings"
            title="Settings"
          >
            <Settings size={14} aria-hidden="true" />
          </button>
          <ThemeToggle />
        </div>
      </header>

      <GameInviteBanner />

      {self?.role === 'host' && waitingList.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-center gap-3 border-b px-4 py-2 text-xs"
          style={{ backgroundColor: 'var(--bg-surface-sage)', borderColor: 'var(--border-sage)', color: 'var(--text-primary)' }}
        >
          <span>
            <strong>{waitingList[0]!.displayName}</strong> is knocking at the door.
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => respondWaiting(waitingList[0]!.knockId, true)}
              className="aikya-btn-primary h-7 px-3 text-[11px]"
            >
              Admit
            </button>
            <button
              type="button"
              onClick={() => respondWaiting(waitingList[0]!.knockId, false)}
              className="aikya-btn-ghost h-7 px-2.5 text-[11px]"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {syncStatus.recoveryMessage && (
        <div
          role="status"
          className="border-b px-4 py-2 text-center text-xs font-medium"
          style={{ backgroundColor: 'var(--bg-surface-warm)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
        >
          {syncStatus.recoveryMessage}
        </div>
      )}

      {notices.length > 0 && (
        <div className="pointer-events-none fixed left-1/2 top-20 z-50 flex w-full max-w-md -translate-x-1/2 flex-col gap-2 px-4">
          {notices.map((n) => (
            <div
              key={n.id}
              role="status"
              className="pointer-events-auto flex items-center justify-between gap-3 rounded-[16px] border px-4 py-2.5 text-xs font-medium"
              style={{
                backgroundColor: n.tone === 'warning' ? 'var(--bg-surface-warm)' : 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-medium)',
                color: 'var(--text-primary)',
              }}
            >
              <span>{n.message}</span>
              <button type="button" onClick={() => dismissNotice(n.id)} aria-label="Dismiss notice">
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Adaptive Primary Stage + Collapsible Chat/Participants Drawer */}
      <div className="relative flex flex-1 overflow-hidden">
      <main ref={stageRef} className="relative flex-1 overflow-hidden p-3 md:p-5">
        {activeExperience === 'just-talk' && (
          <div className={`mx-auto grid h-full max-w-6xl gap-4 ${focusRemote || hideSelfPreview || hideRemoteVideo ? 'grid-cols-1' : 'md:grid-cols-2'}`}>
            {!hideRemoteVideo && (
              <VideoTile
                stream={remoteCamStream}
                label={peer ? peer.displayName : 'Waiting to connect…'}
                muted
                cameraOff={peer ? !peer.media.videoEnabled : false}
                micMuted={peer ? !peer.media.audioEnabled : false}
                className="h-full min-h-[220px] w-full"
              />
            )}
            {!hideSelfPreview && !focusRemote && (
              <VideoTile
                stream={localCamStream}
                label={`${self?.displayName ?? 'You'} (You)`}
                muted
                mirror
                cameraOff={!videoEnabled}
                micMuted={!audioEnabled}
                className="h-full min-h-[200px] w-full"
              />
            )}
            {!hideSelfPreview && focusRemote && (
              <FloatingCameraTile ariaLabel="Your camera preview" compactLabel="You" initialRight={16} initialBottom={16}>
                <VideoTile stream={localCamStream} label="You" muted mirror cameraOff={!videoEnabled} micMuted={!audioEnabled} className="h-full w-full rounded-none border-0" />
              </FloatingCameraTile>
            )}
            {hideRemoteVideo && hideSelfPreview && (
              <div className="aikya-card flex flex-col items-center justify-center gap-2 p-10 text-center">
                <p className="text-xl" style={{ fontFamily: 'var(--font-display)' }}>Voice-only view</p>
                <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
                  Both video tiles are tucked away just on your screen. Your camera and mic are still on.
                </p>
              </div>
            )}
          </div>
        )}

        {activeExperience === 'aikya-play' && (
          <div className={`mx-auto grid h-full max-w-6xl gap-4 ${dockedCams ? 'lg:grid-cols-[1fr_240px]' : 'grid-cols-1'}`}>
            <div className="min-h-0 overflow-hidden">
              {activeGame ? (
                <Suspense fallback={<div className="flex h-full items-center justify-center text-sm" style={{ color: 'var(--text-muted)' }}>Loading activity…</div>}>
                  <ActiveGameStage />
                </Suspense>
              ) : (
                <PlayLobbyView onExitView={() => setExperience('just-talk')} />
              )}
            </div>

            {dockedCams ? (
              <aside aria-label="Live participant cameras" className="hidden flex-col gap-3 lg:flex">
                <div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span>Live call</span>
                  <button type="button" onClick={() => setDockedCams(false)} className="underline underline-offset-2 hover:opacity-75">
                    Float
                  </button>
                </div>
                {!hideRemoteVideo && (
                  <VideoTile stream={remoteCamStream} label={peer?.displayName ?? 'Waiting'} muted cameraOff={peer ? !peer.media.videoEnabled : false} micMuted={peer ? !peer.media.audioEnabled : false} className="aspect-video w-full" />
                )}
                {!hideSelfPreview && (
                  <VideoTile stream={localCamStream} label="You" muted mirror cameraOff={!videoEnabled} micMuted={!audioEnabled} className="aspect-video w-full" />
                )}
              </aside>
            ) : (
              <>
                {!hideRemoteVideo && (
                  <FloatingCameraTile ariaLabel="Remote participant camera" compactLabel={peer?.displayName ?? 'Peer'} initialRight={16} initialBottom={16}>
                    <VideoTile stream={remoteCamStream} label={peer?.displayName ?? 'Peer'} muted cameraOff={peer ? !peer.media.videoEnabled : false} micMuted={peer ? !peer.media.audioEnabled : false} className="h-full w-full rounded-none border-0" />
                  </FloatingCameraTile>
                )}
                {!hideSelfPreview && (
                  <FloatingCameraTile ariaLabel="Your camera preview" compactLabel="You" initialRight={16} initialBottom={176}>
                    <VideoTile stream={localCamStream} label="You" muted mirror cameraOff={!videoEnabled} micMuted={!audioEnabled} className="h-full w-full rounded-none border-0" />
                  </FloatingCameraTile>
                )}
              </>
            )}
          </div>
        )}

        {activeExperience === 'aikya-cinema' && (
          <div
            className="aikya-enter mx-auto flex h-full max-w-6xl flex-col gap-3 overflow-hidden"
          >
            {hasScreenToDisplay ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <span className="inline-flex items-center gap-2 font-medium" style={{ color: 'var(--text-primary)' }}>
                    <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: 'var(--aikya-terracotta-deep)' }} />
                    {presenterName} {presenterName === 'You' ? 'are' : 'is'} sharing
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDockedCams(!dockedCams)}
                      className="aikya-btn-ghost flex h-8 items-center gap-1.5 px-3 text-[11px]"
                    >
                      <PanelRight size={12} aria-hidden="true" />
                      {dockedCams ? 'Float cameras' : 'Dock cameras'}
                    </button>
                    <button
                      type="button"
                      onClick={handleFullscreen}
                      className="aikya-btn-ghost flex h-8 items-center gap-1.5 px-3 text-[11px]"
                    >
                      <Maximize size={12} aria-hidden="true" />
                      Fullscreen
                    </button>
                  </div>
                </div>

                <div className={`relative grid min-h-0 flex-1 gap-3 ${dockedCams ? 'lg:grid-cols-[1fr_230px]' : 'grid-cols-1'}`}>
                  <div className="relative flex min-h-0 items-center justify-center overflow-hidden rounded-[22px]" style={{ backgroundColor: '#17211C' }}>
                    <video
                      ref={screenVideoRef}
                      autoPlay
                      playsInline
                      muted={isSharingScreen || sharedAudioMuted}
                      className="h-full w-full object-contain"
                    />
                    {!screenShare.hasAudio && (
                      <div
                        className="absolute left-3 top-3 max-w-md rounded-full px-3.5 py-1.5 text-xs font-medium"
                        style={{ backgroundColor: 'rgba(32, 45, 38, 0.88)', color: '#F5EBDD' }}
                      >
                        No sound came through — try picking a browser tab with audio sharing turned on.
                      </div>
                    )}
                    {!dockedCams && !hideRemoteVideo && (
                      <FloatingCameraTile ariaLabel="Remote participant camera" compactLabel={peer?.displayName ?? 'Peer'} initialRight={14} initialBottom={14}>
                        <VideoTile stream={remoteCamStream} label={peer?.displayName ?? 'Peer'} muted cameraOff={peer ? !peer.media.videoEnabled : false} micMuted={peer ? !peer.media.audioEnabled : false} className="h-full w-full rounded-none border-0" />
                      </FloatingCameraTile>
                    )}
                    {!dockedCams && !hideSelfPreview && (
                      <FloatingCameraTile ariaLabel="Your camera preview" compactLabel="You" initialRight={14} initialBottom={166}>
                        <VideoTile stream={localCamStream} label="You" muted mirror cameraOff={!videoEnabled} micMuted={!audioEnabled} className="h-full w-full rounded-none border-0" />
                      </FloatingCameraTile>
                    )}
                  </div>

                  {dockedCams && (
                    <aside className="hidden flex-col gap-3 lg:flex">
                      {!hideRemoteVideo && (
                        <VideoTile stream={remoteCamStream} label={peer?.displayName ?? 'Peer'} muted cameraOff={peer ? !peer.media.videoEnabled : false} micMuted={peer ? !peer.media.audioEnabled : false} className="aspect-video w-full" />
                      )}
                      {!hideSelfPreview && (
                        <VideoTile stream={localCamStream} label="You" muted mirror cameraOff={!videoEnabled} micMuted={!audioEnabled} className="aspect-video w-full" />
                      )}
                    </aside>
                  )}
                </div>
              </>
            ) : (
              <div className="mx-auto flex h-full w-full max-w-xl flex-col items-center justify-center text-center">
                <div className="aikya-card-warm flex flex-col items-center gap-4 p-9">
                  <div
                    className="flex h-14 w-14 items-center justify-center rounded-full"
                    style={{ backgroundColor: 'rgba(196, 124, 96, 0.16)', color: 'var(--accent-terracotta-text)' }}
                  >
                    <Monitor size={28} aria-hidden="true" />
                  </div>
                  <h2 className="text-3xl font-normal" style={{ fontFamily: 'var(--font-display)' }}>Your movie night starts here</h2>
                  <p className="max-w-md text-sm leading-relaxed" style={{ color: 'var(--text-muted-on-cream)' }}>
                    Pick something to watch and get comfy. Share a browser tab, app window, or your screen while keeping your cameras and voices on. Some protected apps may block sharing.
                  </p>
                  {capabilities.hasGetDisplayMedia ? (
                    <button
                      type="button"
                      onClick={() => void startScreenShare()}
                      className="flex h-12 items-center gap-2 rounded-full px-6 text-sm font-semibold"
                      style={{ backgroundColor: 'var(--aikya-terracotta-deep)', color: '#FAF7F2' }}
                    >
                      <Monitor size={16} aria-hidden="true" />
                      Share my screen
                    </button>
                  ) : (
                    <p className="text-xs font-medium" style={{ color: 'var(--accent-terracotta-text)' }}>
                      This browser can’t share a screen, but you can still watch when your person shares from desktop Chrome or Edge.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
      <RoomDrawer onCopyInvite={() => void handleCopyInvite()} copied={copied} />
      </div>

      <DiagnosticsPanel />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      {/* Persistent Bottom Call Control Bar */}
      <footer
        className="aikya-safe-bottom relative flex flex-wrap items-center justify-between gap-2 border-t px-3 pt-3 md:px-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleMic}
            className={audioEnabled ? 'aikya-btn-ghost flex h-11 items-center gap-2 px-4 text-xs sm:h-10' : 'aikya-btn-secondary flex h-11 items-center gap-2 px-4 text-xs sm:h-10'}
            aria-label={audioEnabled ? 'Mute microphone' : 'Unmute microphone'}
          >
            {audioEnabled ? <Mic size={16} aria-hidden="true" /> : <MicOff size={16} aria-hidden="true" />}
            <span className="hidden sm:inline">{audioEnabled ? 'Mute' : 'Unmute'}</span>
          </button>

          <button
            type="button"
            onClick={toggleCamera}
            className={videoEnabled ? 'aikya-btn-ghost flex h-11 items-center gap-2 px-4 text-xs sm:h-10' : 'aikya-btn-secondary flex h-11 items-center gap-2 px-4 text-xs sm:h-10'}
            aria-label={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
          >
            {videoEnabled ? <Video size={16} aria-hidden="true" /> : <VideoOff size={16} aria-hidden="true" />}
            <span className="hidden sm:inline">{videoEnabled ? 'Cam' : 'Cam off'}</span>
          </button>

          {isSharingScreen ? (
            <button
              type="button"
              onClick={() => void stopScreenShare()}
              className="flex h-11 items-center gap-2 rounded-full px-4 text-xs font-semibold sm:h-10"
              style={{ backgroundColor: 'var(--aikya-terracotta-deep)', color: '#FAF7F2' }}
            >
              <MonitorOff size={16} aria-hidden="true" />
              <span>Stop Sharing</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startScreenShare()}
              disabled={!capabilities.hasGetDisplayMedia || (screenShare.active && screenShare.presenterId !== self?.id)}
              title={!capabilities.hasGetDisplayMedia ? 'Not supported on this browser' : 'Share screen'}
              className="aikya-btn-primary flex h-11 items-center gap-2 px-4 text-xs disabled:opacity-45 sm:h-10"
            >
              <Monitor size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}
        </div>

        <div className="relative flex items-center gap-1.5 sm:gap-2">
          {activeExperience === 'just-talk' && (
            <button
              type="button"
              onClick={() => setFocusRemote((v) => !v)}
              className="aikya-btn-ghost hidden h-10 items-center gap-1.5 px-3 text-xs md:flex"
              aria-pressed={focusRemote}
            >
              <Maximize size={13} aria-hidden="true" />
              <span>{focusRemote ? 'Split view' : 'Bigger view'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setHideSelfPreview(!hideSelfPreview)}
            className="aikya-btn-ghost hidden h-10 items-center gap-1.5 px-3 text-xs lg:flex"
            title="Hide only your preview without turning off your outgoing camera"
          >
            {hideSelfPreview ? <Eye size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />}
            <span>{hideSelfPreview ? 'Show self' : 'Hide self'}</span>
          </button>

          <button
            type="button"
            onClick={() => { setMixerOpen(false); setQualityOpen((v) => !v); }}
            className="aikya-btn-ghost flex h-11 items-center gap-1.5 px-3 text-xs sm:h-10"
            aria-expanded={qualityOpen}
            aria-label="Choose video and sound quality"
          >
            <Gauge size={14} aria-hidden="true" />
            <span className="hidden capitalize sm:inline">{qualityProfile}</span>
          </button>

          <QualityProfilePopover open={qualityOpen} onClose={() => setQualityOpen(false)} />

          <button
            type="button"
            onClick={() => { setQualityOpen(false); setMixerOpen((v) => !v); }}
            className="aikya-btn-ghost flex h-11 items-center gap-1.5 px-3 text-xs sm:h-10"
            aria-expanded={mixerOpen}
            aria-label="Open audio mixer"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Audio</span>
          </button>

          <AudioMixerPopover open={mixerOpen} onClose={() => setMixerOpen(false)} />

          <button
            type="button"
            onClick={handleLeave}
            className="aikya-btn-danger flex h-11 items-center gap-2 px-4 text-xs sm:h-10"
          >
            <PhoneOff size={15} aria-hidden="true" />
            <span>Leave</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
