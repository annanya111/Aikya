import crypto from 'node:crypto';
import { Chess } from 'chess.js';
import { drawStrokeSchema, GAME_LIMITS, type DrawStroke } from '@aikya/shared';
import type { GameAdapter } from '../engine/types.js';
import { DRAW_WORDS } from '../content/promptDecks.js';

// ============================================================================
// 1. Chess (powered by MIT open-source chess.js — full legal rules server-side)
// ============================================================================
interface ChessState {
  fen: string;
  history: string[];
  lastMove: { from: string; to: string } | null;
  statusNote: string;
  resignedBySeat: 0 | 1 | null;
}

export const chessAdapter: GameAdapter<ChessState, Record<string, unknown>> = {
  id: 'chess',
  name: 'Chess',
  createInitialState(players, starterSeat) {
    const chess = new Chess();
    return {
      state: {
        fen: chess.fen(),
        history: [],
        lastMove: null,
        statusNote: 'White to move.',
        resignedBySeat: null,
      },
      // White = starterSeat (seat 0 initially)
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? 'move');
    if (type === 'resign') {
      const winnerSeat: 0 | 1 = ctx.seat === 0 ? 1 : 0;
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      scores[winnerSeat] += 1;
      return {
        ok: true,
        state: { ...state, resignedBySeat: ctx.seat, statusNote: `${ctx.players[ctx.seat].displayName} resigned.` },
        status: 'completed',
        winnerParticipantId: ctx.players[winnerSeat].participantId,
        currentTurnParticipantId: null,
        scores,
      };
    }

    const chess = new Chess(state.fen);
    const turnSeat: 0 | 1 = chess.turn() === 'w' ? 0 : 1;
    if (ctx.seat !== turnSeat) {
      return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Wait for your turn.' };
    }

    const from = typeof action['from'] === 'string' ? action['from'] : '';
    const to = typeof action['to'] === 'string' ? action['to'] : '';
    const promotion = typeof action['promotion'] === 'string' ? action['promotion'] : undefined;

    let moved;
    try {
      moved = chess.move({ from, to, promotion: promotion as 'q' | 'r' | 'b' | 'n' | undefined });
    } catch {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Illegal chess move.' };
    }
    if (!moved) {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Illegal chess move.' };
    }

    const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
    if (chess.isCheckmate()) {
      scores[ctx.seat] += 1;
      return {
        ok: true,
        state: {
          fen: chess.fen(),
          history: [...state.history, moved.san],
          lastMove: { from: moved.from, to: moved.to },
          statusNote: `Checkmate! ${ctx.players[ctx.seat].displayName} wins.`,
          resignedBySeat: null,
        },
        status: 'completed',
        winnerParticipantId: ctx.playerId,
        currentTurnParticipantId: null,
        scores,
      };
    }

    if (chess.isDraw()) {
      const drawReason = chess.isStalemate()
        ? 'Stalemate — draw.'
        : chess.isThreefoldRepetition()
          ? 'Threefold repetition — draw.'
          : chess.isInsufficientMaterial()
            ? 'Insufficient material — draw.'
            : 'Draw.';
      return {
        ok: true,
        state: {
          fen: chess.fen(),
          history: [...state.history, moved.san],
          lastMove: { from: moved.from, to: moved.to },
          statusNote: drawReason,
          resignedBySeat: null,
        },
        status: 'completed',
        isDraw: true,
        currentTurnParticipantId: null,
      };
    }

    const nextSeat: 0 | 1 = chess.turn() === 'w' ? 0 : 1;
    const note = chess.isCheck()
      ? `${chess.turn() === 'w' ? 'White' : 'Black'} is in check.`
      : `${chess.turn() === 'w' ? 'White' : 'Black'} to move.`;

    return {
      ok: true,
      state: {
        fen: chess.fen(),
        history: [...state.history, moved.san],
        lastMove: { from: moved.from, to: moved.to },
        statusNote: note,
        resignedBySeat: null,
      },
      currentTurnParticipantId: ctx.players[nextSeat].participantId,
    };
  },
  getView(state) {
    const chess = new Chess(state.fen);
    return {
      fen: state.fen,
      turnColor: chess.turn(),
      inCheck: chess.isCheck(),
      lastMove: state.lastMove,
      history: state.history.slice(-16),
      statusNote: state.statusNote,
    };
  },
};

// ============================================================================
// 2. Draw and Guess (compact validated strokes + hidden secret word)
// ============================================================================
interface DrawGuessState {
  drawerSeat: 0 | 1;
  word: string;
  strokes: DrawStroke[];
  guesses: Array<{ seat: 0 | 1; text: string; correct: boolean }>;
  roundSolved: boolean;
  round: number;
}

export const drawGuessAdapter: GameAdapter<DrawGuessState, Record<string, unknown>> = {
  id: 'draw-guess',
  name: 'Draw and Guess',
  createInitialState(players, starterSeat) {
    const word = DRAW_WORDS[crypto.randomInt(0, DRAW_WORDS.length)]!;
    return {
      state: { drawerSeat: starterSeat, word, strokes: [], guesses: [], roundSolved: false, round: 1 },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'stroke') {
      if (ctx.seat !== state.drawerSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Only the drawer can draw.' };
      if (state.strokes.length >= GAME_LIMITS.MAX_STROKES) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Canvas stroke limit reached — clear to continue.' };
      }
      const parsed = drawStrokeSchema.safeParse(action['stroke']);
      if (!parsed.success) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid stroke payload.' };
      return { ok: true, state: { ...state, strokes: [...state.strokes, parsed.data] } };
    }

    if (type === 'clear') {
      if (ctx.seat !== state.drawerSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Only the drawer can clear.' };
      return { ok: true, state: { ...state, strokes: [] } };
    }

    if (type === 'guess') {
      if (ctx.seat === state.drawerSeat || state.roundSolved) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Cannot submit a guess right now.' };
      }
      const text = typeof action['text'] === 'string' ? action['text'].trim().slice(0, 60) : '';
      if (!text) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Type a guess first.' };
      const correct = text.toLowerCase() === state.word.toLowerCase();
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      if (correct) {
        scores[ctx.seat] += 1;
        scores[state.drawerSeat] += 1;
      }
      return {
        ok: true,
        state: {
          ...state,
          guesses: [...state.guesses.slice(-14), { seat: ctx.seat, text, correct }],
          roundSolved: correct,
        },
        scores,
      };
    }

    if (type === 'next-round') {
      const nextDrawer: 0 | 1 = state.drawerSeat === 0 ? 1 : 0;
      const word = DRAW_WORDS[crypto.randomInt(0, DRAW_WORDS.length)]!;
      return {
        ok: true,
        state: { drawerSeat: nextDrawer, word, strokes: [], guesses: [], roundSolved: false, round: state.round + 1 },
        currentTurnParticipantId: ctx.players[nextDrawer].participantId,
      };
    }

    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown drawing action.' };
  },
  getView(state, _pid, seat) {
    const isDrawer = seat === state.drawerSeat;
    return {
      drawerSeat: state.drawerSeat,
      isDrawer,
      // STRICTLY hide secret word from guesser until solved!
      word: isDrawer || state.roundSolved ? state.word : null,
      wordLength: state.word.length,
      strokes: state.strokes,
      guesses: state.guesses,
      roundSolved: state.roundSolved,
      round: state.round,
    };
  },
};
