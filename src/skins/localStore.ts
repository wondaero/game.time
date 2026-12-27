import { getUnlockedSkinIds, loadStats } from '../storage/stats';
import { DEFAULT_LOADOUT, allSkins, getSkin } from './registry';
import { SKIN_SLOTS, type Loadout, type SkinStore } from './types';

const KEY = 'game-time.loadout';

/**
 * UI/UX 제작·테스트 단계에서는 모든 카드/이펙트/스킨을 즉시 체험할 수 있게 전체 해금.
 * 추후 업적·상점 잠금을 켤 때 false 로 전환하면 stats 기반 해금으로 즉시 복원된다.
 */
export const UNLOCK_ALL_SKINS = true;

export const localSkinStore: SkinStore = {
  async getOwned() {
    if (UNLOCK_ALL_SKINS) return allSkins().map((s) => s.id);
    return [...getUnlockedSkinIds(loadStats())];
  },
  async getLoadout() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return DEFAULT_LOADOUT;
      const parsed = JSON.parse(raw) as Partial<Loadout>;
      const owned = UNLOCK_ALL_SKINS
        ? new Set(allSkins().map((s) => s.id))
        : getUnlockedSkinIds(loadStats());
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
