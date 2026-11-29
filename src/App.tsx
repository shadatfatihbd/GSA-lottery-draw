import { useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FixtureGeneratorView } from './components/FixtureGeneratorView';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistoryModal } from './components/HistoryModal';
import { KnockoutStageView } from './components/KnockoutStageView';
import { LotteryBuilder } from './components/LotteryBuilder';
import { LotteryResults } from './components/LotteryResults';
import { MatchScheduleView } from './components/MatchScheduleView';
import { PointsTableView } from './components/PointsTableView';
import { TournamentResultsView } from './components/TournamentResultsView';
import { LotteryDraw, TournamentConfig } from './types/tournament';
import {
  AppSection,
  FixtureConfig,
  FixtureMatch,
  KnockoutBracketFormat,
  TournamentArchiveEntry,
  TournamentTeam,
  TournamentWorkspace,
} from './types/tournamentSystem';
import {
  computeTournamentProgress,
  generateDoubleEliminationBracket,
  generateSingleEliminationBracket,
  generateTop4PlayoffBracket,
  recalculateKnockoutProgression,
} from './utils/fixtureEngine';
import { parsePlayerLines, runAutomaticLottery } from './utils/lotteryEngine';
import {
  decodeDrawFromShareHash,
  loadConfig,
  loadDrawHistory,
  loadLatestDraw,
  loadPlayersText,
  saveConfig,
  saveDrawHistory,
  saveLatestDraw,
  savePlayersText,
} from './utils/storage';
import {
  loadTournamentArchive,
  loadTournamentWorkspace,
  saveTournamentArchive,
  saveTournamentWorkspace,
} from './utils/tournamentStorage';

export default function App() {
  const [config, setConfig] = useState<TournamentConfig>(() => loadConfig());
  const [playersText, setPlayersText] = useState<string>(() => loadPlayersText());
  const [currentDraw, setCurrentDraw] = useState<LotteryDraw | null>(() => loadLatestDraw());
  const [history, setHistory] = useState<LotteryDraw[]>(() => loadDrawHistory());
  const [activeView, setActiveView] = useState<'builder' | 'results'>('builder');
  const [activeSection, setActiveSection] = useState<AppSection>('lottery');
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Tournament Fixture / Schedule / Points / Knockout Workspace
  const [workspace, setWorkspace] = useState<TournamentWorkspace>(() =>
    loadTournamentWorkspace()
  );
  const [archive, setArchive] = useState<TournamentArchiveEntry[]>(() =>
    loadTournamentArchive()
  );

  const tournamentProgress = useMemo(
    () => computeTournamentProgress(workspace),
    [workspace]
  );

  // Open shared URL hash draw (#draw=...) directly on Lottery Results page
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.startsWith('#draw=')) {
        const decoded = decodeDrawFromShareHash(window.location.hash);
        if (decoded) {
          setCurrentDraw(decoded);
          setActiveView('results');
          setActiveSection('lottery');
        }
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  useEffect(() => {
    saveConfig(config);
  }, [config]);

  useEffect(() => {
    savePlayersText(playersText);
  }, [playersText]);

  useEffect(() => {
    saveLatestDraw(currentDraw);
  }, [currentDraw]);

  useEffect(() => {
    saveDrawHistory(history);
  }, [history]);

  useEffect(() => {
    saveTournamentWorkspace(workspace);
  }, [workspace]);

  useEffect(() => {
    saveTournamentArchive(archive);
  }, [archive]);

  const executeDraw = (switchToResults: boolean) => {
    setDrawError(null);
    const names = parsePlayerLines(playersText);
    const { draw, error } = runAutomaticLottery(config, names);
    if (error || !draw) {
      setDrawError(error || 'Unable to run lottery.');
      return;
    }

    setIsDrawing(true);
    window.setTimeout(() => {
      setCurrentDraw(draw);
      setHistory((prev) => [draw, ...prev].slice(0, 30));
      setIsDrawing(false);
      if (switchToResults) {
        setActiveView('results');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 450);
  };

  const handleRedraw = () => {
    const currentNames = parsePlayerLines(playersText);
    if (currentNames.length >= config.playersPerTeam) {
      executeDraw(true);
      return;
    }

    if (currentDraw) {
      const recoveredNames = [
        ...currentDraw.teams.flatMap((t) => t.players.map((p) => p.name)),
        ...currentDraw.reservePlayers.map((p) => p.name),
      ];
      setIsDrawing(true);
      const { draw } = runAutomaticLottery(
        {
          ...config,
          tournamentName: currentDraw.tournamentName,
          lotteryTitle: currentDraw.lotteryTitle,
          playersPerTeam: currentDraw.playersPerTeam,
        },
        recoveredNames
      );
      window.setTimeout(() => {
        if (draw) {
          setCurrentDraw(draw);
          setHistory((prev) => [draw, ...prev].slice(0, 30));
        }
        setIsDrawing(false);
      }, 450);
    }
  };

  const handleSendLotteryToFixtures = () => {
    if (!currentDraw) return;
    const importedTeams: TournamentTeam[] = currentDraw.teams.map((t, idx) => ({
      id: `team_${t.id}_${idx + 1}`,
      name: t.name,
      seed: t.teamNumber || idx + 1,
      groupId: 'grp_1',
    }));

    setWorkspace((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        tournamentName: currentDraw.tournamentName || prev.config.tournamentName,
        sportName: currentDraw.sportName || prev.config.sportName,
      },
      teams: importedTeams,
      updatedAt: new Date().toISOString(),
    }));
    setActiveSection('fixture_generator');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateWorkspaceConfig = (nextConfig: FixtureConfig) => {
    setWorkspace((prev) => ({
      ...prev,
      config: nextConfig,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateMatch = (matchId: string, patch: Partial<FixtureMatch>) => {
    setWorkspace((prev) => ({
      ...prev,
      leagueMatches: prev.leagueMatches.map((m) =>
        m.id === matchId ? { ...m, ...patch } : m
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleUpdateKnockoutMatch = (matchId: string, patch: Partial<FixtureMatch>) => {
    setWorkspace((prev) => {
      const updated = prev.knockoutMatches.map((m) =>
        m.id === matchId ? { ...m, ...patch } : m
      );
      return {
        ...prev,
        knockoutMatches: recalculateKnockoutProgression(updated),
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleToggleLeagueConfirmed = (confirmed: boolean) => {
    setWorkspace((prev) => ({
      ...prev,
      leagueCompletedConfirmed: confirmed,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleQualifyToPlayoff = (
    qualifiedTeams: TournamentTeam[],
    format: KnockoutBracketFormat,
    sourceLabel: string
  ) => {
    const bracket =
      format === 'top4_playoff'
        ? generateTop4PlayoffBracket(qualifiedTeams, workspace.config)
        : format === 'double_elimination'
        ? generateDoubleEliminationBracket(qualifiedTeams, workspace.config)
        : generateSingleEliminationBracket(qualifiedTeams, workspace.config);

    setWorkspace((prev) => ({
      ...prev,
      leagueCompletedConfirmed: true,
      knockoutMatches: bracket,
      knockoutFormat: format,
      knockoutSourceLabel: sourceLabel,
      updatedAt: new Date().toISOString(),
    }));
    setActiveSection('knockout_stage');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddCustomMatch = (
    matchData: Omit<FixtureMatch, 'id' | 'matchNumber' | 'matchCode'>
  ) => {
    setWorkspace((prev) => {
      const nextNo = prev.leagueMatches.length + 1;
      const newMatch: FixtureMatch = {
        ...matchData,
        id: `custom_${Date.now().toString(36)}_${nextNo}`,
        matchNumber: nextNo,
        matchCode: `M${String(nextNo).padStart(2, '0')}`,
      };
      return {
        ...prev,
        leagueMatches: [...prev.leagueMatches, newMatch],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleSaveSnapshot = () => {
    const entry: TournamentArchiveEntry = {
      id: `arch_${Date.now().toString(36)}`,
      savedAt: new Date().toISOString(),
      workspace,
    };
    setArchive((prev) => [entry, ...prev].slice(0, 25));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060911] text-slate-100">
      <Header
        activeSection={activeSection}
        lotteryView={activeView}
        hasDraw={Boolean(currentDraw)}
        historyCount={history.length}
        matchesCount={workspace.leagueMatches.filter((m) => !m.isBye).length}
        knockoutCount={workspace.knockoutMatches.filter((m) => !m.isBye).length}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onSelectLotteryView={setActiveView}
        onOpenHistory={() => setHistoryModalOpen(true)}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {activeSection === 'lottery' && (
          <>
            {activeView === 'builder' ? (
              <LotteryBuilder
                config={config}
                playersText={playersText}
                isDrawing={isDrawing}
                drawError={drawError}
                onChangeConfig={setConfig}
                onChangePlayersText={setPlayersText}
                onRunLottery={() => executeDraw(true)}
              />
            ) : currentDraw ? (
              <div className="space-y-6">
                <LotteryResults
                  draw={currentDraw}
                  isRedrawing={isDrawing}
                  onRedraw={handleRedraw}
                  onBackToSetup={() => setActiveView('builder')}
                />

                <section className="rounded-md border border-[#D4AF37]/40 bg-[#0B1220] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h3 className="font-display text-sm sm:text-base font-bold text-white">
                      Ready to Schedule Matches for These {currentDraw.teams.length} Teams?
                    </h3>
                    <p className="text-xs text-slate-400">
                      Generate Round Robin, Group Stage, Points Table, or Knockout fixtures automatically using your drawn teams.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSendLotteryToFixtures}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E5C14D] text-[#060911] text-xs font-extrabold uppercase tracking-wide whitespace-nowrap shrink-0"
                  >
                    <span>Send Teams to Fixture Generator</span>
                    <ArrowRight size={14} />
                  </button>
                </section>
              </div>
            ) : (
              <LotteryBuilder
                config={config}
                playersText={playersText}
                isDrawing={isDrawing}
                drawError={drawError}
                onChangeConfig={setConfig}
                onChangePlayersText={setPlayersText}
                onRunLottery={() => executeDraw(true)}
              />
            )}
          </>
        )}

        {activeSection === 'fixture_generator' && (
          <FixtureGeneratorView
            config={workspace.config}
            teams={workspace.teams}
            groups={workspace.groups}
            leagueMatches={workspace.leagueMatches}
            latestLotteryDraw={currentDraw}
            onUpdateConfig={handleUpdateWorkspaceConfig}
            onUpdateTeams={(nextTeams) =>
              setWorkspace((prev) => ({
                ...prev,
                teams: nextTeams,
                updatedAt: new Date().toISOString(),
              }))
            }
            onGenerateFixtures={(payload) => {
              setWorkspace((prev) => ({
                ...prev,
                config: payload.config,
                teams: payload.teams,
                groups: payload.groups,
                leagueMatches: payload.leagueMatches,
                leagueCompletedConfirmed:
                  payload.targetSection === 'match_schedule'
                    ? false
                    : prev.leagueCompletedConfirmed,
                knockoutMatches:
                  payload.knockoutMatches !== undefined
                    ? payload.knockoutMatches
                    : prev.knockoutMatches,
                knockoutFormat: payload.knockoutFormat || prev.knockoutFormat,
                knockoutSourceLabel:
                  payload.knockoutSourceLabel || prev.knockoutSourceLabel,
                updatedAt: new Date().toISOString(),
              }));
              setActiveSection(payload.targetSection);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onAddCustomMatch={handleAddCustomMatch}
          />
        )}

        {activeSection === 'match_schedule' && (
          <MatchScheduleView
            config={workspace.config}
            groups={workspace.groups}
            matches={workspace.leagueMatches}
            onUpdateMatch={handleUpdateMatch}
            onGoToGenerator={() => setActiveSection('fixture_generator')}
            onGoToPointsTable={() => setActiveSection('points_table')}
          />
        )}

        {activeSection === 'points_table' && (
          <PointsTableView
            config={workspace.config}
            teams={workspace.teams}
            groups={workspace.groups}
            leagueMatches={workspace.leagueMatches}
            leagueCompletedConfirmed={workspace.leagueCompletedConfirmed}
            progressSteps={tournamentProgress.steps}
            championName={tournamentProgress.championName}
            onUpdateConfig={handleUpdateWorkspaceConfig}
            onToggleLeagueConfirmed={handleToggleLeagueConfirmed}
            onQualifyToPlayoff={handleQualifyToPlayoff}
            onGoToSchedule={() => setActiveSection('match_schedule')}
          />
        )}

        {activeSection === 'knockout_stage' && (
          <KnockoutStageView
            config={workspace.config}
            teams={workspace.teams}
            groups={workspace.groups}
            leagueMatches={workspace.leagueMatches}
            leagueCompletedConfirmed={workspace.leagueCompletedConfirmed}
            knockoutMatches={workspace.knockoutMatches}
            knockoutFormat={workspace.knockoutFormat}
            knockoutSourceLabel={workspace.knockoutSourceLabel}
            progressSteps={tournamentProgress.steps}
            championName={tournamentProgress.championName}
            runnerUpName={tournamentProgress.runnerUpName}
            latestLotteryDraw={currentDraw}
            onToggleLeagueConfirmed={handleToggleLeagueConfirmed}
            onGenerateBracket={(payload) =>
              setWorkspace((prev) => ({
                ...prev,
                knockoutMatches: payload.matches,
                knockoutFormat: payload.format,
                knockoutSourceLabel: payload.sourceLabel,
                updatedAt: new Date().toISOString(),
              }))
            }
            onUpdateKnockoutMatch={handleUpdateKnockoutMatch}
          />
        )}

        {activeSection === 'tournament_results' && (
          <TournamentResultsView
            workspace={workspace}
            progressSteps={tournamentProgress.steps}
            championName={tournamentProgress.championName}
            archive={archive}
            onSaveSnapshot={handleSaveSnapshot}
            onLoadArchive={(entry) => {
              setWorkspace(entry.workspace);
              setActiveSection('match_schedule');
            }}
            onDeleteArchive={(id) =>
              setArchive((prev) => prev.filter((item) => item.id !== id))
            }
          />
        )}
      </main>

      <Footer />

      <HistoryModal
        open={historyModalOpen}
        history={history}
        onClose={() => setHistoryModalOpen(false)}
        onOpenDraw={(draw) => {
          setCurrentDraw(draw);
          setActiveView('results');
          setActiveSection('lottery');
        }}
        onDeleteDraw={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
      />
    </div>
  );
}
