import crypto from 'node:crypto';
import type { GameAdapter } from '../engine/types.js';
import {
  EMOJI_PUZZLES,
  HWK_QUESTIONS,
  NHIE_PROMPTS,
  TOD_PROMPTS,
  WYR_PROMPTS,
  type PromptCard,
  type TodDeckId,
} from '../content/promptDecks.js';

function pickUnused<T>(items: T[], used: Set<string>, idFn: (x: T) => string): { item: T; resetUsed: boolean } {
  const remaining = items.filter((item) => !used.has(idFn(item)));
  const pool = remaining.length > 0 ? remaining : items;
  const chosen = pool[crypto.randomInt(0, pool.length)]!;
  return { item: chosen, resetUsed: remaining.length === 0 };
}

function cleanText(raw: unknown, maxLen = 220): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

// ============================================================================
// 1. Truth or Dare (8 decks, no-repeat cycle, dual mutual adult opt-in!)
// ============================================================================
interface TodState {
  deck: TodDeckId;
  usedIds: string[];
  currentCard: PromptCard | null;
  turnSeat: 0 | 1;
  round: number;
  adultConsent: [boolean, boolean]; // Independent self-declared adult opt-in
}

export function createTruthOrDareAdapter(adultDeckEnabled = false): GameAdapter<TodState, Record<string, unknown>> {
  return {
    id: 'truth-or-dare',
    name: 'Truth or Dare',
    createInitialState(players, starterSeat) {
      return {
        state: {
          deck: 'friends',
          usedIds: [],
          currentCard: null,
          turnSeat: starterSeat,
          round: 1,
          adultConsent: [false, false],
        },
        currentTurnParticipantId: players[starterSeat].participantId,
      };
    },
    applyAction(state, action, ctx) {
      const type = String(action['type'] ?? '');
      if (type === 'set-adult-consent') {
        if (!adultDeckEnabled) {
          return {
            ok: false,
            code: 'GAME_INVALID_ACTION',
            message: 'Age-restricted decks are disabled for public safety until verified age assurance is configured.',
          };
        }
        const optIn = Boolean(action['optIn']);
        const nextConsent: [boolean, boolean] = [...state.adultConsent] as [boolean, boolean];
        nextConsent[ctx.seat] = optIn;
        const bothConsent = nextConsent[0] && nextConsent[1];
        // Immediately disable spicy-18 deck if EITHER participant withdraws consent!
        const nextDeck: TodDeckId = !bothConsent && state.deck === 'spicy-18' ? 'friends' : state.deck;
        const nextCard = !bothConsent && state.currentCard?.deck === 'spicy-18' ? null : state.currentCard;
        return {
          ok: true,
          state: { ...state, adultConsent: nextConsent, deck: nextDeck, currentCard: nextCard },
        };
      }

      if (type === 'select-deck') {
        const deck = String(action['deck']) as TodDeckId;
        const valid: TodDeckId[] = ['friends', 'couples', 'funny', 'get-to-know', 'deep-talk', 'crazy-dares', 'romantic', 'spicy-18'];
        if (!valid.includes(deck)) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid deck.' };
        if (deck === 'spicy-18') {
          if (!adultDeckEnabled) {
            return {
              ok: false,
              code: 'GAME_INVALID_ACTION',
              message: 'Age-restricted decks are disabled on this server.',
            };
          }
          if (!(state.adultConsent[0] && state.adultConsent[1])) {
            return {
              ok: false,
              code: 'GAME_INVALID_ACTION',
              message: 'Both participants must independently confirm adult opt-in before selecting Spicy 18+.',
            };
          }
        }
        return { ok: true, state: { ...state, deck, currentCard: null, usedIds: [] } };
      }

      if (type === 'pick' || type === 'skip') {
        if (type === 'pick' && state.turnSeat !== ctx.seat) {
          return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Wait for your turn to pick.' };
        }
        // Defense-in-depth: never serve an 18+ card unless server flag AND both opt-ins are active
        if (state.deck === 'spicy-18' && !(adultDeckEnabled && state.adultConsent[0] && state.adultConsent[1])) {
          return {
            ok: false,
            code: 'GAME_INVALID_ACTION',
            message: 'Age-restricted content is currently unavailable.',
          };
        }
        const promptType = action['promptType'] === 'dare' ? 'dare' : 'truth';
        const deckCards = TOD_PROMPTS.filter((c) => c.deck === state.deck && c.type === promptType);
        const fallbackCards = deckCards.length > 0 ? deckCards : TOD_PROMPTS.filter((c) => c.deck === state.deck);
        if (fallbackCards.length === 0) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'No prompts in deck.' };
        const { item, resetUsed } = pickUnused(fallbackCards, new Set(state.usedIds), (c) => c.id);
        const usedIds = resetUsed ? [item.id] : [...state.usedIds, item.id];
        return { ok: true, state: { ...state, usedIds, currentCard: item } };
      }

      if (type === 'next-turn') {
        const nextSeat: 0 | 1 = state.turnSeat === 0 ? 1 : 0;
        return {
          ok: true,
          state: { ...state, currentCard: null, turnSeat: nextSeat, round: state.round + 1 },
          currentTurnParticipantId: ctx.players[nextSeat].participantId,
        };
      }

      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
    },
    getView(state, _pid, seat) {
      const adultAllowed = adultDeckEnabled && state.adultConsent[0] && state.adultConsent[1];
      const safeDeck: TodDeckId = state.deck === 'spicy-18' && !adultAllowed ? 'friends' : state.deck;
      const safeCard = state.currentCard?.ageRating === '18+' && !adultAllowed ? null : state.currentCard;
      return {
        deck: safeDeck,
        currentCard: safeCard,
        turnSeat: state.turnSeat,
        round: state.round,
        adultDeckAvailable: adultDeckEnabled,
        myAdultConsent: adultDeckEnabled ? state.adultConsent[seat] : false,
        peerAdultConsent: adultDeckEnabled ? state.adultConsent[seat === 0 ? 1 : 0] : false,
        adultUnlocked: adultAllowed,
        usedCount: state.usedIds.length,
      };
    },
  };
}

// Default safe export keeps adult deck disabled unless explicitly opted in server-side
export const truthOrDareAdapter = createTruthOrDareAdapter(false);

// ============================================================================
// 2. Would You Rather (private choices -> simultaneous reveal)
// ============================================================================
interface WyrState {
  usedIds: string[];
  current: { id: string; a: string; b: string };
  picks: [null | 'a' | 'b', null | 'a' | 'b'];
  round: number;
}

export const wouldYouRatherAdapter: GameAdapter<WyrState, Record<string, unknown>> = {
  id: 'would-you-rather',
  name: 'Would You Rather',
  createInitialState() {
    const first = WYR_PROMPTS[crypto.randomInt(0, WYR_PROMPTS.length)]!;
    return {
      state: { usedIds: [first.id], current: first, picks: [null, null], round: 1 },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'pick') {
      const choice = action['choice'];
      if (choice !== 'a' && choice !== 'b') return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Choose A or B.' };
      const picks: [null | 'a' | 'b', null | 'a' | 'b'] = [...state.picks] as [null | 'a' | 'b', null | 'a' | 'b'];
      picks[ctx.seat] = choice;
      return { ok: true, state: { ...state, picks } };
    }
    if (type === 'next') {
      const { item, resetUsed } = pickUnused(WYR_PROMPTS, new Set(state.usedIds), (x) => x.id);
      return {
        ok: true,
        state: {
          usedIds: resetUsed ? [item.id] : [...state.usedIds, item.id],
          current: item,
          picks: [null, null],
          round: state.round + 1,
        },
      };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state, _pid, seat) {
    const other = seat === 0 ? 1 : 0;
    const revealed = state.picks[0] !== null && state.picks[1] !== null;
    return {
      current: state.current,
      round: state.round,
      myPick: state.picks[seat],
      peerPicked: state.picks[other] !== null,
      peerPick: revealed ? state.picks[other] : null,
      revealed,
    };
  },
};

// ============================================================================
// 3. Never Have I Ever (optional zero-alcohol points)
// ============================================================================
interface NhieState {
  usedIdx: number[];
  currentIdx: number;
  responses: [null | 'have' | 'never', null | 'have' | 'never'];
  pointsEnabled: boolean;
  round: number;
}

export const neverHaveIEverAdapter: GameAdapter<NhieState, Record<string, unknown>> = {
  id: 'never-have-i-ever',
  name: 'Never Have I Ever',
  createInitialState() {
    const idx = crypto.randomInt(0, NHIE_PROMPTS.length);
    return {
      state: { usedIdx: [idx], currentIdx: idx, responses: [null, null], pointsEnabled: true, round: 1 },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'toggle-points') {
      return { ok: true, state: { ...state, pointsEnabled: !state.pointsEnabled } };
    }
    if (type === 'respond') {
      const r = action['response'];
      if (r !== 'have' && r !== 'never') return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid response.' };
      if (state.responses[ctx.seat] !== null) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Already answered this round.' };
      const responses: [null | 'have' | 'never', null | 'have' | 'never'] = [...state.responses] as [null | 'have' | 'never', null | 'have' | 'never'];
      responses[ctx.seat] = r;
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      if (state.pointsEnabled && r === 'have') scores[ctx.seat] += 1;
      return { ok: true, state: { ...state, responses }, scores };
    }
    if (type === 'next') {
      const avail = NHIE_PROMPTS.map((_, i) => i).filter((i) => !state.usedIdx.includes(i));
      const pool = avail.length > 0 ? avail : NHIE_PROMPTS.map((_, i) => i);
      const nextIdx = pool[crypto.randomInt(0, pool.length)]!;
      return {
        ok: true,
        state: {
          ...state,
          usedIdx: avail.length === 0 ? [nextIdx] : [...state.usedIdx, nextIdx],
          currentIdx: nextIdx,
          responses: [null, null],
          round: state.round + 1,
        },
      };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state, _pid, seat) {
    const other = seat === 0 ? 1 : 0;
    const revealed = state.responses[0] !== null && state.responses[1] !== null;
    return {
      prompt: NHIE_PROMPTS[state.currentIdx],
      round: state.round,
      pointsEnabled: state.pointsEnabled,
      myResponse: state.responses[seat],
      peerResponded: state.responses[other] !== null,
      peerResponse: revealed ? state.responses[other] : null,
      revealed,
    };
  },
};

// ============================================================================
// 4. Two Truths and a Lie (author submits 3 statements + hidden lie index)
// ============================================================================
interface TwoTruthsState {
  authorSeat: 0 | 1;
  statements: [string, string, string] | null;
  lieIndex: 0 | 1 | 2 | null;
  guessIndex: 0 | 1 | 2 | null;
  round: number;
}

export const twoTruthsLieAdapter: GameAdapter<TwoTruthsState, Record<string, unknown>> = {
  id: 'two-truths-lie',
  name: 'Two Truths and a Lie',
  createInitialState(players, starterSeat) {
    return {
      state: { authorSeat: starterSeat, statements: null, lieIndex: null, guessIndex: null, round: 1 },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'submit-statements') {
      if (ctx.seat !== state.authorSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Wait for your turn to write statements.' };
      const rawArr = action['statements'];
      const lie = action['lieIndex'];
      if (!Array.isArray(rawArr) || rawArr.length !== 3 || (lie !== 0 && lie !== 1 && lie !== 2)) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Provide three statements and choose which one is the lie.' };
      }
      const s0 = cleanText(rawArr[0], 140);
      const s1 = cleanText(rawArr[1], 140);
      const s2 = cleanText(rawArr[2], 140);
      if (!s0 || !s1 || !s2) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'All three statements are required.' };
      const guesser: 0 | 1 = state.authorSeat === 0 ? 1 : 0;
      return {
        ok: true,
        state: { ...state, statements: [s0, s1, s2], lieIndex: lie, guessIndex: null },
        currentTurnParticipantId: ctx.players[guesser].participantId,
      };
    }
    if (type === 'guess') {
      const guesser: 0 | 1 = state.authorSeat === 0 ? 1 : 0;
      if (ctx.seat !== guesser || !state.statements || state.lieIndex === null || state.guessIndex !== null) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Cannot guess right now.' };
      }
      const idx = action['index'];
      if (idx !== 0 && idx !== 1 && idx !== 2) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Pick statement 1, 2, or 3.' };
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      if (idx === state.lieIndex) scores[guesser] += 1;
      else scores[state.authorSeat] += 1;
      return { ok: true, state: { ...state, guessIndex: idx }, scores };
    }
    if (type === 'next-round') {
      const nextAuthor: 0 | 1 = state.authorSeat === 0 ? 1 : 0;
      return {
        ok: true,
        state: { authorSeat: nextAuthor, statements: null, lieIndex: null, guessIndex: null, round: state.round + 1 },
        currentTurnParticipantId: ctx.players[nextAuthor].participantId,
      };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state, _pid, seat) {
    const revealed = state.guessIndex !== null;
    const isAuthor = seat === state.authorSeat;
    return {
      authorSeat: state.authorSeat,
      isAuthor,
      statements: state.statements,
      lieIndex: revealed || isAuthor ? state.lieIndex : null, // NEVER leak lie index to guesser!
      guessIndex: state.guessIndex,
      revealed,
      round: state.round,
    };
  },
};

// ============================================================================
// 5. Deep Talk (meaningful cards, skip freely)
// ============================================================================
interface DeepTalkState {
  usedIds: string[];
  current: PromptCard;
  round: number;
}

const DEEP_CARDS = TOD_PROMPTS.filter((p) => p.deck === 'deep-talk' && p.type === 'truth');

export const deepTalkAdapter: GameAdapter<DeepTalkState, Record<string, unknown>> = {
  id: 'deep-talk',
  name: 'Deep Talk',
  createInitialState() {
    const first = DEEP_CARDS[crypto.randomInt(0, DEEP_CARDS.length)]!;
    return { state: { usedIds: [first.id], current: first, round: 1 }, currentTurnParticipantId: null };
  },
  applyAction(state, action) {
    if (action['type'] === 'next' || action['type'] === 'skip') {
      const { item, resetUsed } = pickUnused(DEEP_CARDS, new Set(state.usedIds), (x) => x.id);
      return {
        ok: true,
        state: { usedIds: resetUsed ? [item.id] : [...state.usedIds, item.id], current: item, round: state.round + 1 },
      };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state) {
    return { card: state.current, round: state.round };
  },
};

// ============================================================================
// 6. How Well Do You Know Me? (private answer submit -> simultaneous reveal)
// ============================================================================
interface HwkState {
  usedIds: string[];
  current: { id: string; prompt: string };
  answers: [string | null, string | null];
  awarded: boolean;
  round: number;
}

export const howWellKnowMeAdapter: GameAdapter<HwkState, Record<string, unknown>> = {
  id: 'how-well-know-me',
  name: 'How Well Do You Know Me?',
  createInitialState() {
    const first = HWK_QUESTIONS[crypto.randomInt(0, HWK_QUESTIONS.length)]!;
    return { state: { usedIds: [first.id], current: first, answers: [null, null], awarded: false, round: 1 }, currentTurnParticipantId: null };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'submit') {
      const ans = cleanText(action['answer'], 140);
      if (!ans) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Write a short answer first.' };
      const answers: [string | null, string | null] = [...state.answers] as [string | null, string | null];
      answers[ctx.seat] = ans;
      return { ok: true, state: { ...state, answers } };
    }
    if (type === 'award-match') {
      if (!state.answers[0] || !state.answers[1] || state.awarded) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Wait until both answers are revealed.' };
      }
      const scores: [number, number] = [ctx.players[0].score + 1, ctx.players[1].score + 1];
      return { ok: true, state: { ...state, awarded: true }, scores };
    }
    if (type === 'next') {
      const { item, resetUsed } = pickUnused(HWK_QUESTIONS, new Set(state.usedIds), (x) => x.id);
      return {
        ok: true,
        state: {
          usedIds: resetUsed ? [item.id] : [...state.usedIds, item.id],
          current: item,
          answers: [null, null],
          awarded: false,
          round: state.round + 1,
        },
      };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state, _pid, seat) {
    const other = seat === 0 ? 1 : 0;
    const revealed = state.answers[0] !== null && state.answers[1] !== null;
    return {
      question: state.current,
      round: state.round,
      myAnswer: state.answers[seat],
      peerSubmitted: state.answers[other] !== null,
      peerAnswer: revealed ? state.answers[other] : null,
      revealed,
      awarded: state.awarded,
    };
  },
};

// ============================================================================
// 7. Emoji Challenge (hints, answer validation, scoring)
// ============================================================================
interface EmojiState {
  usedIds: string[];
  current: { id: string; emojis: string; hint: string; answer: string; category: string };
  showHint: boolean;
  solvedBy: 0 | 1 | null;
  revealed: boolean;
  round: number;
}

export const emojiChallengeAdapter: GameAdapter<EmojiState, Record<string, unknown>> = {
  id: 'emoji-challenge',
  name: 'Emoji Challenge',
  createInitialState() {
    const first = EMOJI_PUZZLES[crypto.randomInt(0, EMOJI_PUZZLES.length)]!;
    return {
      state: { usedIds: [first.id], current: first, showHint: false, solvedBy: null, revealed: false, round: 1 },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'hint') return { ok: true, state: { ...state, showHint: true } };
    if (type === 'reveal') return { ok: true, state: { ...state, revealed: true } };
    if (type === 'guess') {
      if (state.revealed || state.solvedBy !== null) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Puzzle already finished.' };
      const g = cleanText(action['guess'], 80);
      if (!g) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Type a guess.' };
      const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (norm(g) === norm(state.current.answer)) {
        const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
        scores[ctx.seat] += 1;
        return { ok: true, state: { ...state, solvedBy: ctx.seat, revealed: true }, scores };
      }
      return { ok: true, state };
    }
    if (type === 'next') {
      const { item, resetUsed } = pickUnused(EMOJI_PUZZLES, new Set(state.usedIds), (x) => x.id);
      return {
        ok: true,
        state: {
          usedIds: resetUsed ? [item.id] : [...state.usedIds, item.id],
          current: item,
          showHint: false,
          solvedBy: null,
          revealed: false,
          round: state.round + 1,
        },
      };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state) {
    return {
      emojis: state.current.emojis,
      category: state.current.category,
      hint: state.showHint ? state.current.hint : null,
      answer: state.revealed ? state.current.answer : null,
      solvedBy: state.solvedBy,
      revealed: state.revealed,
      round: state.round,
    };
  },
};
