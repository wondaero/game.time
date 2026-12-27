import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  playCardSelect,
  playClimaxAim,
  playClimaxImpact,
  playDraw,
  playLose,
  playPlace,
  playWarp,
  playWin,
} from '../audio/sound';
import { describeWinLine, type GameState, type PlayerId } from '../game/engine';
import type { GameMode } from '../hooks/useGame';
import { DEFAULT_LOADOUT, resolveSkinView } from '../skins/registry';
import type { Loadout } from '../skins/types';
import { cls } from '../util';
import { Board } from './Board';
import {
  IconArrowLeft,
  IconChevronLeft,
  IconChevronRight,
  IconPause,
  IconPlay,
  IconRefresh,
  IconSkipBack,
  IconSkipForward,
} from './Icons';
import { PlayerPanel } from './PlayerPanel';

type PlaybackSpeed = 0.5 | 1 | 2;
const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2];
const SPEED_MS: Record<PlaybackSpeed, number> = {
  0.5: 1450,
  1: 820,
  2: 420,
};
const HIGHLIGHT_BUILDUP_MS = 960;

interface Props {
  frames: GameState[];
  mode: GameMode;
  loadout: Loadout;
  initialCursor?: number;
  closeLabel?: string;
  onClose: () => void;
  onRematch?: () => void;
}

export function ReplayView({
  frames,
  mode,
  loadout,
  initialCursor,
  closeLabel = '닫기',
  onClose,
  onRematch,
}: Props) {
  const lastIdx = Math.max(0, frames.length - 1);
  const [cursor, setCursor] = useState(() =>
    initialCursor !== undefined ? Math.min(lastIdx, Math.max(0, initialCursor)) : 0,
  );
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  /** 마지막 승리 수 직전 0.4x 하이라이트 슬로우 조준 단계 */
  const [buildupTarget, setBuildupTarget] = useState<number | null>(null);
  const [buildupCard, setBuildupCard] = useState<{ seat: PlayerId; cardIdx: number | null } | null>(null);

  const local = mode.kind === 'local';
  const state = frames[cursor] ?? frames[0];
  const finalFrame = frames[lastIdx];
  const hasWinnerFinal = finalFrame.winner !== null;
  const isFinalWinFrame = cursor === lastIdx && state.winner !== null;

  const skin = useMemo(
    () => resolveSkinView(loadout, [loadout, local ? loadout : DEFAULT_LOADOUT]),
    [loadout, local],
  );

  const playSoundForFrame = useCallback(
    (frame: GameState) => {
      if (!frame.placements.length) return;
      const first = frame.placements[0];
      const sys = frame.placements.find((p) => p.by === 'system');
      if (frame.winner !== null) {
        playClimaxImpact(first.value);
        window.setTimeout(() => {
          if (mode.kind === 'practice' && frame.winner === 1) playLose();
          else playWin();
        }, 480);
      } else if (frame.draw) {
        playDraw();
      } else {
        const customSfx = first.by === 'system' ? undefined : skin.placeSkin[first.by].playSound;
        if (customSfx) customSfx(first.value, first.by === 1);
        else playPlace(first.value, first.by === 1);
        if (sys) window.setTimeout(() => playWarp(), 260);
      }
    },
    [mode.kind, skin.placeSkin],
  );

  const stepTo = useCallback(
    (next: number, withSound = true) => {
      const clamped = Math.min(lastIdx, Math.max(0, next));
      setBuildupTarget(null);
      setBuildupCard(null);
      setCursor(clamped);
      if (withSound && clamped > 0) {
        playSoundForFrame(frames[clamped]);
      }
    },
    [frames, lastIdx, playSoundForFrame],
  );

  const togglePlay = useCallback(() => {
    playCardSelect();
    setBuildupTarget(null);
    setBuildupCard(null);
    setPlaying((was) => {
      if (!was && cursor >= lastIdx) {
        setCursor(0);
      }
      return !was;
    });
  }, [cursor, lastIdx]);

  // 자동 재생 스케줄러 — 마지막 승리 수 진입 시 자동으로 0.4x 하이라이트 슬로우모션 전환
  const timerRef = useRef<number[]>([]);
  useEffect(() => {
    timerRef.current.forEach(clearTimeout);
    timerRef.current = [];
    if (!playing) {
      setBuildupTarget(null);
      setBuildupCard(null);
      return;
    }
    if (cursor >= lastIdx) {
      setPlaying(false);
      return;
    }

    const nextIdx = cursor + 1;
    const nextFrame = frames[nextIdx];
    const isNextFinalWin = nextIdx === lastIdx && nextFrame.winner !== null;

    if (isNextFinalWin) {
      // 마지막 수 하이라이트: 조준 슬로우 빌드업 → 느린 임팩트 착수
      const winPlacement = nextFrame.placements[0];
      const prevTurn = frames[cursor].turn;
      const t1 = window.setTimeout(() => {
        if (winPlacement) {
          playClimaxAim();
          setBuildupTarget(winPlacement.tileIdx);
          // 이전 프레임 손패에서 사용된 카드 슬롯 추정 (handIds 변경 위치)
          const prevIds = frames[cursor].players[prevTurn].handIds;
          const nextIds = nextFrame.players[prevTurn].handIds;
          const usedIdx = prevIds.findIndex((id, i) => id !== nextIds[i]);
          setBuildupCard({ seat: prevTurn, cardIdx: usedIdx >= 0 ? usedIdx : null });
        }
      }, 280);

      const t2 = window.setTimeout(() => {
        setBuildupTarget(null);
        setBuildupCard(null);
        setCursor(nextIdx);
        playSoundForFrame(nextFrame);
        setPlaying(false);
      }, 280 + HIGHLIGHT_BUILDUP_MS);

      timerRef.current = [t1, t2];
    } else {
      const t = window.setTimeout(() => {
        setCursor(nextIdx);
        playSoundForFrame(nextFrame);
      }, SPEED_MS[speed]);
      timerRef.current = [t];
    }

    return () => {
      timerRef.current.forEach(clearTimeout);
      timerRef.current = [];
    };
  }, [playing, cursor, lastIdx, frames, speed, playSoundForFrame]);

  // 키보드 단축키
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        setPlaying(false);
        stepTo(cursor - 1, false);
      } else if (e.key === 'ArrowRight') {
        setPlaying(false);
        stepTo(cursor + 1, true);
      } else if (e.key === 'Home') {
        setPlaying(false);
        stepTo(0, false);
      } else if (e.key === 'End') {
        setPlaying(false);
        stepTo(lastIdx, true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cursor, lastIdx, onClose, stepTo, togglePlay]);

  const moveLog = useMemo(() => {
    if (cursor === 0 || !state.placements.length) {
      return `시작 · ${state.players[state.turn].name} 선공`;
    }
    const main = state.placements[0];
    const sys = state.placements.find((p) => p.by === 'system');
    const actor = main.by === 'system' ? '시스템' : state.players[main.by].name;
    const base =
      main.prevValue === null
        ? `${actor} · ${main.value} 배치`
        : `${actor} · ${main.prevValue}+${main.added} → ${main.value}`;
    return sys ? `${base} (+뒤틀림 ${sys.value})` : base;
  }, [cursor, state]);

  const winLabel = useMemo(() => {
    if (!state.winLines.length) return null;
    const first = describeWinLine(state.board, state.winLines[0]);
    if (!first) return null;
    const tag = first.kind === 'same' ? '트리플' : '연속';
    return `${tag} ${first.values.join(' · ')}`;
  }, [state.board, state.winLines]);

  const cycleSpeed = () => {
    playCardSelect();
    setSpeed((s) => SPEEDS[(SPEEDS.indexOf(s) + 1) % SPEEDS.length]);
  };

  const panel = (id: PlayerId) => {
    const over = state.winner !== null || state.draw;
    const active = state.turn === id && !over;
    const selectedCard = buildupCard && buildupCard.seat === id ? buildupCard.cardIdx : null;
    return (
      <PlayerPanel
        seat={id}
        player={state.players[id]}
        active={active || selectedCard !== null}
        controllable={false}
        selected={selectedCard}
        onSelect={() => {}}
        timerRunning={false}
        turnStartedAt={0}
        turnDuration={0}
        flipped={false}
        cardSkin={skin.cardSkin[id]}
        status={
          buildupTarget !== null && buildupCard?.seat === id
            ? '결정타!'
            : active
              ? '차례'
              : undefined
        }
        result={!over ? null : state.draw ? 'draw' : state.winner === id ? 'win' : 'lose'}
      />
    );
  };

  const highlightActive = buildupTarget !== null || isFinalWinFrame;

  return (
    <div className={cls('game replay-mode', mode.kind, highlightActive && 'in-climax')}>
      <nav className="game-nav" aria-label="복기 메뉴">
        <button type="button" id="btn-replay-close" className="nav-back" onClick={onClose}>
          <IconArrowLeft size={16} />
          <span>{closeLabel}</span>
        </button>

        <div className="nav-center">
          <span className="move-pill">
            {cursor}/{lastIdx}수
          </span>
          <span className="log-pill">{moveLog}</span>
        </div>

        <div className="nav-tools">
          {onRematch && (
            <button
              type="button"
              className="nav-back"
              onClick={() => {
                playCardSelect();
                onRematch();
              }}
            >
              <IconRefresh size={14} />
              <span>다시 하기</span>
            </button>
          )}
        </div>
      </nav>

      <div className="arena-board">
        <div className="board-stage">
          {highlightActive && (
            <div className="highlight-pill" role="status">
              {buildupTarget !== null
                ? 'HIGHLIGHT · 결정타 0.4×'
                : winLabel
                  ? `HIGHLIGHT · ${winLabel}`
                  : 'HIGHLIGHT · 승리'}
            </div>
          )}
          <Board
            state={state}
            interactive={false}
            armed={false}
            onTile={() => {}}
            glance={buildupTarget}
            aiming={buildupTarget !== null}
            climaxAim={buildupTarget !== null}
            climax={isFinalWinFrame}
            placeSkin={skin.placeSkin}
            winFx={state.winner === null ? '' : skin.winFx(state.winner)}
            corners={false}
          />
        </div>
      </div>

      <div className="arena-p1">{panel(1)}</div>
      <div className="arena-p0">{panel(0)}</div>

      {/* 하단 리플레이 컨트롤바 */}
      <div className="replay-dock" role="region" aria-label="복기 재생 제어">
        <div className="replay-scrubber-row">
          <input
            type="range"
            id="replay-scrubber"
            className="replay-range"
            min={0}
            max={lastIdx}
            value={cursor}
            aria-label="수 위치 이동"
            onChange={(e) => {
              setPlaying(false);
              stepTo(Number(e.target.value), false);
            }}
          />
          {hasWinnerFinal && <span className="scrubber-star" title="결정타 하이라이트" aria-hidden>★</span>}
        </div>

        <div className="replay-controls">
          <button
            type="button"
            className="icon-btn sm"
            disabled={cursor === 0}
            onClick={() => {
              setPlaying(false);
              stepTo(0, false);
            }}
            aria-label="처음 수로"
            title="처음 (Home)"
          >
            <IconSkipBack size={15} />
          </button>
          <button
            type="button"
            className="icon-btn sm"
            disabled={cursor === 0}
            onClick={() => {
              setPlaying(false);
              stepTo(cursor - 1, false);
            }}
            aria-label="이전 수"
            title="이전 (←)"
          >
            <IconChevronLeft size={16} />
          </button>

          <button
            type="button"
            id="btn-replay-toggle"
            className="replay-play-btn"
            onClick={togglePlay}
            aria-label={playing ? '일시정지' : '자동 재생'}
            title="재생/일시정지 (Space)"
          >
            {playing ? <IconPause size={17} /> : <IconPlay size={17} />}
            <span>{playing ? '일시정지' : cursor >= lastIdx ? '처음부터 재생' : '재생'}</span>
          </button>

          <button
            type="button"
            className="icon-btn sm"
            disabled={cursor >= lastIdx}
            onClick={() => {
              setPlaying(false);
              stepTo(cursor + 1, true);
            }}
            aria-label="다음 수"
            title="다음 (→)"
          >
            <IconChevronRight size={16} />
          </button>
          <button
            type="button"
            className="icon-btn sm"
            disabled={cursor >= lastIdx}
            onClick={() => {
              setPlaying(false);
              stepTo(lastIdx, true);
            }}
            aria-label="마지막 수로"
            title="마지막 (End)"
          >
            <IconSkipForward size={15} />
          </button>

          <button
            type="button"
            id="btn-replay-speed"
            className="speed-pill"
            onClick={cycleSpeed}
            title="재생 속도 변경 (마지막 결정타는 자동으로 슬로우 재생)"
          >
            {speed}×
          </button>
        </div>
      </div>
    </div>
  );
}
