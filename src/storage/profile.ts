import type { Difficulty } from '../game/ai';
import {
  AI_DAILY_GOLD_CAP,
  AI_WIN_GOLD,
  DAILY_HEARTS,
  applyRankResult,
  calcRankGold,
  getKstDateKey,
  getSkinPrice,
  rollAdReward,
  type AdRewardResult,
  type RankUpdateResult,
} from '../game/economy';
import { allSkins, DEFAULT_LOADOUT } from '../skins/registry';
import type { Skin } from '../skins/types';

const KEY = 'game-time.profile.v1';

export interface UserProfile {
  gold: number;
  /** null = 언랭크(티어 없음), 0~11 = 1시~12시 */
  tierIdx: number | null;
  rp: number;
  hearts: number;
  /** 마지막 일일 리셋 날짜 (KST YYYY-MM-DD) */
  lastResetDate: string;
  /** 오늘 AI 대결로 획득한 골드 (일일 상한 적용) */
  aiGoldToday: number;
  /** 구매/뽑기로 영구 보유한 스킨 ID 목록 */
  ownedSkins: string[];
  /** 테스트/미리보기용 전체 스킨 무료 체험 모드 */
  sandboxUnlockAll: boolean;
}

const DEFAULT_OWNED = [
  DEFAULT_LOADOUT.place,
  DEFAULT_LOADOUT.board,
  DEFAULT_LOADOUT.number,
  DEFAULT_LOADOUT.win,
  DEFAULT_LOADOUT.lose,
  'board.porcelain',
  'number.serif',
  'place.ripple',
];

function createInitialProfile(today: string): UserProfile {
  return {
    gold: 0,
    tierIdx: null,
    rp: 0,
    hearts: DAILY_HEARTS,
    lastResetDate: today,
    aiGoldToday: 0,
    ownedSkins: [...DEFAULT_OWNED],
    sandboxUnlockAll: true,
  };
}

/** 날짜가 바뀌었으면 참가권 3개(이월 불가) 및 AI 일일 골드 상한 리셋 */
function normalizeDaily(p: UserProfile, today = getKstDateKey()): UserProfile {
  if (p.lastResetDate === today) return p;
  return {
    ...p,
    hearts: DAILY_HEARTS, // 이월 안 됨: 매일 자정 3개로 리셋
    aiGoldToday: 0,
    lastResetDate: today,
  };
}

export function loadProfile(nowMs = Date.now()): UserProfile {
  const today = getKstDateKey(nowMs);
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return createInitialProfile(today);
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const merged: UserProfile = {
      ...createInitialProfile(today),
      ...parsed,
      ownedSkins: Array.isArray(parsed.ownedSkins)
        ? Array.from(new Set([...DEFAULT_OWNED, ...parsed.ownedSkins]))
        : [...DEFAULT_OWNED],
    };
    const normalized = normalizeDaily(merged, today);
    if (normalized !== merged) saveProfile(normalized);
    return normalized;
  } catch {
    return createInitialProfile(today);
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* ignore */
  }
}

/** AI 대결 승리 시 골드 지급 (일일 상한 적용) */
export function grantAiWinGold(difficulty: Difficulty): {
  profile: UserProfile;
  earned: number;
  capped: boolean;
} {
  const cur = loadProfile();
  const base = AI_WIN_GOLD[difficulty];
  const remaining = Math.max(0, AI_DAILY_GOLD_CAP - cur.aiGoldToday);
  const earned = Math.min(base, remaining);
  const next: UserProfile = {
    ...cur,
    gold: cur.gold + earned,
    aiGoldToday: cur.aiGoldToday + earned,
  };
  saveProfile(next);
  return { profile: next, earned, capped: earned < base };
}

/** 골드로 스킨 구매 */
export function purchaseSkin(skin: Skin): { ok: boolean; profile: UserProfile } {
  const cur = loadProfile();
  if (cur.ownedSkins.includes(skin.id)) return { ok: true, profile: cur };
  const price = getSkinPrice(skin);
  if (cur.gold < price) return { ok: false, profile: cur };
  const next: UserProfile = {
    ...cur,
    gold: cur.gold - price,
    ownedSkins: [...cur.ownedSkins, skin.id],
  };
  saveProfile(next);
  return { ok: true, profile: next };
}

/** 광고 시청 보상 지급 (3% 스킨 직뽑 or +1~3G + 참가권 회복) */
export function claimAdSupply(): { profile: UserProfile; reward: AdRewardResult } {
  const cur = loadProfile();
  const ownedSet = new Set(cur.ownedSkins);
  const pool = allSkins().filter((s) => s.slot !== 'lose');
  const reward = rollAdReward(ownedSet, pool, cur.hearts);

  const ownedSkins =
    reward.kind === 'skin' && !reward.duplicate
      ? [...cur.ownedSkins, reward.skin.id]
      : cur.ownedSkins;

  const next: UserProfile = {
    ...cur,
    gold: cur.gold + reward.gold,
    hearts: Math.max(cur.hearts, DAILY_HEARTS),
    ownedSkins,
  };
  saveProfile(next);
  return { profile: next, reward };
}

/** 테스트용 전체 해금 토글 */
export function setSandboxUnlockAll(enabled: boolean): UserProfile {
  const cur = loadProfile();
  const next: UserProfile = { ...cur, sandboxUnlockAll: enabled };
  saveProfile(next);
  return next;
}

export interface RankedMatchOutcome {
  profile: UserProfile;
  rank: RankUpdateResult;
  goldEarned: number;
  heartUsed: boolean;
  wasUnranked: boolean;
}

/**
 * 랭크전 결과 반영:
 * - 언랭크 상태면 1시(tierIdx 0)에서 시작해 RP 반영
 * - 승리 시 상대 티어 차이에 따라 3/5/10G 지급 + 멀티라인 RP 배율 적용
 * - 패배 시 일일 참가권(하트) 1개 차감
 */
export function applyRankedMatchOutcome(
  oppTierIdx: number,
  won: boolean,
  winLineCount = 1,
): RankedMatchOutcome {
  const cur = loadProfile();
  const wasUnranked = cur.tierIdx === null;
  const startTier = cur.tierIdx ?? 0;
  const startRp = wasUnranked ? 0 : cur.rp;

  const rank = applyRankResult(startTier, startRp, oppTierIdx, won, winLineCount);
  const goldEarned = calcRankGold(startTier, oppTierIdx, won);
  const heartUsed = !won;
  const nextHearts = heartUsed ? Math.max(0, cur.hearts - 1) : cur.hearts;

  const next: UserProfile = {
    ...cur,
    tierIdx: rank.tierIdx,
    rp: rank.rp,
    gold: cur.gold + goldEarned,
    hearts: nextHearts,
  };
  saveProfile(next);
  return { profile: next, rank, goldEarned, heartUsed, wasUnranked };
}
