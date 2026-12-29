import { useCallback, useEffect, useRef, useState } from 'react';
import {
  HAND_SIZE, TILE_COUNT,
  applyMove, createGame, isGameOver, randInt,
  type GameState, type Move, type PlayerId,
} from '../game/engine';
import { decide, difficultyLabel, thinkTime, type Decision, type Difficulty } from '../game/ai';
import AIWorker from '../game/ai.worker?worker';
import {
  playCardDeselect,
  playCardSelect,
  playClimaxAim,
  playClimaxImpact,
  playDraw,
  playLose,
  playPlace,
  playTimeout,
  playWarp,
  playWin,
} from '../audio/sound';

import type { RankBot } from '../game/rankBots';

export type GameMode =
  | { kind: 'practice'; difficulty: Difficulty; guide?: boolean; crazy?: boolean; erase?: boolean }
  | { kind: 'ranked'; opponent: RankBot; crazy?: boolean; erase?: boolean }
  | { kind: 'local'; crazy?: boolean; erase?: boolean };

export interface AIView {
  phase: 'idle' | 'thinking' | 'aiming';
  /** 지금 AI 가 보고 있는 칸 */
  glance: number | null;
  /** AI 가 집어든 카드 */
  card: number | null;
  /** 승리 결정타(하이라이트 슬로우 조준) 여부 */
  climax: boolean;
}

export interface ToastMessage {
  id: number;
  kind: 'warp' | 'timeout' | 'info' | 'unlock';
  text: string;
}

const IDLE_AI: AIView = { phase: 'idle', glance: null, card: null, climax: false };

function glanceTile(board: GameState['board']): number {
  const filled = board.flatMap((v, i) => (v === null ? [] : [i]));
  if (!filled.length || rng() < 0.25) return randInt(rng, 0, TILE_COUNT - 1);
  const base = filled[randInt(rng, 0, filled.length - 1)];
  const r = Math.floor(base / 5) + randInt(rng, -1, 1);
  const c = (base % 5) + randInt(rng, -1, 1);
  return r >= 0 && r < 5 && c >= 0 && c < 5 ? r * 5 + c : base;
}

const rng = Math.random;
const AFTER_MOVE_MS = 520;
const AFTER_WIN_CLIMAX_MS = 1350;
const WARP_DELAY_MS = 420;
const AFTER_WARP_MS = 1280;
const AI_PICK_MS = 380;
const AI_AIM_MS = 440;
const AI_AIM_CLIMAX_MS = 980;

const namesFor = (mode: GameMode): [string, string] =>
  mode.kind === 'practice'
    ? ['나', `AI · ${difficultyLabel(mode.difficulty)}`]
    : mode.kind === 'ranked'
      ? ['나', `[BOT] ${mode.opponent.name}`]
      : ['플레이어 1', '플레이어 2'];

const aiDifficultyFor = (mode: GameMode): Difficulty | null =>
  mode.kind === 'practice' ? mode.difficulty : mode.kind === 'ranked' ? mode.opponent.difficulty : null;

export interface UseGameOptions {
  turnMs: number;
  placeSounds?: [
    ((value: number, isSecondPlayer: boolean) => void) | undefined,
    ((value: number, isSecondPlayer: boolean) => void) | undefined,
  ];
  onGameEnd?: (finalState: GameState, history: GameState[]) => void;
}

/** 플레이어 0 = 아래(사람), 플레이어 1 = 위(AI 또는 맞은편 사람) */
export function useGame(mode: GameMode, options: UseGameOptions) {
  const { turnMs, placeSounds, onGameEnd } = options;
  const [initial] = useState<GameState>(() =>
    createGame(namesFor(mode), rng, undefined, Boolean(mode.crazy), Boolean(mode.erase)),
  );
  const [state, setState] = useState<GameState>(initial);
  const [history, setHistory] = useState<GameState[]>([initial]);
  const stateRef = useRef(state);
  const historyRef = useRef<GameState[]>([initial]);
  const [busy, setBusy] = useState(false);
  const [turnStartedAt, setTurnStartedAt] = useState(() => performance.now());
  const [selected, setSelected] = useState<number | null>(null);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastSeq = useRef(0);
  const timers = useRef<Set<number>>(new Set());
  const onGameEndRef = useRef(onGameEnd);
  onGameEndRef.current = onGameEnd;
  const placeSoundsRef = useRef(placeSounds);
  placeSoundsRef.current = placeSounds;
  const endedSeqRef = useRef<number | null>(null);

  const isAI = useCallback(
    (p: PlayerId) => (mode.kind === 'practice' || mode.kind === 'ranked') && p === 1,
    [mode.kind],
  );

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, Math.max(0, ms));
    timers.current.add(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
  }, []);

  useEffect(() => clearAllTimers, [clearAllTimers]);

  const showToast = useCallback(
    (kind: ToastMessage['kind'], text: string, durationMs = 2000) => {
      const id = ++toastSeq.current;
      setToast({ id, kind, text });
      later(() => {
        setToast((cur) => (cur?.id === id ? null : cur));
      }, durationMs);
    },
    [later],
  );

  const play = useCallback(
    (move: Move, cause: 'user' | 'ai' | 'timeout' = 'user') => {
      const cur = stateRef.current;
      if (isGameOver(cur)) return;
      const next = applyMove(cur, move, rng);
      if (next === cur) return;

      stateRef.current = next;
      const nextHistory = [...historyRef.current, next];
      historyRef.current = nextHistory;
      setHistory(nextHistory);
      setSelected(null);
      setBusy(true);

      const playerPlacement = next.placements[0];
      const systemPlacement = next.placements.find((p) => p.by === 'system');
      const isWinClimax = next.winner !== null;

      if (cause === 'timeout') {
        playTimeout();
        showToast('timeout', '시간 초과 · 카드를 자동으로 배치했습니다', 1800);
      } else if (isWinClimax && playerPlacement) {
        // 마지막 결정타: 느린 황동 종 임팩트 공명
        playClimaxImpact(playerPlacement.value);
      } else if (playerPlacement && playerPlacement.by !== 'system') {
        const customSfx = placeSoundsRef.current?.[playerPlacement.by];
        if (customSfx) customSfx(playerPlacement.value, playerPlacement.by === 1);
        else playPlace(playerPlacement.value, playerPlacement.by === 1);
      }

      if (systemPlacement) {
        // 1단계: 플레이어 수만 먼저 화면에 반영
        const intermediateBoard = next.board.slice();
        intermediateBoard[systemPlacement.tileIdx] = null;
        setState({
          ...next,
          board: intermediateBoard,
          placements: playerPlacement ? [playerPlacement] : [],
        });

        // 2단계: 420ms 후 시간 뒤틀림 타일 출현
        later(() => {
          setState(next);
          playWarp();
          showToast('warp', '시간이 뒤틀려 새 숫자가 나타났습니다', 1900);
        }, WARP_DELAY_MS);

        later(() => {
          setBusy(false);
          setTurnStartedAt(performance.now());
        }, AFTER_WARP_MS);
      } else {
        setState(next);
        if (isGameOver(next)) {
          if (endedSeqRef.current !== next.seq) {
            endedSeqRef.current = next.seq;
            if (next.draw) {
              playDraw();
            } else if (mode.kind === 'practice' && next.winner === 1) {
              later(() => playLose(), 540);
            } else {
              later(() => playWin(), 520);
            }
            onGameEndRef.current?.(next, nextHistory);
          }
          later(() => setBusy(false), isWinClimax ? AFTER_WIN_CLIMAX_MS : AFTER_MOVE_MS);
        } else {
          later(() => {
            setBusy(false);
            setTurnStartedAt(performance.now());
          }, AFTER_MOVE_MS);
        }
      }
    },
    [later, mode.kind, showToast],
  );

  const gameOver = isGameOver(state);
  const canAct = !busy && !gameOver && !isAI(state.turn);

  const selectCard = useCallback(
    (idx: number) => {
      if (!canAct) return;
      setSelected((s) => {
        if (s === idx) {
          playCardDeselect();
          return null;
        }
        playCardSelect();
        return idx;
      });
    },
    [canAct],
  );

  const clearSelection = useCallback(() => {
    setSelected((s) => {
      if (s !== null) playCardDeselect();
      return null;
    });
  }, []);

  const placeAt = useCallback(
    (tileIdx: number) => {
      if (!canAct || selectedRef.current === null) return;
      play({ cardIdx: selectedRef.current, tileIdx }, 'user');
    },
    [canAct, play],
  );

  // AI 차례 — 계산은 Web Worker 에서 (초고수 계산 중에도 화면이 멈추지 않도록)
  const worker = useRef<Worker | null>(null);
  const workerBroken = useRef(false);
  const hasAI = mode.kind === 'practice' || mode.kind === 'ranked';
  const aiDiff = aiDifficultyFor(mode);
  useEffect(() => {
    if (!hasAI) return;
    workerBroken.current = false;
    try {
      const w = new AIWorker();
      worker.current = w;
      return () => {
        w.terminate();
        worker.current = null;
      };
    } catch {
      worker.current = null;
      workerBroken.current = true;
      return undefined;
    }
  }, [hasAI]);

  /**
   * AI 연출: 판을 훑어봄(glance) → 카드를 집음 → 칸을 조준 → 놓음.
   * 결정타(reason === 'win')일 때는 조준 단계를 슬로우모션(980ms)으로 감속해 긴장감을 높인다.
   */
  const [ai, setAi] = useState<AIView>(IDLE_AI);

  useEffect(() => {
    if (busy || gameOver || !aiDiff || state.turn !== 1) return;
    const w = workerBroken.current ? null : worker.current;
    const requested = stateRef.current;
    const startedAt = performance.now();
    const ids: number[] = [];
    let cancelled = false;
    let resolved = false;
    const at = (ms: number, fn: () => void) =>
      ids.push(window.setTimeout(() => !cancelled && fn(), Math.max(0, ms)));

    const glance = () => {
      if (cancelled) return;
      setAi((a) => (a.card !== null ? a : { ...a, phase: 'thinking', glance: glanceTile(requested.board) }));
      at(340 + rng() * 320, glance);
    };
    setAi({ ...IDLE_AI, phase: 'thinking' });
    at(220, glance);

    const perform = ({ move, reason }: Decision) => {
      if (cancelled || resolved || stateRef.current !== requested) return;
      resolved = true;
      const isWinShot = reason === 'win';
      const aimMs = isWinShot ? AI_AIM_CLIMAX_MS : AI_AIM_MS;
      const elapsed = performance.now() - startedAt;
      const thinkLeft = Math.max(120, thinkTime(reason, rng) - elapsed - AI_PICK_MS - aimMs);

      at(thinkLeft, () => {
        playCardSelect();
        setAi((a) => ({ ...a, card: move.cardIdx, climax: isWinShot }));
      });
      at(thinkLeft + AI_PICK_MS, () => {
        if (isWinShot) playClimaxAim();
        setAi((a) => ({ ...a, phase: 'aiming', glance: move.tileIdx, climax: isWinShot }));
      });
      at(thinkLeft + AI_PICK_MS + aimMs, () => {
        setAi(IDLE_AI);
        play(move, 'ai');
      });
    };

    const runFallback = () => {
      if (cancelled || resolved || stateRef.current !== requested) return;
      perform(decide(requested, aiDiff, rng));
    };

    let detach = () => {};
    if (w) {
      const reqId = requested.seq;
      const onMsg = (e: MessageEvent<{ id: number; decision: Decision }>) =>
        e.data.id === reqId && perform(e.data.decision);
      const onErr = () => {
        workerBroken.current = true;
        runFallback();
      };
      w.addEventListener('message', onMsg);
      w.addEventListener('error', onErr);
      w.addEventListener('messageerror', onErr);
      try {
        w.postMessage({ id: reqId, state: requested, difficulty: aiDiff });
      } catch {
        onErr();
      }
      at(2000, () => {
        if (!resolved) {
          workerBroken.current = true;
          runFallback();
        }
      });
      detach = () => {
        w.removeEventListener('message', onMsg);
        w.removeEventListener('error', onErr);
        w.removeEventListener('messageerror', onErr);
      };
    } else {
      at(60, runFallback);
    }

    return () => {
      cancelled = true;
      ids.forEach(clearTimeout);
      detach();
      setAi(IDLE_AI);
    };
  }, [state, busy, gameOver, mode, play]);

  // 시간 초과 → 고른 카드(없으면 랜덤)를 랜덤 칸에 자동 배치 (turnMs === 0이면 무제한)
  useEffect(() => {
    if (turnMs <= 0 || busy || gameOver || isAI(state.turn)) return;
    const remaining = turnMs - (performance.now() - turnStartedAt);
    const id = window.setTimeout(() => {
      play(
        {
          cardIdx: selectedRef.current ?? randInt(rng, 0, HAND_SIZE - 1),
          tileIdx: randInt(rng, 0, TILE_COUNT - 1),
        },
        'timeout',
      );
    }, Math.max(0, remaining));
    return () => clearTimeout(id);
  }, [state, busy, gameOver, turnStartedAt, turnMs, isAI, play]);

  const restart = useCallback(() => {
    clearAllTimers();
    endedSeqRef.current = null;
    const g = createGame(namesFor(mode), rng, undefined, Boolean(mode.crazy), Boolean(mode.erase));
    stateRef.current = g;
    historyRef.current = [g];
    setState(g);
    setHistory([g]);
    setBusy(false);
    setSelected(null);
    setToast(null);
    setAi(IDLE_AI);
    setTurnStartedAt(performance.now());
  }, [clearAllTimers, mode]);

  return {
    state,
    history,
    busy,
    selected,
    toast,
    turnStartedAt,
    turnMs,
    canAct,
    isAI,
    ai,
    selectCard,
    clearSelection,
    placeAt,
    restart,
    showToast,
  };
}
