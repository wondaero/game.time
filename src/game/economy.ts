import type { Difficulty } from './ai';
import type { Rng } from './engine';
import type { Rarity, Skin } from '../skins/types';

/* =========================================================================
   경제 · 랭킹 · 참가권(일일 3패) 순수 함수 엔진
   추후 서버/DB 연동 시 동일한 규칙을 서버에서도 그대로 재사용한다.
   ========================================================================= */

export type TierGrade = 'bronze' | 'silver' | 'gold' | 'diamond';

export interface TierDef {
  id: string;
  hour: number;
  grade: TierGrade;
  gradeLabel: string;
  /** 같은 재질(동/은/금/다이아) 안에서의 1 · 2 · 3 단계 */
  step: 1 | 2 | 3;
  name: string;
  short: string;
  zeroSum: boolean;
}

const GRADE_BY_GROUP: readonly { grade: TierGrade; label: string }[] = [
  { grade: 'bronze', label: '동' },
  { grade: 'silver', label: '은' },
  { grade: 'gold', label: '금' },
  { grade: 'diamond', label: '다이아' },
];

export const TIERS: readonly TierDef[] = Array.from({ length: 12 }, (_, i) => {
  const hour = i + 1;
  const group = GRADE_BY_GROUP[Math.floor(i / 3)];
  const step = ((i % 3) + 1) as 1 | 2 | 3;
  const isTop = hour === 12;
  return {
    id: `h${hour}`,
    hour,
    grade: group.grade,
    gradeLabel: group.label,
    step,
    name: isTop ? `다이아 12시 · 시간의 주인` : `${group.label} ${hour}시`,
    short: `${hour}시`,
    zeroSum: isTop,
  };
});

/**
 * 티어 + RP를 시계 표기 문자열로 포맷
 * - 1시~11시: "1시 00분" ~ "11시 59분"
 * - 12시(제로섬): "12시 0분 0초", "12시 1분 15초" (누적 RP = 초 단위)
 */
export function formatRankTime(tierIdx: number, rp: number): { main: string; sub: string } {
  const tier = TIERS[Math.min(TIERS.length - 1, Math.max(0, tierIdx))] ?? TIERS[0];
  if (tier.zeroSum) {
    const mins = Math.floor(rp / 60);
    const secs = rp % 60;
    return { main: '12시', sub: `${mins}분 ${secs}초` };
  }
  return { main: `${tier.hour}시`, sub: `${String(rp).padStart(2, '0')}분` };
}

/** 60분 달성 시 1시간 승급 (1시 00분 → 1시 50분 → 2시 00분 … → 12시 M분 S초 제로섬) */
export const RP_TO_PROMOTE = 60;
export const DAILY_HEARTS = 3;
export const AI_DAILY_GOLD_CAP = 15;

export type RelativeTier = 'lower' | 'same' | 'higher';

export function compareTier(myTierIdx: number, oppTierIdx: number): RelativeTier {
  if (oppTierIdx > myTierIdx) return 'higher';
  if (oppTierIdx < myTierIdx) return 'lower';
  return 'same';
}

/**
 * 랭크전 RP 증감표
 * - 일반 티어(1~11시): 동급 +10 / -8, 하급 +5 / -10, 상급 +15 / -5
 *   · 멀티라인 보너스: 승자 2줄 2배 / 3줄 3배 / 4줄+ 4배
 *   · 멀티라인 페널티: 패자 3줄 이상 완패 시 1.5배(반올림), 2줄 이하는 기본 감점
 * - 최상위 티어(12시 제로섬): 동급 +10 / -10, 하급 +5 / -15, 상급 +15 / -5 (배율 미적용)
 */
export function calcRankRpDelta(
  myTierIdx: number,
  oppTierIdx: number,
  won: boolean,
  winLineCount = 1,
): number {
  const rel = compareTier(myTierIdx, oppTierIdx);
  const isTop = TIERS[myTierIdx]?.zeroSum ?? false;

  if (isTop) {
    if (rel === 'same') return won ? 10 : -10;
    if (rel === 'higher') return won ? 15 : -5;
    return won ? 5 : -15;
  }

  const base =
    rel === 'same' ? (won ? 10 : -8) : rel === 'higher' ? (won ? 15 : -5) : won ? 5 : -10;

  const lines = Math.max(1, Math.floor(winLineCount));
  if (won) {
    return base * Math.min(4, lines);
  }
  if (lines >= 3) {
    return -Math.round(Math.abs(base) * 1.5);
  }
  return base;
}

/** 랭크전 승리 골드: 하급 3G, 동급 5G, 상급 10G */
export function calcRankGold(myTierIdx: number, oppTierIdx: number, won: boolean): number {
  if (!won) return 0;
  const rel = compareTier(myTierIdx, oppTierIdx);
  if (rel === 'higher') return 10;
  if (rel === 'lower') return 3;
  return 5;
}

/** AI 대결 승리 골드: 초보 1G, 중급 2G, 고수 3G, 초고수 4G, ??? 5G */
export const AI_WIN_GOLD: Record<Difficulty, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  master: 4,
  unknown: 5,
};

export interface RankUpdateResult {
  tierIdx: number;
  rp: number;
  delta: number;
  promoted: boolean;
  demoted: boolean;
}

/**
 * RP 반영 및 승급/바닥 보호 계산
 * - 60분 이상이면 다음 시간으로 승급 (초과분 이월)
 * - 최상위 티어(12시)는 상한 없이 무한 누적 (제로섬 랭킹)
 * - 최상위 미만은 0분 바닥 보호
 */
export function applyRankResult(
  tierIdx: number,
  rp: number,
  oppTierIdx: number,
  won: boolean,
  winLineCount = 1,
): RankUpdateResult {
  const delta = calcRankRpDelta(tierIdx, oppTierIdx, won, winLineCount);
  const maxIdx = TIERS.length - 1;
  const isTop = tierIdx >= maxIdx;

  let nextTier = tierIdx;
  let nextRp = rp + delta;
  let promoted = false;
  const demoted = false;

  if (!isTop && nextRp >= RP_TO_PROMOTE) {
    nextTier = Math.min(maxIdx, tierIdx + 1);
    nextRp = nextRp - RP_TO_PROMOTE;
    promoted = true;
  } else if (nextRp < 0) {
    nextRp = 0;
  }

  return { tierIdx: nextTier, rp: nextRp, delta, promoted, demoted };
}

/** 스킨 등급별 골드 가격표 (1~10G 수급 스케일 맞춤) */
export const SKIN_PRICE: Record<Rarity, number> = {
  common: 30,
  rare: 80,
  epic: 180,
  legendary: 400,
};

export function getSkinPrice(skin: Skin): number {
  return SKIN_PRICE[skin.rarity];
}

export type AdRewardResult =
  | { kind: 'skin'; skin: Skin; duplicate: false; gold: 0; heartsRestored: number }
  | { kind: 'skin'; skin: Skin; duplicate: true; gold: number; heartsRestored: number }
  | { kind: 'gold'; gold: number; heartsRestored: number };

const RARITY_WEIGHTS: { rarity: Rarity; weight: number }[] = [
  { rarity: 'common', weight: 60 },
  { rarity: 'rare', weight: 25 },
  { rarity: 'epic', weight: 12 },
  { rarity: 'legendary', weight: 3 },
];

/**
 * 광고 1회 시청 보상 추첨
 * - 3% 확률: 스킨 직뽑 (등급 차등 60/25/12/3%, 보유 중 중복 시 가격의 30% 골드 환급)
 * - 97% 확률: 골드 지급 (50%: +1G, 40%: +2G, 7%: +3G — 원안 비율 그대로 유지)
 * - 공통: 소진된 랭크 참가권(하트) 최대 3개까지 회복
 */
export function rollAdReward(
  ownedIds: Set<string>,
  poolSkins: readonly Skin[],
  currentHearts: number,
  rng: Rng = Math.random,
): AdRewardResult {
  const heartsRestored = Math.max(0, DAILY_HEARTS - currentHearts);
  const roll = rng() * 100;

  if (roll < 3 && poolSkins.length > 0) {
    // 등급 차등 추첨
    const rRoll = rng() * 100;
    let acc = 0;
    let pickedRarity: Rarity = 'common';
    for (const entry of RARITY_WEIGHTS) {
      acc += entry.weight;
      if (rRoll < acc) {
        pickedRarity = entry.rarity;
        break;
      }
    }
    const candidates = poolSkins.filter((s) => s.rarity === pickedRarity);
    const list = candidates.length ? candidates : poolSkins;
    const skin = list[Math.floor(rng() * list.length)];

    if (ownedIds.has(skin.id)) {
      const refund = Math.max(1, Math.round(getSkinPrice(skin) * 0.3));
      return { kind: 'skin', skin, duplicate: true, gold: refund, heartsRestored };
    }
    return { kind: 'skin', skin, duplicate: false, gold: 0, heartsRestored };
  }

  // 97% 구간: +1G (50/97), +2G (40/97), +3G (7/97)
  if (roll < 53) return { kind: 'gold', gold: 1, heartsRestored };
  if (roll < 93) return { kind: 'gold', gold: 2, heartsRestored };
  return { kind: 'gold', gold: 3, heartsRestored };
}

/** 한국 표준시(KST, UTC+9) 기준 YYYY-MM-DD 날짜 문자열 */
export function getKstDateKey(nowMs = Date.now()): string {
  const kst = new Date(nowMs + 9 * 3_600_000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, '0');
  const d = String(kst.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
