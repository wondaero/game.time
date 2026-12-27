import { useCallback, useEffect, useState } from 'react';
import { TURN_MS } from '../game/engine';
import { setMuted } from '../audio/sound';

export type TurnDurationOption = 30_000 | 60_000 | 0;

export interface UserPrefs {
  muted: boolean;
  turnMs: TurnDurationOption;
  /** 초보자용 시계 합산 결과 미리보기 (기본 OFF) */
  showPreview: boolean;
}

const KEY = 'game-time.prefs.v1';

const DEFAULT_PREFS: UserPrefs = {
  muted: false,
  turnMs: TURN_MS as 60_000,
  showPreview: false,
};

export function loadPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<UserPrefs>;
    const turnMs: TurnDurationOption =
      parsed.turnMs === 30_000 || parsed.turnMs === 60_000 || parsed.turnMs === 0 ? parsed.turnMs : 60_000;
    return {
      muted: Boolean(parsed.muted),
      turnMs,
      showPreview: Boolean(parsed.showPreview),
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function savePrefs(prefs: UserPrefs) {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* ignore storage errors */
  }
}

export function usePrefs() {
  const [prefs, setPrefs] = useState<UserPrefs>(() => loadPrefs());

  useEffect(() => {
    setMuted(prefs.muted);
    savePrefs(prefs);
  }, [prefs]);

  const updatePrefs = useCallback((patch: Partial<UserPrefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  return { prefs, updatePrefs };
}
