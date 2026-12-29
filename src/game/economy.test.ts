import { describe, expect, it } from 'vitest';
import {
  AI_WIN_GOLD,
  DAILY_HEARTS,
  TIERS,
  applyRankResult,
  calcRankGold,
  calcRankRpDelta,
  formatRankTime,
  getKstDateKey,
  rollAdReward,
} from './economy';
import { allSkins } from '../skins/registry';

describe('economy & ranking', () => {
  it('일반 티어 RP 증감: 동급 +10/-8, 하급 +5/-10, 상급 +15/-5', () => {
    expect(calcRankRpDelta(1, 1, true)).toBe(10);
    expect(calcRankRpDelta(1, 1, false)).toBe(-8);
    expect(calcRankRpDelta(1, 0, true)).toBe(5);
    expect(calcRankRpDelta(1, 0, false)).toBe(-10);
    expect(calcRankRpDelta(1, 2, true)).toBe(15);
    expect(calcRankRpDelta(1, 2, false)).toBe(-5);
  });

  it('최상위 티어(제로섬) RP 증감: 동급 +10/-10, 하급 +5/-15, 상급 +15/-5', () => {
    const top = TIERS.length - 1;
    expect(calcRankRpDelta(top, top, true)).toBe(10);
    expect(calcRankRpDelta(top, top, false)).toBe(-10);
    expect(calcRankRpDelta(top, top - 1, true)).toBe(5);
    expect(calcRankRpDelta(top, top - 1, false)).toBe(-15);
  });

  it('4대 재질(동/은/금/다이아) × 3시간 및 60분 승급 · 12시 M분 S초 포맷', () => {
    expect(TIERS).toHaveLength(12);
    expect(TIERS[0]).toMatchObject({ hour: 1, grade: 'bronze', step: 1 });
    expect(TIERS[2]).toMatchObject({ hour: 3, grade: 'bronze', step: 3 });
    expect(TIERS[3]).toMatchObject({ hour: 4, grade: 'silver', step: 1 });
    expect(TIERS[6]).toMatchObject({ hour: 7, grade: 'gold', step: 1 });
    expect(TIERS[11]).toMatchObject({ hour: 12, grade: 'diamond', step: 3, zeroSum: true });

    expect(formatRankTime(0, 8)).toEqual({ main: '1시', sub: '08분' });
    expect(formatRankTime(11, 8)).toEqual({ main: '12시', sub: '0분 8초' });
    expect(formatRankTime(11, 75)).toEqual({ main: '12시', sub: '1분 15초' });

    const promo = applyRankResult(0, 55, 1, true); // 1시 55분 + 15분 => 2시 10분
    expect(promo.promoted).toBe(true);
    expect(promo.tierIdx).toBe(1);
    expect(promo.rp).toBe(10);

    const floor = applyRankResult(1, 3, 0, false); // -10분 => 0분 바닥 보호
    expect(floor.tierIdx).toBe(1);
    expect(floor.rp).toBe(0);
  });

  it('골드 지급표: AI 1~4G, 랭크 하급 3G / 동급 5G / 상급 10G', () => {
    expect(AI_WIN_GOLD).toEqual({ beginner: 1, intermediate: 2, advanced: 3, master: 4, unknown: 5 });
    expect(calcRankGold(1, 0, true)).toBe(3);
    expect(calcRankGold(1, 1, true)).toBe(5);
    expect(calcRankGold(1, 2, true)).toBe(10);
    expect(calcRankGold(1, 1, false)).toBe(0);
  });

  it('광고 보상: 3% 스킨 직뽑, 97% +1/+2/+3G, 참가권 회복', () => {
    const pool = allSkins().filter((s) => s.slot !== 'lose');
    const emptyOwned = new Set<string>();

    // roll = 0.01 (1% < 3%) => 스킨 당첨
    const winSkin = rollAdReward(emptyOwned, pool, 0, () => 0.01);
    expect(winSkin.kind).toBe('skin');
    expect(winSkin.heartsRestored).toBe(DAILY_HEARTS);

    // roll = 0.20 (20% => +1G)
    const g1 = rollAdReward(emptyOwned, pool, 2, () => 0.2);
    expect(g1).toEqual({ kind: 'gold', gold: 1, heartsRestored: 1 });

    // roll = 0.70 (70% => +2G)
    const g2 = rollAdReward(emptyOwned, pool, 3, () => 0.7);
    expect(g2).toEqual({ kind: 'gold', gold: 2, heartsRestored: 0 });

    // roll = 0.96 (96% => +3G)
    const g3 = rollAdReward(emptyOwned, pool, 3, () => 0.96);
    expect(g3).toEqual({ kind: 'gold', gold: 3, heartsRestored: 0 });
  });

  it('KST 날짜 키 계산 (UTC+9 자정 기준)', () => {
    // 2026-12-28 14:59:59 UTC => 2026-12-28 23:59:59 KST
    expect(getKstDateKey(Date.UTC(2026, 11, 28, 14, 59, 59))).toBe('2026-12-28');
    // 2026-12-28 15:00:00 UTC => 2026-12-29 00:00:00 KST
    expect(getKstDateKey(Date.UTC(2026, 11, 28, 15, 0, 0))).toBe('2026-12-29');
  });
});
