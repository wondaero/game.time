import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import { playCardSelect, playClimaxImpact, playPlace, playUnlock } from '../audio/sound';
import { addClock } from '../game/engine';
import { getSkinPrice, type AdRewardResult } from '../game/economy';
import { getSkin, skinsBySlot } from '../skins/registry';
import type { Loadout, Skin, SkinSlot } from '../skins/types';
import type { UserProfile } from '../storage/profile';
import { cls } from '../util';
import { IconCheck, IconPlay, IconX } from './Icons';

interface Props {
  loadout: Loadout;
  owned: Set<string>;
  profile: UserProfile;
  onEquip: (slot: SkinSlot, id: string) => void;
  onPurchase: (skin: Skin) => boolean;
  onClaimAd: () => AdRewardResult;
  onToggleSandbox: (enabled: boolean) => void;
  onClose: () => void;
}

const TABS: { slot: SkinSlot; label: string }[] = [
  { slot: 'place', label: '착수 이펙트' },
  { slot: 'card', label: '카드 스타일' },
  { slot: 'board', label: '보드 테마' },
  { slot: 'number', label: '숫자 서체' },
  { slot: 'win', label: '승리 연출' },
];

const RARITY_LABEL = {
  common: '기본',
  rare: '희귀',
  epic: '영웅',
  legendary: '전설',
} as const;

const DEMO_ADDED = 5;

export function SkinModal({
  loadout,
  owned,
  profile,
  onEquip,
  onPurchase,
  onClaimAd,
  onToggleSandbox,
  onClose,
}: Props) {
  const [tab, setTab] = useState<SkinSlot>('place');
  const [demoPrev, setDemoPrev] = useState<number>(9);
  const [demoVal, setDemoVal] = useState<number>(2);
  const [demoSeq, setDemoSeq] = useState<number>(1);
  const [demoClimax, setDemoClimax] = useState<boolean>(false);
  const [cardSelected, setCardSelected] = useState<boolean>(false);
  const [adBanner, setAdBanner] = useState<string | null>(null);

  const equippedCard = getSkin('card', loadout.card);
  const equippedPlace = getSkin('place', loadout.place);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const triggerDemo = useCallback(
    (overridePlace?: Skin, overrideClimax?: boolean) => {
      const place = overridePlace ?? equippedPlace;
      const isClimax = overrideClimax ?? demoClimax;
      setDemoVal((cur) => {
        const next = addClock(cur, DEMO_ADDED);
        setDemoPrev(cur);
        if (isClimax) {
          playClimaxImpact(next);
        } else if (place.playSound) {
          place.playSound(next, false);
        } else {
          playPlace(next, false);
        }
        return next;
      });
      setDemoSeq((s) => s + 1);
    },
    [demoClimax, equippedPlace],
  );

  const handleAdSupply = () => {
    const res = onClaimAd();
    if (res.kind === 'skin' && !res.duplicate) {
      playUnlock();
      setAdBanner(`★ 3% 잭팟! [${res.skin.name}] 스킨 획득!`);
    } else if (res.kind === 'skin' && res.duplicate) {
      playUnlock();
      setAdBanner(`중복 스킨 [${res.skin.name}] → +${res.gold}G 환급!`);
    } else {
      playCardSelect();
      setAdBanner(
        res.heartsRestored > 0
          ? `광고 보급: +${res.gold}G & 참가권 회복`
          : `광고 보급: +${res.gold}G 획득`,
      );
    }
  };

  const items = skinsBySlot(tab);
  const CardOrnament = equippedCard.Ornament;
  const PlaceEffect = equippedPlace.Effect;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="skin-title" onClick={onClose}>
      <div className="modal-sheet skin-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">ATELIER · 실시간 시연 &amp; 상점</p>
            <h2 id="skin-title">시계 공방 · 스킨</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="스킨 닫기">
            <IconX />
          </button>
        </header>

        {/* 골드 지갑 & 광고 보급 바 */}
        <div className="shop-bar">
          <span className="pill-gold">
            <i>◈</i> {profile.gold}G
          </span>
          <button
            type="button"
            id="btn-ad-supply"
            className="stage-chip play"
            onClick={handleAdSupply}
            title="광고 시청 시뮬레이션: 3% 스킨 직뽑 / 97% +1~3G + 참가권 회복"
          >
            광고 보급 (3% 스킨 · +1~3G)
          </button>
          <button
            type="button"
            className={cls('stage-chip', profile.sandboxUnlockAll && 'active')}
            onClick={() => {
              playCardSelect();
              onToggleSandbox(!profile.sandboxUnlockAll);
            }}
            title="개발/테스트용 전체 스킨 무료 체험 모드 전환"
          >
            {profile.sandboxUnlockAll ? '전체 체험 ON' : '상점 모드'}
          </button>
        </div>

        {adBanner && (
          <div className="ad-result-banner" role="status">
            {adBanner}
          </div>
        )}

        {/* 인터랙티브 라이브 시연 스테이지 */}
        <div className="skin-stage">
          <div className="stage-scene">
            <button
              type="button"
              className={cls('card stage-card', equippedCard.className, cardSelected && 'selected')}
              style={equippedCard.vars as CSSProperties | undefined}
              onClick={() => {
                playCardSelect();
                setCardSelected((s) => !s);
              }}
              title="카드를 눌러 선택 상태 미리보기"
            >
              {CardOrnament && <CardOrnament value={DEMO_ADDED} selected={cardSelected} />}
              <span className="card-corner tl" aria-hidden>{DEMO_ADDED}</span>
              <span className="card-value">{DEMO_ADDED}</span>
              <span className="card-corner br" aria-hidden>{DEMO_ADDED}</span>
            </button>

            <span className="stage-arrow" aria-hidden>
              +{DEMO_ADDED} →
            </span>

            <div className={cls('stage-tile-wrap', demoClimax && 'climax')}>
              <button
                type="button"
                id="btn-stage-demo"
                className={cls('tile filled by-0 last-move stage-tile', equippedPlace.className)}
                onClick={() => triggerDemo()}
                title="타일을 눌러 착수 이펙트 재생"
              >
                {PlaceEffect ? (
                  <PlaceEffect
                    key={`demo-${demoSeq}-${equippedPlace.id}-${demoClimax ? 'c' : 'n'}`}
                    prevValue={demoPrev}
                    added={DEMO_ADDED}
                    value={demoVal}
                    by={0}
                    climax={demoClimax}
                    corners={false}
                  />
                ) : (
                  <span key={demoSeq} className="num pop">{demoVal}</span>
                )}
                <span key={`df-${demoSeq}-${equippedPlace.id}`} className="float" aria-hidden>
                  +{DEMO_ADDED}
                </span>
              </button>
            </div>
          </div>

          <div className="stage-bar">
            <span className="stage-meta">
              {equippedCard.name} · <strong>{equippedPlace.name}</strong> ({demoPrev}+{DEMO_ADDED} → {demoVal})
            </span>
            <div className="stage-actions">
              <button
                type="button"
                className={cls('stage-chip', demoClimax && 'active')}
                onClick={() => {
                  const next = !demoClimax;
                  setDemoClimax(next);
                  triggerDemo(equippedPlace, next);
                }}
              >
                슬로우
              </button>
              <button type="button" className="stage-chip play" onClick={() => triggerDemo()}>
                <IconPlay size={11} /> 재생
              </button>
            </div>
          </div>
        </div>

        <div className="skin-tabs five" role="tablist">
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
            const price = getSkinPrice(skin);
            const canBuy = !isOwned && profile.gold >= price;

            return (
              <button
                key={skin.id}
                type="button"
                disabled={!isOwned && !canBuy}
                className={cls('skin-item', isEquipped && 'equipped', !isOwned && !canBuy && 'locked')}
                onClick={() => {
                  if (isOwned) {
                    onEquip(skin.slot, skin.id);
                    if (skin.slot === 'place') triggerDemo(skin);
                    else playCardSelect();
                    return;
                  }
                  if (canBuy && onPurchase(skin)) {
                    playUnlock();
                    onEquip(skin.slot, skin.id);
                    setAdBanner(`[${skin.name}] 구매 완료! (-${price}G)`);
                    if (skin.slot === 'place') triggerDemo(skin);
                  }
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
                    {skin.slot === 'place' ? 'FX' : '3·4·5'}
                  </span>
                )}

                <span className="skin-meta">
                  <span className="skin-name-row">
                    <strong>{skin.name}</strong>
                    <em className={`rarity ${skin.rarity}`}>{RARITY_LABEL[skin.rarity]}</em>
                  </span>
                  <small>{skin.desc}</small>
                </span>

                <span className="skin-state">
                  {isEquipped ? (
                    <span className="equipped-tag">
                      <IconCheck size={14} /> 장착 중
                    </span>
                  ) : isOwned ? (
                    <span className="equip-tag">장착</span>
                  ) : (
                    <span className={cls('buy-tag', canBuy && 'affordable')}>
                      ◈ {price}G
                    </span>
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
