import type { Difficulty } from './ai';
import { TIERS } from './economy';
import type { UserProfile } from '../storage/profile';

export interface RankBot {
  id: string;
  name: string;
  tierIdx: number;
  rp: number;
  difficulty: Difficulty;
  isBot: true;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  tierIdx: number;
  rp: number;
  isBot: boolean;
  isMe: boolean;
  difficulty?: Difficulty;
}

const TIER_DIFFICULTY: readonly Difficulty[] = [
  'beginner',     // 1시 (동1)
  'beginner',     // 2시 (동2)
  'beginner',     // 3시 (동3)
  'intermediate', // 4시 (은1)
  'intermediate', // 5시 (은2)
  'intermediate', // 6시 (은3)
  'advanced',     // 7시 (금1)
  'advanced',     // 8시 (금2)
  'advanced',     // 9시 (금3)
  'master',       // 10시 (다이아1)
  'master',       // 11시 (다이아2)
  'unknown',      // 12시 (다이아3 · 제로섬)
];

const BOT_NAMES_BY_TIER: readonly (readonly [string, string, string, string, string])[] = [
  ['태엽 수습공', '녹슨 초침', '작은 톱니', '모래알 시계', '새벽 1시지기'],
  ['청동 시계추', '구리 베젤', '회중 견습생', '태엽 감개', '새벽 2시지기'],
  ['황동 리벳', '동빛 기어', '공방 문지기', '시계바늘', '새벽 3시지기'],
  ['은빛 톱니', '강철 크라운', '정밀 눈금', '은테 다이얼', '새벽 4시지기'],
  ['백은 시계공', '기요셰 장인', '플래티넘 축', '은하 초침', '새벽 5시지기'],
  ['월광 시계탑', '은빛 수호자', '크로노 스틸', '은별 궤도', '여명 6시지기'],
  ['황금 기어', '금빛 월계관', '태양 시계', '루비 피벗', '아침 7시지기'],
  ['황금 크로노', '금관 시계공', '광휘의 추', '오르골 마스터', '아침 8시지기'],
  ['태양의 문장', '황금 수호자', '제왕의 베젤', '정오의 서약', '아침 9시지기'],
  ['수정 톱니', '프리즘 다이얼', '성좌의 시계', '다이아 추', '오전 10시지기'],
  ['오로라 기어', '천문 대장인', '영원의 초침', '별빛 수호자', '오전 11시지기'],
  ['시간의 심판자', '영원한 자정', '크로노스', '시공의 주인', '12시 절대자'],
];

const NORMAL_RP_SPREAD = [8, 19, 31, 43, 54] as const;
const TOP_RP_SPREAD = [45, 130, 245, 395, 580] as const;

/** 1~12시 각 티어마다 5명씩, 총 60명의 랭크전 AI 봇 로스터 */
export const RANK_BOTS: readonly RankBot[] = TIERS.flatMap((tier, tierIdx) => {
  const names = BOT_NAMES_BY_TIER[tierIdx];
  const spread = tier.zeroSum ? TOP_RP_SPREAD : NORMAL_RP_SPREAD;
  const difficulty = TIER_DIFFICULTY[tierIdx];
  return names.map((name, slot) => ({
    id: `bot-h${tier.hour}-${slot + 1}`,
    name,
    tierIdx,
    rp: spread[slot],
    difficulty,
    isBot: true as const,
  }));
});

/** 내 현재 티어에 맞춰 상대 봇 1명 매칭 (동급 60%, 상급 20%, 하급 20%) */
export function pickRankOpponent(myTierIdx: number | null, rng = Math.random): RankBot {
  if (myTierIdx === null) {
    const pool = RANK_BOTS.filter((b) => b.tierIdx === 0);
    return pool[Math.floor(rng() * pool.length)];
  }
  const r = rng();
  let targetTier = myTierIdx;
  if (r < 0.2 && myTierIdx > 0) targetTier = myTierIdx - 1;
  else if (r >= 0.8 && myTierIdx < TIERS.length - 1) targetTier = myTierIdx + 1;

  const pool = RANK_BOTS.filter((b) => b.tierIdx === targetTier);
  return pool[Math.floor(rng() * pool.length)];
}

/** 60명 봇 + 나(배치 완료 시)를 티어·점수 내림차순으로 정렬한 리더보드 생성 */
export function buildLeaderboard(profile: UserProfile): LeaderboardEntry[] {
  const raw: Omit<LeaderboardEntry, 'rank'>[] = RANK_BOTS.map((b) => ({
    id: b.id,
    name: b.name,
    tierIdx: b.tierIdx,
    rp: b.rp,
    isBot: true,
    isMe: false,
    difficulty: b.difficulty,
  }));

  if (profile.tierIdx !== null) {
    raw.push({
      id: 'me',
      name: '나',
      tierIdx: profile.tierIdx,
      rp: profile.rp,
      isBot: false,
      isMe: true,
    });
  }

  raw.sort((a, b) => {
    if (b.tierIdx !== a.tierIdx) return b.tierIdx - a.tierIdx;
    if (b.rp !== a.rp) return b.rp - a.rp;
    return a.isMe ? -1 : b.isMe ? 1 : 0;
  });

  return raw.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}
