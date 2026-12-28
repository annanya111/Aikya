import {
  ERROR_CODES,
  ROOM_LIMITS,
  type ErrorCode,
  type ExperienceMode,
  type MediaFlags,
  type RoomControlsState,
  type RoomPublicStatus,
  type ScreenShareState,
  type WaitingParticipantView,
} from '@aikya/shared';
import {
  generateParticipantId,
  generateReconnectToken,
  generateRoomId,
  hashToken,
  timingSafeEqualHex,
} from '../utils/ids.js';
import type {
  InternalParticipant,
  InternalRoom,
  InternalWaitingEntry,
  IRoomRepository,
} from './types.js';

export interface JoinResult {
  ok: true;
  room: InternalRoom;
  participant: InternalParticipant;
  peer: InternalParticipant | null;
  reconnectToken: string;
  reconnected: boolean;
}

export interface JoinWaiting {
  ok: false;
  waiting: true;
  code: 'APPROVAL_REQUIRED';
  message: string;
  knock: WaitingParticipantView;
  hostSocketId: string;
}

export interface JoinFailure {
  ok: false;
  waiting?: false;
  code: ErrorCode;
  message: string;
}

export class InMemoryRoomStore implements IRoomRepository {
  private rooms = new Map<string, InternalRoom>();
  private readonly ttlMs: number;
  private readonly graceMs: number;

  constructor(
    ttlMs: number = ROOM_LIMITS.DEFAULT_TTL_MS,
    graceMs: number = ROOM_LIMITS.DISCONNECT_GRACE_MS,
  ) {
    this.ttlMs = ttlMs;
    this.graceMs = graceMs;
  }

  createRoom(roomName?: string, now = Date.now()): InternalRoom {
    let roomId = generateRoomId();
    while (this.rooms.has(roomId)) {
      roomId = generateRoomId();
    }
    const room: InternalRoom = {
      roomId,
      roomName: roomName ?? null,
      createdAt: now,
      expiresAt: now + this.ttlMs,
      locked: false,
      waitingRoomEnabled: false,
      waitingQueue: new Map(),
      approvalGrants: new Map(),
      participants: new Map(),
      screenShare: {
        active: false,
        presenterId: null,
        screenStreamId: null,
        hasAudio: false,
        surface: 'unknown',
      },
      activeExperience: 'just-talk',
    };
    this.rooms.set(roomId, room);
    return room;
  }

  getRoom(roomId: string, now = Date.now()): InternalRoom | null {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    if (now >= room.expiresAt) return null;
    return room;
  }

  getPublicStatus(roomId: string, now = Date.now()): RoomPublicStatus {
    const room = this.rooms.get(roomId);
    if (!room) {
      return {
        exists: false,
        roomId,
        roomName: null,
        participantCount: 0,
        maxParticipants: ROOM_LIMITS.MAX_PARTICIPANTS,
        isFull: false,
        expired: false,
        locked: false,
        waitingRoomEnabled: false,
        expiresAt: null,
      };
    }
    const expired = now >= room.expiresAt;
    this.evictStaleDisconnected(room, now);
    this.evictExpiredWaiting(room, now);
    return {
      exists: !expired,
      roomId: room.roomId,
      roomName: room.roomName,
      participantCount: room.participants.size,
      maxParticipants: ROOM_LIMITS.MAX_PARTICIPANTS,
      isFull: room.participants.size >= ROOM_LIMITS.MAX_PARTICIPANTS,
      expired,
      locked: room.locked,
      waitingRoomEnabled: room.waitingRoomEnabled,
      expiresAt: new Date(room.expiresAt).toISOString(),
    };
  }

  joinRoom(params: {
    roomId: string;
    socketId: string;
    displayName: string;
    reconnectToken?: string;
    approvalToken?: string;
    media?: MediaFlags;
    registeredUserId?: string;
    now?: number;
  }): JoinResult | JoinWaiting | JoinFailure {
    const now = params.now ?? Date.now();
    const rawRoom = this.rooms.get(params.roomId);
    if (!rawRoom) {
      return { ok: false, code: ERROR_CODES.ROOM_NOT_FOUND, message: 'This room does not exist.' };
    }
    if (now >= rawRoom.expiresAt) {
      this.rooms.delete(params.roomId);
      return { ok: false, code: ERROR_CODES.ROOM_EXPIRED, message: 'This room has expired.' };
    }

    this.evictStaleDisconnected(rawRoom, now);
    this.evictExpiredWaiting(rawRoom, now);

    // 1. Reconnect policy: valid existing reconnectToken ALWAYS bypasses lock & waiting room.
    if (params.reconnectToken) {
      const candidateHash = hashToken(params.reconnectToken);
      for (const existing of rawRoom.participants.values()) {
        if (timingSafeEqualHex(existing.reconnectTokenHash, candidateHash)) {
          existing.socketId = params.socketId;
          existing.displayName = params.displayName;
          existing.connected = true;
          existing.disconnectedAt = null;
          if (params.media) existing.media = { ...params.media };
          if (params.registeredUserId) existing.registeredUserId = params.registeredUserId;
          const peer = this.findPeer(rawRoom, existing.id);
          return {
            ok: true,
            room: rawRoom,
            participant: existing,
            peer,
            reconnectToken: params.reconnectToken,
            reconnected: true,
          };
        }
      }
    }

    // 2. Host room lock blocks new unauthorized participants
    if (rawRoom.locked) {
      return {
        ok: false,
        code: ERROR_CODES.ROOM_LOCKED,
        message: 'This room is locked by the host.',
      };
    }

    // 3. Atomic two-participant capacity check
    if (rawRoom.participants.size >= ROOM_LIMITS.MAX_PARTICIPANTS) {
      return {
        ok: false,
        code: ERROR_CODES.ROOM_FULL,
        message: 'This room already has two participants.',
      };
    }

    // 4. Waiting room check for new entrants (consumes single-use approvalToken atomically)
    const hasApproval = this.consumeApprovalGrant(rawRoom, params.approvalToken, now);
    if (rawRoom.waitingRoomEnabled && rawRoom.participants.size >= 1 && !hasApproval) {
      const host = this.findHost(rawRoom);
      if (!host?.connected || !host.socketId) {
        return {
          ok: false,
          code: ERROR_CODES.ROOM_LOCKED,
          message: 'The host is temporarily unavailable. Please try again shortly.',
        };
      }
      // Deduplicate repeated join clicks from the same waiting socket
      for (const existing of rawRoom.waitingQueue.values()) {
        if (existing.socketId === params.socketId) {
          existing.displayName = params.displayName;
          return {
            ok: false,
            waiting: true,
            code: ERROR_CODES.APPROVAL_REQUIRED,
            message: 'Waiting for the host to let you in…',
            knock: this.toWaitingView(existing),
            hostSocketId: host.socketId,
          };
        }
      }
      if (rawRoom.waitingQueue.size >= ROOM_LIMITS.MAX_WAITING_QUEUE) {
        return {
          ok: false,
          code: ERROR_CODES.RATE_LIMITED,
          message: 'Too many waiting requests. Please try again shortly.',
        };
      }
      const entry: InternalWaitingEntry = {
        knockId: `k_${generateParticipantId().slice(2)}`,
        socketId: params.socketId,
        displayName: params.displayName,
        requestedAt: now,
        expiresAt: now + ROOM_LIMITS.WAITING_APPROVAL_TTL_MS,
      };
      rawRoom.waitingQueue.set(entry.knockId, entry);
      return {
        ok: false,
        waiting: true,
        code: ERROR_CODES.APPROVAL_REQUIRED,
        message: 'Waiting for the host to let you in…',
        knock: this.toWaitingView(entry),
        hostSocketId: host.socketId,
      };
    }

    const isFirst = rawRoom.participants.size === 0;
    const existingPeer = isFirst ? null : [...rawRoom.participants.values()][0] ?? null;
    const polite = existingPeer ? !existingPeer.polite : false;
    const rawToken = generateReconnectToken();

    const participant: InternalParticipant = {
      id: generateParticipantId(),
      socketId: params.socketId,
      displayName: params.displayName,
      role: isFirst ? 'host' : 'guest',
      polite,
      connected: true,
      reconnectTokenHash: hashToken(rawToken),
      disconnectedAt: null,
      media: params.media
        ? { ...params.media }
        : { audioEnabled: true, videoEnabled: true, camStreamId: null },
      ...(params.registeredUserId ? { registeredUserId: params.registeredUserId } : {}),
    };

    rawRoom.participants.set(participant.id, participant);

    return {
      ok: true,
      room: rawRoom,
      participant,
      peer: existingPeer,
      reconnectToken: rawToken,
      reconnected: false,
    };
  }

  setRoomControls(
    roomId: string,
    participantId: string,
    patch: Partial<RoomControlsState>,
  ): { ok: true; state: RoomControlsState } | { ok: false; code: ErrorCode; message: string } {
    const room = this.getRoom(roomId);
    if (!room) return { ok: false, code: ERROR_CODES.ROOM_EXPIRED, message: 'Room is no longer active.' };
    const actor = room.participants.get(participantId);
    if (!actor) return { ok: false, code: ERROR_CODES.NOT_IN_ROOM, message: 'You are not in this room.' };
    if (actor.role !== 'host') {
      return { ok: false, code: ERROR_CODES.HOST_ONLY, message: 'Only the host can change room controls.' };
    }
    if (patch.locked !== undefined) room.locked = patch.locked;
    if (patch.waitingRoomEnabled !== undefined) room.waitingRoomEnabled = patch.waitingRoomEnabled;
    return {
      ok: true,
      state: { locked: room.locked, waitingRoomEnabled: room.waitingRoomEnabled },
    };
  }

  getWaitingList(roomId: string, now = Date.now()): WaitingParticipantView[] {
    const room = this.getRoom(roomId, now);
    if (!room) return [];
    this.evictExpiredWaiting(room, now);
    return [...room.waitingQueue.values()].map((e) => this.toWaitingView(e));
  }

  respondWaiting(
    roomId: string,
    hostParticipantId: string,
    knockId: string,
    approve: boolean,
    now = Date.now(),
  ):
    | { ok: true; entry: InternalWaitingEntry; approved: true; approvalToken: string; remaining: WaitingParticipantView[] }
    | { ok: true; entry: InternalWaitingEntry; approved: false; remaining: WaitingParticipantView[] }
    | { ok: false; code: ErrorCode; message: string } {
    const room = this.getRoom(roomId, now);
    if (!room) return { ok: false, code: ERROR_CODES.ROOM_EXPIRED, message: 'Room is no longer active.' };
    const actor = room.participants.get(hostParticipantId);
    if (!actor || actor.role !== 'host') {
      return { ok: false, code: ERROR_CODES.HOST_ONLY, message: 'Only the host can approve waiting participants.' };
    }
    this.evictExpiredWaiting(room, now);
    const entry = room.waitingQueue.get(knockId);
    if (!entry) {
      return { ok: false, code: ERROR_CODES.VALIDATION_ERROR, message: 'That request is no longer waiting.' };
    }
    if (approve) {
      if (room.locked) {
        return { ok: false, code: ERROR_CODES.ROOM_LOCKED, message: 'Unlock the room before admitting a participant.' };
      }
      if (room.participants.size >= ROOM_LIMITS.MAX_PARTICIPANTS) {
        return { ok: false, code: ERROR_CODES.ROOM_FULL, message: 'This room already has two participants.' };
      }
      room.waitingQueue.delete(knockId);
      const rawGrant = generateReconnectToken();
      room.approvalGrants.set(knockId, {
        tokenHash: hashToken(rawGrant),
        expiresAt: now + ROOM_LIMITS.WAITING_APPROVAL_TTL_MS,
      });
      return {
        ok: true,
        entry,
        approved: true,
        approvalToken: rawGrant,
        remaining: [...room.waitingQueue.values()].map((e) => this.toWaitingView(e)),
      };
    }
    room.waitingQueue.delete(knockId);
    return {
      ok: true,
      entry,
      approved: false,
      remaining: [...room.waitingQueue.values()].map((e) => this.toWaitingView(e)),
    };
  }

  removeWaitingBySocket(socketId: string): Array<{ roomId: string; hostSocketId: string | null; remaining: WaitingParticipantView[] }> {
    const updates: Array<{ roomId: string; hostSocketId: string | null; remaining: WaitingParticipantView[] }> = [];
    for (const room of this.rooms.values()) {
      let removed = false;
      for (const [knockId, entry] of room.waitingQueue.entries()) {
        if (entry.socketId === socketId) {
          room.waitingQueue.delete(knockId);
          removed = true;
        }
      }
      if (removed) {
        updates.push({
          roomId: room.roomId,
          hostSocketId: this.findHost(room)?.socketId ?? null,
          remaining: [...room.waitingQueue.values()].map((e) => this.toWaitingView(e)),
        });
      }
    }
    return updates;
  }

  clearWaitingForHostLeave(roomId: string): InternalWaitingEntry[] {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    const dropped = [...room.waitingQueue.values()];
    room.waitingQueue.clear();
    room.approvalGrants.clear();
    return dropped;
  }

  markDisconnected(roomId: string, participantId: string, now = Date.now()): { peerSocketId: string | null } {
    const room = this.rooms.get(roomId);
    if (!room) return { peerSocketId: null };
    const p = room.participants.get(participantId);
    if (!p) return { peerSocketId: null };
    p.connected = false;
    p.socketId = null;
    p.disconnectedAt = now;
    const peer = this.findPeer(room, participantId);
    return { peerSocketId: peer?.socketId ?? null };
  }

  leaveRoom(roomId: string, participantId: string): { peerSocketId: string | null; screenReset: boolean; droppedWaiting: InternalWaitingEntry[] } {
    const room = this.rooms.get(roomId);
    if (!room) return { peerSocketId: null, screenReset: false, droppedWaiting: [] };
    const departing = room.participants.get(participantId);
    room.participants.delete(participantId);
    let droppedWaiting: InternalWaitingEntry[] = [];
    if (departing?.role === 'host') {
      droppedWaiting = this.clearWaitingForHostLeave(roomId);
    }
    let screenReset = false;
    if (room.screenShare.presenterId === participantId) {
      this.resetScreenShare(room);
      screenReset = true;
    }
    const remaining = [...room.participants.values()][0] ?? null;
    return { peerSocketId: remaining?.socketId ?? null, screenReset, droppedWaiting };
  }

  updateMediaState(roomId: string, participantId: string, media: MediaFlags): { peerSocketId: string | null } {
    const room = this.getRoom(roomId);
    if (!room) return { peerSocketId: null };
    const p = room.participants.get(participantId);
    if (!p) return { peerSocketId: null };
    p.media = { ...media };
    return { peerSocketId: this.findPeer(room, participantId)?.socketId ?? null };
  }

  requestStartScreenShare(
    roomId: string,
    participantId: string,
    screenStreamId: string,
    hasAudio: boolean,
    surface: ScreenShareState['surface'],
  ): { ok: true; state: ScreenShareState } | { ok: false; code: ErrorCode; message: string } {
    const room = this.getRoom(roomId);
    if (!room || !room.participants.has(participantId)) {
      return { ok: false, code: ERROR_CODES.NOT_IN_ROOM, message: 'You are not in this room.' };
    }
    if (room.screenShare.active && room.screenShare.presenterId !== participantId) {
      return {
        ok: false,
        code: ERROR_CODES.SCREEN_SHARE_BUSY,
        message: 'The other participant is already sharing their screen.',
      };
    }
    room.screenShare = {
      active: true,
      presenterId: participantId,
      screenStreamId,
      hasAudio,
      surface,
    };
    room.activeExperience = 'aikya-cinema';
    return { ok: true, state: { ...room.screenShare } };
  }

  updateScreenShareState(
    roomId: string,
    participantId: string,
    hasAudio: boolean,
    surface: ScreenShareState['surface'],
  ): ScreenShareState | null {
    const room = this.getRoom(roomId);
    if (!room || room.screenShare.presenterId !== participantId) return null;
    room.screenShare.hasAudio = hasAudio;
    room.screenShare.surface = surface;
    return { ...room.screenShare };
  }

  stopScreenShare(
    roomId: string,
    participantId: string,
  ): { ok: true; state: ScreenShareState } | { ok: false; code: ErrorCode; message: string } {
    const room = this.getRoom(roomId);
    if (!room || !room.participants.has(participantId)) {
      return { ok: false, code: ERROR_CODES.NOT_IN_ROOM, message: 'You are not in this room.' };
    }
    if (room.screenShare.active && room.screenShare.presenterId !== participantId) {
      return {
        ok: false,
        code: ERROR_CODES.NOT_PRESENTER,
        message: 'Only the active presenter can stop sharing.',
      };
    }
    this.resetScreenShare(room);
    if (room.activeExperience === 'aikya-cinema') {
      room.activeExperience = 'just-talk';
    }
    return { ok: true, state: { ...room.screenShare } };
  }

  setExperience(roomId: string, participantId: string, experience: ExperienceMode): boolean {
    const room = this.getRoom(roomId);
    if (!room || !room.participants.has(participantId)) return false;
    room.activeExperience = experience;
    return true;
  }

  findPeer(room: InternalRoom, participantId: string): InternalParticipant | null {
    for (const p of room.participants.values()) {
      if (p.id !== participantId) return p;
    }
    return null;
  }

  findHost(room: InternalRoom): InternalParticipant | null {
    for (const p of room.participants.values()) {
      if (p.role === 'host') return p;
    }
    return null;
  }

  deleteRoom(roomId: string): void {
    this.rooms.delete(roomId);
  }

  cleanupExpired(now = Date.now()) {
    const expiredRooms: string[] = [];
    const evictedParticipants: Array<{ roomId: string; participantId: string; screenReset: boolean }> = [];
    const expiredWaiting: Array<{ roomId: string; hostSocketId: string | null; entry: InternalWaitingEntry; remaining: WaitingParticipantView[] }> = [];

    for (const [roomId, room] of this.rooms.entries()) {
      if (now >= room.expiresAt) {
        expiredRooms.push(roomId);
        this.rooms.delete(roomId);
        continue;
      }
      const evicted = this.evictStaleDisconnected(room, now);
      for (const item of evicted) {
        evictedParticipants.push({ roomId, ...item });
      }
      const dropped = this.evictExpiredWaiting(room, now);
      if (dropped.length > 0) {
        const hostSocketId = this.findHost(room)?.socketId ?? null;
        const remaining = [...room.waitingQueue.values()].map((e) => this.toWaitingView(e));
        for (const entry of dropped) {
          expiredWaiting.push({ roomId, hostSocketId, entry, remaining });
        }
      }
    }
    return { expiredRooms, evictedParticipants, expiredWaiting };
  }

  private consumeApprovalGrant(room: InternalRoom, rawToken: string | undefined, now: number): boolean {
    if (!rawToken) return false;
    const candidateHash = hashToken(rawToken);
    for (const [key, grant] of room.approvalGrants.entries()) {
      if (now >= grant.expiresAt) {
        room.approvalGrants.delete(key);
        continue;
      }
      if (timingSafeEqualHex(grant.tokenHash, candidateHash)) {
        room.approvalGrants.delete(key); // Single-use token consumed atomically
        return true;
      }
    }
    return false;
  }

  private evictExpiredWaiting(room: InternalRoom, now: number): InternalWaitingEntry[] {
    const expired: InternalWaitingEntry[] = [];
    for (const [knockId, entry] of room.waitingQueue.entries()) {
      if (now >= entry.expiresAt) {
        room.waitingQueue.delete(knockId);
        expired.push(entry);
      }
    }
    for (const [key, grant] of room.approvalGrants.entries()) {
      if (now >= grant.expiresAt) {
        room.approvalGrants.delete(key);
      }
    }
    return expired;
  }

  private evictStaleDisconnected(room: InternalRoom, now: number) {
    const evicted: Array<{ participantId: string; screenReset: boolean }> = [];
    for (const [pid, p] of room.participants.entries()) {
      if (!p.connected && p.disconnectedAt !== null && now - p.disconnectedAt >= this.graceMs) {
        room.participants.delete(pid);
        let screenReset = false;
        if (room.screenShare.presenterId === pid) {
          this.resetScreenShare(room);
          screenReset = true;
        }
        evicted.push({ participantId: pid, screenReset });
      }
    }
    return evicted;
  }

  private toWaitingView(entry: InternalWaitingEntry): WaitingParticipantView {
    return {
      knockId: entry.knockId,
      displayName: entry.displayName,
      requestedAt: new Date(entry.requestedAt).toISOString(),
      expiresAt: new Date(entry.expiresAt).toISOString(),
    };
  }

  private resetScreenShare(room: InternalRoom): void {
    room.screenShare = {
      active: false,
      presenterId: null,
      screenStreamId: null,
      hasAudio: false,
      surface: 'unknown',
    };
  }
}
