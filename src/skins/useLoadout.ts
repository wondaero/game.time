import { useCallback, useEffect, useState } from 'react';
import { localSkinStore } from './localStore';
import { DEFAULT_LOADOUT, getSkin } from './registry';
import type { Loadout, SkinSlot, SkinStore } from './types';

/** 이 기기 사용자의 장착/보유 스킨 관리 */
export function useLoadout(store: SkinStore = localSkinStore) {
  const [loadout, setLoadoutState] = useState<Loadout>(DEFAULT_LOADOUT);
  const [owned, setOwned] = useState<Set<string>>(() => new Set(Object.values(DEFAULT_LOADOUT)));

  const refresh = useCallback(() => {
    let alive = true;
    Promise.all([store.getLoadout(), store.getOwned()]).then(([l, o]) => {
      if (!alive) return;
      setLoadoutState(l);
      setOwned(new Set(o));
    });
    return () => {
      alive = false;
    };
  }, [store]);

  useEffect(() => refresh(), [refresh]);

  const equip = useCallback(
    (slot: SkinSlot, id: string) => {
      const valid = getSkin(slot, id);
      setLoadoutState((prev) => {
        const next = { ...prev, [slot]: valid.id };
        store.setLoadout(next);
        return next;
      });
    },
    [store],
  );

  return { loadout, owned, equip, refresh };
}
