import { getUnlockedSkinIds, loadStats } from '../storage/stats';
import { DEFAULT_LOADOUT, getSkin } from './registry';
import { SKIN_SLOTS, type Loadout, type SkinStore } from './types';

const KEY = 'game-time.loadout';

export const localSkinStore: SkinStore = {
  async getOwned() {
    return [...getUnlockedSkinIds(loadStats())];
  },
  async getLoadout() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return DEFAULT_LOADOUT;
      const parsed = JSON.parse(raw) as Partial<Loadout>;
      const owned = getUnlockedSkinIds(loadStats());
      const out = { ...DEFAULT_LOADOUT };
      for (const slot of SKIN_SLOTS) {
        const candidate = parsed[slot];
        if (candidate && owned.has(candidate)) {
          out[slot] = getSkin(slot, candidate).id;
        }
      }
      return out;
    } catch {
      return DEFAULT_LOADOUT;
    }
  },
  async setLoadout(loadout: Loadout) {
    try {
      localStorage.setItem(KEY, JSON.stringify(loadout));
    } catch {
      /* 저장 불가 환경은 무시 */
    }
  },
};
