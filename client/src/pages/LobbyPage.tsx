import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Lock, Mic, MicOff, Video, VideoOff, AlertCircle } from 'lucide-react';
import type { RoomPublicStatus } from '@aikya/shared';
import { CLIENT_CONFIG } from '../lib/config';
import {
  acquireCameraAndMic,
  listMediaDevices,
  mapMediaError,
  stopStreamTracks,
} from '../services/media/deviceManager';
import { useCall } from '../providers/CallProvider';
import { useRoomStore } from '../stores/useRoomStore';
import { BrandLogo } from '../components/brand/BrandLogo';
import { ThemeToggle } from '../components/layout/ThemeToggle';
import { VideoTile } from '../components/calls/VideoTile';
import { MicLevelMeter } from '../components/calls/MicLevelMeter';

export function LobbyPage() {
  const { roomId = '' } = useParams<{ roomId: string }>();
  const navigate = useNavigate();
  const { joinRoom, joinError, waitingForApproval, waitingMessage, cancelWaiting } = useCall();
  const displayName = useRoomStore((s) => s.displayName);
  const setDisplayName = useRoomStore((s) => s.setDisplayName);

  const [roomStatus, setRoomStatus] = useState<RoomPublicStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loadingRoom, setLoadingRoom] = useState(true);

  const [previewStream, setPreviewStream] = useState<MediaStream | null>(null);
  const previewRef = useRef<MediaStream | null>(null);
  const adoptedRef = useRef(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [selectedCam, setSelectedCam] = useState('');
  const [selectedMic, setSelectedMic] = useState('');
  const [joining, setJoining] = useState(false);

  // Validate room existence / capacity / expiry
  useEffect(() => {
    let active = true;
    setLoadingRoom(true);
    setStatusError(null);

    fetch(`${CLIENT_CONFIG.apiBaseUrl}/api/rooms/${encodeURIComponent(roomId)}`)
      .then(async (res) => {
        const data = (await res.json()) as RoomPublicStatus & { error?: { message?: string } };
        if (!active) return;
        if (!res.ok) {
          setStatusError(data.error?.message ?? 'We couldn’t open this room right now.');
          setRoomStatus(null);
        } else {
          setRoomStatus(data);
        }
      })
      .catch(() => {
        if (active) setStatusError('We couldn’t check this room. Make sure you’re online and try again.');
      })
      .finally(() => {
        if (active) setLoadingRoom(false);
      });

    return () => {
      active = false;
    };
  }, [roomId]);

  // Start local camera & mic preview
  useEffect(() => {
    if (statusError || loadingRoom) return;
    let cancelled = false;

    acquireCameraAndMic({
      audioDeviceId: selectedMic || undefined,
      videoDeviceId: selectedCam || undefined,
      audioEnabled: true,
      videoEnabled: true,
    })
      .then(async (stream) => {
        if (cancelled) {
          stopStreamTracks(stream);
          return;
        }
        if (previewRef.current) stopStreamTracks(previewRef.current);
        previewRef.current = stream;
        setPreviewStream(stream);
        setMediaError(null);
        const devices = await listMediaDevices();
        if (!cancelled) {
          setCameras(devices.cameras);
          setMicrophones(devices.microphones);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setMediaError(mapMediaError(err).message);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [loadingRoom, statusError, selectedCam, selectedMic]);

  // Clean up preview tracks on unmount ONLY if not handed off to CallProvider
  useEffect(() => {
    return () => {
      if (!adoptedRef.current && previewRef.current) {
        stopStreamTracks(previewRef.current);
        previewRef.current = null;
      }
    };
  }, []);

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) return;
    setJoining(true);

    const streamToAdopt = previewRef.current;
    const ok = await joinRoom({
      roomId,
      displayName: trimmed,
      audioEnabled,
      videoEnabled,
      audioDeviceId: selectedMic || undefined,
      videoDeviceId: selectedCam || undefined,
      previewStream: streamToAdopt,
    });

    if (ok) {
      adoptedRef.current = true;
      navigate(`/room/${roomId}/live`, { replace: true });
    } else {
      setJoining(false);
    }
  };

  return (
    <div className="flex min-h-full flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Link to="/" className="inline-flex items-center gap-3">
          <BrandLogo compact />
        </Link>
        <ThemeToggle />
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 pb-12">
        <Link
          to="/"
          className="mb-5 inline-flex w-fit items-center gap-1.5 text-sm hover:opacity-75"
          style={{ color: 'var(--text-muted)' }}
        >
          <ArrowLeft size={15} aria-hidden="true" /> Back to home
        </Link>

        {loadingRoom ? (
          <div className="aikya-card p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
            Getting your room ready…
          </div>
        ) : statusError ? (
          <div className="aikya-card mx-auto max-w-md space-y-4 p-8 text-center">
            <AlertCircle size={32} className="mx-auto" style={{ color: 'var(--accent-rose-text)' }} aria-hidden="true" />
            <h1 className="text-2xl font-medium">Room unavailable</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>{statusError}</p>
            <Link to="/" className="aikya-btn-primary inline-flex h-11 items-center justify-center px-6 text-sm">
              Return home
            </Link>
          </div>
        ) : roomStatus?.locked ? (
          <div className="aikya-card mx-auto max-w-md space-y-4 p-8 text-center">
            <Lock size={32} className="mx-auto" style={{ color: 'var(--accent-sage-text)' }} aria-hidden="true" />
            <h1 className="text-2xl font-medium">This room is closed</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              The host locked the door for now. Ask them to unlock it or send a fresh link!
            </p>
            <Link to="/" className="aikya-btn-primary inline-flex h-11 items-center justify-center px-6 text-sm">
              Return home
            </Link>
          </div>
        ) : roomStatus?.isFull ? (
          <div className="aikya-card mx-auto max-w-md space-y-4 p-8 text-center">
            <AlertCircle size={32} className="mx-auto" style={{ color: 'var(--accent-terracotta-text)' }} aria-hidden="true" />
            <h1 className="text-2xl font-medium">It’s a full house!</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Aikya rooms are cozy spaces for two. Ask for a new link or start your own room.
            </p>
            <Link to="/create" className="aikya-btn-primary inline-flex h-11 items-center justify-center px-6 text-sm">
              Start my own room
            </Link>
          </div>
        ) : waitingForApproval ? (
          <div className="aikya-card mx-auto max-w-md space-y-4 p-8 text-center" role="status">
            <Clock size={32} className="mx-auto" style={{ color: 'var(--accent-sage-text)' }} aria-hidden="true" />
            <h1 className="text-2xl font-medium">Knocking on the door…</h1>
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              {waitingMessage ?? 'Hang tight! The host will let you in shortly.'}
            </p>
            <button
              type="button"
              onClick={() => {
                cancelWaiting();
                setJoining(false);
              }}
              className="aikya-btn-ghost inline-flex h-10 items-center justify-center px-5 text-xs"
            >
              Cancel request
            </button>
          </div>
        ) : (
          <div className="grid items-center gap-8 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <VideoTile
                stream={previewStream}
                label={displayName.trim() || 'You'}
                muted
                mirror
                cameraOff={!videoEnabled}
                micMuted={!audioEnabled}
                className="aspect-video w-full"
              />
              <div className="aikya-card px-4 py-3">
                <MicLevelMeter stream={previewStream} muted={!audioEnabled} />
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const next = !audioEnabled;
                    setAudioEnabled(next);
                    for (const t of previewRef.current?.getAudioTracks() ?? []) t.enabled = next;
                  }}
                  className={audioEnabled ? 'aikya-btn-ghost flex h-11 items-center gap-2 px-5 text-sm' : 'flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold'}
                  style={audioEnabled ? undefined : { backgroundColor: 'var(--bg-surface-sage)', borderColor: 'var(--border-sage)', color: 'var(--text-primary)' }}
                  aria-pressed={!audioEnabled}
                >
                  {audioEnabled ? <Mic size={16} aria-hidden="true" /> : <MicOff size={16} aria-hidden="true" />}
                  {audioEnabled ? 'Mic on' : 'Mic muted'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = !videoEnabled;
                    setVideoEnabled(next);
                    for (const t of previewRef.current?.getVideoTracks() ?? []) t.enabled = next;
                  }}
                  className={videoEnabled ? 'aikya-btn-ghost flex h-11 items-center gap-2 px-5 text-sm' : 'flex h-11 items-center gap-2 rounded-full border px-5 text-sm font-semibold'}
                  style={videoEnabled ? undefined : { backgroundColor: 'var(--bg-surface-sage)', borderColor: 'var(--border-sage)', color: 'var(--text-primary)' }}
                  aria-pressed={!videoEnabled}
                >
                  {videoEnabled ? <Video size={16} aria-hidden="true" /> : <VideoOff size={16} aria-hidden="true" />}
                  {videoEnabled ? 'Camera on' : 'Camera off'}
                </button>
              </div>
              {mediaError && (
                <p
                  role="alert"
                  className="rounded-[14px] border px-4 py-3 text-sm"
                  style={{
                    backgroundColor: 'var(--bg-surface-blush)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {mediaError}
                </p>
              )}
            </div>

            <form onSubmit={(e) => void handleJoin(e)} className="aikya-card space-y-5 p-7">
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--accent-sage-text)' }}>
                  Ready when you are
                </p>
                <h1 className="mt-1 text-2xl font-medium">
                  {roomStatus?.roomName ?? 'Your private room'}
                </h1>
                <p className="mt-1 text-sm" style={{ color: 'var(--text-muted)' }}>
                  {roomStatus?.participantCount === 1
                    ? roomStatus.waitingRoomEnabled
                      ? 'The host greets guests at the door — knock below to join!'
                      : 'Your person is already inside waiting for you.'
                    : 'You’ll be the first one in — make yourself comfy!'}
                </p>
              </div>

              <label className="block space-y-1.5 text-sm">
                <span className="font-medium">What should we call you?</span>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name or nickname"
                  className="aikya-input w-full px-3.5 py-2.5 text-sm"
                />
              </label>

              {cameras.length > 0 && (
                <label className="block space-y-1 text-xs">
                  <span className="font-medium" style={{ color: 'var(--text-muted)' }}>Camera</span>
                  <select
                    value={selectedCam}
                    onChange={(e) => setSelectedCam(e.target.value)}
                    className="aikya-input w-full px-3 py-2 text-xs"
                  >
                    <option value="">Default camera</option>
                    {cameras.map((c, idx) => (
                      <option key={c.deviceId || idx} value={c.deviceId}>
                        {c.label || `Camera ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {microphones.length > 0 && (
                <label className="block space-y-1 text-xs">
                  <span className="font-medium" style={{ color: 'var(--text-muted)' }}>Microphone</span>
                  <select
                    value={selectedMic}
                    onChange={(e) => setSelectedMic(e.target.value)}
                    className="aikya-input w-full px-3 py-2 text-xs"
                  >
                    <option value="">Default microphone</option>
                    {microphones.map((m, idx) => (
                      <option key={m.deviceId || idx} value={m.deviceId}>
                        {m.label || `Microphone ${idx + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {joinError && (
                <p role="alert" className="text-xs font-medium" style={{ color: 'var(--text-danger)' }}>
                  {joinError}
                </p>
              )}

              <button
                type="submit"
                disabled={joining || !displayName.trim()}
                className="aikya-btn-primary flex h-12 w-full items-center justify-center text-sm disabled:opacity-50"
              >
                {joining ? 'Stepping inside…' : 'Start Hanging Out'}
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
