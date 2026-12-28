import { create } from 'zustand';
import type { ChatMessagePayload, ExperienceMode, GameInviteView, GameSnapshotView, PublicParticipant, RoomControlsState, ScreenShareState, UserPreferences, WaitingParticipantView } from '@aikya/shared';
import type { QualityProfileId, SyncStatusSummary } from '../services/sync/types';

export type ThemeMode = 'daylight' | 'moonlight';

export interface ToastNotice {
  id: string;
  tone: 'info' | 'warning' | 'error';
  message: string;
}

const DEFAULT_SCREEN_SHARE: ScreenShareState = {
  active: false,
  presenterId: null,
  screenStreamId: null,
  hasAudio: false,
  surface: 'unknown',
};

const DEFAULT_SYNC_STATUS: SyncStatusSummary = {
  grade: 'idle',
  tier: 'high',
  effectiveProfile: 'meeting',
  reason: 'Waiting for connection',
  reasons: [],
  recoveryStatus: 'idle',
  recoveryMessage: null,
  audioChannels: null,
  stereoRequested: false,
  duckingActive: false,
};

function readInitialProfile(): QualityProfileId {
  if (typeof window === 'undefined') return 'auto';
  const raw = window.localStorage.getItem('aikya-quality-profile');
  if (raw === 'auto' || raw === 'cinema' || raw === 'gaming' || raw === 'meeting' || raw === 'lite') return raw;
  return 'auto';
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'daylight';
  const stored = window.localStorage.getItem('aikya-theme');
  if (stored === 'daylight' || stored === 'moonlight') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'moonlight' : 'daylight';
}

function readNumPref(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  const rawStr = window.localStorage.getItem(key);
  if (rawStr === null || rawStr.trim() === '') return fallback;
  const raw = Number(rawStr);
  return Number.isFinite(raw) && raw >= 0 && raw <= 1 ? raw : fallback;
}

interface RoomState {
  // Theme & local UI preferences
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;

  // Display identity & room state
  displayName: string;
  setDisplayName: (name: string) => void;
  roomId: string | null;
  roomName: string | null;
  expiresAt: string | null;
  self: PublicParticipant | null;
  peer: PublicParticipant | null;
  activeExperience: ExperienceMode;
  screenShare: ScreenShareState;

  // Real connection & semantic Aikya Sync state (raw high-freq getStats stays out of global store!)
  socketConnected: boolean;
  pcConnectionState: RTCPeerConnectionState | 'idle';
  iceConnectionState: RTCIceConnectionState | 'idle';
  diagnosticsOpen: boolean;
  pcInstanceId: string | null;
  qualityProfile: QualityProfileId;
  setQualityProfile: (profile: QualityProfileId) => void;
  syncStatus: SyncStatusSummary;
  updateSyncStatus: (partial: Partial<SyncStatusSummary>) => void;

  // Independent local audio preferences (3 logical sources)
  remoteVoiceVolume: number;
  sharedMediaVolume: number;
  gameSfxVolume: number;
  sharedAudioMuted: boolean;
  duckingEnabled: boolean;
  setRemoteVoiceVolume: (v: number) => void;
  setSharedMediaVolume: (v: number) => void;
  setGameSfxVolume: (v: number) => void;
  setSharedAudioMuted: (muted: boolean) => void;
  setDuckingEnabled: (enabled: boolean) => void;

  // Local visibility & accessibility preferences (never disable outgoing camera or disconnect)
  hideSelfPreview: boolean;
  hideRemoteVideo: boolean;
  reducedMotion: boolean;
  setHideSelfPreview: (hide: boolean) => void;
  setHideRemoteVideo: (hide: boolean) => void;
  setReducedMotion: (reduced: boolean) => void;

  // Real call timing (never fabricated)
  callStartedAt: number | null;
  lastCallDurationSec: number | null;
  markCallStarted: () => void;
  recordCallEnded: () => void;

  // Phase 4 Multiplayer Engine client state
  pendingInvite: GameInviteView | null;
  activeGame: GameSnapshotView | null;
  setPendingInvite: (inv: GameInviteView | null) => void;
  setActiveGame: (snap: GameSnapshotView | null) => void;

  // Phase 6A Ephemeral In-Room Chat & Room Drawer
  chatMessages: ChatMessagePayload[];
  unreadChatCount: number;
  roomDrawerOpen: boolean;
  roomDrawerTab: 'chat' | 'participants';
  addChatMessage: (msg: ChatMessagePayload) => void;
  openRoomDrawer: (tab: 'chat' | 'participants') => void;
  closeRoomDrawer: () => void;
  applyRemotePreferences: (prefs: UserPreferences) => void;

  // Phase 6B Host Room Controls & Waiting Room
  roomControls: RoomControlsState;
  waitingList: WaitingParticipantView[];
  setRoomControls: (controls: RoomControlsState) => void;
  setWaitingList: (waiting: WaitingParticipantView[]) => void;

  // Notices
  notices: ToastNotice[];
  pushNotice: (message: string, tone?: ToastNotice['tone']) => void;
  dismissNotice: (id: string) => void;

  // Bulk setters
  setDiagnosticsOpen: (open: boolean) => void;
  setRoomSnapshot: (partial: Partial<RoomState>) => void;
  resetRoomState: () => void;
}

export const useRoomStore = create<RoomState>((set, get) => ({
  theme: readInitialTheme(),
  setTheme(theme) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('aikya-theme', theme);
      document.documentElement.setAttribute('data-theme', theme);
    }
    set({ theme });
  },
  toggleTheme() {
    get().setTheme(get().theme === 'daylight' ? 'moonlight' : 'daylight');
  },

  displayName: typeof window !== 'undefined' ? (window.localStorage.getItem('aikya-display-name') ?? '') : '',
  setDisplayName(name) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('aikya-display-name', name);
    }
    set({ displayName: name });
  },

  roomId: null,
  roomName: null,
  expiresAt: null,
  self: null,
  peer: null,
  activeExperience: 'just-talk',
  screenShare: DEFAULT_SCREEN_SHARE,

  socketConnected: false,
  pcConnectionState: 'idle',
  iceConnectionState: 'idle',
  diagnosticsOpen: false,
  pcInstanceId: null,
  qualityProfile: readInitialProfile(),
  setQualityProfile(profile) {
    if (typeof window !== 'undefined') window.localStorage.setItem('aikya-quality-profile', profile);
    set({ qualityProfile: profile });
  },
  syncStatus: DEFAULT_SYNC_STATUS,
  updateSyncStatus: (partial) => set((s) => ({ syncStatus: { ...s.syncStatus, ...partial } })),

  remoteVoiceVolume: readNumPref('aikya-vol-voice', 0.9),
  sharedMediaVolume: readNumPref('aikya-vol-media', 0.6),
  gameSfxVolume: readNumPref('aikya-vol-sfx', 0.4),
  sharedAudioMuted: false,
  duckingEnabled: false,
  setRemoteVoiceVolume(v) {
    if (typeof window !== 'undefined') window.localStorage.setItem('aikya-vol-voice', String(v));
    set({ remoteVoiceVolume: v });
  },
  setSharedMediaVolume(v) {
    if (typeof window !== 'undefined') window.localStorage.setItem('aikya-vol-media', String(v));
    set({ sharedMediaVolume: v });
  },
  setGameSfxVolume(v) {
    if (typeof window !== 'undefined') window.localStorage.setItem('aikya-vol-sfx', String(v));
    set({ gameSfxVolume: v });
  },
  setSharedAudioMuted: (sharedAudioMuted) => set({ sharedAudioMuted }),
  setDuckingEnabled: (duckingEnabled) => set({ duckingEnabled }),

  hideSelfPreview: false,
  hideRemoteVideo: false,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.localStorage.getItem('aikya-reduced-motion') === 'true',
  setHideSelfPreview: (hideSelfPreview) => set({ hideSelfPreview }),
  setHideRemoteVideo: (hideRemoteVideo) => set({ hideRemoteVideo }),
  setReducedMotion(reduced) {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('aikya-reduced-motion', String(reduced));
      document.documentElement.setAttribute('data-reduced-motion', String(reduced));
    }
    set({ reducedMotion: reduced });
  },

  callStartedAt: null,
  lastCallDurationSec: null,
  markCallStarted: () => set((s) => ({ callStartedAt: s.callStartedAt ?? Date.now() })),
  recordCallEnded: () =>
    set((s) => ({
      lastCallDurationSec: s.callStartedAt
        ? Math.max(1, Math.round((Date.now() - s.callStartedAt) / 1000))
        : null,
      callStartedAt: null,
    })),

  pendingInvite: null,
  activeGame: null,
  setPendingInvite: (pendingInvite) => set({ pendingInvite }),
  setActiveGame: (activeGame) => set({ activeGame }),

  chatMessages: [],
  unreadChatCount: 0,
  roomDrawerOpen: false,
  roomDrawerTab: 'chat',
  addChatMessage: (msg) =>
    set((s) => {
      if (s.chatMessages.some((m) => m.id === msg.id)) return s;
      const isViewingChat = s.roomDrawerOpen && s.roomDrawerTab === 'chat';
      return {
        chatMessages: [...s.chatMessages.slice(-199), msg],
        unreadChatCount: isViewingChat ? 0 : s.unreadChatCount + 1,
      };
    }),
  openRoomDrawer: (tab) =>
    set((s) => ({
      roomDrawerOpen: true,
      roomDrawerTab: tab,
      unreadChatCount: tab === 'chat' ? 0 : s.unreadChatCount,
    })),
  closeRoomDrawer: () => set({ roomDrawerOpen: false }),
  applyRemotePreferences: (prefs) => {
    const store = get();
    store.setTheme(prefs.appearanceTheme);
    store.setQualityProfile(prefs.preferredQualityMode);
    store.setRemoteVoiceVolume(prefs.preferredVoiceVolume);
    store.setSharedMediaVolume(prefs.preferredMediaVolume);
    store.setGameSfxVolume(prefs.preferredGameVolume);
    store.setReducedMotion(prefs.reducedMotion);
  },

  roomControls: { locked: false, waitingRoomEnabled: false },
  waitingList: [],
  setRoomControls: (roomControls) => set({ roomControls }),
  setWaitingList: (waitingList) => set({ waitingList }),

  notices: [],
  pushNotice(message, tone = 'info') {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ notices: [...s.notices.slice(-3), { id, tone, message }] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => get().dismissNotice(id), tone === 'error' ? 7000 : 5000);
    }
  },
  dismissNotice(id) {
    set((s) => ({ notices: s.notices.filter((n) => n.id !== id) }));
  },

  setDiagnosticsOpen: (diagnosticsOpen) => set({ diagnosticsOpen }),
  setRoomSnapshot: (partial) => set(partial),
  resetRoomState: () =>
    set({
      roomId: null,
      roomName: null,
      expiresAt: null,
      self: null,
      peer: null,
      activeExperience: 'just-talk',
      screenShare: DEFAULT_SCREEN_SHARE,
      socketConnected: false,
      pcConnectionState: 'idle',
      iceConnectionState: 'idle',
      pcInstanceId: null,
      syncStatus: DEFAULT_SYNC_STATUS,
      hideSelfPreview: false,
      hideRemoteVideo: false,
      callStartedAt: null,
      pendingInvite: null,
      activeGame: null,
      chatMessages: [],
      unreadChatCount: 0,
      roomDrawerOpen: false,
      roomControls: { locked: false, waitingRoomEnabled: false },
      waitingList: [],
    }),
}));
