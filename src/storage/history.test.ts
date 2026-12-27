import { describe, expect, it } from 'vitest';
import { applyMove, createGame, type GameState, type Rng } from '../game/engine';
import { buildMatchRecord, hydrateFrames } from './history';

const seeded = (seed: number): Rng => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

describe('match history', () => {
  it('기보 직렬화 후 복원 시 모든 수와 승리 패턴이 100% 동일하게 재현된다', () => {
    const rng = seeded(77);
    let s: GameState = createGame(['나', 'AI · 초보'], rng, 0);
    s = {
      ...s,
      players: [
        { ...s.players[0], hand: [5, 6, 7] },
        { ...s.players[1], hand: [2, 2, 2] },
      ],
    };
    const frames: GameState[] = [s];

    s = applyMove(s, { cardIdx: 0, tileIdx: 0 }, rng); // 5
    frames.push(s);
    s = applyMove(s, { cardIdx: 0, tileIdx: 24 }, rng); // 2
    frames.push(s);
    s = applyMove(s, { cardIdx: 1, tileIdx: 1 }, rng); // 6
    frames.push(s);
    s = applyMove(s, { cardIdx: 1, tileIdx: 23 }, rng); // 2
    frames.push(s);
    s = applyMove(s, { cardIdx: 2, tileIdx: 2 }, rng); // 7 -> 5,6,7 win!
    frames.push(s);

    const record = buildMatchRecord({ kind: 'practice', difficulty: 'beginner' }, frames, 1_700_000_000_000);
    expect(record.winner).toBe(0);
    expect(record.moveCount).toBe(5);
    expect(record.winSummary).toEqual(['연속 5·6·7']);
    expect(record.frames).toHaveLength(6);

    const restored = hydrateFrames(record);
    expect(restored).toHaveLength(frames.length);
    for (let i = 0; i < frames.length; i++) {
      expect(restored[i].board).toEqual(frames[i].board);
      expect(restored[i].players[0].hand).toEqual(frames[i].players[0].hand);
      expect(restored[i].players[1].hand).toEqual(frames[i].players[1].hand);
      expect(restored[i].placements).toEqual(frames[i].placements);
      expect(restored[i].winLines).toEqual(frames[i].winLines);
      expect(restored[i].winner).toBe(frames[i].winner);
    }
  });
});
