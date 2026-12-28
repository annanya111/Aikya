import crypto from 'node:crypto';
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
import {
  PersistenceError,
  type CompletedGamePersistPayload,
  type IPersistenceRepository,
} from './types.js';

interface InternalFriendship {
  id: string;
  requesterId: string;
  recipientId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'blocked';
  createdAt: string;
  updatedAt: string;
}

interface InternalSpace {
  id: string;
  name: string;
  createdBy: string;
  members: Map<string, { role: 'owner' | 'member'; status: 'active' | 'left'; joinedAt: string }>;
  createdAt: string;
  updatedAt: string;
}

interface InternalSpaceInvite {
  id: string;
  sharedSpaceId: string;
  invitedBy: string;
  invitedUserId: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'expired';
  expiresAt: string;
  createdAt: string;
}

interface InternalGameResult {
  sessionRef: string;
  gameSlug: string;
  gameName: string;
  sharedSpaceId: string | null;
  durationSeconds: number;
  completedAt: string;
  participants: Array<{
    userId: string | null;
    score: number;
    result: 'win' | 'loss' | 'draw' | 'completed';
  }>;
}

const GAME_NAMES: Record<string, string> = {
  ludo: 'Ludo',
  chess: 'Chess',
  'tic-tac-toe': 'Tic-Tac-Toe',
  rps: 'Rock Paper Scissors',
  'connect-four': 'Connect Four',
  'memory-match': 'Memory Match',
  'draw-guess': 'Draw and Guess',
  'truth-or-dare': 'Truth or Dare',
  'would-you-rather': 'Would You Rather',
  'never-have-i-ever': 'Never Have I Ever',
  'two-truths-lie': 'Two Truths and a Lie',
  'deep-talk': 'Deep Talk',
  'how-well-know-me': 'How Well Do You Know Me?',
  'emoji-challenge': 'Emoji Challenge',
  'deck-friends': 'Conversation Decks',
  'mini-racing': 'Mini Racing',
  'traffic-dodge': 'Traffic Dodge',
  pong: 'Pong',
  'snake-battle': 'Snake Battle',
  'air-hockey': 'Air Hockey',
  'mini-golf': 'Mini Golf',
  pomodoro: 'Pomodoro Timer',
  'study-together': 'Study Together',
  'virtual-coffee': 'Virtual Coffee',
  'virtual-date': 'Virtual Date',
  whiteboard: 'Shared Whiteboard',
  'shared-notes': 'Shared Notes',
  'bucket-list': 'Shared Bucket List',
  quizzes: 'Couples & Friends Quiz',
};

/**
 * MOCK / TEST-ONLY in-memory repository implementing IPersistenceRepository.
 * Intended strictly for automated unit/integration tests when no live Supabase
 * project is configured. Never silently used as a production database.
 */
export class InMemoryPersistenceRepository implements IPersistenceRepository {
  private readonly profiles = new Map<string, UserProfile>();
  private readonly preferences = new Map<string, UserPreferences>();
  private readonly favourites = new Map<string, Set<string>>();
  private readonly friendships = new Map<string, InternalFriendship>();
  private readonly spaces = new Map<string, InternalSpace>();
  private readonly spaceInvites = new Map<string, InternalSpaceInvite>();
  private readonly notes = new Map<string, SavedSharedNote>();
  private readonly bucketItems = new Map<string, SavedBucketItem>();
  private readonly gameResults = new Map<string, InternalGameResult>();
  public simulateWriteFailure = false;

  getStatus(): PersistenceStatus {
    return { configured: true, mode: 'supabase' };
  }

  seedUser(user: { id: string; username: string; displayName: string; bio?: string; avatarUrl?: string | null }): UserProfile {
    const now = new Date().toISOString();
    const profile: UserProfile = {
      id: user.id,
      username: user.username.toLowerCase(),
      displayName: user.displayName,
      avatarUrl: user.avatarUrl ?? null,
      bio: user.bio ?? '',
      createdAt: now,
      updatedAt: now,
    };
    this.profiles.set(user.id, profile);
    return profile;
  }

  private requireProfileSummary(userId: string): PublicProfileSummary {
    const p = this.profiles.get(userId);
    if (!p) {
      return { id: userId, username: 'unknown', displayName: 'Former member', avatarUrl: null };
    }
    return { id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl };
  }

  private assertActiveSpaceMember(userId: string, spaceId: string): InternalSpace {
    const space = this.spaces.get(spaceId);
    if (!space) throw new PersistenceError('NOT_FOUND', 'Shared space not found.');
    const member = space.members.get(userId);
    if (!member || member.status !== 'active') {
      throw new PersistenceError('FORBIDDEN', 'You do not have access to this shared space.');
    }
    return space;
  }

  private toSpaceSummary(space: InternalSpace, userId: string): SharedSpaceSummary {
    const self = space.members.get(userId);
    let partner: PublicProfileSummary | null = null;
    for (const [memberId, meta] of space.members.entries()) {
      if (memberId !== userId && meta.status === 'active') {
        partner = this.requireProfileSummary(memberId);
        break;
      }
    }
    return {
      id: space.id,
      name: space.name,
      createdBy: space.createdBy,
      role: self?.role ?? 'member',
      partner,
      createdAt: space.createdAt,
      updatedAt: space.updatedAt,
    };
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const p = this.profiles.get(userId);
    return p ? { ...p } : null;
  }

  async updateProfile(
    userId: string,
    patch: { username?: string; displayName?: string; bio?: string; avatarUrl?: string | null },
  ): Promise<UserProfile> {
    const existing = this.profiles.get(userId);
    if (!existing) throw new PersistenceError('NOT_FOUND', 'Profile not found.');
    if (patch.username) {
      const normalized = patch.username.toLowerCase();
      for (const other of this.profiles.values()) {
        if (other.id !== userId && other.username === normalized) {
          throw new PersistenceError('CONFLICT', 'That username is already taken.');
        }
      }
      existing.username = normalized;
    }
    if (patch.displayName !== undefined) existing.displayName = patch.displayName;
    if (patch.bio !== undefined) existing.bio = patch.bio;
    if (patch.avatarUrl !== undefined) existing.avatarUrl = patch.avatarUrl;
    existing.updatedAt = new Date().toISOString();
    return { ...existing };
  }

  async searchProfilesByUsername(query: string, excludeUserId: string, limit = 15): Promise<PublicProfileSummary[]> {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: PublicProfileSummary[] = [];
    for (const p of this.profiles.values()) {
      if (p.id === excludeUserId) continue;
      if (p.username.includes(q) || p.displayName.toLowerCase().includes(q)) {
        results.push({ id: p.id, username: p.username, displayName: p.displayName, avatarUrl: p.avatarUrl });
        if (results.length >= limit) break;
      }
    }
    return results;
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const existing = this.preferences.get(userId);
    if (existing) return { ...existing, notificationPreferences: { ...existing.notificationPreferences } };
    const defaults: UserPreferences = {
      userId,
      appearanceTheme: 'daylight',
      preferredQualityMode: 'auto',
      preferredVoiceVolume: 1,
      preferredMediaVolume: 0.85,
      preferredGameVolume: 0.65,
      reducedMotion: false,
      notificationPreferences: { invites: true, friendRequests: true },
      updatedAt: new Date().toISOString(),
    };
    this.preferences.set(userId, defaults);
    return { ...defaults, notificationPreferences: { ...defaults.notificationPreferences } };
  }

  async updatePreferences(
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
  ): Promise<UserPreferences> {
    const current = await this.getPreferences(userId);
    const updated: UserPreferences = {
      ...current,
      ...patch,
      notificationPreferences: patch.notificationPreferences
        ? { ...patch.notificationPreferences }
        : { ...current.notificationPreferences },
      updatedAt: new Date().toISOString(),
    };
    this.preferences.set(userId, updated);
    return { ...updated, notificationPreferences: { ...updated.notificationPreferences } };
  }

  async listFavouriteGames(userId: string): Promise<string[]> {
    return [...(this.favourites.get(userId) ?? [])];
  }

  async addFavouriteGame(userId: string, gameSlug: string): Promise<string[]> {
    let set = this.favourites.get(userId);
    if (!set) {
      set = new Set();
      this.favourites.set(userId, set);
    }
    set.add(gameSlug);
    return [...set];
  }

  async removeFavouriteGame(userId: string, gameSlug: string): Promise<string[]> {
    const set = this.favourites.get(userId);
    if (set) set.delete(gameSlug);
    return [...(set ?? [])];
  }

  async listFriendships(userId: string): Promise<FriendshipRecord[]> {
    const out: FriendshipRecord[] = [];
    for (const f of this.friendships.values()) {
      if (f.requesterId !== userId && f.recipientId !== userId) continue;
      const peerId = f.requesterId === userId ? f.recipientId : f.requesterId;
      out.push({
        id: f.id,
        requesterId: f.requesterId,
        recipientId: f.recipientId,
        status: f.status,
        peer: this.requireProfileSummary(peerId),
        isRequester: f.requesterId === userId,
        createdAt: f.createdAt,
        updatedAt: f.updatedAt,
      });
    }
    return out;
  }

  async sendFriendRequest(requesterId: string, recipientId: string): Promise<FriendshipRecord> {
    if (requesterId === recipientId) {
      throw new PersistenceError('VALIDATION', 'You cannot add yourself as a friend.');
    }
    if (!this.profiles.has(recipientId)) {
      throw new PersistenceError('NOT_FOUND', 'User not found.');
    }
    for (const f of this.friendships.values()) {
      const samePair =
        (f.requesterId === requesterId && f.recipientId === recipientId) ||
        (f.requesterId === recipientId && f.recipientId === requesterId);
      if (samePair) {
        if (f.status === 'blocked') {
          throw new PersistenceError('FORBIDDEN', 'Unable to send a request to this user.');
        }
        throw new PersistenceError('CONFLICT', 'A friendship or pending request already exists.');
      }
    }
    const now = new Date().toISOString();
    const record: InternalFriendship = {
      id: crypto.randomUUID(),
      requesterId,
      recipientId,
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    this.friendships.set(record.id, record);
    return {
      ...record,
      peer: this.requireProfileSummary(recipientId),
      isRequester: true,
    };
  }

  async respondToFriendRequest(
    userId: string,
    friendshipId: string,
    action: 'accept' | 'reject' | 'block',
  ): Promise<FriendshipRecord> {
    const f = this.friendships.get(friendshipId);
    if (!f) throw new PersistenceError('NOT_FOUND', 'Friend request not found.');
    if (f.requesterId !== userId && f.recipientId !== userId) {
      throw new PersistenceError('FORBIDDEN', 'Not authorised to update this request.');
    }
    if ((action === 'accept' || action === 'reject') && f.recipientId !== userId) {
      throw new PersistenceError('FORBIDDEN', 'Only the recipient can accept or decline this request.');
    }
    f.status = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'blocked';
    f.updatedAt = new Date().toISOString();
    const peerId = f.requesterId === userId ? f.recipientId : f.requesterId;
    return {
      ...f,
      peer: this.requireProfileSummary(peerId),
      isRequester: f.requesterId === userId,
    };
  }

  async removeFriendship(userId: string, friendshipId: string): Promise<void> {
    const f = this.friendships.get(friendshipId);
    if (!f) throw new PersistenceError('NOT_FOUND', 'Friendship not found.');
    if (f.requesterId !== userId && f.recipientId !== userId) {
      throw new PersistenceError('FORBIDDEN', 'Not authorised to remove this connection.');
    }
    this.friendships.delete(friendshipId);
  }

  async listSpaces(userId: string): Promise<SharedSpaceSummary[]> {
    const out: SharedSpaceSummary[] = [];
    for (const s of this.spaces.values()) {
      const m = s.members.get(userId);
      if (m?.status === 'active') out.push(this.toSpaceSummary(s, userId));
    }
    return out;
  }

  async getSpace(userId: string, spaceId: string): Promise<SharedSpaceSummary> {
    return this.toSpaceSummary(this.assertActiveSpaceMember(userId, spaceId), userId);
  }

  async createSpace(userId: string, name: string): Promise<SharedSpaceSummary> {
    const now = new Date().toISOString();
    const space: InternalSpace = {
      id: crypto.randomUUID(),
      name,
      createdBy: userId,
      members: new Map([[userId, { role: 'owner', status: 'active', joinedAt: now }]]),
      createdAt: now,
      updatedAt: now,
    };
    this.spaces.set(space.id, space);
    return this.toSpaceSummary(space, userId);
  }

  async listSpaceInvitations(userId: string): Promise<SharedSpaceInvitation[]> {
    const out: SharedSpaceInvitation[] = [];
    for (const inv of this.spaceInvites.values()) {
      if (inv.invitedBy !== userId && inv.invitedUserId !== userId) continue;
      const space = this.spaces.get(inv.sharedSpaceId);
      out.push({
        id: inv.id,
        sharedSpaceId: inv.sharedSpaceId,
        spaceName: space?.name ?? 'Shared Space',
        invitedBy: this.requireProfileSummary(inv.invitedBy),
        invitedUser: this.requireProfileSummary(inv.invitedUserId),
        status: inv.status,
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
      });
    }
    return out;
  }

  async inviteToSpace(userId: string, spaceId: string, invitedUserId: string): Promise<SharedSpaceInvitation> {
    const space = this.assertActiveSpaceMember(userId, spaceId);
    if (invitedUserId === userId) {
      throw new PersistenceError('VALIDATION', 'You are already a member of this space.');
    }
    if (!this.profiles.has(invitedUserId)) {
      throw new PersistenceError('NOT_FOUND', 'Invited user not found.');
    }
    const activeCount = [...space.members.values()].filter((m) => m.status === 'active').length;
    if (activeCount >= 2) {
      throw new PersistenceError('CONFLICT', 'Shared spaces currently support up to two members.');
    }
    for (const inv of this.spaceInvites.values()) {
      if (inv.sharedSpaceId === spaceId && inv.invitedUserId === invitedUserId && inv.status === 'pending') {
        throw new PersistenceError('CONFLICT', 'An invitation is already pending for this person.');
      }
    }
    const now = Date.now();
    const invite: InternalSpaceInvite = {
      id: crypto.randomUUID(),
      sharedSpaceId: spaceId,
      invitedBy: userId,
      invitedUserId,
      status: 'pending',
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(),
    };
    this.spaceInvites.set(invite.id, invite);
    return {
      id: invite.id,
      sharedSpaceId: spaceId,
      spaceName: space.name,
      invitedBy: this.requireProfileSummary(userId),
      invitedUser: this.requireProfileSummary(invitedUserId),
      status: invite.status,
      expiresAt: invite.expiresAt,
      createdAt: invite.createdAt,
    };
  }

  async respondToSpaceInvitation(userId: string, invitationId: string, accept: boolean): Promise<SharedSpaceInvitation> {
    const inv = this.spaceInvites.get(invitationId);
    if (!inv) throw new PersistenceError('NOT_FOUND', 'Invitation not found.');
    if (inv.invitedUserId !== userId) {
      throw new PersistenceError('FORBIDDEN', 'Only the invited user can respond to this invitation.');
    }
    if (inv.status !== 'pending') {
      throw new PersistenceError('CONFLICT', 'This invitation has already been answered.');
    }
    if (Date.now() >= Date.parse(inv.expiresAt)) {
      inv.status = 'expired';
      throw new PersistenceError('CONFLICT', 'This invitation has expired.');
    }
    const space = this.spaces.get(inv.sharedSpaceId);
    if (!space) throw new PersistenceError('NOT_FOUND', 'Shared space no longer exists.');
    if (accept) {
      const activeCount = [...space.members.values()].filter((m) => m.status === 'active').length;
      if (activeCount >= 2) {
        throw new PersistenceError('CONFLICT', 'This shared space is already full.');
      }
      space.members.set(userId, { role: 'member', status: 'active', joinedAt: new Date().toISOString() });
      inv.status = 'accepted';
    } else {
      inv.status = 'declined';
    }
    return {
      id: inv.id,
      sharedSpaceId: inv.sharedSpaceId,
      spaceName: space.name,
      invitedBy: this.requireProfileSummary(inv.invitedBy),
      invitedUser: this.requireProfileSummary(inv.invitedUserId),
      status: inv.status,
      expiresAt: inv.expiresAt,
      createdAt: inv.createdAt,
    };
  }

  async leaveSpace(userId: string, spaceId: string): Promise<void> {
    const space = this.assertActiveSpaceMember(userId, spaceId);
    const member = space.members.get(userId);
    if (member) member.status = 'left';
  }

  async listNotes(userId: string, spaceId: string): Promise<SavedSharedNote[]> {
    this.assertActiveSpaceMember(userId, spaceId);
    return [...this.notes.values()].filter((n) => n.sharedSpaceId === spaceId).map((n) => ({ ...n }));
  }

  async createNote(userId: string, spaceId: string, input: { title: string; content: string }): Promise<SavedSharedNote> {
    this.assertActiveSpaceMember(userId, spaceId);
    const now = new Date().toISOString();
    const note: SavedSharedNote = {
      id: crypto.randomUUID(),
      sharedSpaceId: spaceId,
      createdBy: userId,
      title: input.title,
      content: input.content,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    this.notes.set(note.id, note);
    return { ...note };
  }

  async updateNote(
    userId: string,
    spaceId: string,
    noteId: string,
    input: { title?: string; content?: string; expectedVersion: number },
  ): Promise<SavedSharedNote> {
    this.assertActiveSpaceMember(userId, spaceId);
    const note = this.notes.get(noteId);
    if (!note || note.sharedSpaceId !== spaceId) {
      throw new PersistenceError('NOT_FOUND', 'Note not found.');
    }
    if (note.version !== input.expectedVersion) {
      throw new PersistenceError('CONFLICT', 'This note was updated elsewhere. Refresh to see the latest version.');
    }
    if (input.title !== undefined) note.title = input.title;
    if (input.content !== undefined) note.content = input.content;
    note.version += 1;
    note.updatedAt = new Date().toISOString();
    return { ...note };
  }

  async deleteNote(userId: string, spaceId: string, noteId: string): Promise<void> {
    this.assertActiveSpaceMember(userId, spaceId);
    const note = this.notes.get(noteId);
    if (!note || note.sharedSpaceId !== spaceId) {
      throw new PersistenceError('NOT_FOUND', 'Note not found.');
    }
    this.notes.delete(noteId);
  }

  async listBucketItems(userId: string, spaceId: string): Promise<SavedBucketItem[]> {
    this.assertActiveSpaceMember(userId, spaceId);
    return [...this.bucketItems.values()].filter((b) => b.sharedSpaceId === spaceId).map((b) => ({ ...b }));
  }

  async createBucketItem(
    userId: string,
    spaceId: string,
    input: { title: string; description: string },
  ): Promise<SavedBucketItem> {
    this.assertActiveSpaceMember(userId, spaceId);
    const now = new Date().toISOString();
    const item: SavedBucketItem = {
      id: crypto.randomUUID(),
      sharedSpaceId: spaceId,
      createdBy: userId,
      title: input.title,
      description: input.description,
      isCompleted: false,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.bucketItems.set(item.id, item);
    return { ...item };
  }

  async updateBucketItem(
    userId: string,
    spaceId: string,
    itemId: string,
    input: { title?: string; description?: string; isCompleted?: boolean },
  ): Promise<SavedBucketItem> {
    this.assertActiveSpaceMember(userId, spaceId);
    const item = this.bucketItems.get(itemId);
    if (!item || item.sharedSpaceId !== spaceId) {
      throw new PersistenceError('NOT_FOUND', 'Bucket list item not found.');
    }
    if (input.title !== undefined) item.title = input.title;
    if (input.description !== undefined) item.description = input.description;
    if (input.isCompleted !== undefined) {
      item.isCompleted = input.isCompleted;
      item.completedAt = input.isCompleted ? new Date().toISOString() : null;
    }
    item.updatedAt = new Date().toISOString();
    return { ...item };
  }

  async deleteBucketItem(userId: string, spaceId: string, itemId: string): Promise<void> {
    this.assertActiveSpaceMember(userId, spaceId);
    const item = this.bucketItems.get(itemId);
    if (!item || item.sharedSpaceId !== spaceId) {
      throw new PersistenceError('NOT_FOUND', 'Bucket list item not found.');
    }
    this.bucketItems.delete(itemId);
  }

  async recordCompletedGame(payload: CompletedGamePersistPayload): Promise<{ persisted: boolean; duplicate?: boolean }> {
    if (this.simulateWriteFailure) {
      throw new PersistenceError('UPSTREAM_ERROR', 'Simulated persistence outage.');
    }
    if (this.gameResults.has(payload.sessionRef)) {
      return { persisted: true, duplicate: true };
    }
    this.gameResults.set(payload.sessionRef, {
      sessionRef: payload.sessionRef,
      gameSlug: payload.gameSlug,
      gameName: GAME_NAMES[payload.gameSlug] ?? payload.gameSlug,
      sharedSpaceId: payload.sharedSpaceId ?? null,
      durationSeconds: Math.max(0, Math.round(payload.durationSeconds)),
      completedAt: payload.completedAt,
      participants: payload.participants.map((p) => ({
        userId: p.userId,
        score: p.score,
        result: p.result,
      })),
    });
    return { persisted: true, duplicate: false };
  }

  async listGameHistory(userId: string, limit = 50): Promise<GameHistoryEntry[]> {
    const entries: GameHistoryEntry[] = [];
    for (const r of this.gameResults.values()) {
      const me = r.participants.find((p) => p.userId === userId);
      if (!me) continue;
      const opp = r.participants.find((p) => p !== me);
      entries.push({
        sessionId: r.sessionRef,
        gameSlug: r.gameSlug,
        gameName: r.gameName,
        result: me.result,
        myScore: me.score,
        opponentScore: opp?.score ?? 0,
        durationSeconds: r.durationSeconds,
        sharedSpaceId: r.sharedSpaceId,
        completedAt: r.completedAt,
      });
    }
    return entries.sort((a, b) => b.completedAt.localeCompare(a.completedAt)).slice(0, limit);
  }

  async getPersonalStats(userId: string): Promise<PersonalGameStats> {
    const history = await this.listGameHistory(userId, 500);
    const byGameMap = new Map<string, PersonalGameStats['byGame'][number]>();
    let wins = 0;
    let losses = 0;
    let draws = 0;
    for (const h of history) {
      if (h.result === 'win') wins += 1;
      else if (h.result === 'loss') losses += 1;
      else if (h.result === 'draw') draws += 1;
      let bucket = byGameMap.get(h.gameSlug);
      if (!bucket) {
        bucket = { gameSlug: h.gameSlug, gameName: h.gameName, matches: 0, wins: 0, losses: 0, draws: 0 };
        byGameMap.set(h.gameSlug, bucket);
      }
      bucket.matches += 1;
      if (h.result === 'win') bucket.wins += 1;
      else if (h.result === 'loss') bucket.losses += 1;
      else if (h.result === 'draw') bucket.draws += 1;
    }
    return {
      totalMatches: history.length,
      wins,
      losses,
      draws,
      byGame: [...byGameMap.values()],
    };
  }

  async deleteAccount(userId: string): Promise<void> {
    this.profiles.delete(userId);
    this.preferences.delete(userId);
    this.favourites.delete(userId);
    for (const [id, f] of this.friendships.entries()) {
      if (f.requesterId === userId || f.recipientId === userId) this.friendships.delete(id);
    }
    for (const space of this.spaces.values()) {
      const m = space.members.get(userId);
      if (m) m.status = 'left';
    }
    for (const [id, inv] of this.spaceInvites.entries()) {
      if (inv.invitedBy === userId || inv.invitedUserId === userId) this.spaceInvites.delete(id);
    }
    for (const r of this.gameResults.values()) {
      for (const p of r.participants) {
        if (p.userId === userId) p.userId = null;
      }
    }
  }
}
