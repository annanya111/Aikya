import type {
  ExperienceMode,
  MediaFlags,
  ParticipantRole,
  PublicParticipant,
  RoomPublicStatus,
  ScreenShareState,
} from '@aikya/shared';

export interface InternalParticipant {
  id: string;
  socketId: string | null;
  displayName: string;
  role: ParticipantRole;
  polite: boolean;
  connected: boolean;
  reconnectTokenHash: string;
  disconnectedAt: number | null;
  media: MediaFlags;
  /** Optional verified registered user id (server-side only, never broadcast in room events). */
  registeredUserId?: string;
}

export interface InternalWaitingEntry {
  knockId: string;
  socketId: string;
  displayName: string;
  requestedAt: number;
  expiresAt: number;
}

export interface InternalApprovalGrant {
  tokenHash: string;
  expiresAt: number;
}

export interface InternalRoom {
  roomId: string;
  roomName: string | null;
  createdAt: number;
  expiresAt: number;
  locked: boolean;
  waitingRoomEnabled: boolean;
  waitingQueue: Map<string, InternalWaitingEntry>;
  approvalGrants: Map<string, InternalApprovalGrant>;
  participants: Map<string, InternalParticipant>;
  screenShare: ScreenShareState;
  activeExperience: ExperienceMode;
}

export interface IRoomRepository {
  createRoom(roomName?: string): InternalRoom;
  getRoom(roomId: string): InternalRoom | null;
  getPublicStatus(roomId: string): RoomPublicStatus;
  deleteRoom(roomId: string): void;
  cleanupExpired(now?: number): { expiredRooms: string[]; evictedParticipants: Array<{ roomId: string; participantId: string; screenReset: boolean }> };
}

export function toPublicParticipant(p: InternalParticipant): PublicParticipant {
  return {
    id: p.id,
    displayName: p.displayName,
    role: p.role,
    polite: p.polite,
    connected: p.connected,
    media: { ...p.media },
  };
}
