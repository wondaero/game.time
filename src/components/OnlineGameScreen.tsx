import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  playCardSelect,
  playClimaxImpact,
  playLose,
  playPlace,
  playUnlock,
  playWarp,
  playWin,
} from '../audio/sound';
import { TIERS, formatRankTime } from '../game/economy';
import {
  MAX_MOVES,
  describeWinLine,
  isGameOver,
  type GameState,
  type PlayerId,
} from '../game/engine';
import {
  fetchActiveMatch,
  forfeitOnlineMatch,
  submitOnlineMove,
  subscribeMatchUpdates,
  type OnlineMatchRow,
} from '../lib/online';
import { supabase } from '../lib/supabase';
import { DEFAULT_LOADOUT, resolveSkinView } from '../skins/registry';
import type { Loadout } from '../skins/types';
import type { UserPrefs } from '../storage/prefs';
import { cls } from '../util';
import { Board } from './Board';
import {
  IconArrowLeft,
  IconHelp,
  IconSliders,
  IconTrophy,
  IconVolumeOff,
  IconVolumeOn,
} from './Icons';
import { PlayerPanel } from './PlayerPanel';

interface Props {
  initialMatch: OnlineMatchRow;
  myUserId: string;
  prefs: UserPrefs;
  loadout: Loadout;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onMatchFinished: () => void;
  onExit: () => void;
}

const WIN_CLIMAX_MODAL_DELAY_MS = 2150;

export function OnlineGameScreen({
  initialMatch,
  myUserId,
  prefs,
  loadout,
  onToggleMute,
  onOpenRules,
  onOpenSettings,
  onMatchFinished,
  onExit,
}: Props) {
  const [match, setMatch] = useState<OnlineMatchRow>(initialMatch);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const lastSeqRef = useRef<number>(initialMatch.state.seq);
  const finishedNotifiedRef = useRef(false);

  const mySeat: PlayerId = match.p0_id === myUserId ? 0 : 1;
  const oppSeat: PlayerId = mySeat === 0 ? 1 : 0;
  const state: GameState = match.state;
  const gameOver = match.status !== 'active' || isGameOver(state);
  const isMyTurn = !gameOver && state.turn === mySeat;
  const viewerLost = gameOver && state.winner !== null && state.winner !== mySeat;

  const p0Loadout: Loadout = useMemo(
    () => ({ ...DEFAULT_LOADOUT, ...(mySeat === 0 ? loadout : match.p0_loadout ?? {}) }),
    [loadout, match.p0_loadout, mySeat],
  );
  const p1Loadout: Loadout = useMemo(
    () => ({ ...DEFAULT_LOADOUT, ...(mySeat === 1 ? loadout : match.p1_loadout ?? {}) }),
    [loadout, match.p1_loadout, mySeat],
  );

  const skin = useMemo(
    () => resolveSkinView(loadout, [p0Loadout, p1Loadout]),
    [loadout, p0Loadout, p1Loadout],
  );

  // Realtime match subscription + 3s polling fallback
  useEffect(() => {
    const applyIncoming = (next: OnlineMatchRow) => {
      setMatch((prev) => {
        if (next.state.seq < prev.state.seq && next.status === prev.status) return prev;
        return next;
      });
    };

    const channel = subscribeMatchUpdates(initialMatch.id, applyIncoming);
    const poll = window.setInterval(async () => {
      const latest = await fetchActiveMatch(initialMatch.id);
      if (latest) applyIncoming(latest);
    }, 3000);

    return () => {
      window.clearInterval(poll);
      void supabase.removeChannel(channel);
    };
  }, [initialMatch.id]);

  // Sound effects on each new move sequence
  useEffect(() => {
    if (state.seq <= lastSeqRef.current) return;
    lastSeqRef.current = state.seq;

    const mainPlace = state.placements.find((p) => p.by !== 'system');
    const sysPlace = state.placements.find((p) => p.by === 'system');
    if (mainPlace && mainPlace.by !== 'system') {
      if (state.winner !== null) {
        playClimaxImpact(mainPlace.value);
      } else {
        const fn = skin.placeSkin[mainPlace.by].playSound;
        if (fn) fn(mainPlace.value, mainPlace.by === 1);
        else playPlace(mainPlace.value, mainPlace.by === 1);
      }
    }
    if (sysPlace) {
      window.setTimeout(() => playWarp(), 420);
    }
    if (state.winner !== null) {
      window.setTimeout(() => {
        if (state.winner === mySeat) {
          playWin();
          playUnlock();
        } else {
          playLose();
        }
      }, 950);
    }
  }, [state.seq, state.placements, state.winner, mySeat, skin.placeSkin]);

  // Result modal delay & profile refresh on finish
  useEffect(() => {
    if (!gameOver) return;
    if (!finishedNotifiedRef.current) {
      finishedNotifiedRef.current = true;
      onMatchFinished();
    }
    const delay = state.winner !== null && state.winLines.length > 0 ? WIN_CLIMAX_MODAL_DELAY_MS : 650;
    const t = window.setTimeout(() => setShowResult(true), delay);
    return () => window.clearTimeout(t);
  }, [gameOver, state.winner, state.winLines.length, onMatchFinished]);

  // Browser back-button guard
  const gameOverRef = useRef(gameOver);
  gameOverRef.current = gameOver;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  useEffect(() => {
    window.history.pushState({ gameTimeOnline: true }, '');
    const onPopState = () => {
      if (gameOverRef.current) {
        onExitRef.current();
        return;
      }
      window.history.pushState({ gameTimeOnline: true }, '');
      setConfirmExit(true);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSelectCard = useCallback(
    (idx: number) => {
      if (!isMyTurn || submitting) return;
      playCardSelect();
      setSelected((cur) => (cur === idx ? null : idx));
    },
    [isMyTurn, submitting],
  );

  const handleTile = useCallback(
    async (tileIdx: number) => {
      if (!isMyTurn || submitting || selected === null) return;
      setSubmitting(true);
      setErrorBanner(null);
      const cardIdx = selected;
      setSelected(null);
      try {
        const updated = await submitOnlineMove(match.id, cardIdx, tileIdx);
        setMatch(updated);
      } catch (e) {
        setErrorBanner(e instanceof Error ? e.message : '착수 처리에 실패했습니다.');
      } finally {
        setSubmitting(false);
      }
    },
    [isMyTurn, submitting, selected, match.id],
  );

  const handleForfeitAndExit = async () => {
    setConfirmExit(false);
    if (!gameOver) {
      await forfeitOnlineMatch(match.id);
      onMatchFinished();
    }
    onExit();
  };

  const myRankDelta = match.result_summary?.[String(mySeat) as '0' | '1'] ?? null;
  const armedCardValue = isMyTurn && selected !== null ? state.players[mySeat].hand[selected] ?? null : null;

  const winBadges = useMemo(() => {
    return state.winLines
      .map((line) => describeWinLine(state.board, line))
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .map((w) => {
        const tag = w.kind === 'same' ? '동일' : w.kind === 'asc' ? '연속 ↑' : '연속 ↓';
        return `${tag} ${w.values.join(' · ')}`;
      });
  }, [state.board, state.winLines]);

  const turnStartedMs = useMemo(() => {
    const parsed = Date.parse(match.turn_started_at);
    return Number.isFinite(parsed) ? performance.now() - Math.max(0, Date.now() - parsed) : performance.now();
  }, [match.turn_started_at]);

  const panelFor = (id: PlayerId) => {
    const active = !gameOver && state.turn === id;
    const isMe = id === mySeat;
    const res = !gameOver
      ? null
      : state.draw
        ? 'draw'
        : state.winner === id
          ? 'win'
          : 'lose';
    return (
      <PlayerPanel
        player={state.players[id]}
        active={active}
        controllable={active && isMe && !submitting}
        selected={isMe ? selected : null}
        onSelect={isMe ? handleSelectCard : () => {}}
        timerRunning={active && prefs.turnMs > 0}
        turnStartedAt={turnStartedMs}
        turnDuration={prefs.turnMs}
        status={active ? (isMe ? (submitting ? '전송 중…' : '내 차례') : '상대 생각 중…') : undefined}
        result={res}
        seat={id}
      />
    );
  };

  const inWinClimax = state.winner !== null && state.winLines.length > 0;
  const waitingForResult = gameOver && !showResult;

  return (
    <div
      className={cls('game practice', inWinClimax && 'in-climax')}
      onClick={waitingForResult ? () => setShowResult(true) : undefined}
    >
      <nav className="game-nav" aria-label="온라인 대국 메뉴">
        <button
          type="button"
          className="nav-back"
          onClick={() => {
            playCardSelect();
            if (gameOver) onExit();
            else setConfirmExit(true);
          }}
        >
          <IconArrowLeft size={16} />
          <span>메뉴</span>
        </button>

        <div className="nav-center">
          <span className="guide-nav-pill online">LIVE 1:1</span>
          {state.crazy && <span className="guide-nav-pill crazy">CRAZY</span>}
          {state.erase && <span className="guide-nav-pill erase">제거</span>}
          <span className="move-pill">{state.moveCount}수</span>
        </div>

        <div className="nav-tools">
          <button type="button" className="icon-btn sm" onClick={onOpenRules} aria-label="규칙">
            <IconHelp size={16} />
          </button>
          <button
            type="button"
            className="icon-btn sm"
            onClick={onToggleMute}
            aria-label={prefs.muted ? '소리 켜기' : '소리 끄기'}
          >
            {prefs.muted ? <IconVolumeOff size={16} /> : <IconVolumeOn size={16} />}
          </button>
          <button type="button" className="icon-btn sm" onClick={onOpenSettings} aria-label="설정">
            <IconSliders size={16} />
          </button>
        </div>
      </nav>

      {errorBanner && (
        <div className="toast-banner kind-timeout" role="status">
          {errorBanner}
        </div>
      )}

      {waitingForResult && (
        <div className="climax-banner" role="status">
          <span className="climax-dot" aria-hidden />
          <strong>결정타 하이라이트</strong>
          <small>화면을 누르면 바로 결과 보기</small>
        </div>
      )}

      <div className="arena">
        <div className="arena-opp">{panelFor(oppSeat)}</div>
        <div className="arena-board">
          <Board
            state={state}
            interactive={isMyTurn && !submitting && selected !== null}
            armed={isMyTurn && selected !== null}
            armedCardValue={armedCardValue}
            showPreview={prefs.showPreview}
            onTile={(idx) => void handleTile(idx)}
            climax={inWinClimax}
            placeSkin={skin.placeSkin}
            winFx={state.winner !== null ? skin.winFx(state.winner) : ''}
          />
        </div>
        <div className="arena-me">{panelFor(mySeat)}</div>
      </div>

      {showResult && (
        <div className="result-overlay" role="dialog" aria-modal="true" aria-labelledby="online-result-title">
          <div className={cls('result-card', viewerLost && skin.loseFx)}>
            <p className="result-kicker">실시간 랭크전 결과</p>
            <h2
              id="online-result-title"
              className={cls('result-title', state.draw ? 'draw' : state.winner === mySeat ? 'win' : 'lose')}
            >
              {state.draw ? '무승부' : state.winner === mySeat ? '승리' : '패배'}
            </h2>
            <p className="result-sub">
              {match.status === 'abandoned'
                ? '기권으로 대국이 종료되었습니다'
                : state.draw
                  ? `${MAX_MOVES}수 제한 도달`
                  : `${state.moveCount}수 만에 결판`}
            </p>

            {winBadges.length > 0 && (
              <div className="win-badges">
                {winBadges.map((b, i) => (
                  <span key={i} className="win-badge">
                    {b}
                  </span>
                ))}
              </div>
            )}

            {myRankDelta && (
              <div className="unlock-banner">
                <IconTrophy size={15} />
                <span>
                  {myRankDelta.promoted ? '★ 승급! ' : ''}
                  {TIERS[myRankDelta.tierIdx]?.name} ·{' '}
                  {formatRankTime(myRankDelta.tierIdx, myRankDelta.rp).main} (
                  {myRankDelta.delta >= 0 ? `+${myRankDelta.delta}분` : `${myRankDelta.delta}분`}
                  {myRankDelta.goldEarned > 0 ? ` · +${myRankDelta.goldEarned}G` : ''}
                  {myRankDelta.heartUsed ? ' · ♥ -1' : ''})
                </span>
              </div>
            )}

            <div className="result-actions">
              <button type="button" className="btn-primary full" onClick={onExit}>
                타이틀로 돌아가기
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmExit && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="online-exit-title"
          onClick={() => setConfirmExit(false)}
        >
          <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
            <h2 id="online-exit-title">대국을 기권할까요?</h2>
            <p>실시간 랭크전에서 나가면 기권 패배 처리되어 RP와 참가권(♥) 1개가 차감됩니다.</p>
            <div className="confirm-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmExit(false)}>
                계속 두기
              </button>
              <button type="button" className="btn-danger" onClick={() => void handleForfeitAndExit()}>
                기권하고 나가기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
