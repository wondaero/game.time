/**
 * 「시간에 갇힌 자」 게임 엔진 — 순수 함수만 존재 (UI/네트워크 무관).
 * 온라인 대전 시에도 같은 엔진을 그대로 사용하고, 난수(rng)만 서버/호스트가 주입하면 된다.
 *
 * 규칙
 *  - 5x5 보드, 각 플레이어는 1~12 카드 3장.
 *  - 카드 1장을 타일에 놓으면 타일 값 = (기존값 + 카드) 를 12시간 시계로 계산 (빈칸이면 카드값).
 *  - 사용한 카드는 새 랜덤 카드로 교체되고 턴이 넘어간다.
 *  - 가로/세로/대각선 3칸이 같은 숫자이거나 1씩 연속(오름/내림)이면 승리. (12→1은 연속 아님)
 *  - 한 곳에만 계속 쌓아 판이 진행되지 않으면, 시스템이 승리를 만들지 않는 숫자를 빈칸에 강제로 배치.
 */

export const SIZE = 5;
export const TILE_COUNT = SIZE * SIZE;
export const HAND_SIZE = 3;
export const MAX_NUM = 12;
export const TURN_MS = 60_000;
export const MAX_MOVES = 120;

export type PlayerId = 0 | 1;
export type Cell = number | null;
export type Rng = () => number;

export interface Player {
  name: string;
  hand: number[];
  /** 카드 슬롯별 고유 ID — 같은 숫자를 다시 뽑아도 UI가 새 카드로 인식 */
  handIds: number[];
}

export interface Move {
  cardIdx: number;
  tileIdx: number;
}

export interface Placement {
  tileIdx: number;
  prevValue: Cell;
  added: number;
  value: number;
  by: PlayerId | 'system';
}

export const ERASE_CARD = 0;

export interface GameState {
  board: Cell[];
  players: [Player, Player];
  turn: PlayerId;
  moveCount: number;
  winner: PlayerId | null;
  /** 최대 수(MAX_MOVES) 도달 시 무승부 */
  draw: boolean;
  winLines: number[][];
  /** 직전 applyMove 에서 놓인 타일들 (연출용) */
  placements: Placement[];
  /** applyMove 마다 증가 (연출 key) */
  seq: number;
  /** 다음 카드에 부여할 고유 ID */
  nextCardId: number;
  /** 크레이지 모드 (5×5 토러스 경계 순환 100라인) */
  crazy?: boolean;
  /** 제거 모드 (약 1/13 확률로 숫자 제거 카드 등장, 손패 최대 1장) */
  erase?: boolean;
}

/* ---------- utils ---------- */

export const randInt = (rng: Rng, min: number, max: number) =>
  Math.floor(rng() * (max - min + 1)) + min;
export const pick = <T>(arr: readonly T[], rng: Rng): T => arr[randInt(rng, 0, arr.length - 1)];
export const drawCard = (rng: Rng) => randInt(rng, 1, MAX_NUM);
export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
export const addClock = (cur: Cell, n: number) =>
  cur === null ? n : ((cur + n - 1) % MAX_NUM) + 1;

/* ---------- lines ---------- */

type Line = readonly [number, number, number];
const at = (r: number, c: number) => r * SIZE + c;
const inBounds = (r: number, c: number) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

/** 보드 위 가능한 모든 3칸 라인 (가로 15 + 세로 15 + 대각 18 = 48) */
export const LINES: readonly Line[] = (() => {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const lines: Line[] = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      for (const [dr, dc] of dirs)
        if (inBounds(r + 2 * dr, c + 2 * dc))
          lines.push([at(r, c), at(r + dr, c + dc), at(r + 2 * dr, c + 2 * dc)]);
  return lines;
})();

export const LINES_BY_TILE: readonly (readonly Line[])[] = Array.from({ length: TILE_COUNT }, (_, t) =>
  LINES.filter((l) => l.includes(t)),
);

/** 크레이지 모드: 5×5 토러스(상하·좌우·양대각선 경계 순환) 100개 라인 */
export const CRAZY_LINES: readonly Line[] = (() => {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;
  const wrap = (v: number) => ((v % SIZE) + SIZE) % SIZE;
  const lines: Line[] = [];
  for (let r = 0; r < SIZE; r++)
    for (let c = 0; c < SIZE; c++)
      for (const [dr, dc] of dirs)
        lines.push([
          at(r, c),
          at(wrap(r + dr), wrap(c + dc)),
          at(wrap(r + 2 * dr), wrap(c + 2 * dc)),
        ]);
  return lines;
})();

export const CRAZY_LINES_BY_TILE: readonly (readonly Line[])[] = Array.from({ length: TILE_COUNT }, (_, t) =>
  CRAZY_LINES.filter((l) => l.includes(t)),
);

export function linesByTile(crazy = false): readonly (readonly Line[])[] {
  return crazy ? CRAZY_LINES_BY_TILE : LINES_BY_TILE;
}

/** 시계 방향(+1), 반시계 방향(-1), 같은 숫자(0) 간격 판정 (12↔1 순환 허용) */
export function clockStep(a: number, b: number): -1 | 0 | 1 | null {
  if (a === b) return 0;
  if (addClock(a, 1) === b) return 1;
  if (addClock(b, 1) === a) return -1;
  return null;
}

export function isWinningTriple(a: Cell, b: Cell, c: Cell): boolean {
  if (a === null || b === null || c === null) return false;
  const d = clockStep(a, b);
  return d !== null && clockStep(b, c) === d;
}

export function winLinesAt(board: readonly Cell[], tileIdx: number, crazy = false): number[][] {
  return linesByTile(crazy)[tileIdx]
    .filter(([a, b, c]) => isWinningTriple(board[a], board[b], board[c]))
    .map((l) => [...l]);
}

export interface WinLineSummary {
  kind: 'same' | 'asc' | 'desc';
  values: [number, number, number];
}

export function describeWinLine(board: readonly Cell[], line: readonly number[]): WinLineSummary | null {
  const [a, b, c] = line;
  const va = board[a];
  const vb = board[b];
  const vc = board[c];
  if (va === null || vb === null || vc === null) return null;
  const d = clockStep(va, vb);
  if (d === null || clockStep(vb, vc) !== d) return null;
  if (d === 0) return { kind: 'same', values: [va, vb, vc] };
  if (d === 1) return { kind: 'asc', values: [va, vb, vc] };
  return { kind: 'desc', values: [va, vb, vc] };
}

/** tileIdx 에 value 가 놓이면 승리하는지. board 를 잠깐 변경 후 원복한다. */
export function wouldWin(board: Cell[], tileIdx: number, value: number, crazy = false): boolean {
  const prev = board[tileIdx];
  board[tileIdx] = value;
  let win = false;
  for (const [a, b, c] of linesByTile(crazy)[tileIdx]) {
    if (isWinningTriple(board[a], board[b], board[c])) {
      win = true;
      break;
    }
  }
  board[tileIdx] = prev;
  return win;
}

/* ---------- stall (강제 배치) ---------- */

/** N수 이후에도 채워진 타일이 M개 미만이면 정체로 판단 */
const STALL_RULES = [
  { afterMoves: 5, minFilled: 2 },
  { afterMoves: 9, minFilled: 3 },
  { afterMoves: 17, minFilled: 4 },
  { afterMoves: 27, minFilled: 5 },
];

export function isStalled(board: readonly Cell[], moveCount: number): boolean {
  const filled = board.filter((v) => v !== null).length;
  return STALL_RULES.some((r) => moveCount >= r.afterMoves && filled < r.minFilled);
}

/** 기존 숫자들과 ±1 이내가 아닌 숫자를 우선 선택해 이웃이 가장 많은 빈칸에 배치 (승리 불가 보장) */
export function forcedPlacement(board: Cell[], rng: Rng, crazy = false): Placement | null {
  const empties = board.flatMap((v, i) => (v === null ? [i] : []));
  if (!empties.length) return null;

  const filled = board.filter((v): v is number => v !== null);
  const allNums = Array.from({ length: MAX_NUM }, (_, i) => i + 1);
  const isolatedNums = allNums.filter((n) => filled.every((f) => Math.abs(f - n) > 1));
  const candidateNums = isolatedNums.length ? isolatedNums : allNums;

  const neighbors = (t: number) => {
    const r = Math.floor(t / SIZE), c = t % SIZE;
    let n = 0;
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++)
        if ((dr || dc) && inBounds(r + dr, c + dc) && board[at(r + dr, c + dc)] !== null) n++;
    return n;
  };
  const best = Math.max(...empties.map(neighbors));
  const tiles = empties.filter((t) => neighbors(t) === best);

  let options = tiles.flatMap((t) =>
    candidateNums.filter((n) => !wouldWin(board, t, n, crazy)).map((n) => [t, n] as const),
  );
  if (!options.length && candidateNums !== allNums) {
    options = tiles.flatMap((t) =>
      allNums.filter((n) => !wouldWin(board, t, n, crazy)).map((n) => [t, n] as const),
    );
  }
  if (!options.length) return null;
  const [tileIdx, value] = pick(options, rng);
  return { tileIdx, prevValue: null, added: value, value, by: 'system' };
}

/* ---------- game ---------- */

function drawCardFor(rng: Rng, eraseMode: boolean, currentHand: readonly number[]): number {
  if (eraseMode && !currentHand.includes(ERASE_CARD) && randInt(rng, 1, MAX_NUM + 1) === MAX_NUM + 1) {
    return ERASE_CARD;
  }
  return drawCard(rng);
}

export function createGame(
  names: [string, string],
  rng: Rng,
  first?: PlayerId,
  crazy = false,
  erase = false,
): GameState {
  let nextCardId = 1;
  const dealHand = () => {
    const h: number[] = [];
    for (let i = 0; i < HAND_SIZE; i++) h.push(drawCardFor(rng, erase, h));
    return h;
  };
  const ids = () => Array.from({ length: HAND_SIZE }, () => nextCardId++);
  return {
    board: Array<Cell>(TILE_COUNT).fill(null),
    players: [
      { name: names[0], hand: dealHand(), handIds: ids() },
      { name: names[1], hand: dealHand(), handIds: ids() },
    ],
    turn: first ?? (randInt(rng, 0, 1) as PlayerId),
    moveCount: 0,
    winner: null,
    draw: false,
    winLines: [],
    placements: [],
    seq: 0,
    nextCardId,
    crazy,
    erase,
  };
}

export function isGameOver(state: GameState): boolean {
  return state.winner !== null || state.draw;
}

export function isValidMove(state: GameState, move: Move): boolean {
  if (
    isGameOver(state) ||
    !Number.isInteger(move.cardIdx) || move.cardIdx < 0 || move.cardIdx >= HAND_SIZE ||
    !Number.isInteger(move.tileIdx) || move.tileIdx < 0 || move.tileIdx >= TILE_COUNT
  ) {
    return false;
  }
  const card = state.players[state.turn].hand[move.cardIdx];
  if (card === ERASE_CARD) {
    const hasFilled = state.board.some((v) => v !== null);
    if (hasFilled && state.board[move.tileIdx] === null) return false;
  }
  return true;
}

export function applyMove(state: GameState, move: Move, rng: Rng): GameState {
  if (!isValidMove(state, move)) return state;

  const me = state.turn;
  const player = state.players[me];
  const card = player.hand[move.cardIdx];
  const isErase = card === ERASE_CARD;

  const board = state.board.slice();
  const prevValue = board[move.tileIdx];
  const value = isErase ? 0 : addClock(prevValue, card);
  board[move.tileIdx] = isErase ? null : value;
  const placements: Placement[] = [{ tileIdx: move.tileIdx, prevValue, added: card, value, by: me }];

  const hand = player.hand.slice();
  const remaining = hand.filter((_, i) => i !== move.cardIdx);
  hand[move.cardIdx] = drawCardFor(rng, Boolean(state.erase), remaining);
  const handIds = player.handIds ? player.handIds.slice() : Array.from({ length: HAND_SIZE }, (_, i) => i + 1);
  const nextCardId = (state.nextCardId ?? HAND_SIZE * 2 + 1) + 1;
  handIds[move.cardIdx] = nextCardId - 1;
  const players = state.players.slice() as [Player, Player];
  players[me] = { ...player, hand, handIds };

  const moveCount = state.moveCount + 1;
  const base: GameState = {
    ...state,
    board,
    players,
    moveCount,
    placements,
    seq: state.seq + 1,
    nextCardId,
    draw: false,
  };

  const crazy = Boolean(state.crazy);
  const winLines = isErase ? [] : winLinesAt(board, move.tileIdx, crazy);
  if (winLines.length) return { ...base, winner: me, winLines };

  if (moveCount >= MAX_MOVES) {
    return { ...base, draw: true, winLines: [] };
  }

  if (isStalled(board, moveCount)) {
    const forced = forcedPlacement(board, rng, crazy);
    if (forced) {
      board[forced.tileIdx] = forced.value;
      placements.push(forced);
    }
  }

  return { ...base, turn: other(me), winLines: [] };
}

export function randomMove(rng: Rng): Move {
  return { cardIdx: randInt(rng, 0, HAND_SIZE - 1), tileIdx: randInt(rng, 0, TILE_COUNT - 1) };
}
