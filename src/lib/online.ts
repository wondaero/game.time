import type { RealtimeChannel, User } from '@supabase/supabase-js';
import type { Difficulty } from '../game/ai';
import type { GameState } from '../game/engine';
import { RANK_BOTS, type LeaderboardEntry } from '../game/rankBots';
import { DEFAULT_LOADOUT } from '../skins/registry';
import type { Loadout } from '../skins/types';
import { loadProfile, saveProfile, type UserProfile } from '../storage/profile';
import { supabase } from './supabase';

export interface ServerProfileRow {
  id: string;
  nickname: string;
  gold: number;
  tier_idx: number | null;
  rp: number;
  hearts: number;
  last_reset_date: string;
  ai_gold_today: number;
  owned_skins: string[];
  loadout: Partial<Loadout> | null;
  wins: number;
  losses: number;
  draws: number;
}

export interface OnlineMatchRow {
  id: string;
  season_id: string;
  crazy: boolean;
  erase: boolean;
  p0_id: string;
  p1_id: string;
  p0_name: string;
  p1_name: string;
  p0_tier_idx: number;
  p1_tier_idx: number;
  p0_loadout: Partial<Loadout> | null;
  p1_loadout: Partial<Loadout> | null;
  state: GameState;
  status: 'active' | 'finished' | 'abandoned';
  winner_seat: 0 | 1 | null;
  win_line_count: number;
  result_summary: Record<'0' | '1', OnlineRankDelta> | null;
  turn_started_at: string;
  created_at: string;
  finished_at: string | null;
}

export interface OnlineRankDelta {
  tierIdx: number;
  rp: number;
  delta: number;
  promoted: boolean;
  goldEarned: number;
  heartUsed: boolean;
  hearts: number;
}

export interface AuthAccount {
  id: string;
  nickname: string;
  provider: string;
}

const USERNAME_DOMAIN = 'twistime.local';

function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
}

export function validateUsername(raw: string): string | null {
  const clean = normalizeUsername(raw);
  if (clean.length < 3 || clean.length > 18) {
    return '아이디는 영문/숫자 3~18자로 입력해 주세요.';
  }
  return null;
}

export async function signUpWithUsername(
  username: string,
  password: string,
  nickname?: string,
): Promise<{ user: User | null; error: string | null }> {
  const err = validateUsername(username);
  if (err) return { user: null, error: err };
  if (password.length < 6) {
    return { user: null, error: '비밀번호는 6자 이상으로 입력해 주세요.' };
  }
  const clean = normalizeUsername(username);
  const display = (nickname?.trim() || clean).slice(0, 20);
  const { data, error } = await supabase.auth.signUp({
    email: `${clean}@${USERNAME_DOMAIN}`,
    password,
    options: {
      data: { nickname: display, username: clean },
    },
  });
  if (error) {
    if (error.message.toLowerCase().includes('already registered')) {
      return { user: null, error: '이미 사용 중인 아이디입니다.' };
    }
    return { user: null, error: error.message };
  }
  if (!data.session) {
    return {
      user: data.user,
      error: '가입은 되었으나 이메일 인증이 켜져 있습니다. Supabase Auth에서 Confirm email을 꺼주세요.',
    };
  }
  return { user: data.user, error: null };
}

export async function signInWithUsername(
  username: string,
  password: string,
): Promise<{ user: User | null; error: string | null }> {
  const clean = normalizeUsername(username);
  if (!clean) return { user: null, error: '아이디를 입력해 주세요.' };
  const { data, error } = await supabase.auth.signInWithPassword({
    email: `${clean}@${USERNAME_DOMAIN}`,
    password,
  });
  if (error) {
    return { user: null, error: '아이디 또는 비밀번호가 일치하지 않습니다.' };
  }
  return { user: data.user, error: null };
}

export async function signInWithOAuth(provider: 'kakao' | 'google'): Promise<string | null> {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) {
    return `${provider === 'kakao' ? '카카오' : '구글'} 로그인이 아직 Supabase 대시보드에서 활성화되지 않았습니다. (${error.message})`;
  }
  return null;
}

export async function signOutAccount(): Promise<void> {
  await supabase.auth.signOut();
}

export function serverRowToProfile(row: ServerProfileRow, sandboxUnlockAll: boolean): UserProfile {
  return {
    gold: row.gold,
    tierIdx: row.tier_idx,
    rp: row.rp,
    hearts: row.hearts,
    lastResetDate: row.last_reset_date,
    aiGoldToday: row.ai_gold_today,
    ownedSkins: Array.isArray(row.owned_skins) ? row.owned_skins : [],
    sandboxUnlockAll,
  };
}

/** 로그인된 계정의 서버 프로필을 가져와 로컬 캐시에도 동기화 */
export async function syncServerProfile(): Promise<{
  row: ServerProfileRow;
  profile: UserProfile;
  loadout: Loadout;
} | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;

  const { data, error } = await supabase.rpc('ensure_profile');
  if (error || !data) return null;

  const row = data as ServerProfileRow;
  const local = loadProfile();
  const profile = serverRowToProfile(row, local.sandboxUnlockAll);
  saveProfile(profile);

  const loadout: Loadout = {
    ...DEFAULT_LOADOUT,
    ...(row.loadout ?? {}),
  };
  return { row, profile, loadout };
}

export async function updateServerSettings(params: {
  nickname?: string;
  loadout?: Loadout;
}): Promise<ServerProfileRow | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase.rpc('update_profile_settings', {
    p_nickname: params.nickname ?? null,
    p_loadout: params.loadout ?? null,
  });
  if (error || !data) return null;
  return data as ServerProfileRow;
}

export async function claimAiWinGoldOnline(difficulty: Difficulty): Promise<{
  profile: UserProfile;
  earned: number;
  capped: boolean;
} | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase.rpc('claim_ai_win_gold', { p_difficulty: difficulty });
  if (error || !data) return null;
  const payload = data as { earned: number; capped: boolean; profile: ServerProfileRow };
  const local = loadProfile();
  const profile = serverRowToProfile(payload.profile, local.sandboxUnlockAll);
  saveProfile(profile);
  return { profile, earned: payload.earned, capped: payload.capped };
}

export async function purchaseSkinOnline(
  skinId: string,
  price: number,
): Promise<{ ok: boolean; profile: UserProfile } | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase.rpc('purchase_skin_rpc', {
    p_skin_id: skinId,
    p_price: price,
  });
  if (error || !data) return null;
  const payload = data as { ok: boolean; profile: ServerProfileRow };
  const local = loadProfile();
  const profile = serverRowToProfile(payload.profile, local.sandboxUnlockAll);
  saveProfile(profile);
  return { ok: payload.ok, profile };
}

export async function syncAdSupplyOnline(
  rewardGold: number,
  newSkinId: string | null,
): Promise<UserProfile | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase.rpc('claim_ad_supply_rpc', {
    p_reward_gold: rewardGold,
    p_skin_id: newSkinId,
  });
  if (error || !data) return null;
  const local = loadProfile();
  const profile = serverRowToProfile(data as ServerProfileRow, local.sandboxUnlockAll);
  saveProfile(profile);
  return profile;
}

export async function recordBotRankedOnline(
  oppTierIdx: number,
  won: boolean,
  winLines: number,
): Promise<{ result: OnlineRankDelta; profile: UserProfile } | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return null;
  const { data, error } = await supabase.rpc('record_bot_ranked_result', {
    p_opp_tier_idx: oppTierIdx,
    p_won: won,
    p_win_lines: winLines,
  });
  if (error || !data) return null;
  const payload = data as { result: OnlineRankDelta; profile: ServerProfileRow };
  const local = loadProfile();
  const profile = serverRowToProfile(payload.profile, local.sandboxUnlockAll);
  saveProfile(profile);
  return { result: payload.result, profile };
}

/** 실제 Supabase 유저 + 60명 BOT 통합 랭킹 조회 */
export async function fetchUnifiedLeaderboard(
  currentUserId: string | null,
  localProfile: UserProfile,
): Promise<LeaderboardEntry[]> {
  const raw: Omit<LeaderboardEntry, 'rank'>[] = RANK_BOTS.map((b) => ({
    id: b.id,
    name: b.name,
    tierIdx: b.tierIdx,
    rp: b.rp,
    isBot: true,
    isMe: false,
    difficulty: b.difficulty,
  }));

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, nickname, tier_idx, rp')
      .not('tier_idx', 'is', null)
      .order('tier_idx', { ascending: false })
      .order('rp', { ascending: false })
      .limit(200);

    if (!error && Array.isArray(data)) {
      let meIncluded = false;
      for (const row of data) {
        if (row.tier_idx === null) continue;
        const isMe = currentUserId !== null && row.id === currentUserId;
        if (isMe) meIncluded = true;
        raw.push({
          id: row.id,
          name: row.nickname || '시간여행자',
          tierIdx: row.tier_idx,
          rp: row.rp ?? 0,
          isBot: false,
          isMe,
        });
      }
      if (!currentUserId && localProfile.tierIdx !== null && !meIncluded) {
        raw.push({
          id: 'me-local',
          name: '나 (게스트)',
          tierIdx: localProfile.tierIdx,
          rp: localProfile.rp,
          isBot: false,
          isMe: true,
        });
      }
    } else if (localProfile.tierIdx !== null) {
      raw.push({
        id: 'me-local',
        name: '나',
        tierIdx: localProfile.tierIdx,
        rp: localProfile.rp,
        isBot: false,
        isMe: true,
      });
    }
  } catch {
    if (localProfile.tierIdx !== null) {
      raw.push({
        id: 'me-local',
        name: '나',
        tierIdx: localProfile.tierIdx,
        rp: localProfile.rp,
        isBot: false,
        isMe: true,
      });
    }
  }

  raw.sort((a, b) => {
    if (b.tierIdx !== a.tierIdx) return b.tierIdx - a.tierIdx;
    if (b.rp !== a.rp) return b.rp - a.rp;
    return a.isMe ? -1 : b.isMe ? 1 : 0;
  });

  return raw.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

/* ============================================================================
 * Realtime 1v1 PvP Matchmaking & Match RPCs
 * ============================================================================ */

export async function joinOnlineMatchmaking(
  crazy: boolean,
  erase: boolean,
): Promise<{ status: 'matched'; match: OnlineMatchRow } | { status: 'queued' } | { status: 'no_hearts' }> {
  const { data, error } = await supabase.rpc('join_matchmaking', {
    p_crazy: crazy,
    p_erase: erase,
  });
  if (error || !data) {
    throw new Error(error?.message || '매칭 대기열 연결에 실패했습니다.');
  }
  return data as
    | { status: 'matched'; match: OnlineMatchRow }
    | { status: 'queued' }
    | { status: 'no_hearts' };
}

export async function leaveOnlineMatchmaking(): Promise<void> {
  await supabase.rpc('leave_matchmaking');
}

export function subscribeIncomingMatch(
  userId: string,
  onMatched: (match: OnlineMatchRow) => void,
): RealtimeChannel {
  return supabase
    .channel(`mm-wait-${userId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'matches', filter: `p0_id=eq.${userId}` },
      (payload) => {
        const m = payload.new as OnlineMatchRow;
        if (m.status === 'active') onMatched(m);
      },
    )
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'matches', filter: `p1_id=eq.${userId}` },
      (payload) => {
        const m = payload.new as OnlineMatchRow;
        if (m.status === 'active') onMatched(m);
      },
    )
    .subscribe();
}

export function subscribeMatchUpdates(
  matchId: string,
  onUpdate: (match: OnlineMatchRow) => void,
): RealtimeChannel {
  return supabase
    .channel(`match-${matchId}`)
    .on(
      'postgres_changes',
      { event: 'UPDATE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
      (payload) => {
        onUpdate(payload.new as OnlineMatchRow);
      },
    )
    .subscribe();
}

export async function submitOnlineMove(
  matchId: string,
  cardIdx: number,
  tileIdx: number,
): Promise<OnlineMatchRow> {
  const { data, error } = await supabase.rpc('submit_online_move', {
    p_match_id: matchId,
    p_card_idx: cardIdx,
    p_tile_idx: tileIdx,
  });
  if (error || !data) {
    throw new Error(error?.message || '착수 전송에 실패했습니다.');
  }
  return data as OnlineMatchRow;
}

export async function forfeitOnlineMatch(matchId: string): Promise<OnlineMatchRow | null> {
  const { data, error } = await supabase.rpc('forfeit_online_match', { p_match_id: matchId });
  if (error || !data) return null;
  return data as OnlineMatchRow;
}

export async function fetchActiveMatch(matchId: string): Promise<OnlineMatchRow | null> {
  const { data, error } = await supabase.from('matches').select('*').eq('id', matchId).single();
  if (error || !data) return null;
  return data as OnlineMatchRow;
}
