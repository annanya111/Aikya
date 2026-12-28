import type { Server as IOServer, Socket } from 'socket.io';
import {
  chatSendSchema,
  ERROR_CODES,
  experienceChangeSchema,
  gameActionSchema,
  gameCancelInviteSchema,
  gameInviteSchema,
  gameRematchSchema,
  gameRespondInviteSchema,
  joinRoomPayloadSchema,
  mediaStateSchema,
  respondWaitingSchema,
  ROOM_LIMITS,
  roomControlsSchema,
  rtcDescriptionSchema,
  rtcIceCandidateSchema,
  screenShareStartSchema,
  SOCKET_RATE_LIMITS,
  type ClientToServerEvents,
  type GameSnapshotView,
  type ServerToClientEvents,
} from '@aikya/shared';
import type { InMemoryRoomStore } from '../rooms/inMemoryRoomStore.js';
import { toPublicParticipant } from '../rooms/types.js';
import type { GameSessionManager } from '../games/engine/gameSessionManager.js';
import type { TokenVerifier } from '../middleware/auth.js';
import { SocketRateLimiter } from '../utils/rateLimiter.js';
import { logger } from '../utils/logger.js';
import crypto from 'node:crypto';

interface SocketSession {
  roomId: string;
  participantId: string;
}

type TypedIO = IOServer<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function registerSignalingHandlers(
  io: TypedIO,
  roomStore: InMemoryRoomStore,
  gameManager: GameSessionManager,
  tokenVerifier?: TokenVerifier | null,
): void {
  const rateLimiter = new SocketRateLimiter();

  const emitSnapshotToRoom = (roomId: string, getSnap: (pid: string) => GameSnapshotView | null) => {
    const room = roomStore.getRoom(roomId);
    if (!room) return;
    for (const p of room.participants.values()) {
      if (!p.socketId) continue;
      const snap = getSnap(p.id);
      if (snap) io.to(p.socketId).emit('game:snapshot', snap);
    }
  };

  io.on('connection', (socket: TypedSocket) => {
    let session: SocketSession | null = null;
    // Optional registered user identity from handshake token. Guests stay null and are never blocked.
    let verifiedUserIdPromise: Promise<string | null> = Promise.resolve(null);
    const rawAuthToken =
      typeof socket.handshake.auth?.['accessToken'] === 'string'
        ? socket.handshake.auth['accessToken']
        : null;
    if (rawAuthToken && tokenVerifier) {
      verifiedUserIdPromise = tokenVerifier(rawAuthToken)
        .then((u) => u?.id ?? null)
        .catch(() => null);
    }

    const getActivePeerSocketId = (): string | null => {
      if (!session) return null;
      const room = roomStore.getRoom(session.roomId);
      if (!room || !room.participants.has(session.participantId)) return null;
      const peer = roomStore.findPeer(room, session.participantId);
      return peer?.socketId ?? null;
    };

    const cleanupMembership = (explicitLeave: boolean) => {
      // Remove any pending waiting-room knock owned by this socket
      const waitUpdates = roomStore.removeWaitingBySocket(socket.id);
      for (const u of waitUpdates) {
        if (u.hostSocketId) {
          io.to(u.hostSocketId).emit('room:waiting-list', { waiting: u.remaining });
        }
      }

      if (!session) return;
      const current = session;
      session = null;
      void socket.leave(current.roomId);
      rateLimiter.clearPrefix(socket.id);

      if (explicitLeave) {
        const { peerSocketId, screenReset, droppedWaiting } = roomStore.leaveRoom(current.roomId, current.participantId);
        for (const w of droppedWaiting) {
          io.to(w.socketId).emit('room:waiting-resolved', {
            knockId: w.knockId,
            status: 'host-left',
            message: 'The host left the room.',
          });
        }
        const endedGame = gameManager.exitGame(current.roomId);
        if (peerSocketId) {
          io.to(peerSocketId).emit('room:peer-left', {
            participantId: current.participantId,
            reason: 'left',
          });
          if (endedGame.gameSessionId) {
            io.to(peerSocketId).emit('game:ended', { gameSessionId: endedGame.gameSessionId, reason: 'peer-left' });
          }
          if (screenReset) {
            const room = roomStore.getRoom(current.roomId);
            if (room) io.to(peerSocketId).emit('room:screen-changed', { ...room.screenShare });
          }
        }
      } else {
        const { peerSocketId } = roomStore.markDisconnected(current.roomId, current.participantId);
        gameManager.markPlayerConnected(current.roomId, current.participantId, false);
        emitSnapshotToRoom(current.roomId, (pid) => gameManager.getSnapshotFor(current.roomId, pid));
        if (peerSocketId) {
          io.to(peerSocketId).emit('room:peer-left', {
            participantId: current.participantId,
            reason: 'disconnected',
            graceMs: ROOM_LIMITS.DISCONNECT_GRACE_MS,
          });
        }
      }
    };

    const safeEmitError = (message: string) => {
      try {
        socket.emit('room:error', { code: ERROR_CODES.INTERNAL_ERROR, message });
      } catch {
        // Ignore if socket already closed
      }
    };

    const runSafe = (label: string, fn: () => void, ack?: (res: { ok: boolean; error: { code: typeof ERROR_CODES.INTERNAL_ERROR; message: string } }) => void) => {
      try {
        fn();
      } catch (err) {
        logger.error(`Socket handler error (${label})`, err);
        const error = { code: ERROR_CODES.INTERNAL_ERROR, message: 'Something went wrong. Please try again.' };
        if (ack) {
          ack({ ok: false, error });
        } else {
          safeEmitError(error.message);
        }
      }
    };

    socket.on('room:join', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      runSafe('room:join', () => {
        if (!rateLimiter.allow(`${socket.id}:join`, 10, 10_000)) {
          safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Too many join attempts. Please wait a moment.' } });
          return;
        }
        const parsed = joinRoomPayloadSchema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck({
            ok: false,
            error: {
              code: ERROR_CODES.VALIDATION_ERROR,
              message: parsed.error.issues[0]?.message ?? 'Invalid join request.',
            },
          });
          return;
        }

        if (session) {
          cleanupMembership(true);
        }

        void verifiedUserIdPromise.then((registeredUserId) => {
          const result = roomStore.joinRoom({
            roomId: parsed.data.roomId,
            socketId: socket.id,
            displayName: parsed.data.displayName,
            reconnectToken: parsed.data.reconnectToken,
            approvalToken: parsed.data.approvalToken,
            media: parsed.data.media,
            ...(registeredUserId ? { registeredUserId } : {}),
          });

          if (!result.ok) {
            if (result.waiting) {
              io.to(result.hostSocketId).emit('room:waiting-list', {
                waiting: roomStore.getWaitingList(parsed.data.roomId),
              });
            }
            safeAck({ ok: false, error: { code: result.code, message: result.message } });
            return;
          }

          session = { roomId: result.room.roomId, participantId: result.participant.id };
          void socket.join(result.room.roomId);

          if (result.reconnected) {
            gameManager.markPlayerConnected(result.room.roomId, result.participant.id, true);
          }

          safeAck({
            ok: true,
            data: {
              roomId: result.room.roomId,
              roomName: result.room.roomName,
              expiresAt: new Date(result.room.expiresAt).toISOString(),
              self: toPublicParticipant(result.participant),
              peer: result.peer ? toPublicParticipant(result.peer) : null,
              screenShare: { ...result.room.screenShare },
              activeExperience: result.room.activeExperience,
              reconnected: result.reconnected,
              reconnectToken: result.reconnectToken,
              controls: { locked: result.room.locked, waitingRoomEnabled: result.room.waitingRoomEnabled },
              activeGame: gameManager.getSnapshotFor(result.room.roomId, result.participant.id),
              pendingInvite: gameManager.getPendingInviteView(result.room.roomId),
            },
          });

          if (result.participant.role === 'host') {
            socket.emit('room:waiting-list', { waiting: roomStore.getWaitingList(result.room.roomId) });
          }

          if (result.reconnected) {
            emitSnapshotToRoom(result.room.roomId, (pid) => gameManager.getSnapshotFor(result.room.roomId, pid));
          }

          if (result.peer?.socketId) {
            if (result.reconnected) {
              io.to(result.peer.socketId).emit('room:peer-reconnected', {
                participant: toPublicParticipant(result.participant),
              });
            } else {
              io.to(result.peer.socketId).emit('room:peer-joined', {
                participant: toPublicParticipant(result.participant),
              });
            }
          }

          logger.info(result.reconnected ? 'Participant reconnected' : 'Participant joined', {
            participantCount: result.room.participants.size,
          });
        });
      }, safeAck);
    });

    socket.on('room:leave', () => {
      cleanupMembership(true);
    });

    socket.on('room:set-controls', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:ctrl`, 10, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait a moment.' } });
        return;
      }
      const parsed = roomControlsSchema.safeParse(rawPayload);
      if (!parsed.success) {
        safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid room control setting.' } });
        return;
      }
      const res = roomStore.setRoomControls(session.roomId, session.participantId, parsed.data);
      if (!res.ok) {
        safeAck({ ok: false, error: { code: res.code, message: res.message } });
        return;
      }
      io.to(session.roomId).emit('room:controls-changed', res.state);
      safeAck({ ok: true, data: res.state });
    });

    socket.on('room:respond-waiting', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:wresp`, 10, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait a moment.' } });
        return;
      }
      const parsed = respondWaitingSchema.safeParse(rawPayload);
      if (!parsed.success) {
        safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid approval request.' } });
        return;
      }
      const res = roomStore.respondWaiting(session.roomId, session.participantId, parsed.data.knockId, parsed.data.approve);
      if (!res.ok) {
        safeAck({ ok: false, error: { code: res.code, message: res.message } });
        return;
      }
      socket.emit('room:waiting-list', { waiting: res.remaining });
      if (res.approved) {
        io.to(res.entry.socketId).emit('room:waiting-resolved', {
          knockId: res.entry.knockId,
          status: 'approved',
          approvalToken: res.approvalToken,
        });
      } else {
        io.to(res.entry.socketId).emit('room:waiting-resolved', {
          knockId: res.entry.knockId,
          status: 'rejected',
          message: 'The host declined your request to join.',
        });
      }
      safeAck({ ok: true });
    });

    socket.on('room:cancel-waiting', () => {
      if (!rateLimiter.allow(`${socket.id}:wcancel`, 10, 5_000)) return;
      const waitUpdates = roomStore.removeWaitingBySocket(socket.id);
      for (const u of waitUpdates) {
        if (u.hostSocketId) {
          io.to(u.hostSocketId).emit('room:waiting-list', { waiting: u.remaining });
        }
      }
    });

    socket.on('room:set-experience', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:exp`, 15, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Switching experiences too quickly.' } });
        return;
      }
      const parsed = experienceChangeSchema.safeParse(rawPayload);
      if (!parsed.success) {
        safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid experience.' } });
        return;
      }
      const updated = roomStore.setExperience(session.roomId, session.participantId, parsed.data.experience);
      if (!updated) {
        safeAck({ ok: false, error: { code: ERROR_CODES.ROOM_EXPIRED, message: 'Room is no longer active.' } });
        return;
      }
      socket.to(session.roomId).emit('room:experience-changed', {
        experience: parsed.data.experience,
        changedBy: session.participantId,
      });
      safeAck({ ok: true });
    });

    socket.on('rtc:offer', (rawPayload) => {
      if (!session) return;
      if (!rateLimiter.allow(`${socket.id}:sig`, SOCKET_RATE_LIMITS.SIGNALING_PER_SEC, 1_000)) {
        socket.emit('room:error', { code: ERROR_CODES.RATE_LIMITED, message: 'Too many signalling events.' });
        return;
      }
      const parsed = rtcDescriptionSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.description.type !== 'offer') return;
      const peerSocketId = getActivePeerSocketId();
      if (!peerSocketId) return;
      io.to(peerSocketId).emit('rtc:offer', {
        from: session.participantId,
        description: parsed.data.description,
      });
    });

    socket.on('rtc:answer', (rawPayload) => {
      if (!session) return;
      if (!rateLimiter.allow(`${socket.id}:sig`, SOCKET_RATE_LIMITS.SIGNALING_PER_SEC, 1_000)) return;
      const parsed = rtcDescriptionSchema.safeParse(rawPayload);
      if (!parsed.success || parsed.data.description.type !== 'answer') return;
      const peerSocketId = getActivePeerSocketId();
      if (!peerSocketId) return;
      io.to(peerSocketId).emit('rtc:answer', {
        from: session.participantId,
        description: parsed.data.description,
      });
    });

    socket.on('rtc:ice-candidate', (rawPayload) => {
      if (!session) return;
      if (!rateLimiter.allow(`${socket.id}:ice`, SOCKET_RATE_LIMITS.SIGNALING_PER_SEC * 2, 1_000)) return;
      const parsed = rtcIceCandidateSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      const peerSocketId = getActivePeerSocketId();
      if (!peerSocketId) return;
      io.to(peerSocketId).emit('rtc:ice-candidate', {
        from: session.participantId,
        candidate: {
          candidate: parsed.data.candidate.candidate,
          sdpMid: parsed.data.candidate.sdpMid,
          sdpMLineIndex: parsed.data.candidate.sdpMLineIndex,
          usernameFragment: parsed.data.candidate.usernameFragment ?? null,
        },
      });
    });

    socket.on('rtc:media-state', (rawPayload) => {
      if (!session) return;
      if (!rateLimiter.allow(`${socket.id}:media`, SOCKET_RATE_LIMITS.MEDIA_STATE_PER_SEC, 1_000)) return;
      const parsed = mediaStateSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      const { peerSocketId } = roomStore.updateMediaState(session.roomId, session.participantId, parsed.data);
      if (peerSocketId) {
        io.to(peerSocketId).emit('room:peer-updated', {
          participantId: session.participantId,
          media: parsed.data,
        });
      }
    });

    // Atomic single-presenter screen-sharing arbitration
    socket.on('screen:request-start', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:scr`, SOCKET_RATE_LIMITS.SCREEN_REQUEST_PER_5SEC, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait before sharing again.' } });
        return;
      }
      const parsed = screenShareStartSchema.safeParse(rawPayload);
      if (!parsed.success) {
        safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid screen-share metadata.' } });
        return;
      }
      const result = roomStore.requestStartScreenShare(
        session.roomId,
        session.participantId,
        parsed.data.screenStreamId,
        parsed.data.hasAudio,
        parsed.data.surface,
      );
      if (!result.ok) {
        safeAck({ ok: false, error: { code: result.code, message: result.message } });
        return;
      }
      safeAck({ ok: true, data: result.state });
      io.to(session.roomId).emit('room:screen-changed', result.state);
    });

    socket.on('screen:update-state', (rawPayload) => {
      if (!session) return;
      if (!rateLimiter.allow(`${socket.id}:scrupd`, 10, 5_000)) return;
      const parsed = screenShareStartSchema.pick({ hasAudio: true, surface: true }).safeParse(rawPayload);
      if (!parsed.success) return;
      const state = roomStore.updateScreenShareState(
        session.roomId,
        session.participantId,
        parsed.data.hasAudio,
        parsed.data.surface,
      );
      if (state) {
        io.to(session.roomId).emit('room:screen-changed', state);
      }
    });

    socket.on('screen:stop', (ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:scrstop`, 6, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait a moment.' } });
        return;
      }
      const result = roomStore.stopScreenShare(session.roomId, session.participantId);
      if (!result.ok) {
        safeAck({ ok: false, error: { code: result.code, message: result.message } });
        return;
      }
      safeAck({ ok: true, data: result.state });
      io.to(session.roomId).emit('room:screen-changed', result.state);
    });

    // --- Phase 4 Server-Authoritative Multiplayer Engine Events ---
    socket.on('game:invite', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      runSafe('game:invite', () => {
        if (!session) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
          return;
        }
        if (!rateLimiter.allow(`${socket.id}:ginv`, 6, 5_000)) {
          safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait before inviting again.' } });
          return;
        }
        const parsed = gameInviteSchema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid game selection.' } });
          return;
        }
        const room = roomStore.getRoom(session.roomId);
        const self = room?.participants.get(session.participantId);
        const peer = room ? roomStore.findPeer(room, session.participantId) : null;
        if (!room || !self || !peer || !peer.connected || !peer.socketId) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Wait for your person to join before starting a game.' } });
          return;
        }
        const res = gameManager.createInvite({
          roomId: session.roomId,
          gameId: parsed.data.gameId,
          from: { id: self.id, displayName: self.displayName },
          to: { id: peer.id, displayName: peer.displayName },
        });
        if (!res.ok) {
          safeAck({ ok: false, error: { code: res.code, message: res.message } });
          return;
        }
        safeAck({ ok: true, data: res.invite });
        io.to(peer.socketId).emit('game:invited', res.invite);
      }, safeAck);
    });

    socket.on('game:respond-invite', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      runSafe('game:respond-invite', () => {
        if (!session) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
          return;
        }
        if (!rateLimiter.allow(`${socket.id}:gresp`, 10, 5_000)) {
          safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait a moment.' } });
          return;
        }
        const parsed = gameRespondInviteSchema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid invitation response.' } });
          return;
        }
        const room = roomStore.getRoom(session.roomId);
        if (!room) {
          safeAck({ ok: false, error: { code: ERROR_CODES.ROOM_EXPIRED, message: 'Room expired.' } });
          return;
        }
        const participants = [...room.participants.values()];
        if (participants.length < 2) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Both participants must be in the room.' } });
          return;
        }
        const ordered = participants[0]!.role === 'host' ? [participants[0]!, participants[1]!] : [participants[1]!, participants[0]!];
        const res = gameManager.respondInvite({
          roomId: session.roomId,
          gameSessionId: parsed.data.gameSessionId,
          responderId: session.participantId,
          accept: parsed.data.accept,
          players: [
            { participantId: ordered[0]!.id, displayName: ordered[0]!.displayName, seat: 0, score: 0, connected: ordered[0]!.connected },
            { participantId: ordered[1]!.id, displayName: ordered[1]!.displayName, seat: 1, score: 0, connected: ordered[1]!.connected },
          ],
        });
        if (!res.ok) {
          safeAck({ ok: false, error: { code: res.code, message: res.message } });
          return;
        }
        if (!res.accepted) {
          safeAck({ ok: true, data: null });
          io.to(session.roomId).emit('game:invite-resolved', {
            gameSessionId: res.invite.gameSessionId,
            status: 'declined',
            message: 'Invitation declined.',
          });
          return;
        }
        io.to(session.roomId).emit('game:invite-resolved', {
          gameSessionId: res.invite.gameSessionId,
          status: 'accepted',
        });
        const selfSnap = gameManager.buildSnapshotView(res.session, session.participantId);
        safeAck({ ok: true, data: selfSnap });
        emitSnapshotToRoom(session.roomId, (pid) => gameManager.buildSnapshotView(res.session, pid));
      }, safeAck);
    });

    socket.on('game:cancel-invite', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:gcancel`, 10, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait a moment.' } });
        return;
      }
      const parsed = gameCancelInviteSchema.safeParse(rawPayload);
      if (!parsed.success) {
        safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid cancel request.' } });
        return;
      }
      const ok = gameManager.cancelInvite(session.roomId, parsed.data.gameSessionId, session.participantId);
      if (ok) {
        io.to(session.roomId).emit('game:invite-resolved', {
          gameSessionId: parsed.data.gameSessionId,
          status: 'cancelled',
        });
      }
      safeAck({ ok });
    });

    socket.on('game:action', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      runSafe('game:action', () => {
        if (!session) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
          return;
        }
        if (!rateLimiter.allow(`${socket.id}:gact`, 35, 1_000)) {
          safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Slow down a little.' } });
          return;
        }
        const parsed = gameActionSchema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid game action.' } });
          return;
        }
        const res = gameManager.applyAction({
          roomId: session.roomId,
          gameSessionId: parsed.data.gameSessionId,
          participantId: session.participantId,
          eventId: parsed.data.eventId,
          expectedVersion: parsed.data.expectedVersion,
          action: parsed.data.action,
        });
        if (!res.ok) {
          if (res.snapshot) socket.emit('game:snapshot', res.snapshot);
          safeAck({ ok: false, error: { code: res.code, message: res.message } });
          return;
        }
        const selfSnap = gameManager.buildSnapshotView(res.session, session.participantId);
        if (selfSnap) safeAck({ ok: true, data: selfSnap });
        if (!res.duplicate) {
          emitSnapshotToRoom(session.roomId, (pid) => gameManager.buildSnapshotView(res.session, pid));
        }
      }, safeAck);
    });

    socket.on('game:rematch', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      runSafe('game:rematch', () => {
        if (!session) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
          return;
        }
        if (!rateLimiter.allow(`${socket.id}:grematch`, 6, 5_000)) {
          safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait before requesting another rematch.' } });
          return;
        }
        const parsed = gameRematchSchema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid rematch request.' } });
          return;
        }
        const res = gameManager.rematch({
          roomId: session.roomId,
          gameSessionId: parsed.data.gameSessionId,
          participantId: session.participantId,
          eventId: parsed.data.eventId,
        });
        if (!res.ok) {
          safeAck({ ok: false, error: { code: res.code, message: res.message } });
          return;
        }
        const selfSnap = gameManager.buildSnapshotView(res.session, session.participantId);
        if (selfSnap) safeAck({ ok: true, data: selfSnap });
        emitSnapshotToRoom(session.roomId, (pid) => gameManager.buildSnapshotView(res.session, pid));
      }, safeAck);
    });

    socket.on('game:exit', (_rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:gexit`, 10, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Please wait a moment.' } });
        return;
      }
      const { gameSessionId } = gameManager.exitGame(session.roomId);
      if (gameSessionId) {
        io.to(session.roomId).emit('game:ended', { gameSessionId, reason: 'exited' });
      }
      safeAck({ ok: true });
    });

    socket.on('game:request-sync', (ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      if (!session) {
        safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
        return;
      }
      if (!rateLimiter.allow(`${socket.id}:gsync`, 10, 5_000)) {
        safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Sync requested too frequently.' } });
        return;
      }
      safeAck({ ok: true, data: gameManager.getSnapshotFor(session.roomId, session.participantId) });
    });

    // Ephemeral in-room text chat — relayed in memory only, never logged or persisted to Supabase.
    socket.on('chat:send', (rawPayload, ack) => {
      const safeAck = typeof ack === 'function' ? ack : () => undefined;
      runSafe('chat:send', () => {
        if (!session) {
          safeAck({ ok: false, error: { code: ERROR_CODES.NOT_IN_ROOM, message: 'Join a room first.' } });
          return;
        }
        if (!rateLimiter.allow(`${socket.id}:chat`, 15, 5_000)) {
          safeAck({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Sending messages too quickly.' } });
          return;
        }
        const parsed = chatSendSchema.safeParse(rawPayload);
        if (!parsed.success) {
          safeAck({
            ok: false,
            error: {
              code: ERROR_CODES.VALIDATION_ERROR,
              message: parsed.error.issues[0]?.message ?? 'Invalid chat message.',
            },
          });
          return;
        }
        const room = roomStore.getRoom(session.roomId);
        const sender = room?.participants.get(session.participantId);
        if (!room || !sender) {
          safeAck({ ok: false, error: { code: ERROR_CODES.ROOM_EXPIRED, message: 'Room is no longer active.' } });
          return;
        }
        const msg = {
          id: `m_${crypto.randomBytes(6).toString('base64url')}`,
          senderId: sender.id,
          senderName: sender.displayName,
          text: parsed.data.text,
          sentAt: new Date().toISOString(),
        };
        io.to(session.roomId).emit('chat:message', msg);
        safeAck({ ok: true, data: msg });
      }, safeAck);
    });

    socket.on('disconnect', () => {
      cleanupMembership(false);
    });
  });
}
