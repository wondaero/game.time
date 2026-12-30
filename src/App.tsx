import { useCallback, useEffect, useMemo, useState, type CSSProperties } from 'react';
import { playCardSelect } from './audio/sound';
import { AuthModal } from './components/AuthModal';
import { BackgroundStage } from './components/BackgroundStage';
import { GameScreen } from './components/GameScreen';
import { HistoryModal } from './components/HistoryModal';
import { Home } from './components/Home';
import { LeaderboardModal } from './components/LeaderboardModal';
import { MatchmakingModal } from './components/MatchmakingModal';
import { OnlineGameScreen } from './components/OnlineGameScreen';
import { ReplayView } from './components/ReplayView';
import { RulesModal } from './components/RulesModal';
import { SettingsModal } from './components/SettingsModal';
import { SkinModal } from './components/SkinModal';
import { getSkinPrice } from './game/economy';
import { pickRankOpponent } from './game/rankBots';
import type { GameMode } from './hooks/useGame';
import {
  purchaseSkinOnline,
  syncAdSupplyOnline,
  syncServerProfile,
  updateServerSettings,
  type AuthAccount,
  type OnlineMatchRow,
} from './lib/online';
import { supabase } from './lib/supabase';
import { allSkins, resolveSkinView } from './skins/registry';
import type { SkinSlot } from './skins/types';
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

type ModalKind = 'rules' | 'skins' | 'settings' | 'history' | 'leaderboard' | 'auth' | null;

export function App() {
  const [mode, setMode] = useState<GameMode | null>(null);
  const [onlineMatch, setOnlineMatch] = useState<OnlineMatchRow | null>(null);
  const [matchmaking, setMatchmaking] = useState<{ crazy: boolean; erase: boolean } | null>(null);
  const [replayRecord, setReplayRecord] = useState<MatchRecord | null>(null);
  const [modal, setModal] = useState<ModalKind>(null);
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [stats, setStats] = useState(() => loadStats());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [historyList, setHistoryList] = useState<MatchRecord[]>(() => loadMatchHistory());
  const { prefs, updatePrefs } = usePrefs();
  const { loadout, owned, equip, refresh } = useLoadout();

  const skin = useMemo(() => resolveSkinView(loadout, [loadout, loadout]), [loadout]);

  const hydrateFromServer = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) {
      setAccount(null);
      return;
    }
    const synced = await syncServerProfile();
    if (synced) {
      setAccount({
        id: user.id,
        nickname: synced.row.nickname,
        provider: String(user.app_metadata?.provider ?? 'username'),
      });
      setProfile(synced.profile);
      refresh();
    } else {
      setAccount({
        id: user.id,
        nickname: String(user.user_metadata?.nickname || user.email?.split('@')[0] || '시간여행자'),
        provider: String(user.app_metadata?.provider ?? 'username'),
      });
    }
  }, [refresh]);

  useEffect(() => {
    void hydrateFromServer();
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        void hydrateFromServer();
      } else {
        setAccount(null);
      }
    });
    return () => {
      listener.subscription.unsubscribe();
    };
  }, [hydrateFromServer]);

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

  const handleEquipSkin = useCallback(
    (slot: SkinSlot, id: string) => {
      equip(slot, id);
      if (account) {
        void updateServerSettings({ loadout: { ...loadout, [slot]: id } });
      }
    },
    [equip, account, loadout],
  );

  const startRankedFlow = useCallback(
    (crazy: boolean, erase: boolean) => {
      const cur = loadProfile();
      if (cur.hearts <= 0) {
        setProfile(cur);
        setModal('skins');
        return;
      }
      if (account) {
        setMatchmaking({ crazy, erase });
      } else {
        const opponent = pickRankOpponent(cur.tierIdx);
        setMode({ kind: 'ranked', opponent, crazy, erase });
      }
    },
    [account],
  );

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
      {onlineMatch && account ? (
        <OnlineGameScreen
          initialMatch={onlineMatch}
          myUserId={account.id}
          prefs={prefs}
          loadout={loadout}
          onToggleMute={toggleMute}
          onOpenRules={() => setModal('rules')}
          onOpenSettings={() => setModal('settings')}
          onMatchFinished={() => {
            void hydrateFromServer();
          }}
          onExit={() => {
            void hydrateFromServer();
            setOnlineMatch(null);
          }}
        />
      ) : replayRecord && replayFrames ? (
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
          account={account}
          prefs={prefs}
          ownedSkinsCount={ownedVisibleCount}
          totalSkinsCount={totalVisibleSkins}
          historyCount={historyList.length}
          onPractice={(difficulty, guide, crazy, erase) =>
            setMode({ kind: 'practice', difficulty, guide, crazy, erase })
          }
          onRanked={startRankedFlow}
          onLocal={(crazy, erase) => setMode({ kind: 'local', crazy, erase })}
          onOpenAuth={() => setModal('auth')}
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

      {matchmaking && account && (
        <MatchmakingModal
          userId={account.id}
          crazy={matchmaking.crazy}
          erase={matchmaking.erase}
          onMatchedOnline={(match) => {
            setMatchmaking(null);
            setOnlineMatch(match);
          }}
          onFallbackBot={() => {
            const cur = loadProfile();
            const opts = matchmaking;
            setMatchmaking(null);
            const opponent = pickRankOpponent(cur.tierIdx);
            setMode({ kind: 'ranked', opponent, crazy: opts.crazy, erase: opts.erase });
          }}
          onNoHearts={() => {
            setMatchmaking(null);
            setModal('skins');
          }}
          onCancel={() => setMatchmaking(null)}
        />
      )}

      {modal === 'auth' && (
        <AuthModal
          account={account}
          onAuthenticated={hydrateFromServer}
          onSignedOut={() => {
            setAccount(null);
            setProfile(loadProfile());
          }}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'rules' && <RulesModal onClose={() => setModal(null)} />}
      {modal === 'leaderboard' && (
        <LeaderboardModal
          profile={profile}
          userId={account?.id ?? null}
          onStartRanked={() => startRankedFlow(false, false)}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'skins' && (
        <SkinModal
          loadout={loadout}
          owned={owned}
          profile={profile}
          onEquip={handleEquipSkin}
          onPurchase={(s) => {
            const { ok, profile: next } = purchaseSkin(s);
            setProfile(next);
            refresh();
            if (ok && account) {
              void purchaseSkinOnline(s.id, getSkinPrice(s)).then((srv) => {
                if (srv) {
                  setProfile(srv.profile);
                  refresh();
                }
              });
            }
            return ok;
          }}
          onClaimAd={() => {
            const { profile: next, reward } = claimAdSupply();
            setProfile(next);
            refresh();
            if (account) {
              const newSkinId = reward.kind === 'skin' && !reward.duplicate ? reward.skin.id : null;
              void syncAdSupplyOnline(reward.gold, newSkinId).then((srvProf) => {
                if (srvProf) {
                  setProfile(srvProf);
                  refresh();
                }
              });
            }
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
