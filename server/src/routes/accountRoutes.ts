import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  createBucketItemSchema,
  createNoteSchema,
  createSharedSpaceSchema,
  favouriteGameSchema,
  friendRequestSchema,
  friendRespondSchema,
  inviteToSpaceSchema,
  playableGameIdSchema,
  respondSpaceInviteSchema,
  updateBucketItemSchema,
  updateNoteSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from '@aikya/shared';
import { createRequireAuth, type TokenVerifier } from '../middleware/auth.js';
import { PersistenceError, type IPersistenceRepository } from '../services/persistence/types.js';
import { logger } from '../utils/logger.js';

const uuidParam = z.uuid('Invalid identifier.');

function handlePersistenceError(err: unknown, res: Response): void {
  if (err instanceof PersistenceError) {
    res.status(err.httpStatus).json({ error: { code: err.code, message: err.message } });
    return;
  }
  logger.error('Account API error', err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } });
}

type AsyncHandler = (req: Request, res: Response, userId: string) => Promise<void>;

function wrapAuthed(fn: AsyncHandler) {
  return async (req: Request, res: Response, _next: NextFunction): Promise<void> => {
    const userId = req.authUser?.id;
    if (!userId) {
      res.status(401).json({ error: { code: 'UNAUTHENTICATED', message: 'Please sign in first.' } });
      return;
    }
    try {
      await fn(req, res, userId);
    } catch (err) {
      handlePersistenceError(err, res);
    }
  };
}

export function createAccountRouter(
  repo: IPersistenceRepository | null,
  tokenVerifier: TokenVerifier | null,
): Router {
  const router = Router();
  const configured = Boolean(repo && tokenVerifier);

  router.get('/persistence/status', (_req, res) => {
    res.json(repo ? repo.getStatus() : { configured: false, mode: 'unconfigured' });
  });

  const requireAuth = createRequireAuth(tokenVerifier, configured);
  const authed = Router();
  authed.use(requireAuth);

  // Profiles
  authed.get(
    '/profile',
    wrapAuthed(async (_req, res, userId) => {
      const profile = await repo!.getProfile(userId);
      if (!profile) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Profile not found.' } });
        return;
      }
      res.json({ profile });
    }),
  );

  authed.patch(
    '/profile',
    wrapAuthed(async (req, res, userId) => {
      const parsed = updateProfileSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid profile update.' } });
        return;
      }
      const profile = await repo!.updateProfile(userId, parsed.data);
      res.json({ profile });
    }),
  );

  // Preferences
  authed.get(
    '/preferences',
    wrapAuthed(async (_req, res, userId) => {
      const preferences = await repo!.getPreferences(userId);
      res.json({ preferences });
    }),
  );

  authed.patch(
    '/preferences',
    wrapAuthed(async (req, res, userId) => {
      const parsed = updatePreferencesSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid preferences.' } });
        return;
      }
      const preferences = await repo!.updatePreferences(userId, parsed.data);
      res.json({ preferences });
    }),
  );

  // Favourites
  authed.get(
    '/favourites',
    wrapAuthed(async (_req, res, userId) => {
      const favourites = await repo!.listFavouriteGames(userId);
      res.json({ favourites });
    }),
  );

  authed.post(
    '/favourites',
    wrapAuthed(async (req, res, userId) => {
      const parsed = favouriteGameSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid game identifier.' } });
        return;
      }
      const favourites = await repo!.addFavouriteGame(userId, parsed.data.gameSlug);
      res.status(201).json({ favourites });
    }),
  );

  authed.delete(
    '/favourites/:gameSlug',
    wrapAuthed(async (req, res, userId) => {
      const parsed = playableGameIdSchema.safeParse(req.params['gameSlug']);
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid game identifier.' } });
        return;
      }
      const favourites = await repo!.removeFavouriteGame(userId, parsed.data);
      res.json({ favourites });
    }),
  );

  // Game History & Derived Personal Stats
  authed.get(
    '/history',
    wrapAuthed(async (req, res, userId) => {
      const rawLimit = Number(req.query['limit'] ?? 50);
      const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 50;
      const history = await repo!.listGameHistory(userId, limit);
      res.json({ history });
    }),
  );

  authed.get(
    '/stats',
    wrapAuthed(async (_req, res, userId) => {
      const stats = await repo!.getPersonalStats(userId);
      res.json({ stats });
    }),
  );

  // People Search (public summary only — never emails or private data)
  authed.get(
    '/people/search',
    wrapAuthed(async (req, res, userId) => {
      const q = String(req.query['q'] ?? '').trim();
      if (q.length < 2) {
        res.json({ results: [] });
        return;
      }
      const results = await repo!.searchProfilesByUsername(q, userId, 15);
      res.json({ results });
    }),
  );

  // Friendships
  authed.get(
    '/friends',
    wrapAuthed(async (_req, res, userId) => {
      const friendships = await repo!.listFriendships(userId);
      res.json({ friendships });
    }),
  );

  authed.post(
    '/friends/requests',
    wrapAuthed(async (req, res, userId) => {
      const parsed = friendRequestSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid request.' } });
        return;
      }
      const friendship = await repo!.sendFriendRequest(userId, parsed.data.recipientId);
      res.status(201).json({ friendship });
    }),
  );

  authed.patch(
    '/friends/:friendshipId',
    wrapAuthed(async (req, res, userId) => {
      const fid = uuidParam.safeParse(req.params['friendshipId']);
      const parsed = friendRespondSchema.safeParse(req.body ?? {});
      if (!fid.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid friend response.' } });
        return;
      }
      const friendship = await repo!.respondToFriendRequest(userId, fid.data, parsed.data.action);
      res.json({ friendship });
    }),
  );

  authed.delete(
    '/friends/:friendshipId',
    wrapAuthed(async (req, res, userId) => {
      const fid = uuidParam.safeParse(req.params['friendshipId']);
      if (!fid.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid friendship id.' } });
        return;
      }
      await repo!.removeFriendship(userId, fid.data);
      res.status(204).send();
    }),
  );

  // Shared Spaces ("Our Space")
  authed.get(
    '/spaces',
    wrapAuthed(async (_req, res, userId) => {
      const [spaces, invitations] = await Promise.all([
        repo!.listSpaces(userId),
        repo!.listSpaceInvitations(userId),
      ]);
      res.json({ spaces, invitations });
    }),
  );

  authed.post(
    '/spaces',
    wrapAuthed(async (req, res, userId) => {
      const parsed = createSharedSpaceSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message ?? 'Invalid space name.' } });
        return;
      }
      const space = await repo!.createSpace(userId, parsed.data.name);
      res.status(201).json({ space });
    }),
  );

  authed.get(
    '/spaces/:spaceId',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      if (!sid.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid space id.' } });
        return;
      }
      const [space, notes, bucketItems] = await Promise.all([
        repo!.getSpace(userId, sid.data),
        repo!.listNotes(userId, sid.data),
        repo!.listBucketItems(userId, sid.data),
      ]);
      res.json({ space, notes, bucketItems });
    }),
  );

  authed.post(
    '/spaces/:spaceId/invitations',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const parsed = inviteToSpaceSchema.safeParse(req.body ?? {});
      if (!sid.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid invitation request.' } });
        return;
      }
      const invitation = await repo!.inviteToSpace(userId, sid.data, parsed.data.invitedUserId);
      res.status(201).json({ invitation });
    }),
  );

  authed.post(
    '/spaces/invitations/:invitationId/respond',
    wrapAuthed(async (req, res, userId) => {
      const invId = uuidParam.safeParse(req.params['invitationId']);
      const parsed = respondSpaceInviteSchema.safeParse(req.body ?? {});
      if (!invId.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid invitation response.' } });
        return;
      }
      const invitation = await repo!.respondToSpaceInvitation(userId, invId.data, parsed.data.accept);
      res.json({ invitation });
    }),
  );

  authed.post(
    '/spaces/:spaceId/leave',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      if (!sid.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid space id.' } });
        return;
      }
      await repo!.leaveSpace(userId, sid.data);
      res.status(204).send();
    }),
  );

  // Shared Notes
  authed.post(
    '/spaces/:spaceId/notes',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const parsed = createNoteSchema.safeParse(req.body ?? {});
      if (!sid.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: parsed.success ? 'Invalid space id.' : parsed.error.issues[0]?.message ?? 'Invalid note.' } });
        return;
      }
      const note = await repo!.createNote(userId, sid.data, parsed.data);
      res.status(201).json({ note });
    }),
  );

  authed.patch(
    '/spaces/:spaceId/notes/:noteId',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const nid = uuidParam.safeParse(req.params['noteId']);
      const parsed = updateNoteSchema.safeParse(req.body ?? {});
      if (!sid.success || !nid.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid note update.' } });
        return;
      }
      const note = await repo!.updateNote(userId, sid.data, nid.data, parsed.data);
      res.json({ note });
    }),
  );

  authed.delete(
    '/spaces/:spaceId/notes/:noteId',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const nid = uuidParam.safeParse(req.params['noteId']);
      if (!sid.success || !nid.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid identifier.' } });
        return;
      }
      await repo!.deleteNote(userId, sid.data, nid.data);
      res.status(204).send();
    }),
  );

  // Shared Bucket List
  authed.post(
    '/spaces/:spaceId/bucket-list',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const parsed = createBucketItemSchema.safeParse(req.body ?? {});
      if (!sid.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid bucket list item.' } });
        return;
      }
      const item = await repo!.createBucketItem(userId, sid.data, parsed.data);
      res.status(201).json({ item });
    }),
  );

  authed.patch(
    '/spaces/:spaceId/bucket-list/:itemId',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const iid = uuidParam.safeParse(req.params['itemId']);
      const parsed = updateBucketItemSchema.safeParse(req.body ?? {});
      if (!sid.success || !iid.success || !parsed.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid bucket list update.' } });
        return;
      }
      const item = await repo!.updateBucketItem(userId, sid.data, iid.data, parsed.data);
      res.json({ item });
    }),
  );

  authed.delete(
    '/spaces/:spaceId/bucket-list/:itemId',
    wrapAuthed(async (req, res, userId) => {
      const sid = uuidParam.safeParse(req.params['spaceId']);
      const iid = uuidParam.safeParse(req.params['itemId']);
      if (!sid.success || !iid.success) {
        res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid identifier.' } });
        return;
      }
      await repo!.deleteBucketItem(userId, sid.data, iid.data);
      res.status(204).send();
    }),
  );

  // Account Deletion
  authed.delete(
    '/me',
    wrapAuthed(async (_req, res, userId) => {
      await repo!.deleteAccount(userId);
      res.status(204).send();
    }),
  );

  router.use('/account', authed);
  return router;
}
