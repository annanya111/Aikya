import crypto from 'node:crypto';
import type { GameAdapter } from '../engine/types.js';

/**
 * Lightweight Server-Authoritative 2D Arcade Games (Phase 4D).
 * Uses bounded tick intervals (80ms–140ms) and compact normalized coordinates (0..1 or small grid)
 * so game traffic stays tiny and never competes with active WebRTC audio/video.
 */

// 1. PONG (server physics @ 80ms tick)
interface PongState {
  ballX: number;
  ballY: number;
  vx: number;
  vy: number;
  paddles: [number, number]; // y center 0..1
  targetScore: number;
}

export const pongAdapter: GameAdapter<PongState, Record<string, unknown>> = {
  id: 'pong',
  name: 'Pong',
  tickIntervalMs: 80,
  createInitialState() {
    return {
      state: { ballX: 0.5, ballY: 0.5, vx: 0.032, vy: 0.022, paddles: [0.5, 0.5], targetScore: 5 },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const y = Number(action['y']);
    if (!Number.isFinite(y)) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid paddle position.' };
    const paddles: [number, number] = [...state.paddles] as [number, number];
    paddles[ctx.seat] = Math.max(0.12, Math.min(0.88, y));
    return { ok: true, state: { ...state, paddles } };
  },
  tick(state, players) {
    let { ballX, ballY, vx, vy } = state;
    ballX += vx;
    ballY += vy;
    if (ballY <= 0.03 || ballY >= 0.97) {
      vy = -vy;
      ballY = Math.max(0.03, Math.min(0.97, ballY));
    }
    // Paddle hit detection
    if (ballX <= 0.06 && Math.abs(ballY - state.paddles[0]) <= 0.14 && vx < 0) {
      vx = Math.abs(vx) * 1.03;
      ballX = 0.06;
    } else if (ballX >= 0.94 && Math.abs(ballY - state.paddles[1]) <= 0.14 && vx > 0) {
      vx = -Math.abs(vx) * 1.03;
      ballX = 0.94;
    }
    const scores: [number, number] = [players[0].score, players[1].score];
    if (ballX < 0) {
      scores[1] += 1;
      ballX = 0.5; ballY = 0.5; vx = 0.032; vy = (crypto.randomInt(0, 2) === 0 ? 1 : -1) * 0.02;
    } else if (ballX > 1) {
      scores[0] += 1;
      ballX = 0.5; ballY = 0.5; vx = -0.032; vy = (crypto.randomInt(0, 2) === 0 ? 1 : -1) * 0.02;
    }
    const over = scores[0] >= state.targetScore || scores[1] >= state.targetScore;
    return {
      ok: true,
      state: { ...state, ballX, ballY, vx: Math.max(-0.06, Math.min(0.06, vx)), vy },
      scores,
      status: over ? 'completed' : 'active',
      winnerParticipantId: over ? (scores[0] >= state.targetScore ? players[0].participantId : players[1].participantId) : null,
    };
  },
  getView(state) {
    return { ballX: state.ballX, ballY: state.ballY, paddles: state.paddles, targetScore: state.targetScore };
  },
};

// 2. SNAKE BATTLE (shared 18x14 grid @ 160ms tick)
type Dir = 'up' | 'down' | 'left' | 'right';
interface SnakePt { x: number; y: number }
interface SnakeState {
  w: number;
  h: number;
  snakes: [SnakePt[], SnakePt[]];
  dirs: [Dir, Dir];
  food: SnakePt;
  alive: [boolean, boolean];
}

const OPP_DIR: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };

function spawnFood(w: number, h: number, occupied: SnakePt[]): SnakePt {
  for (let i = 0; i < 40; i++) {
    const x = crypto.randomInt(0, w);
    const y = crypto.randomInt(0, h);
    if (!occupied.some((p) => p.x === x && p.y === y)) return { x, y };
  }
  return { x: Math.floor(w / 2), y: Math.floor(h / 2) };
}

export const snakeBattleAdapter: GameAdapter<SnakeState, SnakeState> = {
  id: 'snake-battle',
  name: 'Snake Battle',
  tickIntervalMs: 180,
  createInitialState() {
    const s0 = [{ x: 3, y: 7 }, { x: 2, y: 7 }, { x: 1, y: 7 }];
    const s1 = [{ x: 14, y: 7 }, { x: 15, y: 7 }, { x: 16, y: 7 }];
    return {
      state: { w: 18, h: 14, snakes: [s0, s1], dirs: ['right', 'left'], food: spawnFood(18, 14, [...s0, ...s1]), alive: [true, true] },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const d = action['dir'] as Dir;
    if (d !== 'up' && d !== 'down' && d !== 'left' && d !== 'right') {
      return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid direction.' };
    }
    if (OPP_DIR[state.dirs[ctx.seat]] === d) return { ok: true, state };
    const dirs: [Dir, Dir] = [...state.dirs] as [Dir, Dir];
    dirs[ctx.seat] = d;
    return { ok: true, state: { ...state, dirs } };
  },
  tick(state, players) {
    const delta = (d: Dir) => (d === 'up' ? [0, -1] : d === 'down' ? [0, 1] : d === 'left' ? [-1, 0] : [1, 0]) as [number, number];
    const heads = [0, 1].map((i) => {
      const [dx, dy] = delta(state.dirs[i as 0 | 1]);
      const h = state.snakes[i as 0 | 1][0]!;
      return { x: h.x + dx, y: h.y + dy };
    }) as [SnakePt, SnakePt];

    const alive: [boolean, boolean] = [...state.alive] as [boolean, boolean];
    const snakes: [SnakePt[], SnakePt[]] = [[...state.snakes[0]], [...state.snakes[1]]];
    const scores: [number, number] = [players[0].score, players[1].score];
    let ate = false;

    for (const i of [0, 1] as const) {
      const nh = heads[i];
      const hitWall = nh.x < 0 || nh.x >= state.w || nh.y < 0 || nh.y >= state.h;
      const hitSelf = snakes[i].some((p) => p.x === nh.x && p.y === nh.y);
      const hitOther = snakes[i === 0 ? 1 : 0].some((p) => p.x === nh.x && p.y === nh.y);
      if (hitWall || hitSelf || hitOther) {
        alive[i] = false;
      } else {
        snakes[i].unshift(nh);
        if (nh.x === state.food.x && nh.y === state.food.y) {
          scores[i] += 1;
          ate = true;
        } else {
          snakes[i].pop();
        }
      }
    }

    const food = ate ? spawnFood(state.w, state.h, [...snakes[0], ...snakes[1]]) : state.food;
    const over = !alive[0] || !alive[1];
    const winner = over
      ? alive[0] && !alive[1]
        ? players[0].participantId
        : !alive[0] && alive[1]
          ? players[1].participantId
          : null
      : null;

    return {
      ok: true,
      state: { ...state, snakes, food, alive },
      scores,
      status: over ? 'completed' : 'active',
      winnerParticipantId: winner,
      isDraw: over && winner === null,
    };
  },
  getView(state) {
    return state;
  },
};

// 3. TRAFFIC DODGE (shared seeded lanes @ 150ms tick)
interface Obstacle { id: number; lane: 0 | 1 | 2; y: number }
interface TrafficState {
  lanes: [0 | 1 | 2, 0 | 1 | 2];
  obstacles: Obstacle[];
  alive: [boolean, boolean];
  ticks: number;
  nextObsId: number;
}

export const trafficDodgeAdapter: GameAdapter<TrafficState, TrafficState> = {
  id: 'traffic-dodge',
  name: 'Traffic Dodge',
  tickIntervalMs: 150,
  createInitialState() {
    return {
      state: { lanes: [1, 1], obstacles: [], alive: [true, true], ticks: 0, nextObsId: 1 },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const lane = action['lane'];
    if (lane !== 0 && lane !== 1 && lane !== 2) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid lane.' };
    const lanes: [0 | 1 | 2, 0 | 1 | 2] = [...state.lanes] as [0 | 1 | 2, 0 | 1 | 2];
    lanes[ctx.seat] = lane;
    return { ok: true, state: { ...state, lanes } };
  },
  tick(state, players) {
    const ticks = state.ticks + 1;
    const speed = 0.08 + Math.min(0.08, ticks * 0.0007);
    const obstacles = state.obstacles.map((o) => ({ ...o, y: o.y + speed })).filter((o) => o.y < 1.08);
    let nextObsId = state.nextObsId;
    if (ticks % Math.max(4, 10 - Math.floor(ticks / 35)) === 0) {
      obstacles.push({ id: nextObsId++, lane: crypto.randomInt(0, 3) as 0 | 1 | 2, y: 0 });
    }
    const alive: [boolean, boolean] = [...state.alive] as [boolean, boolean];
    const scores: [number, number] = [players[0].score, players[1].score];
    for (const i of [0, 1] as const) {
      if (!alive[i]) continue;
      scores[i] += 1;
      if (obstacles.some((o) => o.lane === state.lanes[i] && o.y >= 0.78 && o.y <= 0.94)) {
        alive[i] = false;
      }
    }
    const over = !alive[0] && !alive[1];
    const winner = over ? (scores[0] === scores[1] ? null : scores[0] > scores[1] ? players[0].participantId : players[1].participantId) : null;
    return {
      ok: true,
      state: { ...state, obstacles, alive, ticks, nextObsId },
      scores,
      status: over ? 'completed' : 'active',
      winnerParticipantId: winner,
      isDraw: over && winner === null,
    };
  },
  getView(state) {
    return state;
  },
};

// 4. AIR HOCKEY (2D paddle/puck/goal @ 80ms tick)
interface HockeyState {
  puckX: number;
  puckY: number;
  vx: number;
  vy: number;
  paddles: [{ x: number; y: number }, { x: number; y: number }];
  targetScore: number;
}

export const airHockeyAdapter: GameAdapter<HockeyState, HockeyState> = {
  id: 'air-hockey',
  name: 'Air Hockey',
  tickIntervalMs: 80,
  createInitialState() {
    return {
      state: { puckX: 0.5, puckY: 0.5, vx: 0.028, vy: 0.018, paddles: [{ x: 0.14, y: 0.5 }, { x: 0.86, y: 0.5 }], targetScore: 5 },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const x = Number(action['x']);
    const y = Number(action['y']);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid position.' };
    const paddles: [{ x: number; y: number }, { x: number; y: number }] = [{ ...state.paddles[0] }, { ...state.paddles[1] }];
    paddles[ctx.seat] = {
      x: ctx.seat === 0 ? Math.max(0.06, Math.min(0.46, x)) : Math.max(0.54, Math.min(0.94, x)),
      y: Math.max(0.1, Math.min(0.9, y)),
    };
    return { ok: true, state: { ...state, paddles } };
  },
  tick(state, players) {
    let { puckX, puckY, vx, vy } = state;
    puckX += vx; puckY += vy;
    vx *= 0.996; vy *= 0.996;
    if (puckY <= 0.05 || puckY >= 0.95) { vy = -vy; puckY = Math.max(0.05, Math.min(0.95, puckY)); }
    for (const p of state.paddles) {
      const dx = puckX - p.x;
      const dy = puckY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.085 && dist > 0.001) {
        vx = (dx / dist) * 0.045;
        vy = (dy / dist) * 0.045;
      }
    }
    const scores: [number, number] = [players[0].score, players[1].score];
    const inGoal = puckY >= 0.3 && puckY <= 0.7;
    if (puckX <= 0.02) {
      if (inGoal) { scores[1] += 1; puckX = 0.5; puckY = 0.5; vx = 0.025; vy = 0.015; }
      else { vx = Math.abs(vx); puckX = 0.03; }
    } else if (puckX >= 0.98) {
      if (inGoal) { scores[0] += 1; puckX = 0.5; puckY = 0.5; vx = -0.025; vy = 0.015; }
      else { vx = -Math.abs(vx); puckX = 0.97; }
    }
    const over = scores[0] >= state.targetScore || scores[1] >= state.targetScore;
    return {
      ok: true,
      state: { ...state, puckX, puckY, vx, vy },
      scores,
      status: over ? 'completed' : 'active',
      winnerParticipantId: over ? (scores[0] >= state.targetScore ? players[0].participantId : players[1].participantId) : null,
    };
  },
  getView(state) {
    return state;
  },
};

// 5. MINI RACING (server-authoritative oval track progression @ 100ms tick)
interface Racer {
  angle: number; // 0..2π around oval
  speed: number;
  laps: number;
  accel: boolean;
  brake: boolean;
}
interface RaceState {
  racers: [Racer, Racer];
  totalLaps: number;
}

export const miniRacingAdapter: GameAdapter<RaceState, RaceState> = {
  id: 'mini-racing',
  name: 'Mini Racing',
  tickIntervalMs: 100,
  createInitialState() {
    return {
      state: {
        racers: [
          { angle: 0, speed: 0, laps: 0, accel: false, brake: false },
          { angle: 0, speed: 0, laps: 0, accel: false, brake: false },
        ],
        totalLaps: 3,
      },
      currentTurnParticipantId: null,
    };
  },
  applyAction(state, action, ctx) {
    const racers: [Racer, Racer] = [{ ...state.racers[0] }, { ...state.racers[1] }];
    racers[ctx.seat].accel = Boolean(action['accel']);
    racers[ctx.seat].brake = Boolean(action['brake']);
    return { ok: true, state: { ...state, racers } };
  },
  tick(state, players) {
    const racers: [Racer, Racer] = [{ ...state.racers[0] }, { ...state.racers[1] }];
    const scores: [number, number] = [players[0].score, players[1].score];
    let winner: string | null = null;
    for (const i of [0, 1] as const) {
      const r = racers[i];
      if (r.accel) r.speed = Math.min(0.18, r.speed + 0.015);
      else if (r.brake) r.speed = Math.max(0, r.speed - 0.025);
      else r.speed = Math.max(0, r.speed - 0.008);
      const prev = r.angle;
      r.angle = (r.angle + r.speed) % (Math.PI * 2);
      if (r.angle < prev) {
        r.laps += 1;
        scores[i] = r.laps;
        if (r.laps >= state.totalLaps && !winner) {
          winner = players[i].participantId;
        }
      }
    }
    return {
      ok: true,
      state: { ...state, racers },
      scores,
      status: winner ? 'completed' : 'active',
      winnerParticipantId: winner,
    };
  },
  getView(state) {
    return state;
  },
};

// 6. MINI GOLF (turn-based authoritative putt simulation)
interface GolfState {
  balls: [{ x: number; y: number; done: boolean }, { x: number; y: number; done: boolean }];
  strokes: [number, number];
  hole: { x: number; y: number };
  turnSeat: 0 | 1;
}

export const miniGolfAdapter: GameAdapter<GolfState, GolfState> = {
  id: 'mini-golf',
  name: 'Mini Golf',
  createInitialState(players, starterSeat) {
    return {
      state: {
        balls: [{ x: 0.14, y: 0.5, done: false }, { x: 0.14, y: 0.58, done: false }],
        strokes: [0, 0],
        hole: { x: 0.85, y: 0.45 },
        turnSeat: starterSeat,
      },
      currentTurnParticipantId: players[starterSeat].participantId,
    };
  },
  applyAction(state, action, ctx) {
    if (ctx.seat !== state.turnSeat) return { ok: false, code: 'GAME_NOT_YOUR_TURN', message: 'Wait for your turn.' };
    const angle = Number(action['angle']);
    const power = Math.max(0.1, Math.min(1, Number(action['power'])));
    if (!Number.isFinite(angle) || !Number.isFinite(power)) return { ok: false, code: 'GAME_INVALID_ACTION', message: 'Invalid shot.' };

    const balls: GolfState['balls'] = [{ ...state.balls[0] }, { ...state.balls[1] }];
    const strokes: [number, number] = [...state.strokes] as [number, number];
    const b = balls[ctx.seat];
    b.x = Math.max(0.06, Math.min(0.94, b.x + Math.cos(angle) * power * 0.42));
    b.y = Math.max(0.1, Math.min(0.9, b.y + Math.sin(angle) * power * 0.42));
    strokes[ctx.seat] += 1;

    if (Math.hypot(b.x - state.hole.x, b.y - state.hole.y) <= 0.075) {
      b.x = state.hole.x; b.y = state.hole.y; b.done = true;
    }

    const bothDone = balls[0].done && balls[1].done;
    const other: 0 | 1 = ctx.seat === 0 ? 1 : 0;
    const nextSeat: 0 | 1 = balls[other].done ? ctx.seat : other;
    const winner = bothDone
      ? strokes[0] === strokes[1]
        ? null
        : strokes[0] < strokes[1]
          ? ctx.players[0].participantId
          : ctx.players[1].participantId
      : null;

    return {
      ok: true,
      state: { ...state, balls, strokes, turnSeat: nextSeat },
      scores: strokes,
      status: bothDone ? 'completed' : 'active',
      winnerParticipantId: winner,
      isDraw: bothDone && winner === null,
      currentTurnParticipantId: bothDone ? null : ctx.players[nextSeat].participantId,
    };
  },
  getView(state) {
    return state;
  },
};
