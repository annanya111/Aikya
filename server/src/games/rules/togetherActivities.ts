import crypto from 'node:crypto';
import { drawStrokeSchema, GAME_LIMITS, type DrawStroke } from '@aikya/shared';
import type { GameAdapter } from '../engine/types.js';
import { QUIZ_QUESTIONS, TOD_PROMPTS, VIRTUAL_DATE_IDEAS } from '../content/promptDecks.js';

// 1. Pomodoro Timer (server-authoritative timestamps — zero client drift!)
interface PomodoroState {
  mode: 'focus' | 'break';
  durationMs: number;
  running: boolean;
  endsAt: number | null;
  remainingMs: number;
}

function makeTimerAdapter(id: 'pomodoro' | 'study-together', name: string): GameAdapter<PomodoroState, PomodoroState> {
  return {
    id,
    name,
    createInitialState() {
      const dur = 25 * 60 * 1000;
      return { state: { mode: 'focus', durationMs: dur, running: false, endsAt: null, remainingMs: dur }, currentTurnParticipantId: null };
    },
    applyAction(state, action, ctx) {
      const type = String(action['type'] ?? '');
      if (type === 'start' && !state.running) {
        return { ok: true, state: { ...state, running: true, endsAt: ctx.now + state.remainingMs } };
      }
      if (type === 'pause' && state.running && state.endsAt) {
        return { ok: true, state: { ...state, running: false, remainingMs: Math.max(0, state.endsAt - ctx.now), endsAt: null } };
      }
      if (type === 'reset') {
        const dur = state.mode === 'focus' ? 25 * 60 * 1000 : 5 * 60 * 1000;
        return { ok: true, state: { ...state, durationMs: dur, running: false, endsAt: null, remainingMs: dur } };
      }
      if (type === 'switch-mode') {
        const mode = state.mode === 'focus' ? 'break' : 'focus';
        const dur = mode === 'focus' ? 25 * 60 * 1000 : 5 * 60 * 1000;
        return { ok: true, state: { mode, durationMs: dur, running: false, endsAt: null, remainingMs: dur } };
      }
      return { ok: true, state };
    },
    getView(state) {
      return state;
    },
  };
}

export const pomodoroAdapter = makeTimerAdapter('pomodoro', 'Pomodoro Timer');
export const studyTogetherAdapter = makeTimerAdapter('study-together', 'Study Together');

// 2. Virtual Coffee & Virtual Date (light curated prompt cards)
const COFFEE_CARDS = TOD_PROMPTS.filter((p) => p.deck === 'get-to-know' && p.type === 'truth');

interface CardActivityState { index: number; card: string }
export const virtualCoffeeAdapter: GameAdapter<CardActivityState, CardActivityState> = {
  id: 'virtual-coffee',
  name: 'Virtual Coffee',
  createInitialState() {
    return { state: { index: 0, card: COFFEE_CARDS[0]!.text }, currentTurnParticipantId: null };
  },
  applyAction(state, action) {
    if (action['type'] === 'next') {
      const idx = (state.index + 1) % COFFEE_CARDS.length;
      return { ok: true, state: { index: idx, card: COFFEE_CARDS[idx]!.text } };
    }
    return { ok: true, state };
  },
  getView(state) { return state; },
};

export const virtualDateAdapter: GameAdapter<CardActivityState, CardActivityState> = {
  id: 'virtual-date',
  name: 'Virtual Date',
  createInitialState() {
    return { state: { index: 0, card: VIRTUAL_DATE_IDEAS[0]! }, currentTurnParticipantId: null };
  },
  applyAction(state, action) {
    if (action['type'] === 'next') {
      const idx = (state.index + 1) % VIRTUAL_DATE_IDEAS.length;
      return { ok: true, state: { index: idx, card: VIRTUAL_DATE_IDEAS[idx]! } };
    }
    return { ok: true, state };
  },
  getView(state) { return state; },
};

// 3. Shared Whiteboard (reuses compact DrawStroke schema!)
interface WhiteboardState { strokes: DrawStroke[] }
export const whiteboardAdapter: GameAdapter<WhiteboardState, WhiteboardState> = {
  id: 'whiteboard',
  name: 'Shared Whiteboard',
  createInitialState() {
    return { state: { strokes: [] }, currentTurnParticipantId: null };
  },
  applyAction(state, action) {
    if (action['type'] === 'clear') return { ok: true, state: { strokes: [] } };
    if (action['type'] === 'stroke') {
      if (state.strokes.length >= GAME_LIMITS.MAX_STROKES) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Clear the board to add more strokes.' };
      }
      const parsed = drawStrokeSchema.safeParse(action['stroke']);
      if (!parsed.success) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid stroke.' };
      return { ok: true, state: { strokes: [...state.strokes, parsed.data] } };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown whiteboard action.' };
  },
  getView(state) { return state; },
};

// 4. Shared Notes (temporary room-scoped, last-write-wins with versioned sync)
interface NotesState { text: string; updatedBy: string | null }
export const sharedNotesAdapter: GameAdapter<NotesState, NotesState> = {
  id: 'shared-notes',
  name: 'Shared Notes',
  createInitialState() {
    return { state: { text: '', updatedBy: null }, currentTurnParticipantId: null };
  },
  applyAction(state, action, ctx) {
    if (typeof action['text'] !== 'string') return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid note text.' };
    return {
      ok: true,
      state: {
        text: action['text'].slice(0, GAME_LIMITS.MAX_NOTE_LENGTH),
        updatedBy: ctx.players[ctx.seat].displayName,
      },
    };
  },
  getView(state) { return state; },
};

// 5. Bucket List (add / toggle / remove temporary room-scoped items)
interface BucketItem { id: string; text: string; done: boolean }
interface BucketState { items: BucketItem[] }
export const bucketListAdapter: GameAdapter<BucketState, BucketState> = {
  id: 'bucket-list',
  name: 'Bucket List',
  createInitialState() {
    return { state: { items: [] }, currentTurnParticipantId: null };
  },
  applyAction(state, action) {
    const type = String(action['type'] ?? '');
    if (type === 'add') {
      const text = typeof action['text'] === 'string' ? action['text'].trim().slice(0, 120) : '';
      if (!text) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Enter an activity first.' };
      if (state.items.length >= GAME_LIMITS.MAX_BUCKET_ITEMS) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Bucket list limit reached.' };
      }
      return { ok: true, state: { items: [...state.items, { id: crypto.randomBytes(4).toString('hex'), text, done: false }] } };
    }
    if (type === 'toggle') {
      const id = String(action['id'] ?? '');
      return { ok: true, state: { items: state.items.map((it) => (it.id === id ? { ...it, done: !it.done } : it)) } };
    }
    if (type === 'remove') {
      const id = String(action['id'] ?? '');
      return { ok: true, state: { items: state.items.filter((it) => it.id !== id) } };
    }
    return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Unknown action.' };
  },
  getView(state) { return state; },
};

// 6. Quizzes (private answers -> simultaneous reveal + scores)
interface QuizState {
  usedIds: string[];
  current: { id: string; question: string; options: string[]; answerIndex: number };
  picks: [number | null, number | null];
  round: number;
}
export const quizzesAdapter: GameAdapter<QuizState, Record<string, unknown>> = {
  id: 'quizzes',
  name: 'Quizzes',
  createInitialState() {
    const q = QUIZ_QUESTIONS[0]!;
    return { state: { usedIds: [q.id], current: q, picks: [null, null], round: 1 }, currentTurnParticipantId: null };
  },
  applyAction(state, action, ctx) {
    const type = String(action['type'] ?? '');
    if (type === 'pick') {
      const idx = action['index'];
      if (typeof idx !== 'number' || !Number.isInteger(idx) || idx < 0 || idx > 3) {
        return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid option.' };
      }
      if (state.picks[ctx.seat] !== null) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Already answered.' };
      const picks: [number | null, number | null] = [...state.picks] as [number | null, number | null];
      picks[ctx.seat] = idx;
      const scores: [number, number] = [ctx.players[0].score, ctx.players[1].score];
      if (picks[0] !== null && picks[1] !== null) {
        if (picks[0] === state.current.answerIndex) scores[0] += 1;
        if (picks[1] === state.current.answerIndex) scores[1] += 1;
      }
      return { ok: true, state: { ...state, picks }, scores };
    }
    if (type === 'next') {
      const rem = QUIZ_QUESTIONS.filter((q) => !state.usedIds.includes(q.id));
      const pool = rem.length > 0 ? rem : QUIZ_QUESTIONS;
      const q = pool[crypto.randomInt(0, pool.length)]!;
      return {
        ok: true,
        state: {
          usedIds: rem.length === 0 ? [q.id] : [...state.usedIds, q.id],
          current: q,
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
      question: state.current.question,
      options: state.current.options,
      round: state.round,
      myPick: state.picks[seat],
      peerPicked: state.picks[other] !== null,
      peerPick: revealed ? state.picks[other] : null,
      correctIndex: revealed ? state.current.answerIndex : null,
      revealed,
    };
  },
};
