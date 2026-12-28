import crypto from 'node:crypto';
import type { GameAdapter } from '../engine/types.js';

/**
 * Flagship 2-Player Ludo Rule Engine (Server-Authoritative).
 *
 * Documented Rule Variant:
 * - Standard 52-square outer ring; Seat 0 starts at ring index 0, Seat 1 at ring index 26.
 * - Each player has 4 tokens: progress -1 = yard, 0..50 = ring steps, 51..55 = home stretch, 56 = FINISHED home.
 * - Rolling a 6 enters a yard token onto progress 0 (or moves an active token) and grants an EXTRA turn.
 * - Consecutive 3 sixes rule: rolling a 3rd consecutive 6 forfeits the turn cleanly without moving.
 * - Safe squares (absolute ring indices): [0, 8, 13, 21, 26, 34, 39, 47].
 * - Capture: landing on an opponent token on a non-safe ring square sends it to yard (-1) & grants an EXTRA turn.
 * - Exact roll required to reach home finish (56). Reaching 56 grants an EXTRA turn.
 * - All dice rolls generated strictly server-side using crypto.randomInt(1, 7).
 */
export const LUDO_SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
export const LUDO_START_OFFSET: [number, number] = [0, 26];
export const LUDO_FINISH = 56;

export interface LudoState {
  tokens: [[number, number, number, number], [number, number, number, number]];
  turnSeat: 0 | 1;
  dice: number | null;
  mustMove: boolean;
  consecutiveSixes: number;
  lastEvent: string;
}

export function ludoAbsoluteRingIndex(seat: 0 | 1, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (LUDO_START_OFFSET[seat] + progress) % 52;
}

export function getLegalLudoTokens(tokens: number[], dice: number): number[] {
  const legal: number[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const p = tokens[i]!;
    if (p === LUDO_FINISH) continue;
    if (p === -1) {
      if (dice === 6) legal.push(i);
    } else if (p + dice <= LUDO_FINISH) {
      legal.push(i);
    }
  }
  return legal;
}

export const ludoAdapter: GameAdapter<LudoState, Record<string, unknown>> = {
  id: 'ludo',
  name: 'Ludo',
  createInitialState(players, starterSeat) {
    return {
      state: {
        tokens: [
          [-1, -1, -1, -1],
          [-1, -1, -1, -1],
        ],
        turnSeat: starterSeat,
        dice: null,
        mustMove: false,
        consecutiveSixes: 0,
        lastEvent: 'Roll the dice to begin!',
      },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    if (ctx.seat !== state.turnSeat) {
      return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Wait for your turn.' };
    }
    const type = String(action['type'] ?? '');
    const otherSeat: 0 | 1 = ctx.seat === 0 ? 1 : 0;

    if (type === 'roll') {
      if (state.mustMove) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Move a highlighted token first.' };
      }
      const roll = crypto.randomInt(1, 7);
      const nextSixes = roll === 6 ? state.consecutiveSixes + 1 : 0;

      // Three consecutive sixes forfeit the turn
      if (nextSixes >= 3) {
        return {
          ok: true,
          state: {
            ...state,
            dice: roll,
            mustMove: false,
            consecutiveSixes: 0,
            turnSeat: otherSeat,
            lastEvent: `${ctx.players[ctx.seat].displayName} rolled a third 6 — turn passes!`,
          },
          currentTurnParticipantId: ctx.players[otherSeat].participantId,
        };
      }

      const legal = getLegalLudoTokens(state.tokens[ctx.seat], roll);
      if (legal.length === 0) {
        const extra = roll === 6;
        return {
          ok: true,
          state: {
            ...state,
            dice: roll,
            mustMove: false,
            consecutiveSixes: extra ? nextSixes : 0,
            turnSeat: extra ? ctx.seat : otherSeat,
            lastEvent: `${ctx.players[ctx.seat].displayName} rolled ${roll} — no legal moves.`,
          },
          currentTurnParticipantId: ctx.players[extra ? ctx.seat : otherSeat].participantId,
        };
      }

      return {
        ok: true,
        state: {
          ...state,
          dice: roll,
          mustMove: true,
          consecutiveSixes: nextSixes,
          lastEvent: `${ctx.players[ctx.seat].displayName} rolled ${roll}. Choose a token.`,
        },
      };
    }

    if (type === 'move') {
      if (!state.mustMove || state.dice === null) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Roll the dice first.' };
      }
      const tokenIndex = action['tokenIndex'];
      if (typeof tokenIndex !== 'number' || !Number.isInteger(tokenIndex) || tokenIndex < 0 || tokenIndex > 3) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid token.' };
      }
      const legal = getLegalLudoTokens(state.tokens[ctx.seat], state.dice);
      if (!legal.includes(tokenIndex)) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'That token cannot move with this roll.' };
      }

      const myTokens = [...state.tokens[ctx.seat]] as [number, number, number, number];
      const oppTokens = [...state.tokens[otherSeat]] as [number, number, number, number];
      const prevPos = myTokens[tokenIndex]!;
      const nextPos = prevPos === -1 ? 0 : prevPos + state.dice;
      myTokens[tokenIndex] = nextPos;

      let captured = false;
      const absIdx = ludoAbsoluteRingIndex(ctx.seat, nextPos);
      if (absIdx !== null && !LUDO_SAFE_SQUARES.has(absIdx)) {
        for (let j = 0; j < oppTokens.length; j++) {
          const oppAbs = ludoAbsoluteRingIndex(otherSeat, oppTokens[j]!);
          if (oppAbs === absIdx) {
            oppTokens[j] = -1;
            captured = true;
          }
        }
      }

      const reachedHome = nextPos === LUDO_FINISH;
      const nextTokens: [[number, number, number, number], [number, number, number, number]] =
        ctx.seat === 0 ? [myTokens, oppTokens] : [oppTokens, myTokens];

      const finishedCount0 = nextTokens[0].filter((t) => t === LUDO_FINISH).length;
      const finishedCount1 = nextTokens[1].filter((t) => t === LUDO_FINISH).length;
      const scores: [number, number] = [finishedCount0, finishedCount1];

      if (myTokens.every((t) => t === LUDO_FINISH)) {
        return {
          ok: true,
          state: {
            tokens: nextTokens,
            turnSeat: ctx.seat,
            dice: state.dice,
            mustMove: false,
            consecutiveSixes: 0,
            lastEvent: `${ctx.players[ctx.seat].displayName} brought all four tokens home!`,
          },
          status: 'completed',
          winnerParticipantId: ctx.playerId,
          currentTurnParticipantId: null,
          scores,
        };
      }

      const extraTurn = state.dice === 6 || captured || reachedHome;
      const nextTurnSeat: 0 | 1 = extraTurn ? ctx.seat : otherSeat;
      const note = captured
        ? 'Captured an opponent token — extra turn!'
        : reachedHome
          ? 'Token reached home — extra turn!'
          : state.dice === 6
            ? 'Rolled a 6 — extra turn!'
            : `Moved token ${tokenIndex + 1}.`;

      return {
        ok: true,
        state: {
          tokens: nextTokens,
          turnSeat: nextTurnSeat,
          dice: state.dice,
          mustMove: false,
          consecutiveSixes: state.dice === 6 ? state.consecutiveSixes : 0,
          lastEvent: note,
        },
        currentTurnParticipantId: ctx.players[nextTurnSeat].participantId,
        scores,
      };
    }

    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown Ludo action.' };
  },
  getView(state, _pid, seat) {
    const legalTokens =
      state.mustMove && state.dice !== null && state.turnSeat === seat
        ? getLegalLudoTokens(state.tokens[seat], state.dice)
        : [];
    return {
      tokens: state.tokens,
      turnSeat: state.turnSeat,
      dice: state.dice,
      mustMove: state.mustMove,
      legalTokens,
      lastEvent: state.lastEvent,
    };
  },
};
