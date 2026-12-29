import {
  TILE_COUNT,
  addClock,
  isGameOver,
  other,
  wouldWin,
  type Cell,
  type GameState,
} from './engine';

export interface GuideHints {
  /** 이번 턴에 놓으면 즉시 승리할 수 있는 내 손패 카드 인덱스들 */
  winningCards: Set<number>;
  /** 현재 선택한 카드로 놓으면 즉시 승리하는 타일 인덱스들 */
  winTiles: Set<number>;
  /** 현재 보드에서 상대 손패로 다음 턴에 즉시 승리 가능한 위협 타일들 */
  threatTiles: Set<number>;
  /** 현재 선택한 카드로 두었을 때 상대가 다음 턴에 즉시 승리할 수 있게 되는 위험한 수들 */
  unsafeTiles: Set<number>;
}

const EMPTY_HINTS: GuideHints = {
  winningCards: new Set(),
  winTiles: new Set(),
  threatTiles: new Set(),
  unsafeTiles: new Set(),
};

function canHandWinNow(board: Cell[], hand: readonly number[], crazy: boolean): boolean {
  const seen = new Set<number>();
  for (const card of hand) {
    if (card === 0 || seen.has(card)) continue;
    seen.add(card);
    for (let t = 0; t < TILE_COUNT; t++) {
      if (wouldWin(board, t, addClock(board[t], card), crazy)) return true;
    }
  }
  return false;
}

/**
 * 현재 보드와 손패를 분석해 공격(즉승) 및 위험(상대 다음 턴 즉승) 가이드를 계산한다.
 */
export function analyzeGuide(state: GameState, selectedCardIdx: number | null): GuideHints {
  if (isGameOver(state)) return EMPTY_HINTS;

  const crazy = Boolean(state.crazy);
  const me = state.turn;
  const myHand = state.players[me].hand;
  const oppHand = state.players[other(me)].hand;
  const board = state.board.slice();

  const winningCards = new Set<number>();
  const winTiles = new Set<number>();
  const threatTiles = new Set<number>();
  const unsafeTiles = new Set<number>();

  // 1. 내 손패 중 즉승 가능한 카드 탐색 (제거 카드는 즉승 불가)
  for (let ci = 0; ci < myHand.length; ci++) {
    const card = myHand[ci];
    if (card === 0) continue;
    for (let t = 0; t < TILE_COUNT; t++) {
      if (wouldWin(board, t, addClock(board[t], card), crazy)) {
        winningCards.add(ci);
        if (selectedCardIdx === ci) winTiles.add(t);
      }
    }
  }

  // 2. 현재 보드에서 상대가 다음 턴에 놓으면 즉시 이기는 위협 칸 탐색
  const oppUnique = Array.from(new Set(oppHand)).filter((c) => c !== 0);
  for (let t = 0; t < TILE_COUNT; t++) {
    for (const card of oppUnique) {
      if (wouldWin(board, t, addClock(board[t], card), crazy)) {
        threatTiles.add(t);
        break;
      }
    }
  }

  // 3. 카드를 선택한 경우: 각 타일에 놓았을 때 상대 즉승각을 허용하는 위험한 수 판별
  if (selectedCardIdx !== null && selectedCardIdx >= 0 && selectedCardIdx < myHand.length) {
    const card = myHand[selectedCardIdx];
    const isErase = card === 0;
    for (let t = 0; t < TILE_COUNT; t++) {
      if (winTiles.has(t)) continue;
      if (isErase && board[t] === null) continue;
      const prev = board[t];
      board[t] = isErase ? null : addClock(prev, card);
      if (canHandWinNow(board, oppUnique, crazy)) {
        unsafeTiles.add(t);
      }
      board[t] = prev;
    }
  }

  return { winningCards, winTiles, threatTiles, unsafeTiles };
}
