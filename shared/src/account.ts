import { z } from 'zod';
import { playableGameIdSchema } from './schemas.js';

export type FriendshipStatus = 'pending' | 'accepted' | 'rejected' | 'blocked';
export type SpaceInviteStatus = 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';

export interface UserProfile {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicProfileSummary {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface UserPreferences {
  userId: string;
  appearanceTheme: 'daylight' | 'moonlight';
  preferredQualityMode: 'auto' | 'cinema' | 'gaming' | 'meeting' | 'lite';
  preferredVoiceVolume: number;
  preferredMediaVolume: number;
  preferredGameVolume: number;
  reducedMotion: boolean;
  notificationPreferences: {
    invites: boolean;
    friendRequests: boolean;
  };
  updatedAt: string;
}

export interface FriendshipRecord {
  id: string;
  requesterId: string;
  recipientId: string;
  status: FriendshipStatus;
  peer: PublicProfileSummary;
  isRequester: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SharedSpaceSummary {
  id: string;
  name: string;
  createdBy: string;
  role: 'owner' | 'member';
  partner: PublicProfileSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface SharedSpaceInvitation {
  id: string;
  sharedSpaceId: string;
  spaceName: string;
  invitedBy: PublicProfileSummary;
  invitedUser: PublicProfileSummary;
  status: SpaceInviteStatus;
  expiresAt: string;
  createdAt: string;
}

export interface SavedSharedNote {
  id: string;
  sharedSpaceId: string;
  createdBy: string | null;
  title: string;
  content: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface SavedBucketItem {
  id: string;
  sharedSpaceId: string;
  createdBy: string | null;
  title: string;
  description: string;
  isCompleted: boolean;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameHistoryEntry {
  sessionId: string;
  gameSlug: string;
  gameName: string;
  result: 'win' | 'loss' | 'draw' | 'completed';
  myScore: number;
  opponentScore: number;
  durationSeconds: number;
  sharedSpaceId: string | null;
  completedAt: string;
}

export interface PersonalGameStats {
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  byGame: Array<{
    gameSlug: string;
    gameName: string;
    matches: number;
    wins: number;
    losses: number;
    draws: number;
  }>;
}

export interface PersistenceStatus {
  configured: boolean;
  mode: 'supabase' | 'unconfigured';
}

// ============================================================================
// Zod Validation Schemas (Shared Client + Server)
// ============================================================================
export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,24}$/, 'Username must be 3–24 characters using lowercase letters, numbers, or underscores.');

export const updateProfileSchema = z.object({
  username: usernameSchema.optional(),
  displayName: z.string().trim().min(1).max(40).optional(),
  bio: z.string().trim().max(240).optional(),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .pipe(
      z
        .url('Avatar must be a valid URL.')
        .refine((u) => u.startsWith('https://') || u.startsWith('http://'), 'Only http/https avatar URLs are allowed.'),
    )
    .nullable()
    .optional(),
});

export const updatePreferencesSchema = z.object({
  appearanceTheme: z.enum(['daylight', 'moonlight']).optional(),
  preferredQualityMode: z.enum(['auto', 'cinema', 'gaming', 'meeting', 'lite']).optional(),
  preferredVoiceVolume: z.number().min(0).max(1).optional(),
  preferredMediaVolume: z.number().min(0).max(1).optional(),
  preferredGameVolume: z.number().min(0).max(1).optional(),
  reducedMotion: z.boolean().optional(),
  notificationPreferences: z
    .object({
      invites: z.boolean(),
      friendRequests: z.boolean(),
    })
    .optional(),
});

export const favouriteGameSchema = z.object({
  gameSlug: playableGameIdSchema,
});

export const friendRequestSchema = z.object({
  recipientId: z.uuid('Invalid user identifier.'),
});

export const friendRespondSchema = z.object({
  action: z.enum(['accept', 'reject', 'block']),
});

export const createSharedSpaceSchema = z.object({
  name: z.string().trim().min(1, 'Please enter a space name.').max(60),
});

export const inviteToSpaceSchema = z.object({
  invitedUserId: z.uuid('Invalid user identifier.'),
});

export const respondSpaceInviteSchema = z.object({
  accept: z.boolean(),
});

export const createNoteSchema = z.object({
  title: z.string().trim().min(1, 'Please enter a note title.').max(100),
  content: z.string().max(8000).default(''),
});

export const updateNoteSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  content: z.string().max(8000).optional(),
  expectedVersion: z.number().int().min(1),
});

export const createBucketItemSchema = z.object({
  title: z.string().trim().min(1, 'Please enter an activity title.').max(120),
  description: z.string().trim().max(400).default(''),
});

export const updateBucketItemSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(400).optional(),
  isCompleted: z.boolean().optional(),
});
