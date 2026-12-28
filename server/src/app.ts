import http from 'node:http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server as IOServer } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '@aikya/shared';
import { loadConfig, type ServerConfig } from './config/env.js';
import { InMemoryRoomStore } from './rooms/inMemoryRoomStore.js';
import { createRoomRouter } from './routes/roomRoutes.js';
import { createAccountRouter } from './routes/accountRoutes.js';
import { createRoomApiLimiter, errorHandler } from './middleware/security.js';
import { createSupabaseTokenVerifier, type TokenVerifier } from './middleware/auth.js';
import { registerSignalingHandlers } from './sockets/registerSignalingHandlers.js';
import { createGameSessionManager } from './games/registry.js';
import type { GameSessionManager } from './games/engine/gameSessionManager.js';
import { getServerSupabaseClient } from './services/persistence/supabaseClient.js';
import { SupabasePersistenceRepository } from './services/persistence/supabasePersistence.js';
import type { IPersistenceRepository } from './services/persistence/types.js';
import { logger } from './utils/logger.js';

export interface ServerAppDependencies {
  persistence?: IPersistenceRepository | null;
  tokenVerifier?: TokenVerifier | null;
}

export interface AikyaServerInstance {
  app: express.Express;
  server: http.Server;
  io: IOServer<ClientToServerEvents, ServerToClientEvents>;
  roomStore: InMemoryRoomStore;
  gameManager: GameSessionManager;
  persistence: IPersistenceRepository | null;
  config: ServerConfig;
  close: () => Promise<void>;
}

const SENSITIVE_SOCIAL_GAMES = new Set([
  'truth-or-dare',
  'would-you-rather',
  'never-have-i-ever',
  'two-truths-lie',
  'deep-talk',
  'deck-friends',
]);

export function createServerApp(
  overrides?: Partial<ServerConfig>,
  graceMsOverride?: number,
  deps?: ServerAppDependencies,
): AikyaServerInstance {
  const config: ServerConfig = { ...loadConfig(), ...overrides };
  const app = express();
  app.disable('x-powered-by');
  // Explicit hop count only (0 = disabled for local dev; never set blind `true`).
  app.set('trust proxy', config.TRUST_PROXY_HOPS > 0 ? config.TRUST_PROXY_HOPS : false);

  const supabaseClient = deps?.persistence === undefined ? getServerSupabaseClient(config) : null;
  const persistence: IPersistenceRepository | null =
    deps?.persistence !== undefined
      ? deps.persistence
      : supabaseClient
        ? new SupabasePersistenceRepository(supabaseClient)
        : null;
  const tokenVerifier: TokenVerifier | null =
    deps?.tokenVerifier !== undefined ? deps.tokenVerifier : createSupabaseTokenVerifier(supabaseClient);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error('Origin not allowed by CORS policy'));
      },
      credentials: false,
    }),
  );
  app.use(express.json({ limit: '32kb' }));

  const roomStore = new InMemoryRoomStore(config.ROOM_TTL_MS, graceMsOverride);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'aikya-signaling',
      persistence: persistence ? 'supabase' : 'unconfigured',
      timestamp: new Date().toISOString(),
    });
  });

  const apiLimiter = createRoomApiLimiter(config);
  // Mount rate limiter ONCE so /api/account/* requests are not double-counted
  app.use('/api', apiLimiter);
  app.use('/api', createRoomRouter(roomStore));
  app.use('/api', createAccountRouter(persistence, tokenVerifier));
  app.use(errorHandler);

  const server = http.createServer(app);
  const io = new IOServer<ClientToServerEvents, ServerToClientEvents>(server, {
    cors: {
      origin: config.allowedOrigins,
      methods: ['GET', 'POST'],
    },
    maxHttpBufferSize: 256 * 1024,
    pingInterval: 25_000,
    pingTimeout: 20_000,
  });

  const gameManager = createGameSessionManager(
    (roomId, getSnapshotFor) => {
      const room = roomStore.getRoom(roomId);
      if (!room) return;
      for (const p of room.participants.values()) {
        if (!p.socketId) continue;
        const snap = getSnapshotFor(p.id);
        if (snap) io.to(p.socketId).emit('game:snapshot', snap);
      }
    },
    { enableAdultDeck: config.ENABLE_ADULT_DECK },
  );

  // Optional non-blocking persistence hook for completed competitive/eligible games.
  // Never persists sensitive conversation answers or Truth or Dare disclosures.
  gameManager.setOnGameCompleted((event) => {
    if (!persistence) return;
    if (SENSITIVE_SOCIAL_GAMES.has(event.gameId)) return;
    const room = roomStore.getRoom(event.roomId);
    const p0 = room?.participants.get(event.players[0].participantId);
    const p1 = room?.participants.get(event.players[1].participantId);
    const user0 = p0?.registeredUserId ?? null;
    const user1 = p1?.registeredUserId ?? null;
    if (!user0 && !user1) return; // Skip purely ephemeral guest-only matches

    const resultFor = (pid: string): 'win' | 'loss' | 'draw' | 'completed' => {
      if (event.isDraw) return 'draw';
      if (!event.winnerParticipantId) return 'completed';
      return event.winnerParticipantId === pid ? 'win' : 'loss';
    };

    void persistence
      .recordCompletedGame({
        sessionRef: event.gameSessionId,
        gameSlug: event.gameId,
        rulesVersion: '1.0.0',
        startedAt: new Date(event.startedAt).toISOString(),
        completedAt: new Date(event.completedAt).toISOString(),
        durationSeconds: Math.max(0, Math.round((event.completedAt - event.startedAt) / 1000)),
        isDraw: event.isDraw,
        winnerParticipantRef: event.winnerParticipantId,
        participants: [
          {
            userId: user0,
            participantReference: event.players[0].participantId,
            role: 'seat_0',
            score: event.players[0].score,
            result: resultFor(event.players[0].participantId),
          },
          {
            userId: user1,
            participantReference: event.players[1].participantId,
            role: 'seat_1',
            score: event.players[1].score,
            result: resultFor(event.players[1].participantId),
          },
        ],
      })
      .catch((err) => {
        logger.error('Non-blocking game persistence failed', err);
      });
  });

  registerSignalingHandlers(io, roomStore, gameManager, tokenVerifier);

  const cleanupTimer = setInterval(() => {
    const { expiredRooms, evictedParticipants, expiredWaiting } = roomStore.cleanupExpired();
    for (const roomId of expiredRooms) {
      gameManager.exitGame(roomId);
    }
    for (const item of evictedParticipants) {
      const ended = gameManager.exitGame(item.roomId);
      if (ended.gameSessionId) {
        io.to(item.roomId).emit('game:ended', { gameSessionId: ended.gameSessionId, reason: 'abandoned' });
      }
      io.to(item.roomId).emit('room:peer-left', {
        participantId: item.participantId,
        reason: 'expired',
      });
      if (item.screenReset) {
        const room = roomStore.getRoom(item.roomId);
        if (room) io.to(item.roomId).emit('room:screen-changed', { ...room.screenShare });
      }
    }
    for (const w of expiredWaiting) {
      io.to(w.entry.socketId).emit('room:waiting-resolved', {
        knockId: w.entry.knockId,
        status: 'expired',
        message: 'Your join request expired. Please try again.',
      });
      if (w.hostSocketId) {
        io.to(w.hostSocketId).emit('room:waiting-list', { waiting: w.remaining });
      }
    }
  }, 10_000);
  cleanupTimer.unref();

  const close = () =>
    new Promise<void>((resolve, reject) => {
      clearInterval(cleanupTimer);
      io.close(() => {
        server.close((err) => {
          if (err && (err as NodeJS.ErrnoException).code !== 'ERR_SERVER_NOT_RUNNING') {
            reject(err);
          } else {
            resolve();
          }
        });
      });
    });

  return { app, server, io, roomStore, gameManager, persistence, config, close };
}
