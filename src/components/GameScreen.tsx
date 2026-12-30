import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playCardSelect, playUnlock } from '../audio/sound';
import {
  MAX_MOVES,
  describeWinLine,
  isGameOver,
  type GameState,
  type PlayerId,
} from '../game/engine';
import { analyzeGuide } from '../game/guide';
import { useGame, type GameMode } from '../hooks/useGame';
import { DEFAULT_LOADOUT, resolveSkinView } from '../skins/registry';
import type { Loadout } from '../skins/types';
import { saveMatchRecord } from '../storage/history';
import type { UserPrefs } from '../storage/prefs';
import { TIERS, formatRankTime } from '../game/economy';
import { claimAiWinGoldOnline, recordBotRankedOnline } from '../lib/online';
import { applyRankedMatchOutcome, grantAiWinGold, type RankedMatchOutcome } from '../storage/profile';
import { recordLocalMatch, recordPracticeMatch } from '../storage/stats';
import { cls } from '../util';
import { Board } from './Board';
import {
  IconArrowLeft,
  IconHelp,
  IconHistory,
  IconRefresh,
  IconSliders,
  IconTrophy,
  IconVolumeOff,
  IconVolumeOn,
} from './Icons';
import { PlayerPanel } from './PlayerPanel';
import { ReplayView } from './ReplayView';

interface Props {
  mode: GameMode;
  prefs: UserPrefs;
  loadout: Loadout;
  onToggleMute: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  onStatsUpdated: () => void;
  onExit: () => void;
}

export function GameScreen({
  mode,
  prefs,
  loadout,
  onToggleMute,
  onOpenRules,
  onOpenSettings,
  onStatsUpdated,
  onExit,
}: Props) {
  const local = mode.kind === 'local';
  const isGuideMode = mode.kind === 'practice' && Boolean(mode.guide);
  const [showResult, setShowResult] = useState(false);
  const [replaying, setReplaying] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [earnedGold, setEarnedGold] = useState<{ amount: number; capped: boolean } | null>(null);
  const [rankedOutcome, setRankedOutcome] = useState<RankedMatchOutcome | null>(null);

  const handleGameEnd = useCallback(
    (finalState: GameState, history: GameState[]) => {
      saveMatchRecord(mode, history);
      if (mode.kind === 'ranked') {
        if (!finalState.draw) {
          const won = finalState.winner === 0;
          const lines = Math.max(1, finalState.winLines.length);
          const localRes = applyRankedMatchOutcome(mode.opponent.tierIdx, won, lines);
          setRankedOutcome(localRes);
          if (localRes.goldEarned > 0) {
            setEarnedGold({ amount: localRes.goldEarned, capped: false });
            window.setTimeout(() => playUnlock(), 900);
          }
          void recordBotRankedOnline(mode.opponent.tierIdx, won, lines).then((srv) => {
            if (srv) {
              setRankedOutcome({
                profile: srv.profile,
                rank: {
                  tierIdx: srv.result.tierIdx,
                  rp: srv.result.rp,
                  delta: srv.result.delta,
                  promoted: srv.result.promoted,
                  demoted: false,
                },
                goldEarned: srv.result.goldEarned,
                heartUsed: srv.result.heartUsed,
                wasUnranked: false,
              });
              onStatsUpdated();
            }
          });
        }
      } else if (mode.kind === 'practice') {
        if (!mode.guide) {
          const outcome = finalState.draw ? 'draw' : finalState.winner === 0 ? 'win' : 'lose';
          recordPracticeMatch(mode.difficulty, outcome, finalState.moveCount);
          if (outcome === 'win') {
            const { earned, capped } = grantAiWinGold(mode.difficulty);
            setEarnedGold({ amount: earned, capped });
            if (earned > 0) window.setTimeout(() => playUnlock(), 900);
            void claimAiWinGoldOnline(mode.difficulty).then((srv) => {
              if (srv) {
                setEarnedGold({ amount: srv.earned, capped: srv.capped });
                onStatsUpdated();
              }
            });
          }
        }
      } else {
        recordLocalMatch();
      }
      onStatsUpdated();
    },
    [mode, onStatsUpdated],
  );

  const skin = useMemo(
    () => resolveSkinView(loadout, [loadout, local ? loadout : DEFAULT_LOADOUT]),
    [loadout, local],
  );

  const g = useGame(mode, {
    turnMs: prefs.turnMs,
    placeSounds: [skin.placeSkin[0].playSound, skin.placeSkin[1].playSound],
    onGameEnd: handleGameEnd,
  });
  const { state } = g;
  const gameOver = isGameOver(state);
  const viewerLost = (mode.kind === 'practice' || mode.kind === 'ranked') && state.winner === 1;

  const guideHints = useMemo(() => {
    if (!isGuideMode || !g.canAct) return null;
    return analyzeGuide(state, g.selected);
  }, [isGuideMode, g.canAct, g.selected, state]);

  // 승리 시 슬로우모션 하이라이트(2.15초)를 충분히 감상한 뒤 결과 모달 노출
  useEffect(() => {
    if (!gameOver) {
      setShowResult(false);
      setReplaying(false);
      setEarnedGold(null);
      return;
    }
    const delay = state.winner !== null ? 2150 : 1100;
    const id = window.setTimeout(() => setShowResult(true), delay);
    return () => clearTimeout(id);
  }, [gameOver, state.winner]);

  // 데스크톱 키보드 단축키 (1/2/3 카드 선택, Esc 선택 해제)
  useEffect(() => {
    if (replaying) return;
    const onKey = (e: KeyboardEvent) => {
      if (confirmExit) {
        if (e.key === 'Escape') setConfirmExit(false);
        return;
      }
      if (!g.canAct) return;
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        g.selectCard(Number(e.key) - 1);
      } else if (e.key === 'Escape') {
        g.clearSelection();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmExit, g, replaying]);

  const lastMoveLog = useMemo(() => {
    if (!state.placements.length) {
      const starter = state.players[state.turn].name;
      return `${starter} 선공`;
    }
    const sys = state.placements.find((p) => p.by === 'system');
    if (sys) return `시간 뒤틀림 · ${sys.value} 출현`;
    const p = state.placements[0];
    if (p.by === 'system') return `시간 뒤틀림 · ${p.value}`;
    const actor = state.players[p.by].name;
    return p.prevValue === null
      ? `${actor} · ${p.value} 배치`
      : `${actor} · ${p.prevValue}+${p.added} → ${p.value}`;
  }, [state.placements, state.players, state.turn]);

  const winBadges = useMemo(() => {
    if (!state.winLines.length) return [];
    return state.winLines
      .map((line) => describeWinLine(state.board, line))
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .map((s) => {
        const label = s.kind === 'same' ? '트리플' : '연속';
        return `${label} ${s.values.join(' · ')}`;
      });
  }, [state.board, state.winLines]);

  if (replaying) {
    return (
      <ReplayView
        frames={g.history}
        mode={mode}
        loadout={loadout}
        initialCursor={g.history.length - 1}
        closeLabel="결과 보기"
        onClose={() => {
          playCardSelect();
          setReplaying(false);
          setShowResult(true);
        }}
        onRematch={() => {
          setReplaying(false);
          g.restart();
        }}
      />
    );
  }

  const statusFor = (active: boolean, human: boolean) => {
    if (!active) return undefined;
    if (!human) {
      return g.ai.phase === 'aiming'
        ? g.ai.climax
          ? '결정타!'
          : '조준 중'
        : g.ai.card !== null
          ? '카드 선택'
          : g.ai.phase === 'thinking'
            ? '수 읽는 중…'
            : undefined;
    }
    if (!g.canAct) return undefined;
    return g.selected === null ? '카드 선택' : '칸을 누르세요';
  };

  const panel = (id: PlayerId) => {
    const active = state.turn === id && !gameOver;
    const human = !g.isAI(id);
    return (
      <PlayerPanel
        seat={id}
        player={state.players[id]}
        active={active}
        controllable={active && human && g.canAct}
        selected={human ? g.selected : g.ai.card}
        onSelect={g.selectCard}
        timerRunning={active && human && !g.busy}
        turnStartedAt={g.turnStartedAt}
        turnDuration={prefs.turnMs}
        flipped={local && id === 1}
        winningCards={id === 0 ? guideHints?.winningCards : undefined}
        status={statusFor(active, human)}
        result={
          !gameOver
            ? null
            : state.draw
              ? 'draw'
              : state.winner === id
                ? 'win'
                : 'lose'
        }
      />
    );
  };

  const armedCardValue =
    g.canAct && g.selected !== null ? (state.players[state.turn].hand[g.selected] ?? null) : null;

  const resultTitle = state.draw
    ? '무승부'
    : state.winner === null
      ? ''
      : mode.kind === 'practice'
        ? state.winner === 0
          ? '승리'
          : '패배'
        : `${state.players[state.winner].name} 승리`;

  const resultSub = state.draw
    ? `${MAX_MOVES}수 제한에 도달했습니다`
    : `${state.moveCount}수 만에 결판`;

  const gameOverRef = useRef(gameOver);
  gameOverRef.current = gameOver;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;
  const guardPushedRef = useRef(false);

  // 모바일/브라우저 뒤로가기 버튼 가로채기: 대국 중이면 확인창, 종료 후면 타이틀로 이동
  useEffect(() => {
    window.history.pushState({ gameTimeInGame: true }, '');
    guardPushedRef.current = true;

    const onPopState = () => {
      if (gameOverRef.current) {
        guardPushedRef.current = false;
        onExitRef.current();
        return;
      }
      // 히스토리 가드 복구 후 확인 모달 표시
      window.history.pushState({ gameTimeInGame: true }, '');
      setConfirmExit(true);
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const exitToTitle = () => {
    if (guardPushedRef.current && window.history.state?.gameTimeInGame) {
      guardPushedRef.current = false;
      window.history.replaceState(null, '');
    }
    onExit();
  };

  const requestExit = () => {
    playCardSelect();
    if (!gameOver) {
      setConfirmExit(true);
    } else {
      exitToTitle();
    }
  };

  const inWinClimax = state.winner !== null;
  const waitingForResult = inWinClimax && !showResult;
  const aiClimaxAiming = g.ai.phase === 'aiming' && g.ai.climax;

  return (
    <div
      className={cls('game', mode.kind, (inWinClimax || aiClimaxAiming) && 'in-climax')}
      onClick={waitingForResult ? () => setShowResult(true) : undefined}
    >
      {/* 상단/사이드 내비게이션 */}
      <nav className="game-nav" aria-label="게임 메뉴">
        <button type="button" id="btn-game-exit" className="nav-back" onClick={requestExit}>
          <IconArrowLeft size={16} />
          <span>메뉴</span>
        </button>

        <div className="nav-center">
          {state.crazy && <span className="guide-nav-pill crazy">CRAZY</span>}
          {state.erase && <span className="guide-nav-pill erase">제거</span>}
          {isGuideMode && <span className="guide-nav-pill">가이드</span>}
          <span className="move-pill">{state.moveCount}수</span>
          <span className="log-pill">{lastMoveLog}</span>
        </div>

        <div className="nav-tools">
          <button
            type="button"
            className="icon-btn sm"
            onClick={() => {
              playCardSelect();
              onOpenRules();
            }}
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
            onClick={() => {
              playCardSelect();
              onOpenSettings();
            }}
            aria-label="설정"
            title="설정"
          >
            <IconSliders size={16} />
          </button>
        </div>
      </nav>

      {/* 보드 영역 */}
      <div className="arena-board">
        <div className="board-stage">
          {(aiClimaxAiming || waitingForResult) && (
            <div className="highlight-pill" role="status">
              {aiClimaxAiming
                ? 'HIGHLIGHT · 결정타 조준'
                : winBadges[0]
                  ? `HIGHLIGHT · ${winBadges[0]}`
                  : 'HIGHLIGHT · 결판'}
            </div>
          )}
          <Board
            state={state}
            interactive={g.canAct}
            armed={g.canAct && g.selected !== null}
            armedCardValue={armedCardValue}
            showPreview={prefs.showPreview || isGuideMode}
            onTile={g.placeAt}
            glance={g.ai.glance}
            aiming={g.ai.phase === 'aiming'}
            climaxAim={g.ai.climax}
            climax={inWinClimax}
            placeSkin={skin.placeSkin}
            guideWinTiles={guideHints?.winTiles}
            guideDangerTiles={
              guideHints
                ? g.selected !== null
                  ? guideHints.unsafeTiles
                  : guideHints.threatTiles
                : undefined
            }
            winFx={state.winner === null ? '' : skin.winFx(state.winner)}
            corners={local}
          />
        </div>
      </div>

      <div className="arena-p1">{panel(1)}</div>
      <div className="arena-p0">{panel(0)}</div>

      {/* 하이라이트 재생 중 스킵 힌트 */}
      {waitingForResult && (
        <div className="climax-skip-hint" aria-live="polite">
          화면을 탭해 결과 바로 보기
        </div>
      )}

      {/* 비차단 상단 알림 토스트 */}
      {g.toast && (
        <div key={g.toast.id} className={cls('toast-banner', g.toast.kind)} role="status" aria-live="polite">
          {g.toast.text}
        </div>
      )}

      {/* 승패 결과 모달 */}
      {showResult && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="result-title">
          <div className={cls('result-card', viewerLost && skin.loseFx)}>
            <p className="modal-kicker">
              {state.draw ? 'TIME LIMIT' : state.winLines.length >= 2 ? 'DOUBLE LINE' : 'MATCH COMPLETE'}
            </p>
            <h2 id="result-title" className="result-title">
              {resultTitle}
            </h2>
            <p className="result-sub">{resultSub}</p>

            {winBadges.length > 0 && (
              <div className="win-badges">
                {winBadges.map((b, i) => (
                  <span key={i} className="win-badge">
                    {b}
                  </span>
                ))}
              </div>
            )}

            {rankedOutcome && (
              <div className="unlock-banner">
                <IconTrophy size={15} />
                <span>
                  {rankedOutcome.rank.promoted ? '★ 승급! ' : ''}
                  {TIERS[rankedOutcome.rank.tierIdx]?.name} ·{' '}
                  {formatRankTime(rankedOutcome.rank.tierIdx, rankedOutcome.rank.rp).main} (
                  {rankedOutcome.rank.delta >= 0
                    ? `+${rankedOutcome.rank.delta}분`
                    : `${rankedOutcome.rank.delta}분`}
                  {state.winLines.length >= 2 && rankedOutcome.rank.delta > 0
                    ? ` · ${state.winLines.length}줄 보너스`
                    : ''}
                  {rankedOutcome.heartUsed ? ' · ♥ -1' : ''})
                </span>
              </div>
            )}

            {earnedGold && (
              <div className="unlock-banner">
                <IconTrophy size={15} />
                <span>
                  {earnedGold.amount > 0
                    ? `보상 획득: +${earnedGold.amount}G`
                    : '오늘의 AI 골드 상한(15G)에 도달했습니다'}
                </span>
              </div>
            )}

            <div className="result-actions">
              <button
                type="button"
                id="btn-result-restart"
                className="btn-primary full"
                onClick={() => {
                  playCardSelect();
                  g.restart();
                }}
              >
                <IconRefresh size={16} /> 다시 하기
              </button>
              <div className="result-sub-actions">
                <button
                  type="button"
                  id="btn-result-replay"
                  className="btn-secondary"
                  onClick={() => {
                    playCardSelect();
                    setReplaying(true);
                  }}
                >
                  <IconHistory size={15} /> 복기하기
                </button>
                <button type="button" className="btn-secondary" onClick={exitToTitle}>
                  타이틀로
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 중도 나가기 확인 모달 */}
      {confirmExit && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-title"
          onClick={() => setConfirmExit(false)}
        >
          <div className="confirm-card" onClick={(e) => e.stopPropagation()}>
            <h2 id="exit-title">타이틀로 돌아갈까요?</h2>
            <p>
              {state.moveCount > 0
                ? `현재 진행 중인 ${state.moveCount}수 기록이 사라집니다.`
                : '진행 중인 대국을 종료하고 타이틀 화면으로 이동합니다.'}
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmExit(false)}>
                계속 두기
              </button>
              <button type="button" className="btn-danger" onClick={exitToTitle}>
                타이틀로 나가기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
