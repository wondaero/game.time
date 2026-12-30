import { useEffect, useRef, useState } from 'react';
import { playCardSelect } from '../audio/sound';
import {
  joinOnlineMatchmaking,
  leaveOnlineMatchmaking,
  subscribeIncomingMatch,
  type OnlineMatchRow,
} from '../lib/online';
import { supabase } from '../lib/supabase';
import { IconX } from './Icons';

interface Props {
  userId: string;
  crazy: boolean;
  erase: boolean;
  onMatchedOnline: (match: OnlineMatchRow) => void;
  onFallbackBot: () => void;
  onNoHearts: () => void;
  onCancel: () => void;
}

const WAIT_SECONDS = 8;

export function MatchmakingModal({
  userId,
  crazy,
  erase,
  onMatchedOnline,
  onFallbackBot,
  onNoHearts,
  onCancel,
}: Props) {
  const [secondsLeft, setSecondsLeft] = useState(WAIT_SECONDS);
  const [statusText, setStatusText] = useState('같은 시간대의 상대를 찾는 중…');
  const settledRef = useRef(false);

  useEffect(() => {
    let active = true;
    const channel = subscribeIncomingMatch(userId, (match) => {
      if (!active || settledRef.current) return;
      settledRef.current = true;
      void leaveOnlineMatchmaking();
      onMatchedOnline(match);
    });

    const start = async () => {
      try {
        const res = await joinOnlineMatchmaking(crazy, erase);
        if (!active || settledRef.current) return;
        if (res.status === 'no_hearts') {
          settledRef.current = true;
          onNoHearts();
          return;
        }
        if (res.status === 'matched') {
          settledRef.current = true;
          onMatchedOnline(res.match);
        }
      } catch {
        if (!active || settledRef.current) return;
        setStatusText('네트워크 연결이 불안정해 BOT 대전으로 전환합니다…');
        settledRef.current = true;
        window.setTimeout(() => onFallbackBot(), 600);
      }
    };

    void start();

    // 1초 카운트다운 + 8초 경과 시 60명 BOT 로스터 자동 매칭
    const tick = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          window.clearInterval(tick);
          if (!settledRef.current) {
            settledRef.current = true;
            void leaveOnlineMatchmaking();
            onFallbackBot();
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    // Realtime 누락 대비 2.5초마다 활성 매치 재확인
    const poll = window.setInterval(async () => {
      if (settledRef.current) return;
      const { data } = await supabase
        .from('matches')
        .select('*')
        .eq('status', 'active')
        .or(`p0_id.eq.${userId},p1_id.eq.${userId}`)
        .order('created_at', { ascending: false })
        .limit(1);
      if (!active || settledRef.current) return;
      if (data && data.length > 0) {
        settledRef.current = true;
        void leaveOnlineMatchmaking();
        onMatchedOnline(data[0] as OnlineMatchRow);
      }
    }, 2500);

    return () => {
      active = false;
      window.clearInterval(tick);
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
      if (!settledRef.current) {
        void leaveOnlineMatchmaking();
      }
    };
  }, [userId, crazy, erase, onMatchedOnline, onFallbackBot, onNoHearts]);

  const handleCancel = () => {
    playCardSelect();
    settledRef.current = true;
    void leaveOnlineMatchmaking();
    onCancel();
  };

  const handleImmediateBot = () => {
    playCardSelect();
    settledRef.current = true;
    void leaveOnlineMatchmaking();
    onFallbackBot();
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="mm-title">
      <div className="confirm-card mm-card" onClick={(e) => e.stopPropagation()}>
        <div className="mm-head">
          <h2 id="mm-title">실시간 랭크 매칭</h2>
          <button type="button" className="icon-btn sm" onClick={handleCancel} aria-label="매칭 취소">
            <IconX size={16} />
          </button>
        </div>

        <div className="mm-radar" aria-hidden="true">
          <span className="mm-ring r1" />
          <span className="mm-ring r2" />
          <strong className="mm-count">{secondsLeft}s</strong>
        </div>

        <p className="mm-desc">{statusText}</p>
        <p className="mm-sub">
          {secondsLeft}초 내 실제 유저가 없으면 내 티어대 <strong>BOT</strong>과 바로 시작합니다.
        </p>

        <div className="confirm-actions">
          <button type="button" className="btn-secondary" onClick={handleCancel}>
            취소
          </button>
          <button type="button" className="btn-primary" onClick={handleImmediateBot}>
            바로 BOT 대전
          </button>
        </div>
      </div>
    </div>
  );
}
