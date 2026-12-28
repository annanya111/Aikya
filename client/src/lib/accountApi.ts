import type {
  FriendshipRecord,
  GameHistoryEntry,
  PersistenceStatus,
  PersonalGameStats,
  PublicProfileSummary,
  SavedBucketItem,
  SavedSharedNote,
  SharedSpaceInvitation,
  SharedSpaceSummary,
  UserPreferences,
  UserProfile,
} from '@aikya/shared';
import { CLIENT_CONFIG } from './config';
import { getCachedAccessToken } from './supabase';

export class AccountApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AccountApiError';
    this.status = status;
    this.code = code;
  }
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getCachedAccessToken();
  const headers = new Headers(init?.headers);
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const url = `${CLIENT_CONFIG.apiBaseUrl}/api${path}`;
  const res = await fetch(url, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const payload = (await res.json().catch(() => ({}))) as { error?: { code?: string; message?: string } };
  if (!res.ok) {
    throw new AccountApiError(
      res.status,
      payload.error?.code ?? 'REQUEST_FAILED',
      payload.error?.message ?? 'Could not complete the request.',
    );
  }
  return payload as T;
}

export const accountApi = {
  getPersistenceStatus: () => apiFetch<PersistenceStatus>('/persistence/status'),

  getProfile: () => apiFetch<{ profile: UserProfile }>('/account/profile').then((r) => r.profile),
  updateProfile: (patch: { username?: string; displayName?: string; bio?: string; avatarUrl?: string | null }) =>
    apiFetch<{ profile: UserProfile }>('/account/profile', { method: 'PATCH', body: JSON.stringify(patch) }).then((r) => r.profile),

  getPreferences: () => apiFetch<{ preferences: UserPreferences }>('/account/preferences').then((r) => r.preferences),
  updatePreferences: (patch: Partial<Omit<UserPreferences, 'userId' | 'updatedAt'>>) =>
    apiFetch<{ preferences: UserPreferences }>('/account/preferences', { method: 'PATCH', body: JSON.stringify(patch) }).then((r) => r.preferences),

  listFavourites: () => apiFetch<{ favourites: string[] }>('/account/favourites').then((r) => r.favourites),
  addFavourite: (gameSlug: string) =>
    apiFetch<{ favourites: string[] }>('/account/favourites', { method: 'POST', body: JSON.stringify({ gameSlug }) }).then((r) => r.favourites),
  removeFavourite: (gameSlug: string) =>
    apiFetch<{ favourites: string[] }>(`/account/favourites/${encodeURIComponent(gameSlug)}`, { method: 'DELETE' }).then((r) => r.favourites),

  listHistory: (limit = 50) => apiFetch<{ history: GameHistoryEntry[] }>(`/account/history?limit=${limit}`).then((r) => r.history),
  getStats: () => apiFetch<{ stats: PersonalGameStats }>('/account/stats').then((r) => r.stats),

  searchPeople: (q: string) =>
    apiFetch<{ results: PublicProfileSummary[] }>(`/account/people/search?q=${encodeURIComponent(q)}`).then((r) => r.results),
  listFriendships: () => apiFetch<{ friendships: FriendshipRecord[] }>('/account/friends').then((r) => r.friendships),
  sendFriendRequest: (recipientId: string) =>
    apiFetch<{ friendship: FriendshipRecord }>('/account/friends/requests', { method: 'POST', body: JSON.stringify({ recipientId }) }).then((r) => r.friendship),
  respondFriendRequest: (friendshipId: string, action: 'accept' | 'reject' | 'block') =>
    apiFetch<{ friendship: FriendshipRecord }>(`/account/friends/${friendshipId}`, { method: 'PATCH', body: JSON.stringify({ action }) }).then((r) => r.friendship),
  removeFriendship: (friendshipId: string) =>
    apiFetch<void>(`/account/friends/${friendshipId}`, { method: 'DELETE' }),

  listSpaces: () =>
    apiFetch<{ spaces: SharedSpaceSummary[]; invitations: SharedSpaceInvitation[] }>('/account/spaces'),
  createSpace: (name: string) =>
    apiFetch<{ space: SharedSpaceSummary }>('/account/spaces', { method: 'POST', body: JSON.stringify({ name }) }).then((r) => r.space),
  getSpaceDetail: (spaceId: string) =>
    apiFetch<{ space: SharedSpaceSummary; notes: SavedSharedNote[]; bucketItems: SavedBucketItem[] }>(`/account/spaces/${spaceId}`),
  inviteToSpace: (spaceId: string, invitedUserId: string) =>
    apiFetch<{ invitation: SharedSpaceInvitation }>(`/account/spaces/${spaceId}/invitations`, {
      method: 'POST',
      body: JSON.stringify({ invitedUserId }),
    }).then((r) => r.invitation),
  respondSpaceInvite: (invitationId: string, accept: boolean) =>
    apiFetch<{ invitation: SharedSpaceInvitation }>(`/account/spaces/invitations/${invitationId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ accept }),
    }).then((r) => r.invitation),
  leaveSpace: (spaceId: string) =>
    apiFetch<void>(`/account/spaces/${spaceId}/leave`, { method: 'POST' }),

  createNote: (spaceId: string, input: { title: string; content: string }) =>
    apiFetch<{ note: SavedSharedNote }>(`/account/spaces/${spaceId}/notes`, { method: 'POST', body: JSON.stringify(input) }).then((r) => r.note),
  updateNote: (spaceId: string, noteId: string, input: { title?: string; content?: string; expectedVersion: number }) =>
    apiFetch<{ note: SavedSharedNote }>(`/account/spaces/${spaceId}/notes/${noteId}`, { method: 'PATCH', body: JSON.stringify(input) }).then((r) => r.note),
  deleteNote: (spaceId: string, noteId: string) =>
    apiFetch<void>(`/account/spaces/${spaceId}/notes/${noteId}`, { method: 'DELETE' }),

  createBucketItem: (spaceId: string, input: { title: string; description: string }) =>
    apiFetch<{ item: SavedBucketItem }>(`/account/spaces/${spaceId}/bucket-list`, { method: 'POST', body: JSON.stringify(input) }).then((r) => r.item),
  updateBucketItem: (spaceId: string, itemId: string, input: { title?: string; description?: string; isCompleted?: boolean }) =>
    apiFetch<{ item: SavedBucketItem }>(`/account/spaces/${spaceId}/bucket-list/${itemId}`, { method: 'PATCH', body: JSON.stringify(input) }).then((r) => r.item),
  deleteBucketItem: (spaceId: string, itemId: string) =>
    apiFetch<void>(`/account/spaces/${spaceId}/bucket-list/${itemId}`, { method: 'DELETE' }),

  deleteAccount: () => apiFetch<void>('/account/me', { method: 'DELETE' }),
};
