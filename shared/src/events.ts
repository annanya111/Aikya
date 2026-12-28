import type {
  ExperienceChangedPayload,
  PeerJoinedPayload,
  PeerLeftPayload,
  RoomErrorPayload,
  RoomJoinedPayload,
  RtcDescriptionPayload,
  RtcIceCandidatePayload,
  ScreenShareState,
  MediaFlags,
  ChatMessagePayload,
  RoomControlsState,
  WaitingParticipantView,
  WaitingResolvedPayload,
} from './types.js';
import type { ExperienceMode } from './constants.js';
import type { GameInviteView, GameSnapshotView, PlayableGameId } from './games.js';

export interface AckResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: RoomErrorPayload;
}

export interface ClientToServerEvents {
  'room:join': (
    payload: {
      roomId: string;
      displayName: string;
      reconnectToken?: string;
      approvalToken?: string;
      media?: MediaFlags;
    },
    ack: (
      res: AckResult<
        RoomJoinedPayload & {
          reconnectToken: string;
          activeGame: GameSnapshotView | null;
          pendingInvite: GameInviteView | null;
        }
      >,
    ) => void,
  ) => void;
  'room:leave': () => void;
  'room:set-experience': (
    payload: { experience: ExperienceMode },
    ack?: (res: AckResult) => void,
  ) => void;
  'rtc:offer': (payload: { to?: string; description: RtcDescriptionPayload }) => void;
  'rtc:answer': (payload: { to?: string; description: RtcDescriptionPayload }) => void;
  'rtc:ice-candidate': (payload: { to?: string; candidate: RtcIceCandidatePayload }) => void;
  'rtc:media-state': (payload: MediaFlags) => void;
  'screen:request-start': (
    payload: {
      screenStreamId: string;
      hasAudio: boolean;
      surface: 'browser' | 'window' | 'monitor' | 'unknown';
    },
    ack: (res: AckResult<ScreenShareState>) => void,
  ) => void;
  'screen:update-state': (payload: {
    hasAudio: boolean;
    surface: 'browser' | 'window' | 'monitor' | 'unknown';
  }) => void;
  'screen:stop': (ack?: (res: AckResult<ScreenShareState>) => void) => void;

  // --- Phase 4 Multiplayer Engine (Server-Authoritative) ---
  'game:invite': (
    payload: { gameId: PlayableGameId },
    ack: (res: AckResult<GameInviteView>) => void,
  ) => void;
  'game:respond-invite': (
    payload: { gameSessionId: string; accept: boolean },
    ack: (res: AckResult<GameSnapshotView | null>) => void,
  ) => void;
  'game:cancel-invite': (
    payload: { gameSessionId: string },
    ack?: (res: AckResult) => void,
  ) => void;
  'game:action': (
    payload: {
      gameSessionId: string;
      eventId: string;
      expectedVersion: number;
      action: Record<string, unknown>;
    },
    ack: (res: AckResult<GameSnapshotView>) => void,
  ) => void;
  'game:rematch': (
    payload: { gameSessionId: string; eventId: string },
    ack: (res: AckResult<GameSnapshotView>) => void,
  ) => void;
  'game:exit': (
    payload: { gameSessionId?: string },
    ack?: (res: AckResult) => void,
  ) => void;
  'game:request-sync': (
    ack: (res: AckResult<GameSnapshotView | null>) => void,
  ) => void;

  // --- Phase 6A Ephemeral In-Room Chat (never persisted or logged) ---
  'chat:send': (
    payload: { text: string },
    ack?: (res: AckResult<ChatMessagePayload>) => void,
  ) => void;

  // --- Phase 6B Host Room Controls & Waiting Room ---
  'room:set-controls': (
    payload: { locked?: boolean; waitingRoomEnabled?: boolean },
    ack?: (res: AckResult<RoomControlsState>) => void,
  ) => void;
  'room:respond-waiting': (
    payload: { knockId: string; approve: boolean },
    ack?: (res: AckResult) => void,
  ) => void;
  'room:cancel-waiting': () => void;
}

export interface ServerToClientEvents {
  'room:peer-joined': (payload: PeerJoinedPayload) => void;
  'room:peer-updated': (payload: { participantId: string; media: MediaFlags }) => void;
  'room:peer-reconnected': (payload: PeerJoinedPayload) => void;
  'room:peer-left': (payload: PeerLeftPayload) => void;
  'room:experience-changed': (payload: ExperienceChangedPayload) => void;
  'room:screen-changed': (payload: ScreenShareState) => void;
  'room:error': (payload: RoomErrorPayload) => void;
  'rtc:offer': (payload: { from: string; description: RtcDescriptionPayload }) => void;
  'rtc:answer': (payload: { from: string; description: RtcDescriptionPayload }) => void;
  'rtc:ice-candidate': (payload: { from: string; candidate: RtcIceCandidatePayload }) => void;

  // --- Phase 4 Multiplayer Engine ---
  'game:invited': (payload: GameInviteView) => void;
  'game:invite-resolved': (payload: { gameSessionId: string; status: GameInviteView['status']; message?: string }) => void;
  'game:snapshot': (payload: GameSnapshotView) => void;
  'game:ended': (payload: { gameSessionId: string; reason: 'exited' | 'peer-left' | 'abandoned' | 'cancelled' }) => void;

  // --- Phase 6A Ephemeral In-Room Chat ---
  'chat:message': (payload: ChatMessagePayload) => void;

  // --- Phase 6B Host Room Controls & Waiting Room ---
  'room:controls-changed': (payload: RoomControlsState) => void;
  'room:waiting-list': (payload: { waiting: WaitingParticipantView[] }) => void;
  'room:waiting-resolved': (payload: WaitingResolvedPayload) => void;
}
