import { useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HistoryModal } from './components/HistoryModal';
import { LotteryBuilder } from './components/LotteryBuilder';
import { LotteryResults } from './components/LotteryResults';
import { LotteryDraw, TournamentConfig } from './types/tournament';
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

export default function App() {
  const [config, setConfig] = useState<TournamentConfig>(() => loadConfig());
  const [playersText, setPlayersText] = useState<string>(() => loadPlayersText());
  const [currentDraw, setCurrentDraw] = useState<LotteryDraw | null>(() => loadLatestDraw());
  const [history, setHistory] = useState<LotteryDraw[]>(() => loadDrawHistory());
  const [activeView, setActiveView] = useState<'builder' | 'results'>('builder');
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawError, setDrawError] = useState<string | null>(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);

  // Open shared URL hash draw (#draw=...) directly on Results page
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash.startsWith('#draw=')) {
        const decoded = decodeDrawFromShareHash(window.location.hash);
        if (decoded) {
          setCurrentDraw(decoded);
          setActiveView('results');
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
      // Replace previous result only after new draw is completed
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
    // Re-draw using the current roster if available; fallback to players inside currentDraw
    const currentNames = parsePlayerLines(playersText);
    if (currentNames.length >= config.playersPerTeam) {
      executeDraw(true);
      return;
    }

    // If opened via shared link where textarea is empty, rebuild names from currentDraw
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

  const handleHeaderPrimaryAction = () => {
    if (activeView === 'results') {
      setActiveView('builder');
      return;
    }
    if (currentDraw) {
      setActiveView('results');
      return;
    }
    executeDraw(true);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#060911] text-slate-100">
      <Header
        activeView={activeView}
        hasDraw={Boolean(currentDraw)}
        historyCount={history.length}
        onSelectView={setActiveView}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onPrimaryAction={handleHeaderPrimaryAction}
      />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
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
          <LotteryResults
            draw={currentDraw}
            isRedrawing={isDrawing}
            onRedraw={handleRedraw}
            onBackToSetup={() => setActiveView('builder')}
          />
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
      </main>

      <Footer />

      <HistoryModal
        open={historyModalOpen}
        history={history}
        onClose={() => setHistoryModalOpen(false)}
        onOpenDraw={(draw) => {
          setCurrentDraw(draw);
          setActiveView('results');
        }}
        onDeleteDraw={(id) => setHistory((prev) => prev.filter((item) => item.id !== id))}
      />
    </div>
  );
}
