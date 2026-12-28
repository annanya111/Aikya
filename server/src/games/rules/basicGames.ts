import crypto from 'node:crypto';
import type { GameAdapter } from '../engine/types.js';

// ============================================================================
// 1. Tic-Tac-Toe
// ============================================================================
interface TttState {
  board: Array<0 | 1 | null>;
  turnSeat: 0 | 1;
}
const TTT_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

export const ticTacToeAdapter: GameAdapter<TttState, { board: Array<0 | 1 | null>; turnSeat: 0 | 1 }> = {
  id: 'tic-tac-toe',
  name: 'Tic-Tac-Toe',
  createInitialState(players, starterSeat) {
    return {
      state: { board: Array(9).fill(null) as Array<0 | 1 | null>, turnSeat: starterSeat },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    if (ctx.seat !== state.turnSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Not your turn.' };
    const cell = action['cell'];
    if (typeof cell !== 'number' || !Number.isInteger(cell) || cell < 0 || cell > 8) {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid cell.' };
    }
    if (state.board[cell] !== null) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Square already taken.' };
    const board = [...state.board];
    board[cell] = ctx.seat;

    const won = TTT_LINES.some(([a, b, c]) => board[a] !== null && board[a] === board[b] && board[a] === board[c]);
    if (won) {
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      scores[ctx.seat] += 1;
      return {
        ok: true,
        state: { board, turnSeat: state.turnSeat },
        status: 'completed',
        winnerParticipantId: ctx.playerId,
        currentTurnParticipantId: null,
        scores,
      };
    }
    if (board.every((c) => c !== null)) {
      return { ok: true, state: { board, turnSeat: state.turnSeat }, status: 'completed', isDraw: true, currentTurnParticipantId: null };
    }
    const nextSeat: 0 | 1 = state.turnSeat === 0 ? 1 : 0;
    return { ok: true, state: { board, turnSeat: nextSeat }, currentTurnParticipantId: ctx.players[nextSeat].participantId };
  },
  getView(state) {
    return { board: state.board, turnSeat: state.turnSeat };
  },
};

// ============================================================================
// 2. Rock Paper Scissors (private commit -> simultaneous reveal, Bo3 / Bo5)
// ============================================================================
type RpsChoice = 'rock' | 'paper' | 'scissors';
interface RpsState {
  targetWins: 2 | 3;
  round: number;
  picks: [RpsChoice | null, RpsChoice | null];
  lastReveal: { p0: RpsChoice; p1: RpsChoice; winnerSeat: 0 | 1 | null } | null;
}

function rpsWinner(a: RpsChoice, b: RpsChoice): 0 | 1 | null {
  if (a === b) return null;
  if ((a === 'rock' && b === 'scissors') || (a === 'paper' && b === 'rock') || (a === 'scissors' && b === 'paper')) return 0;
  return 1;
}

export const rpsAdapter: GameAdapter<RpsState, Record<string, unknown>> = {
  id: 'rps',
  name: 'Rock Paper Scissors',
  createInitialState() {
    return {
      state: { targetWins: 2, round: 1, picks: [null, null], lastReveal: null },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? 'pick');
    if (type === 'set-format') {
      const tw = action['targetWins'] === 3 ? 3 : 2;
      return { ok: true, state: { ...state, targetWins: tw } };
    }
    if (type === 'pick') {
      const choice = action['choice'];
      if (choice !== 'rock' && choice !== 'paper' && choice !== 'scissors') {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Choose rock, paper, or scissors.' };
      }
      if (state.picks[ctx.seat] !== null) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Already locked in.' };
      const picks: [RpsChoice | null, RpsChoice | null] = [...state.picks] as [RpsChoice | null, RpsChoice | null];
      picks[ctx.seat] = choice;

      if (picks[0] !== null && picks[1] !== null) {
        const w = rpsWinner(picks[0], picks[1]);
        const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
        if (w !== null) scores[w] += 1;
        const matchOver = scores[0] >= state.targetWins || scores[1] >= state.targetWins;
        const matchWinner = matchOver ? (scores[0] >= state.targetWins ? ctx.players[0].participantId : ctx.players[1].participantId) : null;
        return {
          ok: true,
          state: {
            ...state,
            round: state.round + 1,
            picks: [null, null],
            lastReveal: { p0: picks[0], p1: picks[1], winnerSeat: w },
          },
          scores,
          status: matchOver ? 'completed' : 'active',
          winnerParticipantId: matchWinner,
        };
      }
      return { ok: true, state: { ...state, picks } };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state, _pid, seat) {
    const other = seat === 0 ? 1 : 0;
    return {
      targetWins: state.targetWins,
      round: state.round,
      myPick: state.picks[seat],
      peerLockedIn: state.picks[other] !== null, // NEVER expose opponent's unrevealed choice!
      lastReveal: state.lastReveal,
    };
  },
};

// ============================================================================
// 3. Connect Four (7 columns x 6 rows)
// ============================================================================
const C4_ROWS = 6;
const C4_COLS = 7;
interface C4State {
  board: Array<0 | 1 | null>; // row-major: row * 7 + col
  turnSeat: 0 | 1;
}

function checkC4Win(board: Array<0 | 1 | null>, seat: 0 | 1): boolean {
  const at = (r: number, c: number) => (r >= 0 && r < C4_ROWS && c >= 0 && c < C4_COLS ? board[r * C4_COLS + c] : null);
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;
  for (let r = 0; r < C4_ROWS; r++) {
    for (let c = 0; c < C4_COLS; c++) {
      if (at(r, c) !== seat) continue;
      for (const [dr, dc] of dirs) {
        if (at(r + dr, c + dc) === seat && at(r + 2 * dr, c + 2 * dc) === seat && at(r + 3 * dr, c + 3 * dc) === seat) {
          return true;
        }
      }
    }
  }
  return false;
}

export const connectFourAdapter: GameAdapter<C4State, { board: Array<0 | 1 | null>; turnSeat: 0 | 1 }> = {
  id: 'connect-four',
  name: 'Connect Four',
  createInitialState(players, starterSeat) {
    return {
      state: { board: Array(C4_ROWS * C4_COLS).fill(null) as Array<0 | 1 | null>, turnSeat: starterSeat },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    if (ctx.seat !== state.turnSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Not your turn.' };
    const col = action['col'];
    if (typeof col !== 'number' || !Number.isInteger(col) || col < 0 || col >= C4_COLS) {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid column.' };
    }
    let landRow = -1;
    for (let r = C4_ROWS - 1; r >= 0; r--) {
      if (state.board[r * C4_COLS + col] === null) {
        landRow = r;
        break;
      }
    }
    if (landRow < 0) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'That column is full.' };
    const board = [...state.board];
    board[landRow * C4_COLS + col] = ctx.seat;

    if (checkC4Win(board, ctx.seat)) {
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      scores[ctx.seat] += 1;
      return {
        ok: true,
        state: { board, turnSeat: state.turnSeat },
        status: 'completed',
        winnerParticipantId: ctx.playerId,
        currentTurnParticipantId: null,
        scores,
      };
    }
    if (board.every((c) => c !== null)) {
      return { ok: true, state: { board, turnSeat: state.turnSeat }, status: 'completed', isDraw: true, currentTurnParticipantId: null };
    }
    const nextSeat: 0 | 1 = state.turnSeat === 0 ? 1 : 0;
    return { ok: true, state: { board, turnSeat: nextSeat }, currentTurnParticipantId: ctx.players[nextSeat].participantId };
  },
  getView(state) {
    return { board: state.board, turnSeat: state.turnSeat };
  },
};

// ============================================================================
// 4. Memory Match (server-shuffled 16 cards; unrevealed values hidden!)
// ============================================================================
const MEMORY_SYMBOLS = ['🌿', '🌙', '☕', '🕊️', '🍃', '✨', '🪷', '🌊'];
interface MemoryState {
  symbols: string[];
  matched: boolean[];
  flipped: number[]; // 0, 1, or 2 currently visible card indices
  turnSeat: 0 | 1;
  pendingMismatch: boolean;
}

export const memoryMatchAdapter: GameAdapter<MemoryState, Record<string, unknown>> = {
  id: 'memory-match',
  name: 'Memory Match',
  createInitialState(players, starterSeat) {
    const deck = [...MEMORY_SYMBOLS, ...MEMORY_SYMBOLS];
    // Fisher-Yates shuffle with CSPRNG
    for (let i = deck.length - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      [deck[i], deck[j]] = [deck[j]!, deck[i]!];
    }
    return {
      state: {
        symbols: deck,
        matched: Array(deck.length).fill(false) as boolean[],
        flipped: [],
        turnSeat: starterSeat,
        pendingMismatch: false,
      },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    if (ctx.seat !== state.turnSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Not your turn.' };
    if (action['type'] === 'resolve-mismatch' && state.pendingMismatch) {
      const nextSeat: 0 | 1 = state.turnSeat === 0 ? 1 : 0;
      return {
        ok: true,
        state: { ...state, flipped: [], pendingMismatch: false, turnSeat: nextSeat },
        currentTurnParticipantId: ctx.players[nextSeat].participantId,
      };
    }
    if (state.pendingMismatch) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Tap Continue to flip mismatched cards back.' };
    const index = action['index'];
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index >= state.symbols.length) {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid card.' };
    }
    if (state.matched[index] || state.flipped.includes(index)) {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Card already revealed.' };
    }
    const flipped = [...state.flipped, index];
    if (flipped.length === 1) {
      return { ok: true, state: { ...state, flipped } };
    }

    const [a, b] = [flipped[0]!, flipped[1]!];
    if (state.symbols[a] === state.symbols[b]) {
      const matched = [...state.matched];
      matched[a] = true;
      matched[b] = true;
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      scores[ctx.seat] += 1;
      const done = matched.every(Boolean);
      const winner = done
        ? scores[0] === scores[1]
          ? null
          : scores[0] > scores[1]
            ? ctx.players[0].participantId
            : ctx.players[1].participantId
        : null;
      return {
        ok: true,
        state: { ...state, matched, flipped: [], pendingMismatch: false },
        scores,
        status: done ? 'completed' : 'active',
        winnerParticipantId: winner,
        isDraw: done && scores[0] === scores[1],
        currentTurnParticipantId: done ? null : ctx.playerId,
      };
    }

    return { ok: true, state: { ...state, flipped, pendingMismatch: true } };
  },
  getView(state) {
    // STRICTLY strip unrevealed card identities from client snapshot!
    const visibleCards = state.symbols.map((sym, idx) =>
      state.matched[idx] || state.flipped.includes(idx) ? sym : null,
    );
    return {
      cards: visibleCards,
      matched: state.matched,
      turnSeat: state.turnSeat,
      pendingMismatch: state.pendingMismatch,
    };
  },
};
