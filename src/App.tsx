import { useEffect, useMemo, useState } from 'react';
import { DashboardView } from './components/DashboardView';
import { ExportCenterView } from './components/ExportCenterView';
import { Footer } from './components/Footer';
import { HistoryView } from './components/HistoryView';
import { LotteryView } from './components/LotteryView';
import { PlayersView } from './components/PlayersView';
import { SettingsView } from './components/SettingsView';
import { ShareModal } from './components/ShareModal';
import { Sidebar } from './components/Sidebar';
import { TeamResultsView } from './components/TeamResultsView';
import { TopBar } from './components/TopBar';
import { TournamentSetupView } from './components/TournamentSetupView';
import { DEFAULT_SETTINGS, createDefaultTournament } from './constants/sports';
import {
  AppSettings,
  ExtraPlayersStrategy,
  LotteryDraw,
  NavSection,
  Player,
  TournamentConfig,
} from './types/tournament';
import { analyzeCapacity } from './utils/lotteryEngine';
import {
  clearAllLocalData,
  decodeDrawFromShareHash,
  loadActiveDraw,
  loadActiveTournament,
  loadLotteryHistory,
  loadPlayers,
  loadSavedTournaments,
  loadSettings,
  saveActiveDraw,
  saveActiveTournament,
  saveLotteryHistory,
  savePlayers,
  saveSettings,
  saveTournamentsList,
} from './utils/storage';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [tournament, setTournament] = useState<TournamentConfig>(() =>
    loadActiveTournament(loadSettings().defaultTeamNamingMode)
  );
  const [players, setPlayers] = useState<Player[]>(() => loadPlayers());
  const [savedTournaments, setSavedTournaments] = useState<TournamentConfig[]>(() =>
    loadSavedTournaments()
  );
  const [history, setHistory] = useState<LotteryDraw[]>(() => loadLotteryHistory());
  const [activeDraw, setActiveDraw] = useState<LotteryDraw | null>(() => loadActiveDraw());

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [sharedDrawBanner, setSharedDrawBanner] = useState(false);

  // Detect shared draw URL hash (#draw=...) on initial load or hash change
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.startsWith('#draw=')) {
        const decoded = decodeDrawFromShareHash(window.location.hash);
        if (decoded) {
          setActiveDraw(decoded);
          setActiveSection('results');
          setSharedDrawBanner(true);
        }
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  // Persist state changes to localStorage
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveActiveTournament(tournament);
  }, [tournament]);

  useEffect(() => {
    savePlayers(players);
  }, [players]);

  useEffect(() => {
    saveTournamentsList(savedTournaments);
  }, [savedTournaments]);

  useEffect(() => {
    saveLotteryHistory(history);
  }, [history]);

  useEffect(() => {
    saveActiveDraw(activeDraw);
  }, [activeDraw]);

  const capacity = useMemo(() => analyzeCapacity(tournament, players), [tournament, players]);

  const handleSaveTournamentToLibrary = (config: TournamentConfig) => {
    const now = new Date().toISOString();
    const updatedConfig = { ...config, updatedAt: now };
    setTournament(updatedConfig);
    setSavedTournaments((prev) => {
      const exists = prev.some((t) => t.id === updatedConfig.id);
      if (exists) {
        return prev.map((t) => (t.id === updatedConfig.id ? updatedConfig : t));
      }
      return [updatedConfig, ...prev];
    });
  };

  const handleLoadTournamentFromLibrary = (config: TournamentConfig) => {
    setTournament({ ...config, updatedAt: new Date().toISOString() });
  };

  const handleDeleteTournamentFromLibrary = (id: string) => {
    setSavedTournaments((prev) => prev.filter((t) => t.id !== id));
  };

  const handleDrawGenerated = (draw: LotteryDraw) => {
    setActiveDraw(draw);
    setSharedDrawBanner(false);
    if (settings.autoSaveHistory) {
      setHistory((prev) => [draw, ...prev]);
    }
  };

  const handleUpdateActiveDraw = (updated: LotteryDraw) => {
    setActiveDraw(updated);
    setHistory((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleToggleDrawLock = () => {
    if (!activeDraw) return;
    handleUpdateActiveDraw({
      ...activeDraw,
      locked: !activeDraw.locked,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleResetDraw = () => {
    setActiveDraw(null);
    setSharedDrawBanner(false);
    if (window.location.hash.startsWith('#draw=')) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  const handleOpenHistoryDraw = (draw: LotteryDraw) => {
    setActiveDraw(draw);
    setSharedDrawBanner(false);
    setActiveSection('results');
  };

  const handleEditTournamentFromDraw = (draw: LotteryDraw) => {
    setTournament({
      ...draw.tournamentSnapshot,
      updatedAt: new Date().toISOString(),
    });
    setActiveSection('setup');
  };

  const handleDuplicateTournament = (config: TournamentConfig) => {
    const now = new Date().toISOString();
    const duplicated: TournamentConfig = {
      ...config,
      id: `trn_${Date.now().toString(36)}`,
      name: `${config.name} (Copy)`,
      createdAt: now,
      updatedAt: now,
    };
    setTournament(duplicated);
    setSavedTournaments((prev) => [duplicated, ...prev]);
    setActiveSection('setup');
  };

  const handleRerunLotteryFromDraw = (draw: LotteryDraw) => {
    setTournament({
      ...draw.tournamentSnapshot,
      updatedAt: new Date().toISOString(),
    });
    // Also restore players from that draw if current roster is empty
    if (players.length === 0) {
      const restored = [
        ...draw.teams.flatMap((t) => t.players),
        ...draw.reservePlayers,
        ...draw.unassignedPlayers,
        ...draw.excludedPlayers,
      ];
      if (restored.length > 0) {
        setPlayers(restored);
      }
    }
    setActiveSection('lottery');
  };

  const handleDeleteHistoryItem = (drawId: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== drawId));
  };

  const handleClearAllData = () => {
    clearAllLocalData();
    setSettings(DEFAULT_SETTINGS);
    setTournament(createDefaultTournament(DEFAULT_SETTINGS.defaultTeamNamingMode));
    setPlayers([]);
    setSavedTournaments([]);
    setHistory([]);
    setActiveDraw(null);
    setSharedDrawBanner(false);
    setActiveSection('dashboard');
  };

  const handleUpdateStrategy = (strategy: ExtraPlayersStrategy) => {
    setTournament((prev) => ({
      ...prev,
      extraStrategy: strategy,
      updatedAt: new Date().toISOString(),
    }));
  };

  return (
    <div className="min-h-screen flex bg-[#060911] text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onNavigate={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        playerCount={players.length}
        hasActiveDraw={Boolean(activeDraw)}
        historyCount={history.length}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          activeSection={activeSection}
          tournament={tournament}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onQuickNavigateLottery={() => setActiveSection('lottery')}
        />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <div className="max-w-7xl mx-auto">
            {sharedDrawBanner && activeSection === 'results' && (
              <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 text-xs text-[#F5D76E]">
                <span>
                  Viewing a shared lottery result link. You can download PDF/PNG or save this draw to your local history.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (activeDraw && !history.some((h) => h.id === activeDraw.id)) {
                      setHistory((prev) => [activeDraw, ...prev]);
                    }
                    setSharedDrawBanner(false);
                  }}
                  className="px-3 py-1.5 rounded bg-[#D4AF37] text-[#060911] font-semibold whitespace-nowrap self-start sm:self-auto"
                >
                  Save to My History
                </button>
              </div>
            )}

            {activeSection === 'dashboard' && (
              <DashboardView
                tournament={tournament}
                savedTournamentsCount={savedTournaments.length}
                capacity={capacity}
                activeDraw={activeDraw}
                history={history}
                onNavigate={setActiveSection}
                onOpenHistoryDraw={handleOpenHistoryDraw}
              />
            )}

            {activeSection === 'setup' && (
              <TournamentSetupView
                tournament={tournament}
                savedTournaments={savedTournaments}
                capacity={capacity}
                defaultNamingMode={settings.defaultTeamNamingMode}
                onUpdateTournament={setTournament}
                onSaveToLibrary={handleSaveTournamentToLibrary}
                onLoadFromLibrary={handleLoadTournamentFromLibrary}
                onDeleteFromLibrary={handleDeleteTournamentFromLibrary}
                onProceedToPlayers={() => setActiveSection('players')}
              />
            )}

            {activeSection === 'players' && (
              <PlayersView
                players={players}
                capacity={capacity}
                onChangePlayers={setPlayers}
                onProceedToLottery={() => setActiveSection('lottery')}
              />
            )}

            {activeSection === 'lottery' && (
              <LotteryView
                tournament={tournament}
                players={players}
                capacity={capacity}
                activeDraw={activeDraw}
                settings={settings}
                onUpdateStrategy={handleUpdateStrategy}
                onDrawGenerated={handleDrawGenerated}
                onToggleLock={handleToggleDrawLock}
                onResetDraw={handleResetDraw}
                onViewResults={() => setActiveSection('results')}
                onNavigatePlayers={() => setActiveSection('players')}
              />
            )}

            {activeSection === 'results' && (
              <TeamResultsView
                draw={activeDraw}
                onUpdateDraw={handleUpdateActiveDraw}
                onRedraw={() => setActiveSection('lottery')}
                onOpenShareModal={() => setShareModalOpen(true)}
                onNavigateLottery={() => setActiveSection('lottery')}
              />
            )}

            {activeSection === 'history' && (
              <HistoryView
                history={history}
                savedTournaments={savedTournaments}
                onOpenDraw={handleOpenHistoryDraw}
                onEditTournamentFromDraw={handleEditTournamentFromDraw}
                onDuplicateTournament={handleDuplicateTournament}
                onRerunLotteryFromDraw={handleRerunLotteryFromDraw}
                onDeleteHistoryItem={handleDeleteHistoryItem}
                onClearHistory={() => setHistory([])}
              />
            )}

            {activeSection === 'export' && (
              <ExportCenterView
                draw={activeDraw}
                onNavigateLottery={() => setActiveSection('lottery')}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsView
                settings={settings}
                onUpdateSettings={setSettings}
                onClearAllData={handleClearAllData}
              />
            )}
          </div>
        </main>

        <Footer />
      </div>

      <ShareModal
        open={shareModalOpen}
        draw={activeDraw}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
}
