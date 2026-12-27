import { useCallback, useEffect, useMemo, useState } from 'react';
import { playCardSelect, playUnlock } from '../audio/sound';
import {
  MAX_MOVES,
  describeWinLine,
  isGameOver,
  type GameState,
  type PlayerId,
} from '../game/engine';
import { useGame, type GameMode } from '../hooks/useGame';
import { DEFAULT_LOADOUT, allSkins, resolveSkinView } from '../skins/registry';
import type { Loadout } from '../skins/types';
import type { UserPrefs } from '../storage/prefs';
import { recordLocalMatch, recordPracticeMatch } from '../storage/stats';
import { cls } from '../util';
import { Board } from './Board';
import {
  IconArrowLeft,
  IconEye,
  IconHelp,
  IconRefresh,
  IconSliders,
  IconTrophy,
  IconVolumeOff,
  IconVolumeOn,
} from './Icons';
import { PlayerPanel } from './PlayerPanel';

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
  const [showResult, setShowResult] = useState(false);
  const [inspectingBoard, setInspectingBoard] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [unlockedNames, setUnlockedNames] = useState<string[]>([]);

  const handleGameEnd = useCallback(
    (finalState: GameState) => {
      if (mode.kind === 'practice') {
        const outcome = finalState.draw ? 'draw' : finalState.winner === 0 ? 'win' : 'lose';
        const { newlyUnlocked } = recordPracticeMatch(mode.difficulty, outcome, finalState.moveCount);
        if (newlyUnlocked.length > 0) {
          const skinMap = new Map(allSkins().map((s) => [s.id, s.name]));
          setUnlockedNames(newlyUnlocked.map((id) => skinMap.get(id) ?? id));
          window.setTimeout(() => playUnlock(), 550);
        }
      } else {
        recordLocalMatch();
      }
      onStatsUpdated();
    },
    [mode, onStatsUpdated],
  );

  const g = useGame(mode, { turnMs: prefs.turnMs, onGameEnd: handleGameEnd });
  const { state } = g;
  const gameOver = isGameOver(state);

  const skin = useMemo(
    () => resolveSkinView(loadout, [loadout, local ? loadout : DEFAULT_LOADOUT]),
    [loadout, local],
  );
  const viewerLost = mode.kind === 'practice' && state.winner === 1;

  // 결과 모달 표시 지연 (승리 라인 연출을 충분히 감상한 뒤 표시)
  useEffect(() => {
    if (!gameOver) {
      setShowResult(false);
      setInspectingBoard(false);
      setUnlockedNames([]);
      return;
    }
    const id = window.setTimeout(() => setShowResult(true), 1250);
    return () => clearTimeout(id);
  }, [gameOver]);

  // 데스크톱 키보드 단축키 (1/2/3 카드 선택, Esc 선택 해제)
  useEffect(() => {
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
  }, [confirmExit, g]);

  const statusFor = (active: boolean, human: boolean) => {
    if (!active) return undefined;
    if (!human) {
      return g.ai.phase === 'aiming'
        ? '조준 중'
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

  // 직전 수 요약 텍스트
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

  // 승리 패턴 요약 배지들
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

  const requestExit = () => {
    playCardSelect();
    if (state.moveCount > 0 && !gameOver) {
      setConfirmExit(true);
    } else {
      onExit();
    }
  };

  return (
    <div className={cls('game', mode.kind)}>
      {/* 상단/사이드 내비게이션 */}
      <nav className="game-nav" aria-label="게임 메뉴">
        <button type="button" id="btn-game-exit" className="nav-back" onClick={requestExit}>
          <IconArrowLeft size={16} />
          <span>메뉴</span>
        </button>

        <div className="nav-center">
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

      {/* 보드 영역 (데스크톱·가로에서는 왼쪽, 모바일 세로에서는 중앙) */}
      <div className="arena-board">
        <Board
          state={state}
          interactive={g.canAct}
          armed={g.canAct && g.selected !== null}
          armedCardValue={armedCardValue}
          showPreview={prefs.showPreview}
          onTile={g.placeAt}
          glance={g.ai.glance}
          aiming={g.ai.phase === 'aiming'}
          placeFx={skin.placeFx}
          winFx={state.winner === null ? '' : skin.winFx(state.winner)}
          corners={local}
        />
      </div>

      {/* 플레이어 1(상단 / AI 또는 맞은편) */}
      <div className="arena-p1">{panel(1)}</div>

      {/* 플레이어 0(하단 / 나) */}
      <div className="arena-p0">{panel(0)}</div>

      {/* 비차단 상단 알림 토스트 (보드 중앙을 가리지 않음) */}
      {g.toast && (
        <div key={g.toast.id} className={cls('toast-banner', g.toast.kind)} role="status" aria-live="polite">
          {g.toast.text}
        </div>
      )}

      {/* 보드 보기 모드 플로팅 바 */}
      {gameOver && inspectingBoard && (
        <div className="inspect-bar">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              playCardSelect();
              setInspectingBoard(false);
              setShowResult(true);
            }}
          >
            결과 보기
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              playCardSelect();
              g.restart();
            }}
          >
            <IconRefresh size={15} /> 다시 하기
          </button>
          <button type="button" className="btn-secondary" onClick={onExit}>
            메뉴로
          </button>
        </div>
      )}

      {/* 승패 결과 모달 */}
      {showResult && !inspectingBoard && (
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

            {unlockedNames.length > 0 && (
              <div className="unlock-banner">
                <IconTrophy size={15} />
                <span>새 스킨 해금: {unlockedNames.join(', ')}</span>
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
                  className="btn-secondary"
                  onClick={() => {
                    playCardSelect();
                    setInspectingBoard(true);
                  }}
                >
                  <IconEye size={15} /> 보드 보기
                </button>
                <button type="button" className="btn-secondary" onClick={onExit}>
                  메뉴로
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
            <h2 id="exit-title">대국을 종료할까요?</h2>
            <p>현재 진행 중인 {state.moveCount}수 기록이 사라집니다.</p>
            <div className="confirm-actions">
              <button type="button" className="btn-secondary" onClick={() => setConfirmExit(false)}>
                계속 두기
              </button>
              <button type="button" className="btn-danger" onClick={onExit}>
                메뉴로 나가기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
