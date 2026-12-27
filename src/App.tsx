import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { playCardSelect } from './audio/sound';
import { GameScreen } from './components/GameScreen';
import { Home } from './components/Home';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { SkinModal } from './components/SkinModal';
import type { GameMode } from './hooks/useGame';
import { allSkins, resolveSkinView } from './skins/registry';
import { useLoadout } from './skins/useLoadout';
import { usePrefs } from './storage/prefs';
import { loadStats } from './storage/stats';

type ModalKind = 'rules' | 'skins' | 'settings' | null;

export function App() {
  const [mode, setMode] = useState<GameMode | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [stats, setStats] = useState(() => loadStats());
  const { prefs, updatePrefs } = usePrefs();
  const { loadout, owned, equip, refresh } = useLoadout();

  const skin = useMemo(() => resolveSkinView(loadout, [loadout, loadout]), [loadout]);

  // 브라우저 theme-color 메타 태그를 현재 스킨 바탕색과 동기화
  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && skin.vars['--bg-0']) {
      meta.setAttribute('content', skin.vars['--bg-0']);
    }
  }, [skin]);

  const handleStatsUpdated = useCallback(() => {
    setStats(loadStats());
    refresh();
  }, [refresh]);

  const toggleMute = useCallback(() => {
    const nextMuted = !prefs.muted;
    updatePrefs({ muted: nextMuted });
    if (!nextMuted) {
      window.setTimeout(() => playCardSelect(), 20);
    }
  }, [prefs.muted, updatePrefs]);

  const totalVisibleSkins = useMemo(
    () => allSkins().filter((s) => s.slot !== 'lose').length,
    [],
  );
  const ownedVisibleCount = useMemo(
    () => allSkins().filter((s) => s.slot !== 'lose' && owned.has(s.id)).length,
    [owned],
  );

  return (
    <div className="app-shell" data-theme={skin.theme} style={skin.vars as CSSProperties}>
      {!mode ? (
        <Home
          stats={stats}
          prefs={prefs}
          ownedSkinsCount={ownedVisibleCount}
          totalSkinsCount={totalVisibleSkins}
          onPractice={(difficulty) => setMode({ kind: 'practice', difficulty })}
          onLocal={() => setMode({ kind: 'local' })}
          onOpenRules={() => setModal('rules')}
          onOpenSkins={() => setModal('skins')}
          onOpenSettings={() => setModal('settings')}
          onToggleMute={toggleMute}
        />
      ) : (
        <GameScreen
          mode={mode}
          prefs={prefs}
          loadout={loadout}
          onToggleMute={toggleMute}
          onOpenRules={() => setModal('rules')}
          onOpenSettings={() => setModal('settings')}
          onStatsUpdated={handleStatsUpdated}
          onExit={() => {
            handleStatsUpdated();
            setMode(null);
          }}
        />
      )}

      {modal === 'rules' && <RulesModal onClose={() => setModal(null)} />}
      {modal === 'skins' && (
        <SkinModal
          loadout={loadout}
          owned={owned}
          onEquip={equip}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal prefs={prefs} onUpdate={updatePrefs} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
