import { useEffect, useState } from 'react';
import { playCardSelect } from '../audio/sound';
import { skinsBySlot } from '../skins/registry';
import type { Loadout, SkinSlot } from '../skins/types';
import { cls } from '../util';
import { IconCheck, IconLock, IconX } from './Icons';

interface Props {
  loadout: Loadout;
  owned: Set<string>;
  onEquip: (slot: SkinSlot, id: string) => void;
  onClose: () => void;
}

const TABS: { slot: SkinSlot; label: string }[] = [
  { slot: 'board', label: '보드 테마' },
  { slot: 'number', label: '숫자 서체' },
  { slot: 'place', label: '배치 연출' },
  { slot: 'win', label: '승리 연출' },
];

const RARITY_LABEL = {
  common: '기본',
  rare: '희귀',
  epic: '영웅',
  legendary: '전설',
} as const;

export function SkinModal({ loadout, owned, onEquip, onClose }: Props) {
  const [tab, setTab] = useState<SkinSlot>('board');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const items = skinsBySlot(tab);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="skin-title" onClick={onClose}>
      <div className="modal-sheet skin-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">ATELIER</p>
            <h2 id="skin-title">시계 공방 · 스킨</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="스킨 닫기">
            <IconX />
          </button>
        </header>

        <div className="skin-tabs" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.slot}
              type="button"
              role="tab"
              aria-selected={tab === t.slot}
              className={cls('skin-tab', tab === t.slot && 'active')}
              onClick={() => {
                playCardSelect();
                setTab(t.slot);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="modal-body skin-list">
          {items.map((skin) => {
            const isOwned = owned.has(skin.id);
            const isEquipped = loadout[skin.slot] === skin.id;
            return (
              <button
                key={skin.id}
                type="button"
                disabled={!isOwned}
                className={cls('skin-item', isEquipped && 'equipped', !isOwned && 'locked')}
                onClick={() => {
                  if (!isOwned) return;
                  playCardSelect();
                  onEquip(skin.slot, skin.id);
                }}
              >
                {skin.swatch ? (
                  <span className="swatch" aria-hidden>
                    <i style={{ background: skin.swatch[0] }} />
                    <i style={{ background: skin.swatch[1] }} />
                    <i style={{ background: skin.swatch[2] }} />
                  </span>
                ) : skin.slot === 'number' ? (
                  <span
                    className="font-specimen"
                    style={{
                      fontFamily: skin.vars?.['--num-font'],
                      fontWeight: skin.vars?.['--num-weight'],
                    }}
                    aria-hidden
                  >
                    12
                  </span>
                ) : (
                  <span className="fx-specimen" aria-hidden>
                    {skin.slot === 'place' ? '+5' : '3·4·5'}
                  </span>
                )}

                <span className="skin-meta">
                  <span className="skin-name-row">
                    <strong>{skin.name}</strong>
                    <em className={`rarity ${skin.rarity}`}>{RARITY_LABEL[skin.rarity]}</em>
                  </span>
                  <small>{isOwned ? skin.desc : `해금 조건: ${skin.unlockHint ?? '업적 달성'}`}</small>
                </span>

                <span className="skin-state">
                  {!isOwned ? (
                    <IconLock size={16} />
                  ) : isEquipped ? (
                    <span className="equipped-tag">
                      <IconCheck size={14} /> 장착 중
                    </span>
                  ) : (
                    <span className="equip-tag">장착</span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn-secondary full" onClick={onClose}>
            닫기
          </button>
        </footer>
      </div>
    </div>
  );
}
