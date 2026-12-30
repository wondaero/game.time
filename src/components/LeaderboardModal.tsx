import { useEffect, useMemo, useState } from 'react';
import { playCardSelect } from '../audio/sound';
import { DAILY_HEARTS, TIERS, formatRankTime, type TierGrade } from '../game/economy';
import { buildLeaderboard, type LeaderboardEntry } from '../game/rankBots';
import { fetchUnifiedLeaderboard } from '../lib/online';
import type { UserProfile } from '../storage/profile';
import { cls } from '../util';
import { IconX } from './Icons';
import { TierClockBadge } from './TierClockBadge';

interface Props {
  profile: UserProfile;
  userId: string | null;
  onStartRanked: () => void;
  onClose: () => void;
}

type Filter = 'all' | TierGrade;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'diamond', label: '다이아 10~12시' },
  { id: 'gold', label: '금 7~9시' },
  { id: 'silver', label: '은 4~6시' },
  { id: 'bronze', label: '동 1~3시' },
];

export function LeaderboardModal({ profile, userId, onStartRanked, onClose }: Props) {
  const [filter, setFilter] = useState<Filter>('all');
  const [allEntries, setAllEntries] = useState<LeaderboardEntry[]>(() => buildLeaderboard(profile));

  useEffect(() => {
    let alive = true;
    void fetchUnifiedLeaderboard(userId, profile).then((list) => {
      if (alive) setAllEntries(list);
    });
    return () => {
      alive = false;
    };
  }, [userId, profile]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const myEntry = useMemo(() => allEntries.find((e) => e.isMe) ?? null, [allEntries]);

  const filtered = useMemo(() => {
    if (filter === 'all') return allEntries;
    return allEntries.filter((e) => TIERS[e.tierIdx]?.grade === filter);
  }, [allEntries, filter]);

  const myTime = profile.tierIdx !== null ? formatRankTime(profile.tierIdx, profile.rp) : null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="lb-title" onClick={onClose}>
      <div className="modal-sheet lb-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">SEASON 1 · 실시간 유저 + 60명 BOT 통합 랭킹</p>
            <h2 id="lb-title">시계 랭킹</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="랭킹 닫기">
            <IconX />
          </button>
        </header>

        {/* 내 현재 순위 요약 */}
        <div className="lb-my-card">
          <div className="lb-my-left">
            <TierClockBadge tierIdx={profile.tierIdx} rp={profile.rp} size={42} />
            <div>
              <strong>
                {myEntry ? `#${myEntry.rank}위 · ${myTime?.main}` : '언랭크 (배치 전)'}
              </strong>
              <small>
                {myTime ? `${myTime.sub} · 참가권 ♥ ${profile.hearts}/${DAILY_HEARTS}` : `첫 랭크전을 치르면 1시부터 시작합니다`}
              </small>
            </div>
          </div>
          <button
            type="button"
            className="btn-primary sm"
            onClick={() => {
              playCardSelect();
              onClose();
              onStartRanked();
            }}
          >
            랭크전 도전
          </button>
        </div>

        <div className="skin-tabs lb-tabs" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={cls('skin-tab', filter === f.id && 'active')}
              onClick={() => {
                playCardSelect();
                setFilter(f.id);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="lb-list" role="list">
          {filtered.map((entry) => {
            const t = TIERS[entry.tierIdx] ?? TIERS[0];
            const time = formatRankTime(entry.tierIdx, entry.rp);
            return (
              <div
                key={entry.id}
                role="listitem"
                className={cls('lb-row', entry.isMe && 'me', `grade-${t.grade}`)}
              >
                <span className={cls('lb-rank', entry.rank <= 3 && `top-${entry.rank}`)}>
                  {entry.rank}
                </span>
                <TierClockBadge tierIdx={entry.tierIdx} rp={entry.rp} size={24} />
                <div className="lb-name-col">
                  <span className="lb-name">
                    <strong>{entry.name}</strong>
                    {entry.isBot && <em className="bot-tag">BOT</em>}
                    {entry.isMe && <em className="me-tag">ME</em>}
                  </span>
                  <small>{t.name}</small>
                </div>
                <span className="lb-time">
                  <strong>{time.main}</strong>
                  <em>{time.sub}</em>
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
