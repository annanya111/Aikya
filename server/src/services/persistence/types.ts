import type {
  FriendshipRecord,
  GameHistoryEntry,
  PersistenceStatus,
  PersonalGameStats,
  PlayableGameId,
  PublicProfileSummary,
  SavedBucketItem,
  SavedSharedNote,
  SharedSpaceInvitation,
  SharedSpaceSummary,
  UserPreferences,
  UserProfile,
} from '@aikya/shared';

export type PersistenceErrorCode =
  | 'UNCONFIGURED'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'UPSTREAM_ERROR';

export class PersistenceError extends Error {
  readonly code: PersistenceErrorCode;
  readonly httpStatus: number;

  constructor(code: PersistenceErrorCode, message: string, httpStatus?: number) {
    super(message);
    this.name = 'PersistenceError';
    this.code = code;
    this.httpStatus =
      httpStatus ??
      (code === 'UNCONFIGURED'
        ? 503
        : code === 'NOT_FOUND'
          ? 404
          : code === 'FORBIDDEN'
            ? 403
            : code === 'CONFLICT'
              ? 409
              : code === 'VALIDATION'
                ? 400
                : 502);
  }
}

export interface CompletedGameParticipantRecord {
  userId: string | null;
  participantReference: string;
  role: 'seat_0' | 'seat_1';
  score: number;
  result: 'win' | 'loss' | 'draw' | 'completed';
}

export interface CompletedGamePersistPayload {
  /** External idempotency reference (in-memory session ID). */
  sessionRef: string;
  gameSlug: PlayableGameId;
  sharedSpaceId?: string | null;
  rulesVersion: string;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  isDraw: boolean;
  winnerParticipantRef: string | null;
  participants: [CompletedGameParticipantRecord, CompletedGameParticipantRecord];
}

export interface IPersistenceRepository {
  getStatus(): PersistenceStatus;

  // Profiles & Preferences
  getProfile(userId: string): Promise<UserProfile | null>;
  updateProfile(
    userId: string,
    patch: { username?: string; displayName?: string; bio?: string; avatarUrl?: string | null },
  ): Promise<UserProfile>;
  searchProfilesByUsername(query: string, excludeUserId: string, limit?: number): Promise<PublicProfileSummary[]>;
  getPreferences(userId: string): Promise<UserPreferences>;
  updatePreferences(
    userId: string,
    patch: {
      appearanceTheme?: 'daylight' | 'moonlight';
      preferredQualityMode?: 'auto' | 'cinema' | 'gaming' | 'meeting' | 'lite';
      preferredVoiceVolume?: number;
      preferredMediaVolume?: number;
      preferredGameVolume?: number;
      reducedMotion?: boolean;
      notificationPreferences?: { invites: boolean; friendRequests: boolean };
    },
  ): Promise<UserPreferences>;

  // Favourites
  listFavouriteGames(userId: string): Promise<string[]>;
  addFavouriteGame(userId: string, gameSlug: string): Promise<string[]>;
  removeFavouriteGame(userId: string, gameSlug: string): Promise<string[]>;

  // Friendships ("My People")
  listFriendships(userId: string): Promise<FriendshipRecord[]>;
  sendFriendRequest(requesterId: string, recipientId: string): Promise<FriendshipRecord>;
  respondToFriendRequest(
    userId: string,
    friendshipId: string,
    action: 'accept' | 'reject' | 'block',
  ): Promise<FriendshipRecord>;
  removeFriendship(userId: string, friendshipId: string): Promise<void>;

  // Private Shared Spaces ("Our Space") — max 2 members
  listSpaces(userId: string): Promise<SharedSpaceSummary[]>;
  getSpace(userId: string, spaceId: string): Promise<SharedSpaceSummary>;
  createSpace(userId: string, name: string): Promise<SharedSpaceSummary>;
  listSpaceInvitations(userId: string): Promise<SharedSpaceInvitation[]>;
  inviteToSpace(userId: string, spaceId: string, invitedUserId: string): Promise<SharedSpaceInvitation>;
  respondToSpaceInvitation(userId: string, invitationId: string, accept: boolean): Promise<SharedSpaceInvitation>;
  leaveSpace(userId: string, spaceId: string): Promise<void>;

  // Shared Notes (optimistic concurrency via version)
  listNotes(userId: string, spaceId: string): Promise<SavedSharedNote[]>;
  createNote(userId: string, spaceId: string, input: { title: string; content: string }): Promise<SavedSharedNote>;
  updateNote(
    userId: string,
    spaceId: string,
    noteId: string,
    input: { title?: string; content?: string; expectedVersion: number },
  ): Promise<SavedSharedNote>;
  deleteNote(userId: string, spaceId: string, noteId: string): Promise<void>;

  // Shared Bucket List
  listBucketItems(userId: string, spaceId: string): Promise<SavedBucketItem[]>;
  createBucketItem(
    userId: string,
    spaceId: string,
    input: { title: string; description: string },
  ): Promise<SavedBucketItem>;
  updateBucketItem(
    userId: string,
    spaceId: string,
    itemId: string,
    input: { title?: string; description?: string; isCompleted?: boolean },
  ): Promise<SavedBucketItem>;
  deleteBucketItem(userId: string, spaceId: string, itemId: string): Promise<void>;

  // Completed Game History & Stats (idempotent, never stores sensitive conversation answers)
  recordCompletedGame(payload: CompletedGamePersistPayload): Promise<{ persisted: boolean; duplicate?: boolean }>;
  listGameHistory(userId: string, limit?: number): Promise<GameHistoryEntry[]>;
  getPersonalStats(userId: string): Promise<PersonalGameStats>;

  // Account deletion
  deleteAccount(userId: string): Promise<void>;
}
