-- ============================================================================
-- LIFE RPG — SUPABASE SCHEMA
-- ============================================================================
-- Apply with `supabase db push`, `supabase db reset` (local dev — this also
-- runs the seed block at the bottom), or by pasting into the SQL Editor in
-- the Supabase Dashboard.
--
-- DESIGN NOTES
-- ------------
-- * One `characters` row per `auth.users` row. A trigger on `auth.users`
--   auto-provisions a fresh character (and that character's five stats +
--   the 'classic' theme) the moment someone signs up — the client never has
--   to run a manual "create my save file" step.
-- * Every child table denormalizes `user_id` alongside `character_id`. This
--   keeps every RLS policy a single indexed equality check
--   (`auth.uid() = user_id`) instead of a join back to `characters`.
-- * `level` columns are NEVER trusted from the client: a `BEFORE INSERT OR
--   UPDATE OF xp` trigger recomputes them from `xp` using the exact same
--   `100 * N^1.5` curve as `src/lib/game-config.ts`, so the formula lives in
--   exactly one place conceptually even though it's implemented twice.
-- * This mirrors `src/types/game.ts` field-for-field (camelCase there,
--   snake_case here) so a thin mapper is all that's needed to wire up
--   Supabase sync in the Zustand store later.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extensions
-- ----------------------------------------------------------------------------

create extension if not exists pgcrypto with schema public;

-- ----------------------------------------------------------------------------
-- 2. Enum types (mirror the union types in src/types/game.ts)
-- ----------------------------------------------------------------------------

create type public.stat_key as enum ('STR', 'INT', 'DEX', 'CHA', 'WIL');

create type public.difficulty_level as enum ('trivial', 'easy', 'medium', 'hard', 'epic');

create type public.quest_type as enum ('daily', 'main', 'side');

create type public.quest_status as enum ('active', 'completed', 'failed', 'archived');

create type public.recurrence_type as enum ('once', 'daily', 'weekdays', 'weekly', 'custom');

create type public.boss_status as enum ('active', 'defeated', 'failed');

create type public.item_type as enum ('real_world_reward', 'cosmetic', 'consumable');

create type public.item_rarity as enum ('common', 'rare', 'epic', 'legendary');

create type public.cosmetic_slot as enum ('avatarFrame', 'title', 'banner', 'badge');

create type public.theme_id as enum ('classic', 'retro8bit', 'cyberpunkNeon', 'darkFantasy');

create type public.game_event_type as enum (
  'QUEST_COMPLETED', 'LEVEL_UP', 'STAT_LEVEL_UP', 'BOSS_DAMAGED', 'BOSS_DEFEATED',
  'BOSS_FAILED', 'ITEM_PURCHASED', 'STREAK_MILESTONE', 'STREAK_LOST', 'THEME_UNLOCKED'
);

-- ----------------------------------------------------------------------------
-- 3. Tables
-- ----------------------------------------------------------------------------

create table public.characters (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null unique references auth.users (id) on delete cascade,
  name                text not null default 'Adventurer',
  character_class     text not null default 'Full-Stack Adventurer',
  avatar_url          text,
  xp                  integer not null default 0 check (xp >= 0),
  level               integer not null default 1 check (level >= 1),
  gold                integer not null default 50 check (gold >= 0),
  equipped_theme      public.theme_id not null default 'classic',
  equipped_cosmetics  jsonb not null default '{}'::jsonb,
  current_streak      integer not null default 0 check (current_streak >= 0),
  best_streak         integer not null default 0 check (best_streak >= 0),
  last_active_date    timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.characters is 'One save file per auth user. Auto-created by trg_handle_new_user.';

create table public.character_stats (
  character_id  uuid not null references public.characters (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  stat_key      public.stat_key not null,
  xp            integer not null default 0 check (xp >= 0),
  level         integer not null default 1 check (level >= 1),
  primary key (character_id, stat_key)
);

comment on table public.character_stats is 'STR/INT/DEX/CHA/WIL progress. One row per stat per character, seeded by trg_seed_new_character.';

create table public.shop_items (
  id               uuid primary key default gen_random_uuid(),
  character_id     uuid not null references public.characters (id) on delete cascade,
  user_id          uuid not null references auth.users (id) on delete cascade,
  name             text not null,
  description      text not null default '',
  type             public.item_type not null,
  rarity           public.item_rarity not null default 'common',
  cost             integer not null check (cost >= 0),
  icon             text not null default 'Gift',
  cosmetic_slot    public.cosmetic_slot,
  required_level   integer not null default 1 check (required_level >= 1),
  max_ownable      integer check (max_ownable is null or max_ownable > 0),
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  constraint chk_cosmetic_slot_matches_type check ((type = 'cosmetic') = (cosmetic_slot is not null))
);

comment on table public.shop_items is 'The reward catalog. Soft-delete via is_active=false to keep old purchase_records valid.';

create table public.bosses (
  id              uuid primary key default gen_random_uuid(),
  character_id    uuid not null references public.characters (id) on delete cascade,
  user_id         uuid not null references auth.users (id) on delete cascade,
  name            text not null,
  description     text not null default '',
  category        text not null default 'General',
  max_hp          integer not null check (max_hp > 0),
  current_hp      integer not null check (current_hp >= 0),
  status          public.boss_status not null default 'active',
  difficulty      public.difficulty_level not null default 'medium',
  stat_rewards    jsonb not null default '{}'::jsonb,
  xp_reward       integer not null default 0 check (xp_reward >= 0),
  gold_reward     integer not null default 0 check (gold_reward >= 0),
  item_reward_id  uuid references public.shop_items (id) on delete set null,
  phases          jsonb not null default '[]'::jsonb,
  sprite_theme    text not null default 'default-boss',
  start_date      timestamptz not null default now(),
  deadline        timestamptz not null,
  defeated_at     timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint chk_hp_within_max check (current_hp <= max_hp),
  constraint chk_deadline_after_start check (deadline > start_date)
);

comment on table public.bosses is 'Multi-day raids for long-term goals. current_hp is chipped away by linked quests.';

create table public.quests (
  id                       uuid primary key default gen_random_uuid(),
  character_id             uuid not null references public.characters (id) on delete cascade,
  user_id                  uuid not null references auth.users (id) on delete cascade,
  title                    text not null,
  description              text not null default '',
  type                     public.quest_type not null,
  status                   public.quest_status not null default 'active',
  difficulty               public.difficulty_level not null default 'easy',
  stat_rewards             jsonb not null default '{}'::jsonb,
  xp_reward                integer not null default 0 check (xp_reward >= 0),
  gold_reward              integer not null default 0 check (gold_reward >= 0),
  icon                     text not null default 'Star',
  tags                     text[] not null default '{}',
  recurrence_type          public.recurrence_type not null default 'once',
  recurrence_days_of_week  smallint[],
  streak                   integer not null default 0 check (streak >= 0),
  best_streak              integer not null default 0 check (best_streak >= 0),
  linked_boss_id           uuid references public.bosses (id) on delete set null,
  boss_damage              integer not null default 0 check (boss_damage >= 0),
  due_date                 timestamptz,
  last_completed_at        timestamptz,
  completed_at             timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

comment on table public.quests is 'Dailies, Main Quests, and Side Quests. Base xp_reward/gold_reward/stat_rewards are pre-difficulty-multiplier.';

create table public.inventory_entries (
  character_id  uuid not null references public.characters (id) on delete cascade,
  item_id       uuid not null references public.shop_items (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  quantity      integer not null default 1 check (quantity > 0),
  equipped      boolean not null default false,
  acquired_at   timestamptz not null default now(),
  primary key (character_id, item_id)
);

create table public.purchase_records (
  id                  uuid primary key default gen_random_uuid(),
  character_id        uuid not null references public.characters (id) on delete cascade,
  user_id             uuid not null references auth.users (id) on delete cascade,
  item_id             uuid references public.shop_items (id) on delete set null,
  item_name_snapshot  text not null,
  cost_paid           integer not null check (cost_paid >= 0),
  purchased_at        timestamptz not null default now(),
  redeemed            boolean not null default false,
  redeemed_at         timestamptz
);

comment on table public.purchase_records is 'Immutable gold-spend ledger. item_name_snapshot survives item_id going null on catalog deletion.';

create table public.unlocked_themes (
  character_id  uuid not null references public.characters (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  theme_id      public.theme_id not null,
  unlocked_at   timestamptz not null default now(),
  primary key (character_id, theme_id)
);

create table public.game_events (
  id            uuid primary key default gen_random_uuid(),
  character_id  uuid not null references public.characters (id) on delete cascade,
  user_id       uuid not null references auth.users (id) on delete cascade,
  type          public.game_event_type not null,
  message       text not null,
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

comment on table public.game_events is 'Optional server-side activity feed. The client store keeps its own event log in memory and does not sync here yet.';

-- ----------------------------------------------------------------------------
-- 4. Indexes
-- ----------------------------------------------------------------------------

create index idx_quests_character_status on public.quests (character_id, status);
create index idx_quests_linked_boss on public.quests (linked_boss_id) where linked_boss_id is not null;
create index idx_bosses_character_status on public.bosses (character_id, status);
create index idx_shop_items_character_active on public.shop_items (character_id, is_active);
create index idx_inventory_character on public.inventory_entries (character_id);
create index idx_purchase_records_character on public.purchase_records (character_id, purchased_at desc);
create index idx_game_events_character on public.game_events (character_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 5. Trigger functions
-- ----------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- XP curve: xpRequiredForLevel(N) = 100 * N^1.5 — must stay identical to
-- xpRequiredForLevel() in src/lib/game-config.ts.
create or replace function public.xp_required_for_level(p_level integer)
returns integer
language sql
immutable
as $$
  select round(100 * power(greatest(p_level, 1), 1.5))::integer;
$$;

create or replace function public.calculate_level_from_xp(p_total_xp integer)
returns integer
language plpgsql
immutable
as $$
declare
  v_level integer := 1;
  v_remaining integer := greatest(p_total_xp, 0);
  v_cost integer := public.xp_required_for_level(1);
begin
  while v_remaining >= v_cost loop
    v_remaining := v_remaining - v_cost;
    v_level := v_level + 1;
    v_cost := public.xp_required_for_level(v_level);
  end loop;
  return v_level;
end;
$$;

create or replace function public.sync_character_level()
returns trigger
language plpgsql
as $$
begin
  new.level := public.calculate_level_from_xp(new.xp);
  return new;
end;
$$;

create or replace function public.sync_stat_level()
returns trigger
language plpgsql
as $$
begin
  new.level := public.calculate_level_from_xp(new.xp);
  return new;
end;
$$;

create or replace function public.sync_boss_status()
returns trigger
language plpgsql
as $$
begin
  if new.current_hp <= 0 and new.status = 'active' then
    new.current_hp := 0;
    new.status := 'defeated';
    new.defeated_at := now();
  end if;
  return new;
end;
$$;

-- Seeds the five stats + the 'classic' theme the instant a character exists,
-- regardless of whether that row was inserted by trg_handle_new_user or
-- directly by an authenticated client.
create or replace function public.seed_new_character()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.character_stats (character_id, user_id, stat_key, xp, level)
  select new.id, new.user_id, key, 0, 1
  from unnest(enum_range(null::public.stat_key)) as key;

  insert into public.unlocked_themes (character_id, user_id, theme_id)
  values (new.id, new.user_id, 'classic');

  return new;
end;
$$;

-- Auto-provisions a character the moment someone signs up through Supabase
-- Auth — the client never has to perform a manual "create my save" step.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.characters (user_id, name, character_class)
  values (new.id, 'Adventurer', 'Full-Stack Adventurer');
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Triggers
-- ----------------------------------------------------------------------------

create trigger trg_characters_updated_at
  before update on public.characters
  for each row execute function public.set_updated_at();

create trigger trg_quests_updated_at
  before update on public.quests
  for each row execute function public.set_updated_at();

create trigger trg_bosses_updated_at
  before update on public.bosses
  for each row execute function public.set_updated_at();

create trigger trg_sync_character_level
  before insert or update of xp on public.characters
  for each row execute function public.sync_character_level();

create trigger trg_sync_stat_level
  before insert or update of xp on public.character_stats
  for each row execute function public.sync_stat_level();

create trigger trg_sync_boss_status
  before update of current_hp on public.bosses
  for each row execute function public.sync_boss_status();

create trigger trg_seed_new_character
  after insert on public.characters
  for each row execute function public.seed_new_character();

create trigger trg_handle_new_user
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 7. Row Level Security
-- ----------------------------------------------------------------------------
-- Every table follows the same shape: an authenticated user may only read or
-- write rows where `user_id = auth.uid()`. Supabase's default role grants on
-- the `public` schema already cover authenticated/anon table privileges —
-- RLS is the actual gate.

alter table public.characters enable row level security;
alter table public.character_stats enable row level security;
alter table public.shop_items enable row level security;
alter table public.bosses enable row level security;
alter table public.quests enable row level security;
alter table public.inventory_entries enable row level security;
alter table public.purchase_records enable row level security;
alter table public.unlocked_themes enable row level security;
alter table public.game_events enable row level security;

create policy "characters_select_own" on public.characters for select using (auth.uid() = user_id);
create policy "characters_insert_own" on public.characters for insert with check (auth.uid() = user_id);
create policy "characters_update_own" on public.characters for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "characters_delete_own" on public.characters for delete using (auth.uid() = user_id);

create policy "character_stats_select_own" on public.character_stats for select using (auth.uid() = user_id);
create policy "character_stats_insert_own" on public.character_stats for insert with check (auth.uid() = user_id);
create policy "character_stats_update_own" on public.character_stats for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "character_stats_delete_own" on public.character_stats for delete using (auth.uid() = user_id);

create policy "shop_items_select_own" on public.shop_items for select using (auth.uid() = user_id);
create policy "shop_items_insert_own" on public.shop_items for insert with check (auth.uid() = user_id);
create policy "shop_items_update_own" on public.shop_items for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "shop_items_delete_own" on public.shop_items for delete using (auth.uid() = user_id);

create policy "bosses_select_own" on public.bosses for select using (auth.uid() = user_id);
create policy "bosses_insert_own" on public.bosses for insert with check (auth.uid() = user_id);
create policy "bosses_update_own" on public.bosses for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "bosses_delete_own" on public.bosses for delete using (auth.uid() = user_id);

create policy "quests_select_own" on public.quests for select using (auth.uid() = user_id);
create policy "quests_insert_own" on public.quests for insert with check (auth.uid() = user_id);
create policy "quests_update_own" on public.quests for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "quests_delete_own" on public.quests for delete using (auth.uid() = user_id);

create policy "inventory_entries_select_own" on public.inventory_entries for select using (auth.uid() = user_id);
create policy "inventory_entries_insert_own" on public.inventory_entries for insert with check (auth.uid() = user_id);
create policy "inventory_entries_update_own" on public.inventory_entries for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "inventory_entries_delete_own" on public.inventory_entries for delete using (auth.uid() = user_id);

create policy "purchase_records_select_own" on public.purchase_records for select using (auth.uid() = user_id);
create policy "purchase_records_insert_own" on public.purchase_records for insert with check (auth.uid() = user_id);
create policy "purchase_records_update_own" on public.purchase_records for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "purchase_records_delete_own" on public.purchase_records for delete using (auth.uid() = user_id);

create policy "unlocked_themes_select_own" on public.unlocked_themes for select using (auth.uid() = user_id);
create policy "unlocked_themes_insert_own" on public.unlocked_themes for insert with check (auth.uid() = user_id);
create policy "unlocked_themes_delete_own" on public.unlocked_themes for delete using (auth.uid() = user_id);

create policy "game_events_select_own" on public.game_events for select using (auth.uid() = user_id);
create policy "game_events_insert_own" on public.game_events for insert with check (auth.uid() = user_id);
create policy "game_events_delete_own" on public.game_events for delete using (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 8. Seed data — a fully populated demo save file for local testing
-- ----------------------------------------------------------------------------
-- Creates one demo auth user (local Supabase dev only — `supabase start`
-- provisions the real `auth` schema this relies on). Signing up will not
-- collide with this: real users get fresh UUIDs from GoTrue, this script
-- pins fixed ones so the rest of the seed block can reference them.

do $$
declare
  demo_user_id uuid := '11111111-1111-1111-1111-111111111111';
  demo_character_id uuid;
  demo_boss_id uuid := '22222222-2222-2222-2222-222222222222';
  item_gaming_id uuid := '33333333-0000-0000-0000-000000000001';
  item_cheat_meal_id uuid := '33333333-0000-0000-0000-000000000002';
  item_book_id uuid := '33333333-0000-0000-0000-000000000003';
  item_f1_id uuid := '33333333-0000-0000-0000-000000000004';
  item_frame_id uuid := '33333333-0000-0000-0000-000000000005';
  item_title_id uuid := '33333333-0000-0000-0000-000000000006';
  item_banner_id uuid := '33333333-0000-0000-0000-000000000007';
  item_badge_id uuid := '33333333-0000-0000-0000-000000000008';
  item_shield_id uuid := '33333333-0000-0000-0000-000000000009';
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, last_sign_in_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, email_change,
    email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000',
    demo_user_id,
    'authenticated', 'authenticated', 'demo@life-rpg.dev',
    crypt('demo-password-123', gen_salt('bf')),
    now(), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{}'::jsonb,
    now(), now(), '', '', '', ''
  )
  on conflict (id) do nothing;

  -- trg_handle_new_user already created the character row above; fetch it.
  select id into demo_character_id from public.characters where user_id = demo_user_id;

  update public.characters
  set xp = 340, gold = 180, current_streak = 4, best_streak = 9,
      last_active_date = now(), avatar_url = null
  where id = demo_character_id;

  update public.character_stats set xp = 260 where character_id = demo_character_id and stat_key = 'STR';
  update public.character_stats set xp = 410 where character_id = demo_character_id and stat_key = 'INT';
  update public.character_stats set xp = 140 where character_id = demo_character_id and stat_key = 'DEX';
  update public.character_stats set xp = 90  where character_id = demo_character_id and stat_key = 'CHA';
  update public.character_stats set xp = 300 where character_id = demo_character_id and stat_key = 'WIL';

  insert into public.unlocked_themes (character_id, user_id, theme_id)
  values (demo_character_id, demo_user_id, 'retro8bit')
  on conflict do nothing;

  insert into public.bosses (
    id, character_id, user_id, name, description, category, max_hp, current_hp,
    status, difficulty, stat_rewards, xp_reward, gold_reward, phases, sprite_theme,
    start_date, deadline
  ) values (
    demo_boss_id, demo_character_id, demo_user_id,
    'The Cloud Certification Exam',
    'A three-week gauntlet of study sessions standing between you and the certification.',
    'Exam Prep', 500, 260, 'active', 'hard',
    '{"INT": 100}'::jsonb, 300, 200,
    '[{"thresholdPercent": 50, "label": "Halfway There", "message": "The material is starting to click."},
      {"thresholdPercent": 20, "label": "Final Countdown", "message": "Exam day is close — just the hard topics left."}]'::jsonb,
    'exam-gauntlet', now() - interval '6 days', now() + interval '15 days'
  );

  insert into public.quests (
    character_id, user_id, title, description, type, status, difficulty,
    stat_rewards, xp_reward, gold_reward, icon, tags, recurrence_type,
    streak, best_streak, linked_boss_id, boss_damage, last_completed_at, completed_at
  ) values
    (demo_character_id, demo_user_id, 'Hit the Gym', 'Any structured workout counts — lift, run, or roll on the mats.',
     'daily', 'completed', 'medium', '{"STR": 15, "WIL": 5}'::jsonb, 20, 10, 'Dumbbell', array['fitness'],
     'daily', 4, 9, null, 0, now(), now()),
    (demo_character_id, demo_user_id, 'Morning Code Kata', '30 minutes on a coding kata, side project, or course module.',
     'daily', 'active', 'medium', '{"INT": 15, "WIL": 5}'::jsonb, 20, 10, 'Code2', array['coding'],
     'daily', 6, 6, demo_boss_id, 40, now() - interval '1 day', now() - interval '1 day'),
    (demo_character_id, demo_user_id, 'Practice Guitar', '20 minutes of scales, a song, or ear training.',
     'daily', 'active', 'easy', '{"DEX": 12}'::jsonb, 15, 8, 'Guitar', array['music'],
     'daily', 2, 5, null, 0, now() - interval '1 day', now() - interval '1 day'),
    (demo_character_id, demo_user_id, '25-Minute Focus Session', 'One uninterrupted Pomodoro on your most important task.',
     'daily', 'active', 'easy', '{"WIL": 15}'::jsonb, 15, 8, 'Timer', array['focus'],
     'daily', 4, 9, null, 0, now() - interval '1 day', now() - interval '1 day'),
    (demo_character_id, demo_user_id, 'One Real Conversation', 'A real check-in with a friend, colleague, or stranger — not a text.',
     'daily', 'active', 'trivial', '{"CHA": 10}'::jsonb, 10, 5, 'MessageCircle', array['social'],
     'weekdays', 1, 3, null, 0, now() - interval '1 day', now() - interval '1 day'),
    (demo_character_id, demo_user_id, 'Ship the Life RPG Repo', 'Polish this project until it is portfolio-ready and push it public.',
     'main', 'active', 'hard', '{"INT": 60, "DEX": 20}'::jsonb, 150, 100, 'Rocket', array['portfolio', 'coding'],
     'once', 0, 0, demo_boss_id, 80, null, null),
    (demo_character_id, demo_user_id, 'Learn 10 New Words', 'Add ten new vocabulary words in the language you are studying.',
     'side', 'active', 'easy', '{"INT": 10}'::jsonb, 12, 8, 'Languages', array['learning'],
     'once', 0, 0, null, 0, null, null);

  insert into public.shop_items (id, character_id, user_id, name, description, type, rarity, cost, icon, cosmetic_slot, required_level, max_ownable) values
    (item_gaming_id, demo_character_id, demo_user_id, 'Guilt-Free Gaming Night', 'A full evening of gaming, zero productivity guilt attached.', 'real_world_reward', 'common', 100, 'Gamepad2', null, 1, null),
    (item_cheat_meal_id, demo_character_id, demo_user_id, 'Cheat Meal', 'Order whatever you want, no macros counted.', 'real_world_reward', 'common', 150, 'Pizza', null, 1, null),
    (item_book_id, demo_character_id, demo_user_id, 'New Book Splurge', 'Buy that book that has been sitting in a cart for weeks.', 'real_world_reward', 'common', 200, 'BookOpen', null, 1, null),
    (item_f1_id, demo_character_id, demo_user_id, 'F1 Race Weekend Pass', 'The big one — a full race weekend, trackside or with the works at home.', 'real_world_reward', 'legendary', 2000, 'Flag', null, 10, null),
    (item_frame_id, demo_character_id, demo_user_id, 'Golden Avatar Frame', 'A gleaming frame to show everyone you mean business.', 'cosmetic', 'rare', 300, 'Crown', 'avatarFrame', 5, 1),
    (item_title_id, demo_character_id, demo_user_id, '"Bug Slayer" Title', 'An earned title for anyone who has debugged past midnight.', 'cosmetic', 'rare', 250, 'Bug', 'title', 3, 1),
    (item_banner_id, demo_character_id, demo_user_id, 'Aurora Banner', 'A shimmering profile banner for the character sheet.', 'cosmetic', 'epic', 400, 'Sparkles', 'banner', 8, 1),
    (item_badge_id, demo_character_id, demo_user_id, 'Iron Will Badge', 'Awarded to adventurers who do not miss days.', 'cosmetic', 'epic', 350, 'ShieldCheck', 'badge', 6, 1),
    (item_shield_id, demo_character_id, demo_user_id, 'Streak Shield', 'Protects a streak through one missed day. Use it from the inventory.', 'consumable', 'rare', 300, 'Shield', null, 4, null);

  insert into public.purchase_records (character_id, user_id, item_id, item_name_snapshot, cost_paid, purchased_at, redeemed, redeemed_at)
  values (demo_character_id, demo_user_id, item_cheat_meal_id, 'Cheat Meal', 150, now() - interval '3 days', true, now() - interval '3 days');

  insert into public.inventory_entries (character_id, item_id, user_id, quantity, equipped, acquired_at)
  values (demo_character_id, item_cheat_meal_id, demo_user_id, 1, false, now() - interval '3 days');
end $$;
