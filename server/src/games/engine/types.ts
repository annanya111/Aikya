import type { GamePlayerInfo, GameSessionStatus, PlayableGameId } from '@aikya/shared';

export interface GameActionContext {
  playerId: string;
  seat: 0 | 1;
  players: [GamePlayerInfo, GamePlayerInfo];
  now: number;
}

export interface GameStepResult<TState> {
  ok: true;
  state: TState;
  currentTurnParticipantId?: string | null;
  winnerParticipantId?: string | null;
  isDraw?: boolean;
  status?: GameSessionStatus;
  scores?: [number, number];
}

export interface GameStepFailure {
  ok: false;
  code: 'GAME_INVALID_ACTION' | 'GAME_NOT_YOUR_TURN';
  message: string;
}

export interface GameAdapter<TState = unknown, TView = unknown> {
  readonly id: PlayableGameId;
  readonly name: string;
  readonly tickIntervalMs?: number;
  createInitialState(players: [GamePlayerInfo, GamePlayerInfo], starterSeat: 0 | 1, now: number): {
    state: TState;
    currentTurnParticipantId: string | null;
  };
  applyAction(state: TState, action: Record<string, unknown>, ctx: GameActionContext): GameStepResult<TState> | GameStepFailure;
  /** Optional server-authoritative fixed-step tick for realtime arcade games (Pong, Snake, Traffic Dodge, Air Hockey, Mini Racing). */
  tick?(state: TState, players: [GamePlayerInfo, GamePlayerInfo], dtMs: number, now: number): GameStepResult<TState> | null;
  /** Private projection per participant — MUST strip hidden secrets (RPS picks, memory cards, draw word, private quiz answers). */
  getView(state: TState, playerId: string, seat: 0 | 1, players: [GamePlayerInfo, GamePlayerInfo]): TView;
}
