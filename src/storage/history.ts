import {
  describeWinLine,
  type Cell,
  type GameState,
  type Placement,
  type PlayerId,
} from '../game/engine';
import type { GameMode } from '../hooks/useGame';

const KEY = 'game-time.history.v1';
export const MAX_HISTORY = 20;

export interface CompactFrame {
  board: Cell[];
  hands: [number[], number[]];
  handIds: [number[], number[]];
  turn: PlayerId;
  moveCount: number;
  winner: PlayerId | null;
  draw: boolean;
  winLines: number[][];
  placements: Placement[];
  seq: number;
  nextCardId: number;
}

export interface MatchRecord {
  id: string;
  createdAt: number;
  mode: GameMode;
  players: [string, string];
  winner: PlayerId | null;
  draw: boolean;
  moveCount: number;
  winSummary: string[];
  frames: CompactFrame[];
}

export function compactFrame(s: GameState): CompactFrame {
  return {
    board: s.board.slice(),
    hands: [s.players[0].hand.slice(), s.players[1].hand.slice()],
    handIds: [s.players[0].handIds.slice(), s.players[1].handIds.slice()],
    turn: s.turn,
    moveCount: s.moveCount,
    winner: s.winner,
    draw: s.draw,
    winLines: s.winLines.map((l) => l.slice()),
    placements: s.placements.map((p) => ({ ...p })),
    seq: s.seq,
    nextCardId: s.nextCardId,
  };
}

export function hydrateFrames(record: MatchRecord): GameState[] {
  return record.frames.map((f) => ({
    board: f.board.slice(),
    players: [
      { name: record.players[0], hand: f.hands[0].slice(), handIds: f.handIds[0].slice() },
      { name: record.players[1], hand: f.hands[1].slice(), handIds: f.handIds[1].slice() },
    ],
    turn: f.turn,
    moveCount: f.moveCount,
    winner: f.winner,
    draw: f.draw,
    winLines: f.winLines.map((l) => l.slice()),
    placements: f.placements.map((p) => ({ ...p })),
    seq: f.seq,
    nextCardId: f.nextCardId,
  }));
}

export function buildMatchRecord(mode: GameMode, frames: GameState[], createdAt = Date.now()): MatchRecord {
  const last = frames[frames.length - 1];
  const winSummary = last.winLines
    .map((line) => describeWinLine(last.board, line))
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .map((s) => `${s.kind === 'same' ? '트리플' : '연속'} ${s.values.join('·')}`);

  return {
    id: `${createdAt.toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt,
    mode,
    players: [last.players[0].name, last.players[1].name],
    winner: last.winner,
    draw: last.draw,
    moveCount: last.moveCount,
    winSummary,
    frames: frames.map(compactFrame),
  };
}

export function loadMatchHistory(): MatchRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is MatchRecord =>
        r && typeof r.id === 'string' && Array.isArray(r.frames) && r.frames.length > 0,
    );
  } catch {
    return [];
  }
}

function persistHistory(records: MatchRecord[]) {
  let list = records.slice(0, MAX_HISTORY);
  while (list.length > 0) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list));
      return;
    } catch {
      // 용량 부족 시 가장 오래된 기보부터 제거하며 재시도
      list = list.slice(0, -1);
    }
  }
}

export function saveMatchRecord(mode: GameMode, frames: GameState[]): MatchRecord {
  const record = buildMatchRecord(mode, frames);
  const next = [record, ...loadMatchHistory()].slice(0, MAX_HISTORY);
  persistHistory(next);
  return record;
}

export function deleteMatchRecord(id: string): MatchRecord[] {
  const next = loadMatchHistory().filter((r) => r.id !== id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

export function clearMatchHistory(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
