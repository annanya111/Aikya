import { useEffect, useState } from 'react';
import { Accessibility, Eye, Gauge, Lock, Mic, Sun, Moon, Video, X } from 'lucide-react';
import { useCall } from '../../providers/CallProvider';
import { useAuth } from '../../providers/AuthProvider';
import { useRoomStore } from '../../stores/useRoomStore';
import { accountApi } from '../../lib/accountApi';
import { listMediaDevices } from '../../services/media/deviceManager';
import { PROFILE_OPTIONS } from '../../services/sync/qualityProfiles';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
}

type SettingsTab = 'appearance' | 'audio' | 'video' | 'quality' | 'accessibility' | 'privacy';

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Sun }> = [
  { id: 'appearance', label: 'Appearance', icon: Sun },
  { id: 'audio', label: 'Audio', icon: Mic },
  { id: 'video', label: 'Video', icon: Video },
  { id: 'quality', label: 'Connection', icon: Gauge },
  { id: 'accessibility', label: 'Accessibility', icon: Accessibility },
  { id: 'privacy', label: 'Privacy', icon: Lock },
];

export function SettingsDrawer({ open, onClose }: SettingsDrawerProps) {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [cameras, setCameras] = useState<MediaDeviceInfo[]>([]);
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);

  const { switchDevice, selectQualityProfile } = useCall();
  const { user } = useAuth();
  const theme = useRoomStore((s) => s.theme);
  const setTheme = useRoomStore((s) => s.setTheme);
  const remoteVoiceVolume = useRoomStore((s) => s.remoteVoiceVolume);
  const sharedMediaVolume = useRoomStore((s) => s.sharedMediaVolume);
  const gameSfxVolume = useRoomStore((s) => s.gameSfxVolume);
  const duckingEnabled = useRoomStore((s) => s.duckingEnabled);
  const setRemoteVoiceVolume = useRoomStore((s) => s.setRemoteVoiceVolume);
  const setSharedMediaVolume = useRoomStore((s) => s.setSharedMediaVolume);
  const setGameSfxVolume = useRoomStore((s) => s.setGameSfxVolume);
  const setDuckingEnabled = useRoomStore((s) => s.setDuckingEnabled);
  const hideSelfPreview = useRoomStore((s) => s.hideSelfPreview);
  const hideRemoteVideo = useRoomStore((s) => s.hideRemoteVideo);
  const setHideSelfPreview = useRoomStore((s) => s.setHideSelfPreview);
  const setHideRemoteVideo = useRoomStore((s) => s.setHideRemoteVideo);
  const qualityProfile = useRoomStore((s) => s.qualityProfile);
  const reducedMotion = useRoomStore((s) => s.reducedMotion);
  const setReducedMotion = useRoomStore((s) => s.setReducedMotion);

  useEffect(() => {
    if (!open) return;
    void listMediaDevices().then((d) => {
      setCameras(d.cameras);
      setMicrophones(d.microphones);
    }).catch(() => undefined);
  }, [open]);

  // Debounced cross-device preferences sync for signed-in users (guests remain localStorage-only).
  useEffect(() => {
    if (!open || !user) return;
    const t = window.setTimeout(() => {
      void accountApi
        .updatePreferences({
          appearanceTheme: theme,
          preferredQualityMode: qualityProfile,
          preferredVoiceVolume: remoteVoiceVolume,
          preferredMediaVolume: sharedMediaVolume,
          preferredGameVolume: gameSfxVolume,
          reducedMotion,
        })
        .catch(() => undefined);
    }, 450);
    return () => window.clearTimeout(t);
  }, [open, user, theme, qualityProfile, remoteVoiceVolume, sharedMediaVolume, gameSfxVolume, reducedMotion]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(23, 33, 28, 0.5)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Room settings"
    >
      <div
        className="aikya-enter flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-[24px] border"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-floating)' }}
      >
        <div className="flex items-center justify-between border-b px-6 py-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-xl font-medium" style={{ fontFamily: 'var(--font-display)' }}>Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-full border hover:opacity-75"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="grid flex-1 overflow-hidden md:grid-cols-[180px_1fr]">
          <nav
            aria-label="Settings sections"
            className="flex gap-1 overflow-x-auto border-b p-3 md:flex-col md:border-b-0 md:border-r"
            style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface-warm)' }}
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className="flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-left text-xs font-medium transition-colors md:rounded-[12px]"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: 'var(--text-primary)',
                    boxShadow: active ? 'var(--shadow-soft)' : 'none',
                  }}
                >
                  <Icon size={14} aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </nav>

          <div className="overflow-y-auto p-6 text-sm">
            {tab === 'appearance' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-medium">Theme</h3>
                  <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
                    Pick what feels easiest on your eyes. Saved right on this device.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTheme('daylight')}
                    aria-pressed={theme === 'daylight'}
                    className="flex flex-col items-start gap-2 rounded-[16px] border p-4 text-left"
                    style={{
                      backgroundColor: '#FAF7F2',
                      color: '#34483C',
                      borderColor: theme === 'daylight' ? '#34483C' : '#E9D6CF',
                    }}
                  >
                    <Sun size={18} aria-hidden="true" />
                    <span className="text-sm font-semibold">Daylight</span>
                    <span className="text-xs opacity-75">Warm ivory &amp; calm sage</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('moonlight')}
                    aria-pressed={theme === 'moonlight'}
                    className="flex flex-col items-start gap-2 rounded-[16px] border p-4 text-left"
                    style={{
                      backgroundColor: '#202D26',
                      color: '#F5EBDD',
                      borderColor: theme === 'moonlight' ? '#A3B899' : '#3D5245',
                    }}
                  >
                    <Moon size={18} aria-hidden="true" />
                    <span className="text-sm font-semibold">Moonlight</span>
                    <span className="text-xs opacity-80">Deep forest for evenings</span>
                  </button>
                </div>
              </div>
            )}

            {tab === 'audio' && (
              <div className="space-y-5 text-xs">
                <label className="block space-y-1.5">
                  <div className="flex justify-between font-medium">
                    <span>Their voice</span>
                    <span>{Math.round(remoteVoiceVolume * 100)}%</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={remoteVoiceVolume} onChange={(e) => setRemoteVoiceVolume(Number(e.target.value))} className="w-full accent-[#748D6D]" />
                </label>
                <label className="block space-y-1.5">
                  <div className="flex justify-between font-medium">
                    <span>Shared screen sound</span>
                    <span>{Math.round(sharedMediaVolume * 100)}%</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={sharedMediaVolume} onChange={(e) => setSharedMediaVolume(Number(e.target.value))} className="w-full accent-[#9B5A42]" />
                </label>
                <label className="block space-y-1.5">
                  <div className="flex justify-between font-medium">
                    <span>Game sounds</span>
                    <span>{Math.round(gameSfxVolume * 100)}%</span>
                  </div>
                  <input type="range" min={0} max={1} step={0.05} value={gameSfxVolume} onChange={(e) => setGameSfxVolume(Number(e.target.value))} className="w-full accent-[#8E5460]" />
                </label>
                {microphones.length > 0 && (
                  <label className="block space-y-1">
                    <span className="font-medium">Microphone input</span>
                    <select
                      onChange={(e) => { if (e.target.value) void switchDevice('audio', e.target.value); }}
                      defaultValue=""
                      className="aikya-input w-full px-3 py-2 text-xs"
                    >
                      <option value="">Keep current microphone</option>
                      {microphones.map((m, i) => (
                        <option key={m.deviceId || i} value={m.deviceId}>{m.label || `Microphone ${i + 1}`}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="flex cursor-pointer items-start gap-2 pt-2">
                  <input type="checkbox" checked={duckingEnabled} onChange={(e) => setDuckingEnabled(e.target.checked)} className="mt-0.5 accent-[#748D6D]" />
                  <span style={{ color: 'var(--text-muted)' }}>Gently lower shared sound while someone is talking</span>
                </label>
              </div>
            )}

            {tab === 'video' && (
              <div className="space-y-4 text-xs">
                {cameras.length > 0 && (
                  <label className="block space-y-1">
                    <span className="font-medium">Camera input</span>
                    <select
                      onChange={(e) => { if (e.target.value) void switchDevice('video', e.target.value); }}
                      defaultValue=""
                      className="aikya-input w-full px-3 py-2 text-xs"
                    >
                      <option value="">Keep current camera</option>
                      {cameras.map((c, i) => (
                        <option key={c.deviceId || i} value={c.deviceId}>{c.label || `Camera ${i + 1}`}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="flex cursor-pointer items-center justify-between rounded-[12px] border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="flex items-center gap-2"><Eye size={14} aria-hidden="true" /> Hide my own preview (they still see me)</span>
                  <input type="checkbox" checked={hideSelfPreview} onChange={(e) => setHideSelfPreview(e.target.checked)} className="accent-[#748D6D]" />
                </label>
                <label className="flex cursor-pointer items-center justify-between rounded-[12px] border p-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="flex items-center gap-2"><Eye size={14} aria-hidden="true" /> Hide their video just on my screen</span>
                  <input type="checkbox" checked={hideRemoteVideo} onChange={(e) => setHideRemoteVideo(e.target.checked)} className="accent-[#748D6D]" />
                </label>
              </div>
            )}

            {tab === 'quality' && (
              <div className="space-y-2.5 text-xs">
                <p className="mb-2" style={{ color: 'var(--text-muted)' }}>
                  Aikya gently adjusts video quality to match your internet speed and device — results can vary on slower connections.
                </p>
                {PROFILE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => selectQualityProfile(opt.id)}
                    aria-pressed={qualityProfile === opt.id}
                    className="flex w-full items-start justify-between rounded-[12px] border px-3.5 py-2.5 text-left"
                    style={{
                      backgroundColor: qualityProfile === opt.id ? 'var(--bg-surface-warm)' : 'transparent',
                      borderColor: qualityProfile === opt.id ? 'var(--accent-sage-text)' : 'var(--border-subtle)',
                    }}
                  >
                    <div>
                      <div className="font-semibold">{opt.label}</div>
                      <div style={{ color: 'var(--text-muted)' }}>{opt.hint}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}

            {tab === 'accessibility' && (
              <div className="space-y-4 text-xs">
                <label className="flex cursor-pointer items-start gap-2.5 rounded-[12px] border p-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <input
                    type="checkbox"
                    checked={reducedMotion}
                    onChange={(e) => setReducedMotion(e.target.checked)}
                    className="mt-0.5 accent-[#748D6D]"
                  />
                  <div>
                    <div className="font-semibold">Reduce animations</div>
                    <p className="mt-0.5" style={{ color: 'var(--text-muted)' }}>
                      Turns off extra movement across menus and panels. We also follow your device&apos;s motion preference.
                    </p>
                  </div>
                </label>
                <p className="leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Keyboard shortcuts: press Tab to move between controls; inside floating camera tiles, use Arrow keys to reposition and Shift + Arrow keys to resize.
                </p>
              </div>
            )}

            {tab === 'privacy' && (
              <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                <p>
                  <strong style={{ color: 'var(--text-primary)' }}>Private &amp; encrypted:</strong> Your voice, video, and shared screens stay encrypted between the two of you. Aikya never records calls or saves what you watch.
                </p>
                <p>
                  <strong style={{ color: 'var(--text-primary)' }}>Direct connection note:</strong> Calling connects your devices directly, so your network address may be visible to the person you&apos;re talking to.
                </p>
                <p>
                  <strong style={{ color: 'var(--text-primary)' }}>Rooms don&apos;t linger:</strong> Rooms and chat messages stay temporary and clear out automatically once your hangout ends.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
