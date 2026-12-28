import { z } from 'zod';
import { EXPERIENCES, ROOM_LIMITS } from './constants.js';

export const roomIdSchema = z
  .string()
  .trim()
  .regex(ROOM_LIMITS.ROOM_ID_REGEX, 'Invalid room code format');

export const displayNameSchema = z
  .string()
  .trim()
  .min(ROOM_LIMITS.MIN_DISPLAY_NAME_LENGTH, 'Please enter a display name')
  .max(ROOM_LIMITS.MAX_DISPLAY_NAME_LENGTH, `Display name must be ${ROOM_LIMITS.MAX_DISPLAY_NAME_LENGTH} characters or fewer`);

export const createRoomBodySchema = z.object({
  roomName: z
    .string()
    .trim()
    .max(ROOM_LIMITS.MAX_ROOM_NAME_LENGTH, `Room name must be ${ROOM_LIMITS.MAX_ROOM_NAME_LENGTH} characters or fewer`)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
});

export const joinRoomPayloadSchema = z.object({
  roomId: roomIdSchema,
  displayName: displayNameSchema,
  reconnectToken: z.string().trim().min(16).max(128).optional(),
  approvalToken: z.string().trim().min(16).max(128).optional(),
  media: z
    .object({
      audioEnabled: z.boolean(),
      videoEnabled: z.boolean(),
      camStreamId: z.string().max(128).nullable(),
    })
    .optional(),
});

export const rtcDescriptionSchema = z.object({
  to: z.string().min(8).max(64).optional(),
  description: z.object({
    type: z.enum(['offer', 'answer']),
    sdp: z.string().min(1).max(ROOM_LIMITS.MAX_SDP_LENGTH),
  }),
});

export const rtcIceCandidateSchema = z.object({
  to: z.string().min(8).max(64).optional(),
  candidate: z.object({
    candidate: z.string().max(ROOM_LIMITS.MAX_CANDIDATE_LENGTH),
    sdpMid: z.string().max(64).nullable(),
    sdpMLineIndex: z.number().int().min(0).max(64).nullable(),
    usernameFragment: z.string().max(256).nullable().optional(),
  }),
});

export const mediaStateSchema = z.object({
  audioEnabled: z.boolean(),
  videoEnabled: z.boolean(),
  camStreamId: z.string().max(128).nullable(),
});

export const screenShareStartSchema = z.object({
  screenStreamId: z.string().min(1).max(128),
  hasAudio: z.boolean(),
  surface: z.enum(['browser', 'window', 'monitor', 'unknown']).default('unknown'),
});

export const experienceChangeSchema = z.object({
  experience: z.enum(EXPERIENCES),
});

export const playableGameIdSchema = z.enum([
  'truth-or-dare',
  'would-you-rather',
  'never-have-i-ever',
  'two-truths-lie',
  'deep-talk',
  'how-well-know-me',
  'emoji-challenge',
  'tic-tac-toe',
  'rps',
  'connect-four',
  'memory-match',
  'ludo',
  'chess',
  'draw-guess',
  'pong',
  'snake-battle',
  'traffic-dodge',
  'mini-golf',
  'air-hockey',
  'mini-racing',
  'pomodoro',
  'study-together',
  'virtual-coffee',
  'whiteboard',
  'shared-notes',
  'bucket-list',
  'virtual-date',
  'quizzes',
]);

export const gameInviteSchema = z.object({
  gameId: playableGameIdSchema,
});

export const gameRespondInviteSchema = z.object({
  gameSessionId: z.string().min(6).max(64),
  accept: z.boolean(),
});

export const gameCancelInviteSchema = z.object({
  gameSessionId: z.string().min(6).max(64),
});

export const gameActionSchema = z.object({
  gameSessionId: z.string().min(6).max(64),
  eventId: z.string().min(4).max(80),
  expectedVersion: z.number().int().min(1),
  action: z.record(z.string(), z.unknown()),
});

export const gameRematchSchema = z.object({
  gameSessionId: z.string().min(6).max(64),
  eventId: z.string().min(4).max(80),
});

export const drawStrokeSchema = z.object({
  id: z.string().min(1).max(64),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  size: z.number().min(1).max(24),
  eraser: z.boolean(),
  points: z
    .array(z.object({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }))
    .min(1)
    .max(160),
});

export const chatSendSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty.').max(500, 'Message must be 500 characters or fewer.'),
});

export const roomControlsSchema = z.object({
  locked: z.boolean().optional(),
  waitingRoomEnabled: z.boolean().optional(),
});

export const respondWaitingSchema = z.object({
  knockId: z.string().min(4).max(64),
  approve: z.boolean(),
});
