import type { ExperienceMode, ErrorCode } from './constants.js';

export type ParticipantRole = 'host' | 'guest';

export interface MediaFlags {
  audioEnabled: boolean;
  videoEnabled: boolean;
  camStreamId: string | null;
}

export interface ScreenShareState {
  active: boolean;
  presenterId: string | null;
  screenStreamId: string | null;
  hasAudio: boolean;
  surface: 'browser' | 'window' | 'monitor' | 'unknown';
}

export interface PublicParticipant {
  id: string;
  displayName: string;
  role: ParticipantRole;
  polite: boolean;
  connected: boolean;
  media: MediaFlags;
}

export interface RoomPublicStatus {
  exists: boolean;
  roomId: string;
  roomName: string | null;
  participantCount: number;
  maxParticipants: number;
  isFull: boolean;
  expired: boolean;
  locked?: boolean;
  waitingRoomEnabled?: boolean;
  expiresAt: string | null;
}

export interface RoomControlsState {
  locked: boolean;
  waitingRoomEnabled: boolean;
}

export interface WaitingParticipantView {
  knockId: string;
  displayName: string;
  requestedAt: string;
  expiresAt: string;
}

export interface WaitingResolvedPayload {
  knockId: string;
  status: 'approved' | 'rejected' | 'expired' | 'host-left';
  approvalToken?: string;
  message?: string;
}

export interface CreateRoomResponse {
  roomId: string;
  roomName: string | null;
  expiresAt: string;
  maxParticipants: number;
}

export interface RoomJoinedPayload {
  roomId: string;
  roomName: string | null;
  expiresAt: string;
  self: PublicParticipant;
  peer: PublicParticipant | null;
  screenShare: ScreenShareState;
  activeExperience: ExperienceMode;
  reconnected: boolean;
  controls?: RoomControlsState;
}

export interface RtcDescriptionPayload {
  type: 'offer' | 'answer';
  sdp: string;
}

export interface RtcIceCandidatePayload {
  candidate: string;
  sdpMid: string | null;
  sdpMLineIndex: number | null;
  usernameFragment: string | null;
}

export interface RoomErrorPayload {
  code: ErrorCode;
  message: string;
}

export interface PeerJoinedPayload {
  participant: PublicParticipant;
}

export interface PeerLeftPayload {
  participantId: string;
  reason: 'left' | 'disconnected' | 'expired';
  graceMs?: number;
}

export interface ExperienceChangedPayload {
  experience: ExperienceMode;
  changedBy: string;
}

export interface ChatMessagePayload {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  sentAt: string;
}

// Placeholder contracts reserved for Phase 4 Aikya Play (no game logic in Phase 1)
export type GameType =
  | 'tic-tac-toe'
  | 'rps'
  | 'connect-four'
  | 'ludo'
  | 'chess'
  | 'draw-guess'
  | 'would-you-rather'
  | 'truth-or-dare';

export interface GameInviteEnvelope {
  gameSessionId: string;
  gameType: GameType;
  fromParticipantId: string;
  createdAt: string;
}
