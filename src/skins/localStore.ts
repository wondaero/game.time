import { DEFAULT_LOADOUT, allSkins, getSkin } from './registry';
import { SKIN_SLOTS, type Loadout, type SkinStore } from './types';
import { loadProfile } from '../storage/profile';

const KEY = 'game-time.loadout';

export const localSkinStore: SkinStore = {
  async getOwned() {
    const profile = loadProfile();
    if (profile.sandboxUnlockAll) return allSkins().map((s) => s.id);
    return profile.ownedSkins;
  },
  async getLoadout() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return DEFAULT_LOADOUT;
      const parsed = JSON.parse(raw) as Partial<Loadout>;
      const profile = loadProfile();
      const owned = profile.sandboxUnlockAll
        ? new Set(allSkins().map((s) => s.id))
        : new Set(profile.ownedSkins);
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
