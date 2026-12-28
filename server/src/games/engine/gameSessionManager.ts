import crypto from 'node:crypto';
import {
  ERROR_CODES,
  GAME_LIMITS,
  type ErrorCode,
  type GameInviteView,
  type GamePlayerInfo,
  type GameSessionStatus,
  type GameSnapshotView,
  type PlayableGameId,
} from '@aikya/shared';
import type { GameAdapter } from './types.js';

interface InternalGameSession {
  gameSessionId: string;
  roomId: string;
  gameId: PlayableGameId;
  status: GameSessionStatus;
  version: number;
  players: [GamePlayerInfo, GamePlayerInfo];
  starterSeat: 0 | 1;
  currentTurnParticipantId: string | null;
  winnerParticipantId: string | null;
  isDraw: boolean;
  state: unknown;
  processedEventIds: string[];
  startedAt: number;
  updatedAt: number;
  completionReported: boolean;
}

interface InternalInvite {
  gameSessionId: string;
  roomId: string;
  gameId: PlayableGameId;
  gameName: string;
  fromParticipantId: string;
  fromDisplayName: string;
  toParticipantId: string;
  createdAt: number;
  expiresAt: number;
  status: GameInviteView['status'];
}

export interface RoomGameSlot {
  invite: InternalInvite | null;
  session: InternalGameSession | null;
  tickTimer: NodeJS.Timeout | null;
}

export interface CompletedGameEvent {
  gameSessionId: string;
  roomId: string;
  gameId: PlayableGameId;
  players: [GamePlayerInfo, GamePlayerInfo];
  winnerParticipantId: string | null;
  isDraw: boolean;
  startedAt: number;
  completedAt: number;
}

export class GameSessionManager {
  private readonly adapters = new Map<PlayableGameId, GameAdapter>();
  private readonly slots = new Map<string, RoomGameSlot>();
  private readonly onBroadcastSnapshot: (roomId: string, getSnapshotFor: (pid: string) => GameSnapshotView | null) => void;
  private onGameCompleted?: (event: CompletedGameEvent) => void;

  constructor(
    onBroadcastSnapshot: (roomId: string, getSnapshotFor: (pid: string) => GameSnapshotView | null) => void,
  ) {
    this.onBroadcastSnapshot = onBroadcastSnapshot;
  }

  setOnGameCompleted(listener: (event: CompletedGameEvent) => void): void {
    this.onGameCompleted = listener;
  }

  register<TState, TView>(adapter: GameAdapter<TState, TView>): void {
    this.adapters.set(adapter.id, adapter as GameAdapter);
  }

  getAdapter(gameId: PlayableGameId): GameAdapter | undefined {
    return this.adapters.get(gameId);
  }

  private getSlot(roomId: string): RoomGameSlot {
    let slot = this.slots.get(roomId);
    if (!slot) {
      slot = { invite: null, session: null, tickTimer: null };
      this.slots.set(roomId, slot);
    }
    return slot;
  }

  private clearTick(slot: RoomGameSlot): void {
    if (slot.tickTimer) {
      clearInterval(slot.tickTimer);
      slot.tickTimer = null;
    }
  }

  private startTickIfNeeded(slot: RoomGameSlot, adapter: GameAdapter): void {
    this.clearTick(slot);
    if (!adapter.tick || !adapter.tickIntervalMs || !slot.session) return;
    const dtMs = adapter.tickIntervalMs;
    slot.tickTimer = setInterval(() => {
      const s = slot.session;
      if (!s || s.status !== 'active' || !adapter.tick) {
        this.clearTick(slot);
        return;
      }
      const res = adapter.tick(s.state, s.players, dtMs, Date.now());
      if (!res || !res.ok) return;
      this.commitStep(s, res);
      if (s.status !== 'active') this.clearTick(slot);
      this.onBroadcastSnapshot(s.roomId, (pid) => this.buildSnapshotView(s, pid));
    }, dtMs);
    slot.tickTimer.unref();
  }

  private commitStep(
    s: InternalGameSession,
    res: {
      state: unknown;
      currentTurnParticipantId?: string | null;
      winnerParticipantId?: string | null;
      isDraw?: boolean;
      status?: GameSessionStatus;
      scores?: [number, number];
    },
  ): void {
    s.state = res.state;
    s.version += 1;
    s.updatedAt = Date.now();
    if (res.currentTurnParticipantId !== undefined) s.currentTurnParticipantId = res.currentTurnParticipantId;
    if (res.winnerParticipantId !== undefined) s.winnerParticipantId = res.winnerParticipantId;
    if (res.isDraw !== undefined) s.isDraw = res.isDraw;
    if (res.status !== undefined) s.status = res.status;
    if (res.scores) {
      s.players[0].score = res.scores[0];
      s.players[1].score = res.scores[1];
    }
    if (s.status === 'completed' && !s.completionReported) {
      s.completionReported = true;
      this.onGameCompleted?.({
        gameSessionId: s.gameSessionId,
        roomId: s.roomId,
        gameId: s.gameId,
        players: [{ ...s.players[0] }, { ...s.players[1] }],
        winnerParticipantId: s.winnerParticipantId,
        isDraw: s.isDraw,
        startedAt: s.startedAt,
        completedAt: s.updatedAt,
      });
    }
  }

  createInvite(params: {
    roomId: string;
    gameId: PlayableGameId;
    from: { id: string; displayName: string };
    to: { id: string; displayName: string };
    now?: number;
  }): { ok: true; invite: GameInviteView } | { ok: false; code: ErrorCode; message: string } {
    const now = params.now ?? Date.now();
    const adapter = this.adapters.get(params.gameId);
    if (!adapter) {
      return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'This activity is not available right now.' };
    }

    const slot = this.getSlot(params.roomId);
    if (slot.invite && slot.invite.status === 'pending' && now >= slot.invite.expiresAt) {
      slot.invite.status = 'expired';
      slot.invite = null;
    }

    if (slot.session && (slot.session.status === 'active' || slot.session.status === 'paused')) {
      return { ok: false, code: ERROR_CODES.GAME_BUSY, message: 'Exit the current activity before starting another.' };
    }

    // Deterministic simultaneous-invitation arbitration: existing live pending invite wins
    if (slot.invite && slot.invite.status === 'pending') {
      return {
        ok: false,
        code: ERROR_CODES.GAME_BUSY,
        message: 'A game invitation is already pending in this room.',
      };
    }

    const invite: InternalInvite = {
      gameSessionId: `g_${crypto.randomBytes(6).toString('base64url')}`,
      roomId: params.roomId,
      gameId: params.gameId,
      gameName: adapter.name,
      fromParticipantId: params.from.id,
      fromDisplayName: params.from.displayName,
      toParticipantId: params.to.id,
      createdAt: now,
      expiresAt: now + GAME_LIMITS.INVITE_TTL_MS,
      status: 'pending',
    };
    slot.invite = invite;
    return { ok: true, invite: this.toInviteView(invite) };
  }

  respondInvite(params: {
    roomId: string;
    gameSessionId: string;
    responderId: string;
    accept: boolean;
    players: [GamePlayerInfo, GamePlayerInfo];
    now?: number;
  }):
    | { ok: true; accepted: false; invite: GameInviteView }
    | { ok: true; accepted: true; invite: GameInviteView; session: InternalGameSession }
    | { ok: false; code: ErrorCode; message: string } {
    const now = params.now ?? Date.now();
    const slot = this.getSlot(params.roomId);
    const invite = slot.invite;
    if (!invite || invite.gameSessionId !== params.gameSessionId || invite.status !== 'pending') {
      return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'This invitation is no longer active.' };
    }
    if (now >= invite.expiresAt) {
      invite.status = 'expired';
      slot.invite = null;
      return { ok: false, code: ERROR_CODES.INVITE_EXPIRED, message: 'This invitation has expired.' };
    }
    if (invite.toParticipantId !== params.responderId) {
      return { ok: false, code: ERROR_CODES.GAME_INVALID_ACTION, message: 'Only the invited participant can respond.' };
    }

    if (!params.accept) {
      invite.status = 'declined';
      const view = this.toInviteView(invite);
      slot.invite = null;
      return { ok: true, accepted: false, invite: view };
    }

    const adapter = this.adapters.get(invite.gameId);
    if (!adapter) {
      return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'Game unavailable.' };
    }

    invite.status = 'accepted';
    const inviteView = this.toInviteView(invite);
    slot.invite = null;

    const initial = adapter.createInitialState(params.players, 0, now);
    const session: InternalGameSession = {
      gameSessionId: invite.gameSessionId,
      roomId: params.roomId,
      gameId: invite.gameId,
      status: 'active',
      version: 1,
      players: [
        { ...params.players[0], score: 0 },
        { ...params.players[1], score: 0 },
      ],
      starterSeat: 0,
      currentTurnParticipantId: initial.currentTurnParticipantId,
      winnerParticipantId: null,
      isDraw: false,
      state: initial.state,
      processedEventIds: [],
      startedAt: now,
      updatedAt: now,
      completionReported: false,
    };
    slot.session = session;
    this.startTickIfNeeded(slot, adapter);

    return { ok: true, accepted: true, invite: inviteView, session };
  }

  cancelInvite(roomId: string, gameSessionId: string, requesterId: string): boolean {
    const slot = this.slots.get(roomId);
    if (!slot?.invite || slot.invite.gameSessionId !== gameSessionId) return false;
    if (slot.invite.fromParticipantId !== requesterId) return false;
    slot.invite.status = 'cancelled';
    slot.invite = null;
    return true;
  }

  applyAction(params: {
    roomId: string;
    gameSessionId: string;
    participantId: string;
    eventId: string;
    expectedVersion: number;
    action: Record<string, unknown>;
    now?: number;
  }):
    | { ok: true; session: InternalGameSession; duplicate: boolean }
    | { ok: false; code: ErrorCode; message: string; snapshot?: GameSnapshotView | null } {
    const slot = this.slots.get(params.roomId);
    const s = slot?.session;
    if (!slot || !s || s.gameSessionId !== params.gameSessionId) {
      return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'No matching game session found.' };
    }

    const player = s.players.find((p) => p.participantId === params.participantId);
    if (!player) {
      return { ok: false, code: ERROR_CODES.NOT_IN_ROOM, message: 'You are not a player in this game.' };
    }

    // Duplicate event protection (idempotency buffer)
    if (s.processedEventIds.includes(params.eventId)) {
      return { ok: true, session: s, duplicate: true };
    }

    if (params.expectedVersion !== s.version) {
      return {
        ok: false,
        code: ERROR_CODES.GAME_STALE_VERSION,
        message: 'Game state updated — syncing latest board.',
        snapshot: this.buildSnapshotView(s, params.participantId),
      };
    }

    const adapter = this.adapters.get(s.gameId);
    if (!adapter) {
      return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'Game adapter missing.' };
    }

    const res = adapter.applyAction(s.state, params.action, {
      playerId: player.participantId,
      seat: player.seat,
      players: s.players,
      now: params.now ?? Date.now(),
    });

    if (!res.ok) {
      return { ok: false, code: res.code, message: res.message };
    }

    s.processedEventIds.push(params.eventId);
    if (s.processedEventIds.length > GAME_LIMITS.DEDUPE_BUFFER_SIZE) {
      s.processedEventIds.shift();
    }
    this.commitStep(s, res);
    if (s.status !== 'active') this.clearTick(slot);

    return { ok: true, session: s, duplicate: false };
  }

  rematch(params: {
    roomId: string;
    gameSessionId: string;
    participantId: string;
    eventId: string;
    now?: number;
  }): { ok: true; session: InternalGameSession } | { ok: false; code: ErrorCode; message: string } {
    const slot = this.slots.get(params.roomId);
    const s = slot?.session;
    if (!slot || !s || s.gameSessionId !== params.gameSessionId) {
      return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'Game session not found.' };
    }
    if (!s.players.some((p) => p.participantId === params.participantId)) {
      return { ok: false, code: ERROR_CODES.NOT_IN_ROOM, message: 'Not a player in this game.' };
    }
    if (s.processedEventIds.includes(params.eventId)) {
      return { ok: true, session: s };
    }
    const adapter = this.adapters.get(s.gameId);
    if (!adapter) return { ok: false, code: ERROR_CODES.GAME_NOT_FOUND, message: 'Game unavailable.' };

    const nextStarter: 0 | 1 = s.starterSeat === 0 ? 1 : 0;
    s.starterSeat = nextStarter;
    const init = adapter.createInitialState(s.players, nextStarter, params.now ?? Date.now());
    s.state = init.state;
    s.currentTurnParticipantId = init.currentTurnParticipantId;
    s.winnerParticipantId = null;
    s.isDraw = false;
    s.status = 'active';
    s.version += 1;
    s.startedAt = params.now ?? Date.now();
    s.updatedAt = s.startedAt;
    s.completionReported = false;
    s.processedEventIds.push(params.eventId);
    this.startTickIfNeeded(slot, adapter);
    return { ok: true, session: s };
  }

  exitGame(roomId: string): { gameSessionId: string | null } {
    const slot = this.slots.get(roomId);
    if (!slot) return { gameSessionId: null };
    this.clearTick(slot);
    const id = slot.session?.gameSessionId ?? null;
    slot.session = null;
    slot.invite = null;
    return { gameSessionId: id };
  }

  markPlayerConnected(roomId: string, participantId: string, connected: boolean): void {
    const slot = this.slots.get(roomId);
    const s = slot?.session;
    if (!slot || !s) return;
    const p = s.players.find((pl) => pl.participantId === participantId);
    if (!p) return;
    p.connected = connected;
    if (!connected && s.status === 'active') {
      s.status = 'paused';
      this.clearTick(slot);
    } else if (connected && s.status === 'paused' && s.players.every((pl) => pl.connected)) {
      s.status = 'active';
      const adapter = this.adapters.get(s.gameId);
      if (adapter) this.startTickIfNeeded(slot, adapter);
    }
    s.version += 1;
    s.updatedAt = Date.now();
  }

  getSnapshotFor(roomId: string, participantId: string): GameSnapshotView | null {
    const s = this.slots.get(roomId)?.session;
    if (!s) return null;
    return this.buildSnapshotView(s, participantId);
  }

  getPendingInviteView(roomId: string, now = Date.now()): GameInviteView | null {
    const slot = this.slots.get(roomId);
    if (!slot?.invite || slot.invite.status !== 'pending') return null;
    if (now >= slot.invite.expiresAt) {
      slot.invite.status = 'expired';
      slot.invite = null;
      return null;
    }
    return this.toInviteView(slot.invite);
  }

  buildSnapshotView(s: InternalGameSession, participantId: string): GameSnapshotView | null {
    const adapter = this.adapters.get(s.gameId);
    const player = s.players.find((p) => p.participantId === participantId);
    if (!adapter || !player) return null;
    return {
      gameSessionId: s.gameSessionId,
      gameId: s.gameId,
      status: s.status,
      version: s.version,
      players: [{ ...s.players[0] }, { ...s.players[1] }],
      currentTurnParticipantId: s.currentTurnParticipantId,
      winnerParticipantId: s.winnerParticipantId,
      isDraw: s.isDraw,
      view: adapter.getView(s.state, player.participantId, player.seat, s.players),
      updatedAt: new Date(s.updatedAt).toISOString(),
    };
  }

  private toInviteView(inv: InternalInvite): GameInviteView {
    return {
      gameSessionId: inv.gameSessionId,
      gameId: inv.gameId,
      gameName: inv.gameName,
      fromParticipantId: inv.fromParticipantId,
      fromDisplayName: inv.fromDisplayName,
      toParticipantId: inv.toParticipantId,
      expiresAt: new Date(inv.expiresAt).toISOString(),
      status: inv.status,
    };
  }
}
