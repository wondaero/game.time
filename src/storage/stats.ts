import type { Difficulty } from '../game/ai';

export interface PlayerStats {
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  bestStreak: number;
  fastestWin: number | null;
  localGames: number;
  cleared: Record<Difficulty, number>;
}

const KEY = 'game-time.stats.v1';

export const EMPTY_STATS: PlayerStats = {
  wins: 0,
  losses: 0,
  draws: 0,
  streak: 0,
  bestStreak: 0,
  fastestWin: null,
  localGames: 0,
  cleared: {
    beginner: 0,
    intermediate: 0,
    advanced: 0,
    master: 0,
  },
};

export function loadStats(): PlayerStats {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY_STATS;
    const p = JSON.parse(raw) as Partial<PlayerStats>;
    return {
      ...EMPTY_STATS,
      ...p,
      cleared: { ...EMPTY_STATS.cleared, ...(p.cleared ?? {}) },
    };
  } catch {
    return EMPTY_STATS;
  }
}

function saveStats(stats: PlayerStats) {
  try {
    localStorage.setItem(KEY, JSON.stringify(stats));
  } catch {
    /* ignore */
  }
}

export function getUnlockedSkinIds(stats: PlayerStats): Set<string> {
  const unlocked = new Set<string>([
    'card.classic',
    'board.obsidian',
    'board.porcelain',
    'number.classic',
    'number.serif',
    'place.pop',
    'place.ripple',
    'win.gold',
    'lose.fade',
  ]);
  if (stats.cleared.beginner >= 1) {
    unlocked.add('board.emerald');
    unlocked.add('card.brass');
    unlocked.add('place.flap');
  }
  if (stats.cleared.intermediate >= 1) {
    unlocked.add('board.copper');
    unlocked.add('card.ivory');
    unlocked.add('place.clockwork');
    unlocked.add('place.spark');
    unlocked.add('place.shatter');
  }
  if (stats.cleared.advanced >= 1 || stats.cleared.master >= 1) {
    unlocked.add('board.celestial');
    unlocked.add('card.clockwork');
    unlocked.add('place.merge');
    unlocked.add('place.sandfall');
    unlocked.add('place.implode');
  }
  if (stats.wins >= 3) unlocked.add('number.mono');
  if (stats.wins >= 5) unlocked.add('place.stamp');
  if (stats.cleared.master >= 1) {
    unlocked.add('win.prism');
    unlocked.add('place.stardust');
    unlocked.add('place.morph');
  }
  return unlocked;
}

export function recordPracticeMatch(
  difficulty: Difficulty,
  outcome: 'win' | 'lose' | 'draw',
  moveCount: number,
): { stats: PlayerStats; newlyUnlocked: string[] } {
  const prev = loadStats();
  const beforeUnlock = getUnlockedSkinIds(prev);

  const next: PlayerStats = {
    ...prev,
    cleared: { ...prev.cleared },
  };

  if (outcome === 'win') {
    next.wins += 1;
    next.streak += 1;
    next.bestStreak = Math.max(next.bestStreak, next.streak);
    next.fastestWin = next.fastestWin === null ? moveCount : Math.min(next.fastestWin, moveCount);
    next.cleared[difficulty] = (next.cleared[difficulty] ?? 0) + 1;
  } else if (outcome === 'lose') {
    next.losses += 1;
    next.streak = 0;
  } else {
    next.draws += 1;
  }

  saveStats(next);
  const afterUnlock = getUnlockedSkinIds(next);
  const newlyUnlocked = [...afterUnlock].filter((id) => !beforeUnlock.has(id));
  return { stats: next, newlyUnlocked };
}

export function recordLocalMatch(): PlayerStats {
  const prev = loadStats();
  const next: PlayerStats = { ...prev, localGames: prev.localGames + 1 };
  saveStats(next);
  return next;
}
