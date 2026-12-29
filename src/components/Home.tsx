import { useState } from 'react';
import { playCardSelect } from '../audio/sound';
import { DIFFICULTIES, type Difficulty } from '../game/ai';
import { DAILY_HEARTS, RP_TO_PROMOTE, TIERS, formatRankTime } from '../game/economy';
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
  prefs: UserPrefs;
  ownedSkinsCount: number;
  totalSkinsCount: number;
  historyCount: number;
  onPractice: (d: Difficulty, guide: boolean) => void;
  onLocal: () => void;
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
};

export function Home({
  stats,
  profile,
  prefs,
  ownedSkinsCount,
  totalSkinsCount,
  historyCount,
  onPractice,
  onLocal,
  onOpenRules,
  onOpenSkins,
  onOpenHistory,
  onOpenSettings,
  onToggleMute,
}: Props) {
  const [picking, setPicking] = useState(false);
  const [guideMode, setGuideMode] = useState(false);
  const totalGames = stats.wins + stats.losses + stats.draws;
  const winRate = totalGames > 0 ? Math.round((stats.wins / totalGames) * 100) : 0;
  const tier = TIERS[profile.tierIdx] ?? TIERS[0];
  const rankTime = formatRankTime(profile.tierIdx, profile.rp);

  return (
    <main className="home">
      <div className="home-card">
        <div className="home-top-tools">
          <div className="profile-pills" aria-label="내 티어, 골드, 일일 참가권">
            <span
              className={`pill-tier grade-${tier.grade}`}
              title={
                tier.zeroSum
                  ? `${tier.name} · 제로섬 랭킹`
                  : `${tier.name} · ${RP_TO_PROMOTE}분 달성 시 다음 시간 승급`
              }
            >
              <TierClockBadge tierIdx={profile.tierIdx} rp={profile.rp} size={18} />
              <strong>{rankTime.main}</strong>
              <em>{rankTime.sub}</em>
            </span>
            <span className="pill-gold" title="보유 골드 (스킨 구매)">
              <i>◈</i> {profile.gold}G
            </span>
            <span className="pill-hearts" title="일일 랭크전 참가권 (매일 자정 3개 회복, 이월 불가)">
              <i>♥</i> {profile.hearts}/{DAILY_HEARTS}
            </span>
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

        {/* 정밀 천문시계 엠블럼 */}
        <div className="crest" aria-hidden="true">
          <svg viewBox="0 0 120 120" className="crest-svg">
            <circle cx="60" cy="60" r="56" className="crest-outer" />
            <circle cx="60" cy="60" r="49" className="crest-inner" />
            {Array.from({ length: 12 }, (_, i) => {
              const deg = i * 30;
              const major = i % 3 === 0;
              return (
                <line
                  key={i}
                  x1="60"
                  y1={major ? 14 : 17}
                  x2="60"
                  y2={major ? 24 : 22}
                  transform={`rotate(${deg} 60 60)`}
                  className={major ? 'crest-tick major' : 'crest-tick'}
                />
              );
            })}
            <circle cx="60" cy="60" r="30" className="crest-orbit" />
          </svg>
          <span className="crest-hand h" />
          <span className="crest-hand m" />
          <span className="crest-pivot" />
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
            <button
              type="button"
              id="btn-mode-practice"
              className="menu-btn primary"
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
                <small>초보부터 초고수까지 4단계 두뇌전</small>
              </span>
            </button>

            <button
              type="button"
              id="btn-mode-local"
              className="menu-btn"
              onClick={() => {
                playCardSelect();
                onLocal();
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
                    onPractice(d.id, guideMode);
                  }}
                >
                  <span className="menu-copy">
                    <span className="diff-title-row">
                      <strong>{d.label}</strong>
                      <span className="tier-pips" aria-label={`난이도 ${dots}단계`}>
                        {[1, 2, 3, 4].map((n) => (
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
