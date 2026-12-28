import type { SupabaseClient } from '@supabase/supabase-js';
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
import { logger } from '../../utils/logger.js';
import {
  PersistenceError,
  type CompletedGamePersistPayload,
  type IPersistenceRepository,
} from './types.js';

function mapPgError(error: { code?: string; message?: string }, fallback: string): PersistenceError {
  if (error.code === '23505') return new PersistenceError('CONFLICT', fallback);
  if (error.code === '23503') return new PersistenceError('NOT_FOUND', 'Referenced record not found.');
  if (error.code === '22P02') return new PersistenceError('VALIDATION', 'Invalid identifier format.');
  return new PersistenceError('UPSTREAM_ERROR', 'Database request failed. Please try again.');
}

function mapProfile(row: Record<string, unknown>): UserProfile {
  return {
    id: String(row['id']),
    username: String(row['username']),
    displayName: String(row['display_name']),
    avatarUrl: row['avatar_url'] ? String(row['avatar_url']) : null,
    bio: String(row['bio'] ?? ''),
    createdAt: String(row['created_at']),
    updatedAt: String(row['updated_at']),
  };
}

function mapSummary(row: Record<string, unknown> | null | undefined, fallbackId: string): PublicProfileSummary {
  if (!row) return { id: fallbackId, username: 'unknown', displayName: 'Aikya Member', avatarUrl: null };
  return {
    id: String(row['id']),
    username: String(row['username']),
    displayName: String(row['display_name']),
    avatarUrl: row['avatar_url'] ? String(row['avatar_url']) : null,
  };
}

function mapNote(row: Record<string, unknown>): SavedSharedNote {
  return {
    id: String(row['id']),
    sharedSpaceId: String(row['shared_space_id']),
    createdBy: row['created_by'] ? String(row['created_by']) : null,
    title: String(row['title']),
    content: String(row['content'] ?? ''),
    version: Number(row['version'] ?? 1),
    createdAt: String(row['created_at']),
    updatedAt: String(row['updated_at']),
  };
}

function mapBucket(row: Record<string, unknown>): SavedBucketItem {
  return {
    id: String(row['id']),
    sharedSpaceId: String(row['shared_space_id']),
    createdBy: row['created_by'] ? String(row['created_by']) : null,
    title: String(row['title']),
    description: String(row['description'] ?? ''),
    isCompleted: Boolean(row['is_completed']),
    completedAt: row['completed_at'] ? String(row['completed_at']) : null,
    createdAt: String(row['created_at']),
    updatedAt: String(row['updated_at']),
  };
}

/**
 * Production Supabase PostgreSQL persistence repository.
 * Uses the server-only admin client strictly after validating JWT + membership
 * in Express middleware/route handlers. Never returns raw tokens or emails.
 */
export class SupabasePersistenceRepository implements IPersistenceRepository {
  constructor(private readonly client: SupabaseClient) {}

  getStatus(): PersistenceStatus {
    return { configured: true, mode: 'supabase' };
  }

  private async fetchProfilesMap(ids: string[]): Promise<Map<string, PublicProfileSummary>> {
    const unique = [...new Set(ids.filter(Boolean))];
    const map = new Map<string, PublicProfileSummary>();
    if (unique.length === 0) return map;
    const { data, error } = await this.client
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .in('id', unique);
    if (error || !data) return map;
    for (const row of data) {
      const s = mapSummary(row as Record<string, unknown>, String(row['id']));
      map.set(s.id, s);
    }
    return map;
  }

  private async assertSpaceMember(userId: string, spaceId: string): Promise<void> {
    const { data, error } = await this.client
      .from('shared_space_members')
      .select('role')
      .eq('shared_space_id', spaceId)
      .eq('user_id', userId)
      .eq('membership_status', 'active')
      .maybeSingle();
    if (error) throw mapPgError(error, 'Failed to verify space membership.');
    if (!data) throw new PersistenceError('FORBIDDEN', 'You do not have access to this shared space.');
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('id, username, display_name, avatar_url, bio, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();
    if (error) throw mapPgError(error, 'Could not load profile.');
    return data ? mapProfile(data as Record<string, unknown>) : null;
  }

  async updateProfile(
    userId: string,
    patch: { username?: string; displayName?: string; bio?: string; avatarUrl?: string | null },
  ): Promise<UserProfile> {
    const update: Record<string, unknown> = {};
    if (patch.username !== undefined) update['username'] = patch.username.toLowerCase();
    if (patch.displayName !== undefined) update['display_name'] = patch.displayName;
    if (patch.bio !== undefined) update['bio'] = patch.bio;
    if (patch.avatarUrl !== undefined) update['avatar_url'] = patch.avatarUrl;
    const { data, error } = await this.client
      .from('profiles')
      .update(update)
      .eq('id', userId)
      .select('id, username, display_name, avatar_url, bio, created_at, updated_at')
      .single();
    if (error) throw mapPgError(error, 'That username is already taken.');
    return mapProfile(data as Record<string, unknown>);
  }

  async searchProfilesByUsername(query: string, excludeUserId: string, limit = 15): Promise<PublicProfileSummary[]> {
    const cleaned = query.trim().toLowerCase().replace(/[^a-z0-9_ ]/g, '');
    if (cleaned.length < 2) return [];
    const { data, error } = await this.client
      .from('profiles')
      .select('id, username, display_name, avatar_url')
      .neq('id', excludeUserId)
      .or(`username.ilike.%${cleaned}%,display_name.ilike.%${cleaned}%`)
      .limit(Math.min(limit, 25));
    if (error) throw mapPgError(error, 'Search failed.');
    return (data ?? []).map((row) => mapSummary(row as Record<string, unknown>, String(row['id'])));
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const { data, error } = await this.client
      .from('user_preferences')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw mapPgError(error, 'Could not load preferences.');
    if (!data) {
      return {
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
    }
    const row = data as Record<string, unknown>;
    const notif = (row['notification_preferences'] as Record<string, unknown> | null) ?? {};
    return {
      userId: String(row['user_id']),
      appearanceTheme: row['appearance_theme'] === 'moonlight' ? 'moonlight' : 'daylight',
      preferredQualityMode: (row['preferred_quality_mode'] as UserPreferences['preferredQualityMode']) ?? 'auto',
      preferredVoiceVolume: Number(row['preferred_voice_volume'] ?? 1),
      preferredMediaVolume: Number(row['preferred_media_volume'] ?? 0.85),
      preferredGameVolume: Number(row['preferred_game_volume'] ?? 0.65),
      reducedMotion: Boolean(row['reduced_motion']),
      notificationPreferences: {
        invites: notif['invites'] !== false,
        friendRequests: notif['friendRequests'] !== false && notif['friend_requests'] !== false,
      },
      updatedAt: String(row['updated_at']),
    };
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
    const upsert: Record<string, unknown> = { user_id: userId };
    if (patch.appearanceTheme !== undefined) upsert['appearance_theme'] = patch.appearanceTheme;
    if (patch.preferredQualityMode !== undefined) upsert['preferred_quality_mode'] = patch.preferredQualityMode;
    if (patch.preferredVoiceVolume !== undefined) upsert['preferred_voice_volume'] = patch.preferredVoiceVolume;
    if (patch.preferredMediaVolume !== undefined) upsert['preferred_media_volume'] = patch.preferredMediaVolume;
    if (patch.preferredGameVolume !== undefined) upsert['preferred_game_volume'] = patch.preferredGameVolume;
    if (patch.reducedMotion !== undefined) upsert['reduced_motion'] = patch.reducedMotion;
    if (patch.notificationPreferences !== undefined) {
      upsert['notification_preferences'] = patch.notificationPreferences;
    }
    const { error } = await this.client.from('user_preferences').upsert(upsert, { onConflict: 'user_id' });
    if (error) throw mapPgError(error, 'Could not save preferences.');
    return this.getPreferences(userId);
  }

  async listFavouriteGames(userId: string): Promise<string[]> {
    const { data, error } = await this.client
      .from('favourite_games')
      .select('games(slug)')
      .eq('user_id', userId);
    if (error) throw mapPgError(error, 'Could not load favourites.');
    const slugs: string[] = [];
    for (const row of data ?? []) {
      const game = (row as { games?: { slug?: string } | Array<{ slug?: string }> | null }).games;
      if (Array.isArray(game)) {
        if (game[0]?.slug) slugs.push(game[0].slug);
      } else if (game?.slug) {
        slugs.push(game.slug);
      }
    }
    return slugs;
  }

  async addFavouriteGame(userId: string, gameSlug: string): Promise<string[]> {
    const { data: game } = await this.client.from('games').select('id').eq('slug', gameSlug).maybeSingle();
    if (!game) throw new PersistenceError('NOT_FOUND', 'Game not found in catalogue.');
    const { error } = await this.client
      .from('favourite_games')
      .upsert({ user_id: userId, game_id: game.id }, { onConflict: 'user_id,game_id' });
    if (error) throw mapPgError(error, 'Could not save favourite.');
    return this.listFavouriteGames(userId);
  }

  async removeFavouriteGame(userId: string, gameSlug: string): Promise<string[]> {
    const { data: game } = await this.client.from('games').select('id').eq('slug', gameSlug).maybeSingle();
    if (game) {
      await this.client.from('favourite_games').delete().eq('user_id', userId).eq('game_id', game.id);
    }
    return this.listFavouriteGames(userId);
  }

  async listFriendships(userId: string): Promise<FriendshipRecord[]> {
    const { data, error } = await this.client
      .from('friendships')
      .select('id, requester_id, recipient_id, status, created_at, updated_at')
      .or(`requester_id.eq.${userId},recipient_id.eq.${userId}`);
    if (error) throw mapPgError(error, 'Could not load connections.');
    const rows = (data ?? []) as Array<Record<string, unknown>>;
    const peerIds = rows.map((r) => (r['requester_id'] === userId ? String(r['recipient_id']) : String(r['requester_id'])));
    const profiles = await this.fetchProfilesMap(peerIds);
    return rows.map((r) => {
      const reqId = String(r['requester_id']);
      const recId = String(r['recipient_id']);
      const peerId = reqId === userId ? recId : reqId;
      return {
        id: String(r['id']),
        requesterId: reqId,
        recipientId: recId,
        status: r['status'] as FriendshipRecord['status'],
        peer: profiles.get(peerId) ?? mapSummary(null, peerId),
        isRequester: reqId === userId,
        createdAt: String(r['created_at']),
        updatedAt: String(r['updated_at']),
      };
    });
  }

  async sendFriendRequest(requesterId: string, recipientId: string): Promise<FriendshipRecord> {
    if (requesterId === recipientId) {
      throw new PersistenceError('VALIDATION', 'You cannot add yourself as a friend.');
    }
    const { data, error } = await this.client
      .from('friendships')
      .insert({ requester_id: requesterId, recipient_id: recipientId, status: 'pending' })
      .select('id, requester_id, recipient_id, status, created_at, updated_at')
      .single();
    if (error) throw mapPgError(error, 'A friendship or pending request already exists.');
    const profiles = await this.fetchProfilesMap([recipientId]);
    const row = data as Record<string, unknown>;
    return {
      id: String(row['id']),
      requesterId,
      recipientId,
      status: 'pending',
      peer: profiles.get(recipientId) ?? mapSummary(null, recipientId),
      isRequester: true,
      createdAt: String(row['created_at']),
      updatedAt: String(row['updated_at']),
    };
  }

  async respondToFriendRequest(
    userId: string,
    friendshipId: string,
    action: 'accept' | 'reject' | 'block',
  ): Promise<FriendshipRecord> {
    const { data: existing, error: loadErr } = await this.client
      .from('friendships')
      .select('id, requester_id, recipient_id, status')
      .eq('id', friendshipId)
      .maybeSingle();
    if (loadErr) throw mapPgError(loadErr, 'Could not load request.');
    if (!existing) throw new PersistenceError('NOT_FOUND', 'Friend request not found.');
    const reqId = String(existing.requester_id);
    const recId = String(existing.recipient_id);
    if (reqId !== userId && recId !== userId) throw new PersistenceError('FORBIDDEN', 'Not authorised.');
    if ((action === 'accept' || action === 'reject') && recId !== userId) {
      throw new PersistenceError('FORBIDDEN', 'Only the recipient can accept or decline this request.');
    }
    const nextStatus = action === 'accept' ? 'accepted' : action === 'reject' ? 'rejected' : 'blocked';
    const { data, error } = await this.client
      .from('friendships')
      .update({ status: nextStatus })
      .eq('id', friendshipId)
      .select('id, requester_id, recipient_id, status, created_at, updated_at')
      .single();
    if (error) throw mapPgError(error, 'Could not update request.');
    const peerId = reqId === userId ? recId : reqId;
    const profiles = await this.fetchProfilesMap([peerId]);
    const row = data as Record<string, unknown>;
    return {
      id: String(row['id']),
      requesterId: reqId,
      recipientId: recId,
      status: nextStatus,
      peer: profiles.get(peerId) ?? mapSummary(null, peerId),
      isRequester: reqId === userId,
      createdAt: String(row['created_at']),
      updatedAt: String(row['updated_at']),
    };
  }

  async removeFriendship(userId: string, friendshipId: string): Promise<void> {
    const { data: existing } = await this.client
      .from('friendships')
      .select('requester_id, recipient_id')
      .eq('id', friendshipId)
      .maybeSingle();
    if (!existing) throw new PersistenceError('NOT_FOUND', 'Friendship not found.');
    if (existing.requester_id !== userId && existing.recipient_id !== userId) {
      throw new PersistenceError('FORBIDDEN', 'Not authorised.');
    }
    const { error } = await this.client.from('friendships').delete().eq('id', friendshipId);
    if (error) throw mapPgError(error, 'Could not remove connection.');
  }

  async listSpaces(userId: string): Promise<SharedSpaceSummary[]> {
    const { data: memberships, error } = await this.client
      .from('shared_space_members')
      .select('shared_space_id, role')
      .eq('user_id', userId)
      .eq('membership_status', 'active');
    if (error) throw mapPgError(error, 'Could not load shared spaces.');
    if (!memberships || memberships.length === 0) return [];
    const spaceIds = memberships.map((m) => String(m.shared_space_id));
    const roleMap = new Map(memberships.map((m) => [String(m.shared_space_id), m.role as 'owner' | 'member']));
    const [{ data: spaces }, { data: allMembers }] = await Promise.all([
      this.client.from('shared_spaces').select('id, name, created_by, created_at, updated_at').in('id', spaceIds),
      this.client
        .from('shared_space_members')
        .select('shared_space_id, user_id')
        .in('shared_space_id', spaceIds)
        .eq('membership_status', 'active'),
    ]);
    const partnerIds = (allMembers ?? []).map((m) => String(m.user_id)).filter((id) => id !== userId);
    const profiles = await this.fetchProfilesMap(partnerIds);
    return (spaces ?? []).map((s) => {
      const sid = String(s.id);
      const partnerRow = (allMembers ?? []).find((m) => String(m.shared_space_id) === sid && String(m.user_id) !== userId);
      const partnerId = partnerRow ? String(partnerRow.user_id) : null;
      return {
        id: sid,
        name: String(s.name),
        createdBy: s.created_by ? String(s.created_by) : '',
        role: roleMap.get(sid) ?? 'member',
        partner: partnerId ? profiles.get(partnerId) ?? mapSummary(null, partnerId) : null,
        createdAt: String(s.created_at),
        updatedAt: String(s.updated_at),
      };
    });
  }

  async getSpace(userId: string, spaceId: string): Promise<SharedSpaceSummary> {
    await this.assertSpaceMember(userId, spaceId);
    const all = await this.listSpaces(userId);
    const found = all.find((s) => s.id === spaceId);
    if (!found) throw new PersistenceError('NOT_FOUND', 'Shared space not found.');
    return found;
  }

  async createSpace(userId: string, name: string): Promise<SharedSpaceSummary> {
    const { data: space, error } = await this.client
      .from('shared_spaces')
      .insert({ name, created_by: userId })
      .select('id, name, created_by, created_at, updated_at')
      .single();
    if (error) throw mapPgError(error, 'Could not create shared space.');
    const { error: memberErr } = await this.client.from('shared_space_members').insert({
      shared_space_id: space.id,
      user_id: userId,
      role: 'owner',
      membership_status: 'active',
    });
    if (memberErr) throw mapPgError(memberErr, 'Could not initialise space membership.');
    return {
      id: String(space.id),
      name: String(space.name),
      createdBy: String(space.created_by),
      role: 'owner',
      partner: null,
      createdAt: String(space.created_at),
      updatedAt: String(space.updated_at),
    };
  }

  async listSpaceInvitations(userId: string): Promise<SharedSpaceInvitation[]> {
    const { data, error } = await this.client
      .from('shared_space_invitations')
      .select('id, shared_space_id, invited_by, invited_user_id, status, expires_at, created_at, shared_spaces(name)')
      .or(`invited_by.eq.${userId},invited_user_id.eq.${userId}`);
    if (error) throw mapPgError(error, 'Could not load space invitations.');
    const rows = (data ?? []) as Array<Record<string, unknown>>;
    const ids = rows.flatMap((r) => [String(r['invited_by']), String(r['invited_user_id'])]);
    const profiles = await this.fetchProfilesMap(ids);
    return rows.map((r) => {
      const sp = r['shared_spaces'] as { name?: string } | Array<{ name?: string }> | null;
      const spaceName = Array.isArray(sp) ? sp[0]?.name : sp?.name;
      return {
        id: String(r['id']),
        sharedSpaceId: String(r['shared_space_id']),
        spaceName: spaceName ?? 'Shared Space',
        invitedBy: profiles.get(String(r['invited_by'])) ?? mapSummary(null, String(r['invited_by'])),
        invitedUser: profiles.get(String(r['invited_user_id'])) ?? mapSummary(null, String(r['invited_user_id'])),
        status: r['status'] as SharedSpaceInvitation['status'],
        expiresAt: String(r['expires_at']),
        createdAt: String(r['created_at']),
      };
    });
  }

  async inviteToSpace(userId: string, spaceId: string, invitedUserId: string): Promise<SharedSpaceInvitation> {
    await this.assertSpaceMember(userId, spaceId);
    if (invitedUserId === userId) throw new PersistenceError('VALIDATION', 'You are already in this space.');
    const { count } = await this.client
      .from('shared_space_members')
      .select('user_id', { count: 'exact', head: true })
      .eq('shared_space_id', spaceId)
      .eq('membership_status', 'active');
    if ((count ?? 0) >= 2) {
      throw new PersistenceError('CONFLICT', 'Shared spaces currently support up to two members.');
    }
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const { data, error } = await this.client
      .from('shared_space_invitations')
      .insert({
        shared_space_id: spaceId,
        invited_by: userId,
        invited_user_id: invitedUserId,
        status: 'pending',
        expires_at: expiresAt,
      })
      .select('id, shared_space_id, invited_by, invited_user_id, status, expires_at, created_at')
      .single();
    if (error) throw mapPgError(error, 'An invitation is already pending for this person.');
    const { data: space } = await this.client.from('shared_spaces').select('name').eq('id', spaceId).maybeSingle();
    const profiles = await this.fetchProfilesMap([userId, invitedUserId]);
    return {
      id: String(data.id),
      sharedSpaceId: spaceId,
      spaceName: String(space?.name ?? 'Shared Space'),
      invitedBy: profiles.get(userId) ?? mapSummary(null, userId),
      invitedUser: profiles.get(invitedUserId) ?? mapSummary(null, invitedUserId),
      status: 'pending',
      expiresAt,
      createdAt: String(data.created_at),
    };
  }

  async respondToSpaceInvitation(userId: string, invitationId: string, accept: boolean): Promise<SharedSpaceInvitation> {
    const { data: inv, error } = await this.client
      .from('shared_space_invitations')
      .select('id, shared_space_id, invited_by, invited_user_id, status, expires_at, created_at')
      .eq('id', invitationId)
      .maybeSingle();
    if (error) throw mapPgError(error, 'Could not load invitation.');
    if (!inv) throw new PersistenceError('NOT_FOUND', 'Invitation not found.');
    if (inv.invited_user_id !== userId) throw new PersistenceError('FORBIDDEN', 'Only the invited user can respond.');
    if (inv.status !== 'pending') throw new PersistenceError('CONFLICT', 'This invitation has already been answered.');
    if (Date.now() >= Date.parse(String(inv.expires_at))) {
      await this.client.from('shared_space_invitations').update({ status: 'expired' }).eq('id', invitationId);
      throw new PersistenceError('CONFLICT', 'This invitation has expired.');
    }
    const nextStatus = accept ? 'accepted' : 'declined';
    if (accept) {
      const { count } = await this.client
        .from('shared_space_members')
        .select('user_id', { count: 'exact', head: true })
        .eq('shared_space_id', inv.shared_space_id)
        .eq('membership_status', 'active');
      if ((count ?? 0) >= 2) throw new PersistenceError('CONFLICT', 'This shared space is already full.');
      await this.client.from('shared_space_members').upsert(
        {
          shared_space_id: inv.shared_space_id,
          user_id: userId,
          role: 'member',
          membership_status: 'active',
        },
        { onConflict: 'shared_space_id,user_id' },
      );
    }
    await this.client.from('shared_space_invitations').update({ status: nextStatus }).eq('id', invitationId);
    const { data: space } = await this.client
      .from('shared_spaces')
      .select('name')
      .eq('id', inv.shared_space_id)
      .maybeSingle();
    const profiles = await this.fetchProfilesMap([String(inv.invited_by), userId]);
    return {
      id: String(inv.id),
      sharedSpaceId: String(inv.shared_space_id),
      spaceName: String(space?.name ?? 'Shared Space'),
      invitedBy: profiles.get(String(inv.invited_by)) ?? mapSummary(null, String(inv.invited_by)),
      invitedUser: profiles.get(userId) ?? mapSummary(null, userId),
      status: nextStatus,
      expiresAt: String(inv.expires_at),
      createdAt: String(inv.created_at),
    };
  }

  async leaveSpace(userId: string, spaceId: string): Promise<void> {
    await this.assertSpaceMember(userId, spaceId);
    const { error } = await this.client
      .from('shared_space_members')
      .update({ membership_status: 'left' })
      .eq('shared_space_id', spaceId)
      .eq('user_id', userId);
    if (error) throw mapPgError(error, 'Could not leave space.');
  }

  async listNotes(userId: string, spaceId: string): Promise<SavedSharedNote[]> {
    await this.assertSpaceMember(userId, spaceId);
    const { data, error } = await this.client
      .from('shared_notes')
      .select('*')
      .eq('shared_space_id', spaceId)
      .order('updated_at', { ascending: false });
    if (error) throw mapPgError(error, 'Could not load notes.');
    return (data ?? []).map((r) => mapNote(r as Record<string, unknown>));
  }

  async createNote(userId: string, spaceId: string, input: { title: string; content: string }): Promise<SavedSharedNote> {
    await this.assertSpaceMember(userId, spaceId);
    const { data, error } = await this.client
      .from('shared_notes')
      .insert({ shared_space_id: spaceId, created_by: userId, title: input.title, content: input.content, version: 1 })
      .select('*')
      .single();
    if (error) throw mapPgError(error, 'Could not create note.');
    return mapNote(data as Record<string, unknown>);
  }

  async updateNote(
    userId: string,
    spaceId: string,
    noteId: string,
    input: { title?: string; content?: string; expectedVersion: number },
  ): Promise<SavedSharedNote> {
    await this.assertSpaceMember(userId, spaceId);
    const patch: Record<string, unknown> = { version: input.expectedVersion + 1 };
    if (input.title !== undefined) patch['title'] = input.title;
    if (input.content !== undefined) patch['content'] = input.content;
    const { data, error } = await this.client
      .from('shared_notes')
      .update(patch)
      .eq('id', noteId)
      .eq('shared_space_id', spaceId)
      .eq('version', input.expectedVersion)
      .select('*')
      .maybeSingle();
    if (error) throw mapPgError(error, 'Could not update note.');
    if (!data) {
      throw new PersistenceError('CONFLICT', 'This note was updated elsewhere. Refresh to see the latest version.');
    }
    return mapNote(data as Record<string, unknown>);
  }

  async deleteNote(userId: string, spaceId: string, noteId: string): Promise<void> {
    await this.assertSpaceMember(userId, spaceId);
    const { error } = await this.client.from('shared_notes').delete().eq('id', noteId).eq('shared_space_id', spaceId);
    if (error) throw mapPgError(error, 'Could not delete note.');
  }

  async listBucketItems(userId: string, spaceId: string): Promise<SavedBucketItem[]> {
    await this.assertSpaceMember(userId, spaceId);
    const { data, error } = await this.client
      .from('bucket_list_items')
      .select('*')
      .eq('shared_space_id', spaceId)
      .order('created_at', { ascending: false });
    if (error) throw mapPgError(error, 'Could not load bucket list.');
    return (data ?? []).map((r) => mapBucket(r as Record<string, unknown>));
  }

  async createBucketItem(
    userId: string,
    spaceId: string,
    input: { title: string; description: string },
  ): Promise<SavedBucketItem> {
    await this.assertSpaceMember(userId, spaceId);
    const { data, error } = await this.client
      .from('bucket_list_items')
      .insert({ shared_space_id: spaceId, created_by: userId, title: input.title, description: input.description })
      .select('*')
      .single();
    if (error) throw mapPgError(error, 'Could not add bucket list item.');
    return mapBucket(data as Record<string, unknown>);
  }

  async updateBucketItem(
    userId: string,
    spaceId: string,
    itemId: string,
    input: { title?: string; description?: string; isCompleted?: boolean },
  ): Promise<SavedBucketItem> {
    await this.assertSpaceMember(userId, spaceId);
    const patch: Record<string, unknown> = {};
    if (input.title !== undefined) patch['title'] = input.title;
    if (input.description !== undefined) patch['description'] = input.description;
    if (input.isCompleted !== undefined) {
      patch['is_completed'] = input.isCompleted;
      patch['completed_at'] = input.isCompleted ? new Date().toISOString() : null;
    }
    const { data, error } = await this.client
      .from('bucket_list_items')
      .update(patch)
      .eq('id', itemId)
      .eq('shared_space_id', spaceId)
      .select('*')
      .maybeSingle();
    if (error) throw mapPgError(error, 'Could not update item.');
    if (!data) throw new PersistenceError('NOT_FOUND', 'Bucket list item not found.');
    return mapBucket(data as Record<string, unknown>);
  }

  async deleteBucketItem(userId: string, spaceId: string, itemId: string): Promise<void> {
    await this.assertSpaceMember(userId, spaceId);
    const { error } = await this.client
      .from('bucket_list_items')
      .delete()
      .eq('id', itemId)
      .eq('shared_space_id', spaceId);
    if (error) throw mapPgError(error, 'Could not delete item.');
  }

  async recordCompletedGame(payload: CompletedGamePersistPayload): Promise<{ persisted: boolean; duplicate?: boolean }> {
    const attempt = async () => {
      const { data: game } = await this.client.from('games').select('id').eq('slug', payload.gameSlug).maybeSingle();
      if (!game) return { persisted: false };

      const { data: existing } = await this.client
        .from('game_sessions')
        .select('id')
        .eq('external_session_ref', payload.sessionRef)
        .maybeSingle();
      if (existing) return { persisted: true, duplicate: true };

      const { data: session, error: sessionErr } = await this.client
        .from('game_sessions')
        .insert({
          game_id: game.id,
          external_session_ref: payload.sessionRef,
          shared_space_id: payload.sharedSpaceId ?? null,
          status: 'completed',
          rules_version: payload.rulesVersion,
          started_at: payload.startedAt,
          completed_at: payload.completedAt,
        })
        .select('id')
        .single();
      if (sessionErr) {
        if (sessionErr.code === '23505') return { persisted: true, duplicate: true };
        throw sessionErr;
      }

      const { data: insertedParts, error: partErr } = await this.client
        .from('game_participants')
        .insert(
          payload.participants.map((p) => ({
            game_session_id: session.id,
            user_id: p.userId,
            participant_reference: p.participantReference,
            player_role: p.role,
            score: p.score,
            result: p.result,
          })),
        )
        .select('id, participant_reference');
      if (partErr) throw partErr;

      const winnerRow = payload.winnerParticipantRef
        ? (insertedParts ?? []).find((r) => r.participant_reference === payload.winnerParticipantRef)
        : undefined;

      const { error: resErr } = await this.client.from('game_results').insert({
        game_session_id: session.id,
        winner_participant_id: winnerRow?.id ?? null,
        result_type: payload.isDraw ? 'draw' : payload.winnerParticipantRef ? 'win' : 'completed',
        duration_seconds: Math.max(0, Math.round(payload.durationSeconds)),
        completed_at: payload.completedAt,
      });
      if (resErr && resErr.code !== '23505') throw resErr;
      return { persisted: true, duplicate: false };
    };

    try {
      return await attempt();
    } catch (firstErr) {
      logger.warn('Retrying completed game persistence once', { gameSlug: payload.gameSlug });
      try {
        return await attempt();
      } catch (err) {
        logger.error('Failed to persist completed game', err ?? firstErr);
        return { persisted: false };
      }
    }
  }

  async listGameHistory(userId: string, limit = 50): Promise<GameHistoryEntry[]> {
    const { data, error } = await this.client
      .from('game_participants')
      .select('score, result, game_session_id, game_sessions!inner(id, shared_space_id, completed_at, games(slug, name), game_results(duration_seconds))')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })
      .limit(Math.min(limit, 100));
    if (error) throw mapPgError(error, 'Could not load game history.');
    const rows = (data ?? []) as Array<Record<string, unknown>>;
    const sessionIds = rows.map((r) => String(r['game_session_id']));
    const oppScoreMap = new Map<string, number>();
    if (sessionIds.length > 0) {
      const { data: allParts } = await this.client
        .from('game_participants')
        .select('game_session_id, user_id, score')
        .in('game_session_id', sessionIds);
      for (const p of allParts ?? []) {
        if (String(p.user_id) !== userId) {
          oppScoreMap.set(String(p.game_session_id), Number(p.score ?? 0));
        }
      }
    }
    return rows.map((r) => {
      const gs = (r['game_sessions'] as Record<string, unknown>) ?? {};
      const game = (gs['games'] as { slug?: string; name?: string } | null) ?? {};
      const gr = gs['game_results'] as { duration_seconds?: number } | Array<{ duration_seconds?: number }> | null;
      const dur = Array.isArray(gr) ? gr[0]?.duration_seconds : gr?.duration_seconds;
      const sid = String(r['game_session_id']);
      return {
        sessionId: sid,
        gameSlug: String(game.slug ?? 'unknown'),
        gameName: String(game.name ?? 'Aikya Game'),
        result: (r['result'] as GameHistoryEntry['result']) ?? 'completed',
        myScore: Number(r['score'] ?? 0),
        opponentScore: oppScoreMap.get(sid) ?? 0,
        durationSeconds: Number(dur ?? 0),
        sharedSpaceId: gs['shared_space_id'] ? String(gs['shared_space_id']) : null,
        completedAt: String(gs['completed_at'] ?? new Date().toISOString()),
      };
    });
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
    return { totalMatches: history.length, wins, losses, draws, byGame: [...byGameMap.values()] };
  }

  async deleteAccount(userId: string): Promise<void> {
    const { error } = await this.client.auth.admin.deleteUser(userId);
    if (error) throw new PersistenceError('UPSTREAM_ERROR', 'Could not delete account. Please try again.');
  }
}
