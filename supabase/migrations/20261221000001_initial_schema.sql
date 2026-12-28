-- ============================================================================
-- Aikya Phase 4.5 — Initial PostgreSQL Schema (Supabase)
-- Reproducible migration: UUID PKs, UTC TIMESTAMPTZ, strict FKs & CHECKs.
-- Media streams, live WebRTC state, and Truth or Dare answers are NEVER stored.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. Registered user profiles (mirrors auth.users; zero password storage here)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_url text check (avatar_url is null or char_length(avatar_url) <= 500),
  bio text not null default '' check (char_length(bio) <= 240),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_username_trgm_prefix on public.profiles (username text_pattern_ops);

-- 2. Saved user preferences
create table if not exists public.user_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  appearance_theme text not null default 'daylight' check (appearance_theme in ('daylight', 'moonlight')),
  preferred_quality_mode text not null default 'auto' check (preferred_quality_mode in ('auto', 'cinema', 'gaming', 'meeting', 'lite')),
  preferred_voice_volume numeric(3,2) not null default 0.90 check (preferred_voice_volume between 0 and 1),
  preferred_media_volume numeric(3,2) not null default 0.60 check (preferred_media_volume between 0 and 1),
  preferred_game_volume numeric(3,2) not null default 0.40 check (preferred_game_volume between 0 and 1),
  reduced_motion boolean not null default false,
  notification_preferences jsonb not null default '{"invites": true, "friendRequests": true}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

-- 3. Persistent metadata for registered/space rooms only (no raw secrets/tokens)
create table if not exists public.rooms (
  id text primary key check (id ~ '^[A-Za-z0-9_-]{12,32}$'),
  created_by uuid references public.profiles(id) on delete set null,
  room_type text not null default 'private' check (room_type in ('private', 'shared_space')),
  status text not null default 'active' check (status in ('active', 'expired', 'closed')),
  created_at timestamptz not null default timezone('utc', now()),
  expires_at timestamptz not null
);

create index if not exists idx_rooms_created_by on public.rooms (created_by) where created_by is not null;

-- 4. Game catalogue metadata (authoritative executable rules stay in app code)
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name text not null check (char_length(name) between 1 and 60),
  description text not null check (char_length(description) <= 300),
  category text not null check (category in ('classic', 'party', 'friends-couples', 'arcade', 'creative', 'together')),
  minimum_players smallint not null default 2 check (minimum_players >= 1),
  maximum_players smallint not null default 2 check (maximum_players >= minimum_players),
  thumbnail_path text,
  availability_status text not null default 'available' check (availability_status in ('available', 'coming_soon', 'disabled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 5. Permanent private shared spaces ("Our Space" — 2 members initially)
create table if not exists public.shared_spaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- 6. Shared space memberships
create table if not exists public.shared_space_members (
  shared_space_id uuid not null references public.shared_spaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  membership_status text not null default 'active' check (membership_status in ('active', 'left')),
  joined_at timestamptz not null default timezone('utc', now()),
  primary key (shared_space_id, user_id)
);

create index if not exists idx_space_members_user on public.shared_space_members (user_id, membership_status);

-- 7. Shared space invitations
create table if not exists public.shared_space_invitations (
  id uuid primary key default gen_random_uuid(),
  shared_space_id uuid not null references public.shared_spaces(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  invited_user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now()),
  check (invited_by <> invited_user_id)
);

create index if not exists idx_space_invites_target on public.shared_space_invitations (invited_user_id, status);
create unique index if not exists idx_space_invites_unique_pending
  on public.shared_space_invitations (shared_space_id, invited_user_id)
  where status = 'pending';

-- 8. Persistent game session metadata (eligible completed matches only)
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  external_session_ref text unique check (external_session_ref is null or char_length(external_session_ref) <= 64),
  game_id uuid not null references public.games(id) on delete restrict,
  room_id text references public.rooms(id) on delete set null,
  shared_space_id uuid references public.shared_spaces(id) on delete set null,
  status text not null check (status in ('completed', 'abandoned', 'cancelled')),
  started_at timestamptz not null,
  completed_at timestamptz,
  rules_version text not null default '1.0.0'
);

create index if not exists idx_game_sessions_space on public.game_sessions (shared_space_id, completed_at desc) where shared_space_id is not null;

-- 9. Game participants (nullable user_id preserves guest participation without fake accounts)
create table if not exists public.game_participants (
  id uuid primary key default gen_random_uuid(),
  game_session_id uuid not null references public.game_sessions(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete set null,
  participant_reference text not null check (char_length(participant_reference) <= 64),
  player_role text not null check (player_role in ('seat_0', 'seat_1')),
  score integer not null default 0 check (score >= 0),
  result text not null check (result in ('win', 'loss', 'draw', 'completed')),
  joined_at timestamptz not null default timezone('utc', now()),
  unique (game_session_id, participant_reference)
);

create index if not exists idx_game_participants_user on public.game_participants (user_id, joined_at desc) where user_id is not null;

-- 10. Authoritative final game results (one per session — idempotent!)
create table if not exists public.game_results (
  id uuid primary key default gen_random_uuid(),
  game_session_id uuid not null unique references public.game_sessions(id) on delete cascade,
  winner_participant_id uuid references public.game_participants(id) on delete set null,
  result_type text not null check (result_type in ('win', 'draw', 'completed')),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  metadata jsonb not null default '{}'::jsonb,
  completed_at timestamptz not null default timezone('utc', now())
);

-- 11. Favourite games per registered user
create table if not exists public.favourite_games (
  user_id uuid not null references public.profiles(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, game_id)
);

-- 12. Friendships ("My People") — prevents self-friendship & duplicate unordered pairs
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected', 'blocked')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (requester_id <> recipient_id)
);

create unique index if not exists idx_friendships_unordered_pair
  on public.friendships (least(requester_id, recipient_id), greatest(requester_id, recipient_id));
create index if not exists idx_friendships_users on public.friendships (requester_id, recipient_id, status);

-- 13. Saved shared notes inside Our Space (versioned optimistic concurrency)
create table if not exists public.shared_notes (
  id uuid primary key default gen_random_uuid(),
  shared_space_id uuid not null references public.shared_spaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(title) between 1 and 100),
  content text not null default '' check (char_length(content) <= 8000),
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_shared_notes_space on public.shared_notes (shared_space_id, updated_at desc);

-- 14. Saved shared bucket list inside Our Space
create table if not exists public.bucket_list_items (
  id uuid primary key default gen_random_uuid(),
  shared_space_id uuid not null references public.shared_spaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 400),
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_bucket_items_space on public.bucket_list_items (shared_space_id, is_completed, created_at desc);

-- 15. Optional curated question cards (NEVER stores participant answers/disclosures)
create table if not exists public.question_cards (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('friends', 'couples', 'funny', 'get-to-know', 'deep-talk', 'crazy-dares', 'romantic', 'spicy-18')),
  prompt_type text not null check (prompt_type in ('truth', 'dare', 'conversation')),
  prompt_text text not null check (char_length(prompt_text) between 5 and 280),
  intensity_level smallint not null default 1 check (intensity_level between 1 and 3),
  age_classification text not null default 'all' check (age_classification in ('all', '18+')),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_question_cards_cat on public.question_cards (category, is_active, age_classification);
