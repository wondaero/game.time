import { useState } from 'react';
import { playCardSelect } from '../audio/sound';
import { DIFFICULTIES, type Difficulty } from '../game/ai';
import { DAILY_HEARTS, RP_TO_PROMOTE, TIERS, formatRankTime } from '../game/economy';
import type { AuthAccount } from '../lib/online';
import type { UserPrefs } from '../storage/prefs';
import type { UserProfile } from '../storage/profile';
import type { PlayerStats } from '../storage/stats';
import { cls } from '../util';
import {
  IconArrowLeft,
  IconCheck,
  IconCpu,
  IconHelp,
  IconHistory,
  IconPalette,
  IconSliders,
  IconTrophy,
  IconUsers,
  IconVolumeOff,
  IconVolumeOn,
} from './Icons';
import { TierClockBadge } from './TierClockBadge';

interface Props {
  stats: PlayerStats;
  profile: UserProfile;
  account: AuthAccount | null;
  prefs: UserPrefs;
  ownedSkinsCount: number;
  totalSkinsCount: number;
  historyCount: number;
  onPractice: (d: Difficulty, guide: boolean, crazy: boolean, erase: boolean) => void;
  onRanked: (crazy: boolean, erase: boolean) => void;
  onLocal: (crazy: boolean, erase: boolean) => void;
  onOpenAuth: () => void;
  onOpenLeaderboard: () => void;
  onOpenRules: () => void;
  onOpenSkins: () => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
}

const TIER_DOTS: Record<Difficulty, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
  master: 4,
  unknown: 5,
};

export function Home({
  stats,
  profile,
  account,
  prefs,
  ownedSkinsCount,
  totalSkinsCount,
  historyCount,
  onPractice,
  onRanked,
  onLocal,
  onOpenAuth,
  onOpenLeaderboard,
  onOpenRules,
  onOpenSkins,
  onOpenHistory,
  onOpenSettings,
  onToggleMute,
}: Props) {
  const [picking, setPicking] = useState(false);
  const [guideMode, setGuideMode] = useState(false);
  const [crazyMode, setCrazyMode] = useState(false);
  const [eraseMode, setEraseMode] = useState(false);
  const totalGames = stats.wins + stats.losses + stats.draws;
  const winRate = totalGames > 0 ? Math.round((stats.wins / totalGames) * 100) : 0;
  const tier = profile.tierIdx !== null ? (TIERS[profile.tierIdx] ?? TIERS[0]) : null;
  const rankTime = profile.tierIdx !== null ? formatRankTime(profile.tierIdx, profile.rp) : null;
  const tierTooltip = !tier
    ? '언랭크 · 눌러서 랭킹 보기'
    : tier.zeroSum
      ? `${tier.name} · 제로섬 랭킹 (눌러서 랭킹 보기)`
      : `${tier.name} · ${RP_TO_PROMOTE}분 달성 시 승급 (눌러서 랭킹 보기)`;

  return (
    <main className="home">
      <div className="home-card">
        <div className="home-top-tools">
          <div className="profile-pills" aria-label="내 티어, 골드, 일일 참가권">
            <button
              type="button"
              className={`pill-tier ${tier ? `grade-${tier.grade}` : 'grade-unranked'}`}
              title={tierTooltip}
              onClick={() => {
                playCardSelect();
                onOpenLeaderboard();
              }}
            >
              <TierClockBadge tierIdx={profile.tierIdx} rp={profile.rp} size={18} />
              <strong>{rankTime ? rankTime.main : '언랭크'}</strong>
              <em>{rankTime ? rankTime.sub : '랭킹'}</em>
            </button>
            <span className="pill-gold" title="보유 골드 (스킨 구매)">
              <i>◈</i> {profile.gold}G
            </span>
            <span className="pill-hearts" title="일일 랭크전 참가권 (매일 자정 3개 회복, 이월 불가)">
              <i>♥</i> {profile.hearts}/{DAILY_HEARTS}
            </span>
            <button
              type="button"
              id="btn-open-auth"
              className={cls('pill-account', account && 'signed-in')}
              onClick={() => {
                playCardSelect();
                onOpenAuth();
              }}
              title={account ? `${account.nickname} · 계정 관리` : '로그인하면 실시간 1:1 대전 & 클라우드 저장'}
            >
              {account ? account.nickname : '로그인'}
            </button>
          </div>
          <div className="tool-icons">
            <button
              type="button"
              className="icon-btn sm"
              onClick={onOpenRules}
              aria-label="게임 규칙"
              title="게임 규칙"
            >
              <IconHelp size={16} />
            </button>
            <button
              type="button"
              className="icon-btn sm"
              onClick={onToggleMute}
              aria-label={prefs.muted ? '소리 켜기' : '소리 끄기'}
              title={prefs.muted ? '소리 켜기' : '소리 끄기'}
            >
              {prefs.muted ? <IconVolumeOff size={16} /> : <IconVolumeOn size={16} />}
            </button>
            <button
              type="button"
              className="icon-btn sm"
              onClick={onOpenSettings}
              aria-label="설정"
              title="설정"
            >
              <IconSliders size={16} />
            </button>
          </div>
        </div>

        {/* 내 티어 시계 엠블럼 (티어 없음 = 기본 디지털 시계) */}
        <div
          className={`crest crest-tier ${tier ? `grade-${tier.grade}` : 'grade-unranked'}`}
          title={tierTooltip}
          aria-hidden="true"
        >
          <TierClockBadge tierIdx={profile.tierIdx} rp={profile.rp} size={112} variant="hero" liveTime />
        </div>

        <h1 className="brand-title">시간에 갇힌 자</h1>
        <p className="brand-sub">12시간의 시계로 3칸을 완성하는 전략 퍼즐</p>

        {totalGames > 0 && !picking && (
          <div className="stats-strip" aria-label="AI 대결 전적">
            <div>
              <span>승률</span>
              <strong>{winRate}%</strong>
            </div>
            <i aria-hidden />
            <div>
              <span>전적</span>
              <strong>
                {stats.wins}승 {stats.losses}패
              </strong>
            </div>
            <i aria-hidden />
            <div>
              <span>최단 승리</span>
              <strong>{stats.fastestWin ? `${stats.fastestWin}수` : '—'}</strong>
            </div>
          </div>
        )}

        {!picking ? (
          <div className="menu">
            <div className={cls('guide-toggle-card crazy-toggle-card', crazyMode && 'on')}>
              <div className="guide-toggle-copy">
                <strong>크레이지 모드 · 경계 순환</strong>
                <small>상하·좌우·대각선 보드 끝이 반대편과 이어지는 100라인 규칙</small>
              </div>
              <button
                type="button"
                id="btn-toggle-crazy"
                role="switch"
                aria-checked={crazyMode}
                aria-label="크레이지 모드 켜기/끄기"
                className={cls('switch', crazyMode && 'on')}
                onClick={() => {
                  playCardSelect();
                  setCrazyMode((v) => !v);
                }}
              >
                <span className="switch-thumb" />
              </button>
            </div>

            <div className={cls('guide-toggle-card erase-toggle-card', eraseMode && 'on')}>
              <div className="guide-toggle-copy">
                <strong>제거 모드 · 시간 소멸</strong>
                <small>가끔 등장하는 제거 카드(×)로 보드 위 숫자를 지워 빈칸으로 되돌림</small>
              </div>
              <button
                type="button"
                id="btn-toggle-erase"
                role="switch"
                aria-checked={eraseMode}
                aria-label="제거 모드 켜기/끄기"
                className={cls('switch', eraseMode && 'on')}
                onClick={() => {
                  playCardSelect();
                  setEraseMode((v) => !v);
                }}
              >
                <span className="switch-thumb" />
              </button>
            </div>

            <button
              type="button"
              id="btn-mode-ranked"
              className="menu-btn primary"
              onClick={() => {
                playCardSelect();
                onRanked(crazyMode, eraseMode);
              }}
            >
              <span className="menu-icon">
                <IconTrophy size={20} />
              </span>
              <span className="menu-copy">
                <strong>랭크전 (1~12시)</strong>
                <small>
                  {profile.hearts <= 0
                    ? '참가권 소진 · 스킨 상점 광고 보급으로 즉시 회복'
                    : account
                      ? `실시간 유저 1:1 우선 매칭 + BOT · ♥ ${profile.hearts}/${DAILY_HEARTS}`
                      : `게스트 BOT 랭크 · 로그인 시 실시간 1:1 매칭 · ♥ ${profile.hearts}/${DAILY_HEARTS}`}
                </small>
              </span>
            </button>

            <button
              type="button"
              id="btn-mode-practice"
              className="menu-btn"
              onClick={() => {
                playCardSelect();
                setPicking(true);
              }}
            >
              <span className="menu-icon">
                <IconCpu size={20} />
              </span>
              <span className="menu-copy">
                <strong>AI 대결</strong>
                <small>초보부터 ???까지 5단계 두뇌전</small>
              </span>
            </button>

            <button
              type="button"
              id="btn-mode-local"
              className="menu-btn"
              onClick={() => {
                playCardSelect();
                onLocal(crazyMode, eraseMode);
              }}
            >
              <span className="menu-icon">
                <IconUsers size={20} />
              </span>
              <span className="menu-copy">
                <strong>둘이서 한 폰으로</strong>
                <small>양방향 숫자판으로 마주 보고 1:1</small>
              </span>
            </button>

            <div className="utility-row triple">
              <button
                type="button"
                id="btn-open-skins"
                className="utility-btn"
                onClick={() => {
                  playCardSelect();
                  onOpenSkins();
                }}
              >
                <IconPalette size={15} />
                <span>스킨</span>
                <em className="count-pill">
                  {ownedSkinsCount}/{totalSkinsCount}
                </em>
              </button>
              <button
                type="button"
                id="btn-open-history"
                className="utility-btn"
                onClick={() => {
                  playCardSelect();
                  onOpenHistory();
                }}
              >
                <IconHistory size={15} />
                <span>기보함</span>
                {historyCount > 0 && <em className="count-pill">{historyCount}</em>}
              </button>
              <button
                type="button"
                id="btn-open-rules"
                className="utility-btn"
                onClick={() => {
                  playCardSelect();
                  onOpenRules();
                }}
              >
                <IconHelp size={15} />
                <span>규칙</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="menu difficulty-menu">
            <div className="menu-section-head">
              <button
                type="button"
                className="text-back"
                onClick={() => {
                  playCardSelect();
                  setPicking(false);
                }}
              >
                <IconArrowLeft size={16} />
                <span>뒤로</span>
              </button>
              <span className="section-label">난이도 선택</span>
            </div>

            <div className={cls('guide-toggle-card', guideMode && 'on')}>
              <div className="guide-toggle-copy">
                <strong>가이드 모드 (훈련)</strong>
                <small>공격·위험 표시 + 덧셈 미리보기 · 전적/골드 미반영</small>
              </div>
              <button
                type="button"
                id="btn-toggle-guide"
                role="switch"
                aria-checked={guideMode}
                aria-label="가이드 모드 켜기/끄기"
                className={cls('switch', guideMode && 'on')}
                onClick={() => {
                  playCardSelect();
                  setGuideMode((v) => !v);
                }}
              >
                <span className="switch-thumb" />
              </button>
            </div>

            {DIFFICULTIES.map((d) => {
              const clears = stats.cleared[d.id] ?? 0;
              const dots = TIER_DOTS[d.id];
              return (
                <button
                  type="button"
                  key={d.id}
                  id={`btn-diff-${d.id}`}
                  className={cls('menu-btn diff-btn', clears > 0 && 'cleared')}
                  onClick={() => {
                    playCardSelect();
                    onPractice(d.id, guideMode, crazyMode, eraseMode);
                  }}
                >
                  <span className="menu-copy">
                    <span className="diff-title-row">
                      <strong>{d.label}</strong>
                      <span className="tier-pips" aria-label={`난이도 ${dots}단계`}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <i key={n} className={n <= dots ? 'on' : ''} />
                        ))}
                      </span>
                    </span>
                    <small>{d.desc}</small>
                  </span>
                  {clears > 0 && (
                    <span className="clear-badge" title={`${clears}회 승리`}>
                      <IconCheck size={13} />
                      <span>{clears}승</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {stats.cleared.master > 0 && !picking && (
          <p className="master-seal">
            <IconTrophy size={14} /> 초고수 격파 · 시간의 주인 달성
          </p>
        )}
      </div>
    </main>
  );
}
