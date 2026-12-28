import { Router } from 'express';
import {
  createRoomBodySchema,
  ERROR_CODES,
  roomIdSchema,
  type CreateRoomResponse,
  type RoomPublicStatus,
} from '@aikya/shared';
import type { InMemoryRoomStore } from '../rooms/inMemoryRoomStore.js';

export function createRoomRouter(roomStore: InMemoryRoomStore): Router {
  const router = Router();

  router.post('/rooms', (req, res) => {
    const parsed = createRoomBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: ERROR_CODES.VALIDATION_ERROR,
          message: parsed.error.issues[0]?.message ?? 'Invalid room details.',
        },
      });
      return;
    }

    const room = roomStore.createRoom(parsed.data.roomName);
    const body: CreateRoomResponse = {
      roomId: room.roomId,
      roomName: room.roomName,
      expiresAt: new Date(room.expiresAt).toISOString(),
      maxParticipants: 2,
    };
    res.status(201).json(body);
  });

  router.get('/rooms/:roomId', (req, res) => {
    const parsedId = roomIdSchema.safeParse(req.params['roomId']);
    if (!parsedId.success) {
      res.status(400).json({
        error: {
          code: ERROR_CODES.INVALID_ROOM_ID,
          message: 'That room link does not look valid.',
        },
      });
      return;
    }

    const status: RoomPublicStatus = roomStore.getPublicStatus(parsedId.data);
    if (!status.exists) {
      res.status(status.expired ? 410 : 404).json({
        ...status,
        error: {
          code: status.expired ? ERROR_CODES.ROOM_EXPIRED : ERROR_CODES.ROOM_NOT_FOUND,
          message: status.expired
            ? 'This room has expired. Create a fresh room to reconnect.'
            : 'We could not find that room. Double-check the invitation link.',
        },
      });
      return;
    }

    res.json(status);
  });

  return router;
}
