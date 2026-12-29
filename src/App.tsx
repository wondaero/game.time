import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { playCardSelect } from './audio/sound';
import { BackgroundStage } from './components/BackgroundStage';
import { GameScreen } from './components/GameScreen';
import { HistoryModal } from './components/HistoryModal';
import { Home } from './components/Home';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ReplayView } from './components/ReplayView';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { SkinModal } from './components/SkinModal';
import { pickRankOpponent } from './game/rankBots';
import type { GameMode } from './hooks/useGame';
import { allSkins, resolveSkinView } from './skins/registry';
import { useLoadout } from './skins/useLoadout';
import {
  clearMatchHistory,
  deleteMatchRecord,
  hydrateFrames,
  loadMatchHistory,
  type MatchRecord,
} from './storage/history';
import { usePrefs } from './storage/prefs';
import {
  claimAdSupply,
  loadProfile,
  purchaseSkin,
  setSandboxUnlockAll,
  type UserProfile,
} from './storage/profile';
import { loadStats } from './storage/stats';

type ModalKind = 'rules' | 'skins' | 'settings' | 'history' | 'leaderboard' | null;

export function App() {
  const [mode, setMode] = useState<GameMode | null>(null);
  const [replayRecord, setReplayRecord] = useState<MatchRecord | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [stats, setStats] = useState(() => loadStats());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [historyList, setHistoryList] = useState<MatchRecord[]>(() => loadMatchHistory());
  const { prefs, updatePrefs } = usePrefs();
  const { loadout, owned, equip, refresh } = useLoadout();

  const skin = useMemo(() => resolveSkinView(loadout, [loadout, loadout]), [loadout]);

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta && skin.vars['--bg-0']) {
      meta.setAttribute('content', skin.vars['--bg-0']);
    }
  }, [skin]);

  const handleStatsUpdated = useCallback(() => {
    setStats(loadStats());
    setProfile(loadProfile());
    setHistoryList(loadMatchHistory());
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

  const replayFrames = useMemo(
    () => (replayRecord ? hydrateFrames(replayRecord) : null),
    [replayRecord],
  );

  return (
    <div className="app-shell" data-theme={skin.theme} data-board={loadout.board} style={skin.vars as CSSProperties}>
      <BackgroundStage boardId={loadout.board} />
      {replayRecord && replayFrames ? (
        <ReplayView
          frames={replayFrames}
          mode={replayRecord.mode}
          loadout={loadout}
          initialCursor={0}
          closeLabel="기보함"
          onClose={() => {
            playCardSelect();
            setReplayRecord(null);
            setModal('history');
          }}
        />
      ) : !mode ? (
        <Home
          stats={stats}
          profile={profile}
          prefs={prefs}
          ownedSkinsCount={ownedVisibleCount}
          totalSkinsCount={totalVisibleSkins}
          historyCount={historyList.length}
          onPractice={(difficulty, guide, crazy, erase) =>
            setMode({ kind: 'practice', difficulty, guide, crazy, erase })
          }
          onRanked={(crazy, erase) => {
            const cur = loadProfile();
            if (cur.hearts <= 0) {
              setProfile(cur);
              setModal('skins');
              return;
            }
            const opponent = pickRankOpponent(cur.tierIdx);
            setMode({ kind: 'ranked', opponent, crazy, erase });
          }}
          onLocal={(crazy, erase) => setMode({ kind: 'local', crazy, erase })}
          onOpenLeaderboard={() => {
            setProfile(loadProfile());
            setModal('leaderboard');
          }}
          onOpenRules={() => setModal('rules')}
          onOpenSkins={() => {
            setProfile(loadProfile());
            setModal('skins');
          }}
          onOpenHistory={() => {
            setHistoryList(loadMatchHistory());
            setModal('history');
          }}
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
      {modal === 'leaderboard' && (
        <LeaderboardModal
          profile={profile}
          onStartRanked={() => {
            const cur = loadProfile();
            if (cur.hearts <= 0) {
              setProfile(cur);
              setModal('skins');
              return;
            }
            const opponent = pickRankOpponent(cur.tierIdx);
            setMode({ kind: 'ranked', opponent });
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'skins' && (
        <SkinModal
          loadout={loadout}
          owned={owned}
          profile={profile}
          onEquip={equip}
          onPurchase={(s) => {
            const { ok, profile: next } = purchaseSkin(s);
            setProfile(next);
            refresh();
            return ok;
          }}
          onClaimAd={() => {
            const { profile: next, reward } = claimAdSupply();
            setProfile(next);
            refresh();
            return reward;
          }}
          onToggleSandbox={(enabled) => {
            setProfile(setSandboxUnlockAll(enabled));
            refresh();
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'history' && (
        <HistoryModal
          records={historyList}
          onSelect={(rec) => {
            setModal(null);
            setReplayRecord(rec);
          }}
          onDelete={(id) => setHistoryList(deleteMatchRecord(id))}
          onClearAll={() => {
            clearMatchHistory();
            setHistoryList([]);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal prefs={prefs} onUpdate={updatePrefs} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
