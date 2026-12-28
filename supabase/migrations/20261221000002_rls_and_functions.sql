-- ============================================================================
-- Aikya Phase 4.5 — Row Level Security (Deny-by-Default), Functions & Triggers
-- Note: Server service-role / secret key bypasses RLS; backend MUST ALWAYS
-- enforce explicit application-level authorization on every privileged route.
-- All SECURITY DEFINER helpers lock search_path = '' and revoke PUBLIC execute.
-- ============================================================================

-- Updated-at timestamp trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_user_preferences_updated_at on public.user_preferences;
create trigger trg_user_preferences_updated_at before update on public.user_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists trg_shared_spaces_updated_at on public.shared_spaces;
create trigger trg_shared_spaces_updated_at before update on public.shared_spaces
  for each row execute function public.set_updated_at();

drop trigger if exists trg_friendships_updated_at on public.friendships;
create trigger trg_friendships_updated_at before update on public.friendships
  for each row execute function public.set_updated_at();

drop trigger if exists trg_shared_notes_updated_at on public.shared_notes;
create trigger trg_shared_notes_updated_at before update on public.shared_notes
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bucket_items_updated_at on public.bucket_list_items;
create trigger trg_bucket_items_updated_at before update on public.bucket_list_items
  for each row execute function public.set_updated_at();

-- Helper function: is auth.uid() an active member of a shared space?
-- SECURITY DEFINER prevents RLS recursion on shared_space_members.
create or replace function public.is_shared_space_member(p_space_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shared_space_members m
    where m.shared_space_id = p_space_id
      and m.user_id = (select auth.uid())
      and m.membership_status = 'active'
  );
$$;

revoke all on function public.is_shared_space_member(uuid) from public, anon;
grant execute on function public.is_shared_space_member(uuid) to authenticated;

-- Helper function: is auth.uid() a participant of a game session?
-- SECURITY DEFINER prevents Postgres 42P17 infinite recursion on game_participants.
create or replace function public.is_game_session_participant(p_session_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.game_participants gp
    where gp.game_session_id = p_session_id
      and gp.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_game_session_participant(uuid) from public, anon;
grant execute on function public.is_game_session_participant(uuid) to authenticated;

-- Integrity guard: prevent swapping friendship endpoints or self-accepting outgoing requests
create or replace function public.enforce_friendship_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  caller_id uuid := (select auth.uid());
begin
  -- Server/admin calls (auth.uid() is null under service_role) remain governed by API layer
  if caller_id is null then
    return new;
  end if;

  if new.requester_id is distinct from old.requester_id
     or new.recipient_id is distinct from old.recipient_id then
    raise exception 'Friendship participants cannot be changed';
  end if;

  if new.status in ('accepted', 'rejected') and old.recipient_id is distinct from caller_id then
    raise exception 'Only the recipient can accept or decline a friend request';
  end if;

  if new.status = 'pending' and old.status <> 'pending' then
    raise exception 'Cannot revert a resolved friendship back to pending';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_friendship_transition() from public, anon, authenticated;

drop trigger if exists trg_friendships_guard on public.friendships;
create trigger trg_friendships_guard before update on public.friendships
  for each row execute function public.enforce_friendship_transition();

-- Helper: auto-create profile + default preferences on auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  base_username text;
  final_username text;
  display_val text;
begin
  requested_username := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
  if requested_username ~ '^[a-z0-9_]{3,24}$'
     and not exists (select 1 from public.profiles p where p.username = requested_username) then
    final_username := requested_username;
  else
    base_username := regexp_replace(lower(split_part(coalesce(new.email, 'member'), '@', 1)), '[^a-z0-9_]', '', 'g');
    if char_length(base_username) < 3 then
      base_username := 'aikya';
    end if;
    final_username := left(base_username, 16) || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  display_val := left(
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, 'Member'), '@', 1)),
    40
  );

  insert into public.profiles (id, username, display_name)
  values (new.id, final_username, display_val)
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- Enable RLS on ALL exposed application tables (deny-by-default)
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.rooms enable row level security;
alter table public.games enable row level security;
alter table public.shared_spaces enable row level security;
alter table public.shared_space_members enable row level security;
alter table public.shared_space_invitations enable row level security;
alter table public.game_sessions enable row level security;
alter table public.game_participants enable row level security;
alter table public.game_results enable row level security;
alter table public.favourite_games enable row level security;
alter table public.friendships enable row level security;
alter table public.shared_notes enable row level security;
alter table public.bucket_list_items enable row level security;
alter table public.question_cards enable row level security;

-- profiles: authenticated users can read minimal public profiles; edit only self
create policy "profiles_read_auth" on public.profiles
  for select to authenticated using (true);
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- user_preferences: strictly self-only
create policy "prefs_self_all" on public.user_preferences
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- games: public read-only catalog
create policy "games_read_all" on public.games
  for select to anon, authenticated using (availability_status = 'available');

-- favourite_games: strictly self-only
create policy "favs_self_all" on public.favourite_games
  for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- friendships: involved users only (transitions further enforced by trg_friendships_guard)
create policy "friendships_read_involved" on public.friendships
  for select to authenticated using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));
create policy "friendships_insert_requester" on public.friendships
  for insert to authenticated with check (requester_id = (select auth.uid()) and status = 'pending');
create policy "friendships_update_involved" on public.friendships
  for update to authenticated
  using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()))
  with check (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));
create policy "friendships_delete_involved" on public.friendships
  for delete to authenticated using (requester_id = (select auth.uid()) or recipient_id = (select auth.uid()));

-- rooms: creator reads own metadata (writes handled server-side)
create policy "rooms_read_creator" on public.rooms
  for select to authenticated using (created_by = (select auth.uid()));

-- shared_spaces & members: active members only (direct client INSERT/DELETE denied)
create policy "spaces_select_member" on public.shared_spaces
  for select to authenticated using (public.is_shared_space_member(id));
create policy "spaces_update_member" on public.shared_spaces
  for update to authenticated
  using (public.is_shared_space_member(id))
  with check (public.is_shared_space_member(id));

create policy "space_members_select_member" on public.shared_space_members
  for select to authenticated using (public.is_shared_space_member(shared_space_id) or user_id = (select auth.uid()));

create policy "space_invites_read_involved" on public.shared_space_invitations
  for select to authenticated using (invited_by = (select auth.uid()) or invited_user_id = (select auth.uid()));

-- shared_notes: active shared-space members only (WITH CHECK prevents cross-space moves)
create policy "notes_member_select" on public.shared_notes
  for select to authenticated using (public.is_shared_space_member(shared_space_id));
create policy "notes_member_insert" on public.shared_notes
  for insert to authenticated with check (public.is_shared_space_member(shared_space_id) and created_by = (select auth.uid()));
create policy "notes_member_update" on public.shared_notes
  for update to authenticated
  using (public.is_shared_space_member(shared_space_id))
  with check (public.is_shared_space_member(shared_space_id));
create policy "notes_member_delete" on public.shared_notes
  for delete to authenticated using (public.is_shared_space_member(shared_space_id));

-- bucket_list_items: active shared-space members only (WITH CHECK prevents cross-space moves)
create policy "bucket_member_select" on public.bucket_list_items
  for select to authenticated using (public.is_shared_space_member(shared_space_id));
create policy "bucket_member_insert" on public.bucket_list_items
  for insert to authenticated with check (public.is_shared_space_member(shared_space_id) and created_by = (select auth.uid()));
create policy "bucket_member_update" on public.bucket_list_items
  for update to authenticated
  using (public.is_shared_space_member(shared_space_id))
  with check (public.is_shared_space_member(shared_space_id));
create policy "bucket_member_delete" on public.bucket_list_items
  for delete to authenticated using (public.is_shared_space_member(shared_space_id));

-- game_sessions / participants / results: read-only for involved participants
-- Direct client INSERT/UPDATE/DELETE intentionally denied — server-authoritative writes only!
create policy "game_participants_read_self_or_session" on public.game_participants
  for select to authenticated using (
    user_id = (select auth.uid())
    or public.is_game_session_participant(game_session_id)
  );

create policy "game_sessions_read_participant" on public.game_sessions
  for select to authenticated using (
    public.is_game_session_participant(id)
    or (shared_space_id is not null and public.is_shared_space_member(shared_space_id))
  );

create policy "game_results_read_participant" on public.game_results
  for select to authenticated using (
    public.is_game_session_participant(game_session_id)
  );

-- question_cards: public/all-ages active cards only via client API.
-- 18+ adult cards are NOT exposed to unrestricted client queries (gated server-side with mutual opt-in).
create policy "question_cards_read_safe_only" on public.question_cards
  for select to anon, authenticated using (is_active = true and age_classification = 'all');
