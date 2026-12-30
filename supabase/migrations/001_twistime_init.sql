-- ============================================================================
-- Twistime (시간에 갇힌 자) — Supabase Production Schema, RLS & Server-Authoritative RPCs
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. Seasons (yearly -> half -> quarterly -> monthly cadence ready)
create table if not exists public.seasons (
  id text primary key,
  name text not null,
  cadence text not null check (cadence in ('yearly', 'half', 'quarterly', 'monthly')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.seasons (id, name, cadence, starts_at, ends_at, active)
values (
  'season-1',
  '시즌 1',
  'yearly',
  date_trunc('year', timezone('Asia/Seoul', now())) at time zone 'Asia/Seoul',
  (date_trunc('year', timezone('Asia/Seoul', now())) + interval '1 year') at time zone 'Asia/Seoul',
  true
)
on conflict (id) do nothing;

-- 2. User Profiles (public leaderboard fields only — no PII/email)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 20),
  gold integer not null default 0 check (gold >= 0),
  tier_idx integer check (tier_idx is null or (tier_idx >= 0 and tier_idx <= 11)),
  rp integer not null default 0 check (rp >= 0),
  hearts integer not null default 3 check (hearts >= 0 and hearts <= 9),
  last_reset_date text not null default to_char(timezone('Asia/Seoul', now()), 'YYYY-MM-DD'),
  ai_gold_today integer not null default 0 check (ai_gold_today >= 0),
  owned_skins text[] not null default array[
    'place.pop',
    'board.labyrinth-full',
    'board.obsidian',
    'board.porcelain',
    'number.classic',
    'number.serif',
    'place.ripple',
    'win.gold',
    'lose.fade'
  ],
  loadout jsonb not null default '{"place":"place.pop","board":"board.labyrinth-full","number":"number.classic","win":"win.gold","lose":"lose.fade"}'::jsonb,
  wins integer not null default 0,
  losses integer not null default 0,
  draws integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_rank on public.profiles (tier_idx desc nulls last, rp desc);

-- Auto-create profile on auth.users signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_nick text;
begin
  v_nick := coalesce(
    nullif(trim(new.raw_user_meta_data->>'nickname'), ''),
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    '시간여행자'
  );
  v_nick := left(v_nick, 20);
  insert into public.profiles (id, nickname)
  values (new.id, v_nick)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3. Realtime Matchmaking Queue
create table if not exists public.matchmaking_queue (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  tier_idx integer not null default 0,
  crazy boolean not null default false,
  erase boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_mm_queue_lookup on public.matchmaking_queue (crazy, erase, tier_idx, created_at);

-- 4. Online 1v1 Matches
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  season_id text not null default 'season-1' references public.seasons(id),
  crazy boolean not null default false,
  erase boolean not null default false,
  p0_id uuid not null references public.profiles(id) on delete cascade,
  p1_id uuid not null references public.profiles(id) on delete cascade,
  p0_name text not null,
  p1_name text not null,
  p0_tier_idx integer not null default 0,
  p1_tier_idx integer not null default 0,
  p0_loadout jsonb not null default '{}'::jsonb,
  p1_loadout jsonb not null default '{}'::jsonb,
  state jsonb not null,
  status text not null default 'active' check (status in ('active', 'finished', 'abandoned')),
  winner_seat integer check (winner_seat is null or winner_seat in (0, 1)),
  win_line_count integer not null default 0,
  result_summary jsonb,
  turn_started_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists idx_matches_p0_active on public.matches (p0_id, status);
create index if not exists idx_matches_p1_active on public.matches (p1_id, status);

-- Enable Realtime on matches table
alter table public.matches replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'matches'
  ) then
    alter publication supabase_realtime add table public.matches;
  end if;
end $$;

-- 5. Row Level Security (Strict — all mutations via SECURITY DEFINER RPCs)
alter table public.seasons enable row level security;
alter table public.profiles enable row level security;
alter table public.matchmaking_queue enable row level security;
alter table public.matches enable row level security;

drop policy if exists "seasons_read" on public.seasons;
create policy "seasons_read" on public.seasons for select using (true);

drop policy if exists "profiles_read" on public.profiles;
create policy "profiles_read" on public.profiles for select using (true);

drop policy if exists "queue_own_read" on public.matchmaking_queue;
create policy "queue_own_read" on public.matchmaking_queue for select using (auth.uid() = user_id);

drop policy if exists "matches_participant_read" on public.matches;
create policy "matches_participant_read" on public.matches
  for select using (auth.uid() = p0_id or auth.uid() = p1_id);

-- ============================================================================
-- Helper functions: KST Date, Clock Arithmetic, Win Detection, Rank Formula
-- ============================================================================

create or replace function public._kst_today()
returns text
language sql
stable
as $$
  select to_char(timezone('Asia/Seoul', now()), 'YYYY-MM-DD');
$$;

create or replace function public._clock_add(cur integer, card integer)
returns integer
language sql
immutable
as $$
  select ((coalesce(cur, 0) + card - 1) % 12) + 1;
$$;

create or replace function public._clock_step(a integer, b integer)
returns integer
language plpgsql
immutable
as $$
begin
  if a is null or b is null then return null; end if;
  if a = b then return 0; end if;
  if public._clock_add(a, 1) = b then return 1; end if;
  if public._clock_add(b, 1) = a then return -1; end if;
  return null;
end;
$$;

create or replace function public._is_winning_triple(a integer, b integer, c integer)
returns boolean
language plpgsql
immutable
as $$
declare
  d integer;
begin
  d := public._clock_step(a, b);
  return d is not null and public._clock_step(b, c) = d;
end;
$$;

-- Returns jsonb array of winning lines [[a,b,c], ...] passing through tile_idx
create or replace function public._win_lines_at(board jsonb, tile_idx integer, crazy boolean default false)
returns jsonb
language plpgsql
immutable
as $$
declare
  dirs integer[][] := array[[0,1],[1,0],[1,1],[1,-1]];
  r integer;
  c integer;
  dr integer;
  dc integer;
  r1 integer; c1 integer;
  r2 integer; c2 integer;
  i0 integer; i1 integer; i2 integer;
  v0 integer; v1 integer; v2 integer;
  out_lines jsonb := '[]'::jsonb;
  d_idx integer;
begin
  for r in 0..4 loop
    for c in 0..4 loop
      for d_idx in 1..4 loop
        dr := dirs[d_idx][1];
        dc := dirs[d_idx][2];
        if crazy then
          r1 := ((r + dr) % 5 + 5) % 5;
          c1 := ((c + dc) % 5 + 5) % 5;
          r2 := ((r + 2 * dr) % 5 + 5) % 5;
          c2 := ((c + 2 * dc) % 5 + 5) % 5;
        else
          r1 := r + dr;
          c1 := c + dc;
          r2 := r + 2 * dr;
          c2 := c + 2 * dc;
          if r2 < 0 or r2 > 4 or c2 < 0 or c2 > 4 then
            continue;
          end if;
        end if;
        i0 := r * 5 + c;
        i1 := r1 * 5 + c1;
        i2 := r2 * 5 + c2;
        if tile_idx <> i0 and tile_idx <> i1 and tile_idx <> i2 then
          continue;
        end if;
        v0 := nullif(board->>i0, '')::integer;
        v1 := nullif(board->>i1, '')::integer;
        v2 := nullif(board->>i2, '')::integer;
        if public._is_winning_triple(v0, v1, v2) then
          out_lines := out_lines || jsonb_build_array(jsonb_build_array(i0, i1, i2));
        end if;
      end loop;
    end loop;
  end loop;
  return out_lines;
end;
$$;

create or replace function public._draw_card_for(erase_mode boolean, existing_hand integer[])
returns integer
language plpgsql
volatile
as $$
begin
  if erase_mode and not (0 = any(existing_hand)) and floor(random() * 13)::integer = 12 then
    return 0;
  end if;
  return floor(random() * 12)::integer + 1;
end;
$$;

create or replace function public._create_initial_state(
  p0_name text,
  p1_name text,
  crazy boolean,
  erase boolean
)
returns jsonb
language plpgsql
volatile
as $$
declare
  h0 integer[] := array[]::integer[];
  h1 integer[] := array[]::integer[];
  i integer;
  first_turn integer := floor(random() * 2)::integer;
  empty_board jsonb := '[null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null]'::jsonb;
begin
  for i in 1..3 loop
    h0 := array_append(h0, public._draw_card_for(erase, h0));
  end loop;
  for i in 1..3 loop
    h1 := array_append(h1, public._draw_card_for(erase, h1));
  end loop;

  return jsonb_build_object(
    'board', empty_board,
    'players', jsonb_build_array(
      jsonb_build_object('name', p0_name, 'hand', to_jsonb(h0), 'handIds', jsonb_build_array(1, 2, 3)),
      jsonb_build_object('name', p1_name, 'hand', to_jsonb(h1), 'handIds', jsonb_build_array(4, 5, 6))
    ),
    'turn', first_turn,
    'moveCount', 0,
    'winner', null,
    'draw', false,
    'winLines', '[]'::jsonb,
    'placements', '[]'::jsonb,
    'seq', 0,
    'nextCardId', 7,
    'crazy', crazy,
    'erase', erase
  );
end;
$$;

-- Apply ranked RP + promotion + gold + heart deduction atomically
create or replace function public._apply_rank_outcome(
  p_user_id uuid,
  p_opp_tier integer,
  p_won boolean,
  p_win_lines integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  prof public.profiles%rowtype;
  v_today text := public._kst_today();
  v_start_tier integer;
  v_start_rp integer;
  v_is_top boolean;
  v_base integer;
  v_lines integer := greatest(1, coalesce(p_win_lines, 1));
  v_delta integer;
  v_next_tier integer;
  v_next_rp integer;
  v_promoted boolean := false;
  v_gold integer := 0;
  v_hearts integer;
begin
  select * into prof from public.profiles where id = p_user_id for update;
  if not found then
    return '{}'::jsonb;
  end if;

  -- Daily KST reset check
  if prof.last_reset_date <> v_today then
    prof.hearts := 3;
    prof.ai_gold_today := 0;
    prof.last_reset_date := v_today;
  end if;

  v_start_tier := coalesce(prof.tier_idx, 0);
  v_start_rp := case when prof.tier_idx is null then 0 else prof.rp end;
  v_is_top := v_start_tier >= 11;

  if v_is_top then
    if p_opp_tier = v_start_tier then v_delta := case when p_won then 10 else -10 end;
    elsif p_opp_tier > v_start_tier then v_delta := case when p_won then 15 else -5 end;
    else v_delta := case when p_won then 5 else -15 end;
    end if;
  else
    if p_opp_tier = v_start_tier then v_base := case when p_won then 10 else -8 end;
    elsif p_opp_tier > v_start_tier then v_base := case when p_won then 15 else -5 end;
    else v_base := case when p_won then 5 else -10 end;
    end if;

    if p_won then
      v_delta := v_base * least(4, v_lines);
    elsif v_lines >= 3 then
      v_delta := -round(abs(v_base) * 1.5)::integer;
    else
      v_delta := v_base;
    end if;
  end if;

  v_next_tier := v_start_tier;
  v_next_rp := v_start_rp + v_delta;

  if not v_is_top and v_next_rp >= 60 then
    v_next_tier := least(11, v_start_tier + 1);
    v_next_rp := v_next_rp - 60;
    v_promoted := true;
  elsif v_next_rp < 0 then
    v_next_rp := 0;
  end if;

  if p_won then
    if p_opp_tier > v_start_tier then v_gold := 10;
    elsif p_opp_tier < v_start_tier then v_gold := 3;
    else v_gold := 5;
    end if;
  end if;

  v_hearts := case when p_won then prof.hearts else greatest(0, prof.hearts - 1) end;

  update public.profiles
  set
    tier_idx = v_next_tier,
    rp = v_next_rp,
    gold = prof.gold + v_gold,
    hearts = v_hearts,
    last_reset_date = prof.last_reset_date,
    ai_gold_today = prof.ai_gold_today,
    wins = prof.wins + (case when p_won then 1 else 0 end),
    losses = prof.losses + (case when p_won then 0 else 1 end),
    updated_at = now()
  where id = p_user_id;

  return jsonb_build_object(
    'tierIdx', v_next_tier,
    'rp', v_next_rp,
    'delta', v_delta,
    'promoted', v_promoted,
    'goldEarned', v_gold,
    'heartUsed', not p_won,
    'hearts', v_hearts
  );
end;
$$;

-- ============================================================================
-- Public Client RPCs
-- ============================================================================

create or replace function public.ensure_profile()
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_today text := public._kst_today();
  prof public.profiles%rowtype;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.profiles (id, nickname)
  values (v_uid, '시간여행자')
  on conflict (id) do nothing;

  select * into prof from public.profiles where id = v_uid for update;
  if prof.last_reset_date <> v_today then
    update public.profiles
    set hearts = 3, ai_gold_today = 0, last_reset_date = v_today, updated_at = now()
    where id = v_uid
    returning * into prof;
  end if;

  return prof;
end;
$$;

create or replace function public.update_profile_settings(
  p_nickname text default null,
  p_loadout jsonb default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_nick text;
  prof public.profiles%rowtype;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  perform public.ensure_profile();

  v_nick := nullif(left(trim(coalesce(p_nickname, '')), 20), '');

  update public.profiles
  set
    nickname = coalesce(v_nick, nickname),
    loadout = coalesce(p_loadout, loadout),
    updated_at = now()
  where id = v_uid
  returning * into prof;

  return prof;
end;
$$;

create or replace function public.claim_ai_win_gold(p_difficulty text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  prof public.profiles%rowtype;
  v_base integer;
  v_rem integer;
  v_earned integer;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  prof := public.ensure_profile();

  v_base := case p_difficulty
    when 'beginner' then 1
    when 'intermediate' then 2
    when 'advanced' then 3
    when 'master' then 4
    when 'unknown' then 5
    else 1
  end;

  v_rem := greatest(0, 15 - prof.ai_gold_today);
  v_earned := least(v_base, v_rem);

  update public.profiles
  set gold = gold + v_earned, ai_gold_today = ai_gold_today + v_earned, updated_at = now()
  where id = v_uid
  returning * into prof;

  return jsonb_build_object(
    'earned', v_earned,
    'capped', v_earned < v_base,
    'profile', to_jsonb(prof)
  );
end;
$$;

create or replace function public.purchase_skin_rpc(p_skin_id text, p_price integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  prof public.profiles%rowtype;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  if p_price not in (30, 80, 180, 400) then
    raise exception 'Invalid price';
  end if;

  prof := public.ensure_profile();
  if p_skin_id = any(prof.owned_skins) then
    return jsonb_build_object('ok', true, 'profile', to_jsonb(prof));
  end if;
  if prof.gold < p_price then
    return jsonb_build_object('ok', false, 'profile', to_jsonb(prof));
  end if;

  update public.profiles
  set
    gold = gold - p_price,
    owned_skins = array_append(owned_skins, p_skin_id),
    updated_at = now()
  where id = v_uid
  returning * into prof;

  return jsonb_build_object('ok', true, 'profile', to_jsonb(prof));
end;
$$;

create or replace function public.claim_ad_supply_rpc(p_reward_gold integer, p_skin_id text default null)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  prof public.profiles%rowtype;
  v_gold integer := greatest(0, least(120, coalesce(p_reward_gold, 0)));
  v_skins text[];
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  prof := public.ensure_profile();
  v_skins := prof.owned_skins;
  if p_skin_id is not null and not (p_skin_id = any(v_skins)) then
    v_skins := array_append(v_skins, p_skin_id);
  end if;

  update public.profiles
  set
    gold = gold + v_gold,
    hearts = greatest(hearts, 3),
    owned_skins = v_skins,
    updated_at = now()
  where id = v_uid
  returning * into prof;

  return prof;
end;
$$;

create or replace function public.record_bot_ranked_result(
  p_opp_tier_idx integer,
  p_won boolean,
  p_win_lines integer default 1
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_res jsonb;
  prof public.profiles%rowtype;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  v_res := public._apply_rank_outcome(v_uid, greatest(0, least(11, p_opp_tier_idx)), p_won, p_win_lines);
  select * into prof from public.profiles where id = v_uid;
  return jsonb_build_object('result', v_res, 'profile', to_jsonb(prof));
end;
$$;

-- Real-time 1v1 Matchmaking
create or replace function public.join_matchmaking(
  p_crazy boolean default false,
  p_erase boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  me public.profiles%rowtype;
  opp_q public.matchmaking_queue%rowtype;
  opp public.profiles%rowtype;
  existing public.matches%rowtype;
  new_match public.matches%rowtype;
  v_my_tier integer;
  v_state jsonb;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  me := public.ensure_profile();

  -- Return already-active match if reconnecting
  select * into existing
  from public.matches
  where status = 'active' and (p0_id = v_uid or p1_id = v_uid)
  order by created_at desc
  limit 1;
  if found then
    return jsonb_build_object('status', 'matched', 'match', to_jsonb(existing));
  end if;

  if me.hearts <= 0 then
    return jsonb_build_object('status', 'no_hearts');
  end if;

  -- Prune stale queue entries (> 30s)
  delete from public.matchmaking_queue where created_at < now() - interval '30 seconds';

  v_my_tier := coalesce(me.tier_idx, 0);

  -- Find closest-tier opponent waiting for same rules
  select * into opp_q
  from public.matchmaking_queue
  where user_id <> v_uid
    and crazy = p_crazy
    and erase = p_erase
    and abs(tier_idx - v_my_tier) <= 2
  order by abs(tier_idx - v_my_tier) asc, created_at asc
  limit 1
  for update skip locked;

  if found then
    delete from public.matchmaking_queue where user_id in (opp_q.user_id, v_uid);
    select * into opp from public.profiles where id = opp_q.user_id;

    v_state := public._create_initial_state(opp.nickname, me.nickname, p_crazy, p_erase);

    insert into public.matches (
      crazy, erase,
      p0_id, p1_id,
      p0_name, p1_name,
      p0_tier_idx, p1_tier_idx,
      p0_loadout, p1_loadout,
      state
    )
    values (
      p_crazy, p_erase,
      opp.id, me.id,
      opp.nickname, me.nickname,
      coalesce(opp.tier_idx, 0), v_my_tier,
      opp.loadout, me.loadout,
      v_state
    )
    returning * into new_match;

    return jsonb_build_object('status', 'matched', 'match', to_jsonb(new_match));
  end if;

  insert into public.matchmaking_queue (user_id, tier_idx, crazy, erase, created_at)
  values (v_uid, v_my_tier, p_crazy, p_erase, now())
  on conflict (user_id) do update
    set tier_idx = excluded.tier_idx,
        crazy = excluded.crazy,
        erase = excluded.erase,
        created_at = now();

  return jsonb_build_object('status', 'queued');
end;
$$;

create or replace function public.leave_matchmaking()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  delete from public.matchmaking_queue where user_id = auth.uid();
end;
$$;

-- Server-authoritative 1v1 Move Execution
create or replace function public.submit_online_move(
  p_match_id uuid,
  p_card_idx integer,
  p_tile_idx integer
)
returns public.matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  m public.matches%rowtype;
  st jsonb;
  v_turn integer;
  v_board jsonb;
  v_players jsonb;
  v_player jsonb;
  v_hand jsonb;
  v_hand_ids jsonb;
  v_card integer;
  v_is_erase boolean;
  v_prev integer;
  v_val integer;
  v_filled_count integer := 0;
  v_remaining integer[] := array[]::integer[];
  v_new_card integer;
  v_next_card_id integer;
  v_move_count integer;
  v_placements jsonb;
  v_win_lines jsonb;
  v_win_count integer;
  v_i integer;
  v_c integer;
  v_forced_tile integer;
  v_forced_val integer;
  v_stalled boolean;
  v_res0 jsonb;
  v_res1 jsonb;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;

  select * into m from public.matches where id = p_match_id for update;
  if not found then raise exception 'Match not found'; end if;
  if m.status <> 'active' then return m; end if;

  st := m.state;
  v_turn := (st->>'turn')::integer;

  if (v_turn = 0 and m.p0_id <> v_uid) or (v_turn = 1 and m.p1_id <> v_uid) then
    raise exception 'Not your turn';
  end if;
  if p_card_idx < 0 or p_card_idx > 2 or p_tile_idx < 0 or p_tile_idx > 24 then
    raise exception 'Invalid move coordinates';
  end if;

  v_board := st->'board';
  v_players := st->'players';
  v_player := v_players->v_turn;
  v_hand := v_player->'hand';
  v_hand_ids := v_player->'handIds';
  v_card := (v_hand->>p_card_idx)::integer;
  v_is_erase := (v_card = 0);
  v_prev := nullif(v_board->>p_tile_idx, '')::integer;

  for v_i in 0..24 loop
    if nullif(v_board->>v_i, '') is not null then
      v_filled_count := v_filled_count + 1;
    end if;
  end loop;

  if v_is_erase and v_filled_count > 0 and v_prev is null then
    raise exception 'Erase card must target a filled tile';
  end if;

  if v_is_erase then
    v_val := 0;
    v_board := jsonb_set(v_board, array[p_tile_idx::text], 'null'::jsonb);
  else
    v_val := public._clock_add(v_prev, v_card);
    v_board := jsonb_set(v_board, array[p_tile_idx::text], to_jsonb(v_val));
  end if;

  v_placements := jsonb_build_array(
    jsonb_build_object(
      'tileIdx', p_tile_idx,
      'prevValue', case when v_prev is null then null else v_prev end,
      'added', v_card,
      'value', v_val,
      'by', v_turn
    )
  );

  for v_i in 0..2 loop
    if v_i <> p_card_idx then
      v_remaining := array_append(v_remaining, (v_hand->>v_i)::integer);
    end if;
  end loop;

  v_new_card := public._draw_card_for(m.erase, v_remaining);
  v_next_card_id := coalesce((st->>'nextCardId')::integer, 7) + 1;
  v_hand := jsonb_set(v_hand, array[p_card_idx::text], to_jsonb(v_new_card));
  v_hand_ids := jsonb_set(v_hand_ids, array[p_card_idx::text], to_jsonb(v_next_card_id - 1));
  v_player := jsonb_set(jsonb_set(v_player, '{hand}', v_hand), '{handIds}', v_hand_ids);
  v_players := jsonb_set(v_players, array[v_turn::text], v_player);

  v_move_count := coalesce((st->>'moveCount')::integer, 0) + 1;

  if v_is_erase then
    v_win_lines := '[]'::jsonb;
  else
    v_win_lines := public._win_lines_at(v_board, p_tile_idx, m.crazy);
  end if;
  v_win_count := jsonb_array_length(v_win_lines);

  if v_win_count > 0 then
    st := jsonb_build_object(
      'board', v_board,
      'players', v_players,
      'turn', v_turn,
      'moveCount', v_move_count,
      'winner', v_turn,
      'draw', false,
      'winLines', v_win_lines,
      'placements', v_placements,
      'seq', coalesce((st->>'seq')::integer, 0) + 1,
      'nextCardId', v_next_card_id,
      'crazy', m.crazy,
      'erase', m.erase
    );
    v_res0 := public._apply_rank_outcome(m.p0_id, m.p1_tier_idx, v_turn = 0, v_win_count);
    v_res1 := public._apply_rank_outcome(m.p1_id, m.p0_tier_idx, v_turn = 1, v_win_count);

    update public.matches
    set
      state = st,
      status = 'finished',
      winner_seat = v_turn,
      win_line_count = v_win_count,
      result_summary = jsonb_build_object('0', v_res0, '1', v_res1),
      finished_at = now()
    where id = m.id
    returning * into m;
    return m;
  end if;

  if v_move_count >= 120 then
    st := jsonb_build_object(
      'board', v_board,
      'players', v_players,
      'turn', v_turn,
      'moveCount', v_move_count,
      'winner', null,
      'draw', true,
      'winLines', '[]'::jsonb,
      'placements', v_placements,
      'seq', coalesce((st->>'seq')::integer, 0) + 1,
      'nextCardId', v_next_card_id,
      'crazy', m.crazy,
      'erase', m.erase
    );
    update public.profiles set draws = draws + 1, updated_at = now() where id in (m.p0_id, m.p1_id);
    update public.matches
    set state = st, status = 'finished', winner_seat = null, win_line_count = 0, finished_at = now()
    where id = m.id
    returning * into m;
    return m;
  end if;

  -- Check stall forced placement
  v_filled_count := 0;
  for v_i in 0..24 loop
    if nullif(v_board->>v_i, '') is not null then v_filled_count := v_filled_count + 1; end if;
  end loop;
  v_stalled :=
    (v_move_count >= 5 and v_filled_count < 2) or
    (v_move_count >= 9 and v_filled_count < 3) or
    (v_move_count >= 17 and v_filled_count < 4) or
    (v_move_count >= 27 and v_filled_count < 5);

  if v_stalled then
    for v_i in 0..24 loop
      if nullif(v_board->>v_i, '') is null then
        for v_c in 1..12 loop
          if jsonb_array_length(
            public._win_lines_at(jsonb_set(v_board, array[v_i::text], to_jsonb(v_c)), v_i, m.crazy)
          ) = 0 then
            v_forced_tile := v_i;
            v_forced_val := v_c;
            exit;
          end if;
        end loop;
        if v_forced_tile is not null then exit; end if;
      end if;
    end loop;

    if v_forced_tile is not null then
      v_board := jsonb_set(v_board, array[v_forced_tile::text], to_jsonb(v_forced_val));
      v_placements := v_placements || jsonb_build_array(
        jsonb_build_object(
          'tileIdx', v_forced_tile,
          'prevValue', null,
          'added', v_forced_val,
          'value', v_forced_val,
          'by', 'system'
        )
      );
    end if;
  end if;

  st := jsonb_build_object(
    'board', v_board,
    'players', v_players,
    'turn', 1 - v_turn,
    'moveCount', v_move_count,
    'winner', null,
    'draw', false,
    'winLines', '[]'::jsonb,
    'placements', v_placements,
    'seq', coalesce((st->>'seq')::integer, 0) + 1,
    'nextCardId', v_next_card_id,
    'crazy', m.crazy,
    'erase', m.erase
  );

  update public.matches
  set state = st, turn_started_at = now()
  where id = m.id
  returning * into m;
  return m;
end;
$$;

create or replace function public.forfeit_online_match(p_match_id uuid)
returns public.matches
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  m public.matches%rowtype;
  v_winner_seat integer;
  st jsonb;
  v_res0 jsonb;
  v_res1 jsonb;
begin
  if v_uid is null then raise exception 'Not authenticated'; end if;
  select * into m from public.matches where id = p_match_id for update;
  if not found or m.status <> 'active' then return m; end if;

  if m.p0_id = v_uid then v_winner_seat := 1;
  elsif m.p1_id = v_uid then v_winner_seat := 0;
  else raise exception 'Not a participant';
  end if;

  st := jsonb_set(m.state, '{winner}', to_jsonb(v_winner_seat));
  v_res0 := public._apply_rank_outcome(m.p0_id, m.p1_tier_idx, v_winner_seat = 0, 1);
  v_res1 := public._apply_rank_outcome(m.p1_id, m.p0_tier_idx, v_winner_seat = 1, 1);

  update public.matches
  set
    state = st,
    status = 'abandoned',
    winner_seat = v_winner_seat,
    win_line_count = 1,
    result_summary = jsonb_build_object('0', v_res0, '1', v_res1),
    finished_at = now()
  where id = m.id
  returning * into m;
  return m;
end;
$$;

grant execute on function public.ensure_profile() to authenticated;
grant execute on function public.update_profile_settings(text, jsonb) to authenticated;
grant execute on function public.claim_ai_win_gold(text) to authenticated;
grant execute on function public.purchase_skin_rpc(text, integer) to authenticated;
grant execute on function public.claim_ad_supply_rpc(integer, text) to authenticated;
grant execute on function public.record_bot_ranked_result(integer, boolean, integer) to authenticated;
grant execute on function public.join_matchmaking(boolean, boolean) to authenticated;
grant execute on function public.leave_matchmaking() to authenticated;
grant execute on function public.submit_online_move(uuid, integer, integer) to authenticated;
grant execute on function public.forfeit_online_match(uuid) to authenticated;
