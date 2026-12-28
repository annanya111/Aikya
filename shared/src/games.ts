export type PlayableGameId =
  // Phase 4A — Social & Conversation
  | 'truth-or-dare'
  | 'would-you-rather'
  | 'never-have-i-ever'
  | 'two-truths-lie'
  | 'deep-talk'
  | 'how-well-know-me'
  | 'emoji-challenge'
  // Phase 4B — Basic Competitive
  | 'tic-tac-toe'
  | 'rps'
  | 'connect-four'
  | 'memory-match'
  // Phase 4C — Flagship
  | 'ludo'
  | 'chess'
  | 'draw-guess'
  // Phase 4D — Arcade
  | 'pong'
  | 'snake-battle'
  | 'traffic-dodge'
  | 'mini-golf'
  | 'air-hockey'
  | 'mini-racing'
  // Phase 4E — Aikya Together
  | 'pomodoro'
  | 'study-together'
  | 'virtual-coffee'
  | 'whiteboard'
  | 'shared-notes'
  | 'bucket-list'
  | 'virtual-date'
  | 'quizzes';

export type GameSessionStatus =
  | 'idle'
  | 'invite-pending'
  | 'active'
  | 'paused'
  | 'reconnecting'
  | 'completed'
  | 'cancelled'
  | 'abandoned';

export interface GameInviteView {
  gameSessionId: string;
  gameId: PlayableGameId;
  gameName: string;
  fromParticipantId: string;
  fromDisplayName: string;
  toParticipantId: string;
  expiresAt: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
}

export interface GamePlayerInfo {
  participantId: string;
  displayName: string;
  seat: 0 | 1;
  score: number;
  connected: boolean;
}

export interface GameSnapshotView<TView = unknown> {
  gameSessionId: string;
  gameId: PlayableGameId;
  status: GameSessionStatus;
  version: number;
  players: [GamePlayerInfo, GamePlayerInfo];
  currentTurnParticipantId: string | null;
  winnerParticipantId: string | null;
  isDraw: boolean;
  view: TView;
  updatedAt: string;
}

export interface DrawStrokePoint {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface DrawStroke {
  id: string;
  color: string;
  size: number;
  eraser: boolean;
  points: DrawStrokePoint[];
}

export const GAME_LIMITS = {
  INVITE_TTL_MS: 45_000,
  DEDUPE_BUFFER_SIZE: 120,
  MAX_STROKES: 250,
  MAX_POINTS_PER_STROKE: 160,
  MAX_NOTE_LENGTH: 4_000,
  MAX_BUCKET_ITEMS: 40,
  MAX_TEXT_INPUT_LENGTH: 280,
} as const;
