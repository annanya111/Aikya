import { describe, expect, it } from 'vitest';
import { ERROR_CODES, type GamePlayerInfo } from '@aikya/shared';
import { createGameSessionManager } from '../src/games/registry.js';
import { TOD_PROMPTS } from '../src/games/content/promptDecks.js';
import { getLegalLudoTokens, ludoAdapter, LUDO_FINISH, LUDO_SAFE_SQUARES } from '../src/games/rules/ludoGame.js';
import { chessAdapter, drawGuessAdapter } from '../src/games/rules/chessAndDraw.js';
import { memoryMatchAdapter, rpsAdapter } from '../src/games/rules/basicGames.js';
import { createTruthOrDareAdapter, truthOrDareAdapter } from '../src/games/rules/socialGames.js';
import { pongAdapter } from '../src/games/rules/arcadeGames.js';
import { bucketListAdapter, pomodoroAdapter } from '../src/games/rules/togetherActivities.js';

const P0: GamePlayerInfo = { participantId: 'p0', displayName: 'Asha', seat: 0, score: 0, connected: true };
const P1: GamePlayerInfo = { participantId: 'p1', displayName: 'Rohan', seat: 1, score: 0, connected: true };
const PLAYERS: [GamePlayerInfo, GamePlayerInfo] = [P0, P1];

describe('Prompt library quality & safety', () => {
  it('provides 200+ unique original Truth or Dare prompts with 18+ properly tagged', () => {
    expect(TOD_PROMPTS.length).toBeGreaterThanOrEqual(200);
    const ids = new Set(TOD_PROMPTS.map((p) => p.id));
    expect(ids.size).toBe(TOD_PROMPTS.length);
    const spicy = TOD_PROMPTS.filter((p) => p.deck === 'spicy-18');
    expect(spicy.length).toBeGreaterThanOrEqual(20);
    expect(spicy.every((p) => p.ageRating === '18+')).toBe(true);
  });
});

describe('GameSessionManager lifecycle, versioning, dedupe & isolation', () => {
  it('enforces invite acceptance, simultaneous conflict, stale version, duplicate event, rematch & exit', () => {
    const mgr = createGameSessionManager(() => undefined);

    const inv1 = mgr.createInvite({
      roomId: 'roomA',
      gameId: 'tic-tac-toe',
      from: { id: 'p0', displayName: 'Asha' },
      to: { id: 'p1', displayName: 'Rohan' },
    });
    expect(inv1.ok).toBe(true);
    if (!inv1.ok) return;

    // Simultaneous rival invite rejected deterministically
    const inv2 = mgr.createInvite({
      roomId: 'roomA',
      gameId: 'ludo',
      from: { id: 'p1', displayName: 'Rohan' },
      to: { id: 'p0', displayName: 'Asha' },
    });
    expect(inv2.ok).toBe(false);
    if (!inv2.ok) expect(inv2.code).toBe(ERROR_CODES.GAME_BUSY);

    // Room B is completely isolated!
    const invB = mgr.createInvite({
      roomId: 'roomB',
      gameId: 'rps',
      from: { id: 'x0', displayName: 'X' },
      to: { id: 'x1', displayName: 'Y' },
    });
    expect(invB.ok).toBe(true);

    // Sender cannot accept their own invite
    const badAccept = mgr.respondInvite({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      responderId: 'p0',
      accept: true,
      players: PLAYERS,
    });
    expect(badAccept.ok).toBe(false);

    // Valid accept starts v1
    const started = mgr.respondInvite({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      responderId: 'p1',
      accept: true,
      players: PLAYERS,
    });
    expect(started.ok && started.accepted).toBe(true);
    if (!started.ok || !started.accepted) return;

    // Out-of-turn rejected
    const wrongTurn = mgr.applyAction({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      participantId: 'p1',
      eventId: 'e0',
      expectedVersion: 1,
      action: { cell: 0 },
    });
    expect(wrongTurn.ok).toBe(false);
    if (!wrongTurn.ok) expect(wrongTurn.code).toBe(ERROR_CODES.GAME_NOT_YOUR_TURN);

    // Valid move advances v1 -> v2
    const mv1 = mgr.applyAction({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      participantId: 'p0',
      eventId: 'e1',
      expectedVersion: 1,
      action: { cell: 4 },
    });
    expect(mv1.ok && !mv1.duplicate && mv1.session.version === 2).toBe(true);

    // Duplicate eventId ignored idempotently
    const dup = mgr.applyAction({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      participantId: 'p0',
      eventId: 'e1',
      expectedVersion: 1,
      action: { cell: 4 },
    });
    expect(dup.ok && dup.duplicate).toBe(true);

    // Stale expectedVersion rejected with authoritative snapshot
    const stale = mgr.applyAction({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      participantId: 'p1',
      eventId: 'e2',
      expectedVersion: 1,
      action: { cell: 0 },
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) {
      expect(stale.code).toBe(ERROR_CODES.GAME_STALE_VERSION);
      expect(stale.snapshot?.version).toBe(2);
    }

    // Rematch resets board & swaps starter
    const rm = mgr.rematch({
      roomId: 'roomA',
      gameSessionId: inv1.invite.gameSessionId,
      participantId: 'p0',
      eventId: 'rm1',
    });
    expect(rm.ok && rm.session.currentTurnParticipantId === 'p1').toBe(true);

    // Exit clears session cleanly
    expect(mgr.exitGame('roomA').gameSessionId).toBe(inv1.invite.gameSessionId);
    expect(mgr.getSnapshotFor('roomA', 'p0')).toBeNull();
  });
});

describe('Hidden-info privacy & adult deck mutual consent', () => {
  it('blocks Spicy 18+ entirely by default when ENABLE_ADULT_DECK is disabled', () => {
    const init = truthOrDareAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const view = truthOrDareAdapter.getView(init, 'p0', 0, PLAYERS);
    expect(view['adultDeckAvailable']).toBe(false);
    expect(view['adultUnlocked']).toBe(false);

    const consentAttempt = truthOrDareAdapter.applyAction(
      init,
      { type: 'set-adult-consent', optIn: true },
      { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 },
    );
    expect(consentAttempt.ok).toBe(false);

    const deckAttempt = truthOrDareAdapter.applyAction(
      init,
      { type: 'select-deck', deck: 'spicy-18' },
      { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 },
    );
    expect(deckAttempt.ok).toBe(false);
  });

  it('enforces dual mutual adult opt-in and disables spicy-18 immediately on withdrawal when enabled', () => {
    const enabledAdapter = createTruthOrDareAdapter(true);
    const init = enabledAdapter.createInitialState(PLAYERS, 0, 1000).state;
    // Reject selecting spicy-18 with zero consent
    const r0 = enabledAdapter.applyAction(init, { type: 'select-deck', deck: 'spicy-18' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(r0.ok).toBe(false);

    // Only p0 consents -> still locked!
    const r1 = enabledAdapter.applyAction(init, { type: 'set-adult-consent', optIn: true }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    const stillLocked = enabledAdapter.applyAction(r1.state, { type: 'select-deck', deck: 'spicy-18' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(stillLocked.ok).toBe(false);

    // Both consent -> unlocked!
    const r2 = enabledAdapter.applyAction(r1.state, { type: 'set-adult-consent', optIn: true }, { playerId: 'p1', seat: 1, players: PLAYERS, now: 1000 });
    if (!r2.ok) return;
    const unlocked = enabledAdapter.applyAction(r2.state, { type: 'select-deck', deck: 'spicy-18' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(unlocked.ok).toBe(true);
    if (!unlocked.ok) return;

    // Draw a spicy card, then p1 withdraws -> immediately reverts deck to 'friends' AND clears card!
    const drawn = enabledAdapter.applyAction(unlocked.state, { type: 'pick', promptType: 'truth' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    if (!drawn.ok) return;
    const withdrawn = enabledAdapter.applyAction(drawn.state, { type: 'set-adult-consent', optIn: false }, { playerId: 'p1', seat: 1, players: PLAYERS, now: 1000 });
    expect(withdrawn.ok && withdrawn.state.deck === 'friends' && withdrawn.state.currentCard === null).toBe(true);
  });

  it('never leaks hidden picks in RPS, Memory Match, or Draw & Guess', () => {
    const rps0 = rpsAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const rps1 = rpsAdapter.applyAction(rps0, { type: 'pick', choice: 'rock' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    if (!rps1.ok) throw new Error('failed');
    const p1View = rpsAdapter.getView(rps1.state, 'p1', 1, PLAYERS);
    expect(p1View['peerLockedIn']).toBe(true);
    expect(JSON.stringify(p1View)).not.toContain('rock');

    const mem0 = memoryMatchAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const memView = memoryMatchAdapter.getView(mem0, 'p0', 0, PLAYERS);
    expect((memView['cards'] as Array<string | null>).every((c) => c === null)).toBe(true);

    const draw0 = drawGuessAdapter.createInitialState(PLAYERS, 0, 1000).state;
    expect(drawGuessAdapter.getView(draw0, 'p0', 0, PLAYERS)['word']).toBe(draw0.word);
    expect(drawGuessAdapter.getView(draw0, 'p1', 1, PLAYERS)['word']).toBeNull();
  });
});

describe('Flagship Ludo, Chess, Arcade & Together rules', () => {
  it('validates Ludo entry on 6, exact finish, safe squares, and capture extra turn', () => {
    expect(getLegalLudoTokens([-1, -1, -1, -1], 4)).toEqual([]);
    expect(getLegalLudoTokens([-1, -1, -1, -1], 6)).toEqual([0, 1, 2, 3]);
    expect(getLegalLudoTokens([54, LUDO_FINISH, -1, 10], 3)).toEqual([3]); // 54+3=57 > 56 illegal!
    expect(LUDO_SAFE_SQUARES.has(0)).toBe(true);

    // Capture on non-safe ring square (p0 at 3 + roll 2 = 5; p1 progress 31 => (26+31)%52 = 5!)
    const state = {
      tokens: [[3, -1, -1, -1], [31, -1, -1, -1]] as [[number, number, number, number], [number, number, number, number]],
      turnSeat: 0 as const,
      dice: 2,
      mustMove: true,
      consecutiveSixes: 0,
      lastEvent: '',
    };
    const res = ludoAdapter.applyAction(state, { type: 'move', tokenIndex: 0 }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.state.tokens[1][0]).toBe(-1); // Captured back to yard!
    expect(res.state.turnSeat).toBe(0); // Extra turn granted!
  });

  it('validates legal & illegal Chess moves via chess.js', () => {
    const init = chessAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const good = chessAdapter.applyAction(init, { from: 'e2', to: 'e4' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(good.ok).toBe(true);
    const bad = chessAdapter.applyAction(init, { from: 'e2', to: 'e5' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(bad.ok).toBe(false);
    if (!good.ok) return;
    const resign = chessAdapter.applyAction(good.state, { type: 'resign' }, { playerId: 'p1', seat: 1, players: PLAYERS, now: 1000 });
    expect(resign.ok && resign.winnerParticipantId === 'p0').toBe(true);
  });

  it('runs server-authoritative Pong tick, Pomodoro timestamps, and Bucket List CRUD', () => {
    const pong0 = pongAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const pongTick = pongAdapter.tick?.(pong0, PLAYERS, 80, 1080);
    expect(pongTick?.ok && pongTick.state.ballX !== pong0.ballX).toBe(true);

    const pomo0 = pomodoroAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const pomoStart = pomodoroAdapter.applyAction(pomo0, { type: 'start' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 5000 });
    expect(pomoStart.ok && pomoStart.state.endsAt === 5000 + 25 * 60 * 1000).toBe(true);

    const b0 = bucketListAdapter.createInitialState(PLAYERS, 0, 1000).state;
    const b1 = bucketListAdapter.applyAction(b0, { type: 'add', text: 'Watch sunrise' }, { playerId: 'p0', seat: 0, players: PLAYERS, now: 1000 });
    expect(b1.ok && b1.state.items.length === 1).toBe(true);
  });
});
