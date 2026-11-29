import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Edit3,
  GitBranch,
  Layers,
  Lock,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  SAMPLE_PLAYER_NAMES,
  SPORT_CATEGORIES,
  TEAM_SIZE_OPTIONS,
} from '../constants/sports';
import {
  RemainderStrategy,
  SportCategory,
  TeamSize,
  TournamentConfig,
} from '../types/tournament';
import { AppSection } from '../types/tournamentSystem';
import {
  calculateTeams,
  parsePlayerLines,
  parsePlayersFromFileText,
} from '../utils/lotteryEngine';

interface LotteryBuilderProps {
  config: TournamentConfig;
  playersText: string;
  isDrawing: boolean;
  drawError: string | null;
  isAdmin: boolean;
  hasPublishedDraw?: boolean;
  onChangeConfig: (next: TournamentConfig) => void;
  onChangePlayersText: (nextText: string) => void;
  onRunLottery: () => void;
  onSelectSection?: (section: AppSection) => void;
  onViewPublishedResults?: () => void;
  onRequestAdminLogin?: () => void;
}

const TOURNAMENT_TOOLS: Array<{
  id: AppSection;
  title: string;
  subtitle: string;
  icon: typeof Layers;
}> = [
  {
    id: 'fixture_generator',
    title: 'Fixture Generator',
    subtitle: 'Round Robin, Group Stage & Knockout',
    icon: Layers,
  },
  {
    id: 'match_schedule',
    title: 'Match Schedule',
    subtitle: 'Enter scores, dates & venues',
    icon: Calendar,
  },
  {
    id: 'points_table',
    title: 'Points Table',
    subtitle: 'Live standings & Top 4 qualification',
    icon: Trophy,
  },
  {
    id: 'knockout_stage',
    title: 'Playoff & Knockout',
    subtitle: 'ECC Top 4 Q1 / Eliminator / Final',
    icon: GitBranch,
  },
];

export function LotteryBuilder({
  config,
  playersText,
  isDrawing,
  drawError,
  isAdmin,
  hasPublishedDraw = false,
  onChangeConfig,
  onChangePlayersText,
  onRunLottery,
  onSelectSection,
  onViewPublishedResults,
  onRequestAdminLogin,
}: LotteryBuilderProps) {
  const [showIndividualEditor, setShowIndividualEditor] = useState(false);
  const [quickAddName, setQuickAddName] = useState('');
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingValue, setEditingValue] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const playerNames = useMemo(() => parsePlayerLines(playersText), [playersText]);

  const calculation = useMemo(
    () =>
      calculateTeams(
        playerNames.length,
        config.playersPerTeam,
        config.remainderStrategy
      ),
    [playerNames.length, config.playersPerTeam, config.remainderStrategy]
  );

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    playerNames.forEach((n) => {
      const key = n.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries())
      .filter(([, count]) => count > 1)
      .map(([name]) => name);
  }, [playerNames]);

  const updateField = <K extends keyof TournamentConfig>(
    key: K,
    value: TournamentConfig[K]
  ) => {
    onChangeConfig({ ...config, [key]: value });
  };

  const handleLoadSample = () => {
    onChangePlayersText(SAMPLE_PLAYER_NAMES.join('\n'));
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickAddName.trim();
    if (!clean) return;
    onChangePlayersText(playersText.trim() ? `${playersText.trim()}\n${clean}` : clean);
    setQuickAddName('');
  };

  const handleRemovePlayerAt = (index: number) => {
    const updated = playerNames.filter((_, i) => i !== index);
    onChangePlayersText(updated.join('\n'));
  };

  const handleSaveEditAt = (index: number) => {
    const clean = editingValue.trim();
    if (!clean) return;
    const updated = playerNames.map((n, i) => (i === index ? clean : n));
    onChangePlayersText(updated.join('\n'));
    setEditingIndex(null);
  };

  const handleRemoveDuplicates = () => {
    const seen = new Set<string>();
    const unique: string[] = [];
    playerNames.forEach((name) => {
      const key = name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(name);
      }
    });
    onChangePlayersText(unique.join('\n'));
  };

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const imported = parsePlayersFromFileText(text, file.name);
    if (imported.length > 0) {
      const merged = playersText.trim()
        ? `${playersText.trim()}\n${imported.join('\n')}`
        : imported.join('\n');
      onChangePlayersText(merged);
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-5 sm:space-y-7 animate-page-enter">
      {/* Compact Apple-Inspired Hero Header */}
      <section className="space-y-1.5 sm:space-y-2">
        <div className="text-[11px] sm:text-xs font-medium text-[#D4AF37]">
          ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena
        </div>
        <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight text-balance">
          Automatic Random Sports Team Lottery
        </h1>
        <p className="text-xs sm:text-sm lg:text-base text-slate-400 max-w-2xl leading-relaxed">
          {isAdmin
            ? 'Enter tournament details, paste your player list, select 2 to 11 players per team, and run an interactive team draw.'
            : 'Public read-only view of registered tournament details and players. Sign in as administrator to edit players or run a new lottery draw.'}
        </p>
      </section>

      {!isAdmin && (
        <section className="apple-glass rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-200">
            <Lock size={15} className="text-[#D4AF37] shrink-0" />
            <span>
              Public Read-Only Mode — Sign in as Admin to manage players or run the lottery.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {hasPublishedDraw && onViewPublishedResults && (
              <button
                type="button"
                onClick={onViewPublishedResults}
                className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-semibold text-[#F5D76E] transition-colors whitespace-nowrap"
              >
                View Published Draw
              </button>
            )}
            {onRequestAdminLogin && (
              <button
                type="button"
                onClick={onRequestAdminLogin}
                className="px-3.5 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] text-[#05070E] text-xs font-bold transition-colors whitespace-nowrap"
              >
                Admin Sign In
              </button>
            )}
          </div>
        </section>
      )}

      {/* Main Responsive Workspace Grid: 1-Col Mobile/Tablet, 2-Col Balanced Desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* PRIMARY LEFT COLUMN: Tournament Info & Player Input */}
        <div className="lg:col-span-7 space-y-4 sm:space-y-6 min-w-0">
          {/* STEP 1 — TOURNAMENT INFORMATION */}
          <section className="apple-glass rounded-2xl p-4 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-sm sm:text-lg font-semibold text-white">
                Step 1 — Tournament Information
              </h2>
              <span className="text-xs text-slate-400 shrink-0">Details</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <div className="min-w-0">
                <label
                  htmlFor="tournament-name"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Tournament Name
                </label>
                <input
                  id="tournament-name"
                  type="text"
                  readOnly={!isAdmin}
                  value={config.tournamentName}
                  onChange={(e) => isAdmin && updateField('tournamentName', e.target.value)}
                  placeholder="e.g., ECC Football Championship"
                  className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none transition-colors read-only:opacity-80"
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="lottery-title"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Lottery Title (Optional)
                </label>
                <input
                  id="lottery-title"
                  type="text"
                  readOnly={!isAdmin}
                  value={config.lotteryTitle}
                  onChange={(e) => isAdmin && updateField('lotteryTitle', e.target.value)}
                  placeholder="e.g., Official Team Allocation Draw"
                  className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none transition-colors read-only:opacity-80"
                />
              </div>

              <div className="sm:col-span-2 min-w-0">
                <label className="block text-xs font-medium text-slate-300 mb-2">
                  Sport Name
                </label>
                <div className="grid grid-cols-2 min-[420px]:grid-cols-3 sm:grid-cols-5 gap-2">
                  {SPORT_CATEGORIES.map((sport: SportCategory) => {
                    const selected = config.sportCategory === sport;
                    return (
                      <button
                        key={sport}
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => updateField('sportCategory', sport)}
                        className={`px-2.5 py-2.5 min-h-[40px] rounded-xl border text-xs sm:text-sm font-medium transition-all active:scale-[0.98] whitespace-nowrap truncate disabled:cursor-default ${
                          selected
                            ? 'border-[#D4AF37]/70 bg-[#D4AF37]/15 text-[#F5D76E]'
                            : 'border-white/[0.08] bg-black/30 text-slate-300 hover:border-white/20 hover:text-white disabled:opacity-60'
                        }`}
                      >
                        {sport}
                      </button>
                    );
                  })}
                </div>

                {config.sportCategory === 'Other' && (
                  <input
                    type="text"
                    readOnly={!isAdmin}
                    value={config.customSportName}
                    onChange={(e) => isAdmin && updateField('customSportName', e.target.value)}
                    placeholder="Enter custom sport name (e.g., Volleyball, Kabaddi, Tennis)"
                    className="mt-3 w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none transition-colors read-only:opacity-80"
                  />
                )}
              </div>
            </div>
          </section>

          {/* STEP 2 — PLAYER ENTRY */}
          <section className="apple-glass rounded-2xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex flex-col min-[420px]:flex-row min-[420px]:items-center min-[420px]:justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-lg font-semibold text-white">
                  Step 2 — Player Entry
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Paste or type player names below. Each line represents one player.
                </p>
              </div>
              <div className="font-mono text-xs sm:text-sm font-semibold text-[#F5D76E] tabular-nums whitespace-nowrap shrink-0">
                Total Players: {playerNames.length}
              </div>
            </div>

            {/* Responsive Toolbar (Admin Only Mutations) */}
            {isAdmin && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-medium text-[#F5D76E] transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <Sparkles size={13} />
                    <span>Load 12 Sample Players</span>
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.txt,text/csv,text/plain"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <Upload size={13} />
                    <span>Import CSV / TXT</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowIndividualEditor((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border text-xs font-medium transition-all active:scale-[0.98] whitespace-nowrap ${
                      showIndividualEditor
                        ? 'border-[#D4AF37]/70 bg-[#D4AF37]/15 text-[#F5D76E]'
                        : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-200'
                    }`}
                  >
                    <Edit3 size={13} />
                    <span>{showIndividualEditor ? 'Hide Editor' : 'Edit Individual Names'}</span>
                  </button>
                </div>

                {playerNames.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangePlayersText('')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[38px] rounded-xl border border-red-500/25 bg-red-500/[0.08] hover:bg-red-500/[0.16] text-xs font-medium text-red-300 transition-all active:scale-[0.98] whitespace-nowrap"
                  >
                    <Trash2 size={13} />
                    <span>Clear All</span>
                  </button>
                )}
              </div>
            )}

            {/* Large Player-Name Textarea */}
            <textarea
              readOnly={!isAdmin}
              value={playersText}
              onChange={(e) => isAdmin && onChangePlayersText(e.target.value)}
              placeholder={
                isAdmin
                  ? 'Shadat Fatih\nSohag Khan\nMusa Jomaddar\nAl Amin\nImran Raj\nSabbir Rahman\nMizan Gazi\nAfan\nBony Amin\nHasan Ali\nRifat\nRakib'
                  : 'No registered players published in Google Sheets yet.'
              }
              aria-label="Player names list, one player per line"
              className="w-full h-48 sm:h-60 lg:h-[300px] rounded-xl border border-white/[0.1] bg-black/35 px-3.5 sm:px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none leading-relaxed font-sans transition-colors resize-y read-only:opacity-85"
            />

            {isAdmin && duplicateNames.length > 0 && (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-amber-400 shrink-0" />
                  <span>
                    Duplicate name{duplicateNames.length > 1 ? 's' : ''} found in list. You can keep them or remove duplicates automatically.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleRemoveDuplicates}
                  className="px-3 py-1.5 rounded-lg border border-amber-400/40 hover:bg-amber-500/20 font-semibold whitespace-nowrap self-start sm:self-auto transition-colors"
                >
                  Remove Duplicates
                </button>
              </div>
            )}

            {/* Optional Individual Name Editor */}
            {showIndividualEditor && (
              <div className="apple-subcard rounded-xl p-3.5 sm:p-4 space-y-3">
                <form onSubmit={handleQuickAdd} className="flex gap-2">
                  <input
                    type="text"
                    value={quickAddName}
                    onChange={(e) => setQuickAddName(e.target.value)}
                    placeholder="Add single player name..."
                    className="flex-1 min-w-0 min-h-[40px] rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[40px] rounded-xl bg-white hover:bg-slate-200 text-[#05070E] text-xs font-bold transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
                  >
                    <Plus size={14} />
                    <span>Add</span>
                  </button>
                </form>

                {playerNames.length > 0 && (
                  <div className="max-h-56 overflow-y-auto divide-y divide-white/[0.06] border border-white/[0.08] rounded-xl">
                    {playerNames.map((name, idx) => (
                      <div
                        key={`${idx}-${name}`}
                        className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <span className="font-mono text-slate-500 w-6 shrink-0 tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {editingIndex === idx ? (
                            <input
                              type="text"
                              value={editingValue}
                              onChange={(e) => setEditingValue(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleSaveEditAt(idx);
                                }
                              }}
                              className="flex-1 min-w-0 rounded-lg border border-[#D4AF37] bg-black/50 px-2 py-1 text-xs text-white focus:outline-none"
                            />
                          ) : (
                            <span className="text-slate-100 truncate">{name}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {editingIndex === idx ? (
                            <button
                              type="button"
                              onClick={() => handleSaveEditAt(idx)}
                              className="px-2.5 py-1 rounded-lg bg-[#D4AF37] text-[#05070E] font-semibold"
                            >
                              Save
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingIndex(idx);
                                setEditingValue(name);
                              }}
                              className="px-2.5 py-1 rounded-lg border border-white/10 text-slate-300 hover:text-white"
                            >
                              Edit
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePlayerAt(idx)}
                            className="px-2.5 py-1 rounded-lg border border-white/10 text-slate-400 hover:border-red-500/50 hover:text-red-400"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        {/* SECONDARY RIGHT COLUMN (STICKY ON DESKTOP): Team Size, Auto Calculation, Run Lottery & Tournament Tools */}
        <div className="lg:col-span-5 space-y-4 sm:space-y-6 lg:sticky lg:top-28 min-w-0">
          {/* STEP 3 — SELECT TEAM SIZE (STRICT 2 TO 11) */}
          <section className="apple-glass rounded-2xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <div className="min-w-0">
                <h2 className="font-display text-sm sm:text-lg font-semibold text-white">
                  Step 3 — Select Team Size
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
                  2 Players (min) to 11 Players (max) per team.
                </p>
              </div>
              <span className="font-mono text-xs sm:text-sm font-semibold text-[#F5D76E] tabular-nums shrink-0">
                {config.playersPerTeam}/Team
              </span>
            </div>

            <div className="grid grid-cols-2 min-[520px]:grid-cols-3 sm:grid-cols-5 lg:grid-cols-2 xl:grid-cols-3 gap-2">
              {TEAM_SIZE_OPTIONS.map((size: TeamSize) => {
                const active = config.playersPerTeam === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => updateField('playersPerTeam', size)}
                    className={`px-2 py-2.5 min-h-[42px] rounded-xl border text-[11px] min-[375px]:text-xs font-medium transition-all active:scale-[0.98] whitespace-nowrap truncate disabled:cursor-default ${
                      active
                        ? 'border-[#D4AF37] bg-[#D4AF37] text-[#05070E] font-bold shadow-sm'
                        : 'border-white/[0.08] bg-black/30 text-slate-200 hover:border-white/20 hover:text-white disabled:opacity-60'
                    }`}
                  >
                    {size} Players Per Team
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 4 — AUTOMATIC TEAM CALCULATION */}
          <section className="apple-glass rounded-2xl p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
              <h2 className="font-display text-sm sm:text-lg font-semibold text-white">
                Step 4 — Team Calculation
              </h2>
              <span className="text-xs text-slate-400 shrink-0">Auto-Calculated</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
              <div className="apple-subcard rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="text-[11px] text-slate-400 truncate">Players</div>
                <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
                  {calculation.totalPlayers}
                </div>
              </div>
              <div className="apple-subcard rounded-xl p-3 sm:p-3.5 min-w-0">
                <div className="text-[11px] text-slate-400 truncate">Team Size</div>
                <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-white tabular-nums">
                  {calculation.playersPerTeam}
                </div>
              </div>
              <div className="rounded-xl border border-[#D4AF37]/35 bg-[#D4AF37]/10 p-3 sm:p-3.5 min-w-0">
                <div className="text-[11px] text-[#F5D76E] truncate">Teams</div>
                <div className="mt-1 font-mono text-lg sm:text-xl font-bold text-[#F5D76E] tabular-nums">
                  {calculation.resultingTeamsCount}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 text-xs sm:text-sm text-slate-200 leading-relaxed">
              <CheckCircle2
                size={16}
                className={`shrink-0 mt-0.5 ${
                  calculation.canRun ? 'text-emerald-400' : 'text-slate-500'
                }`}
              />
              <span>{calculation.summaryText}</span>
            </div>

            {/* Non-divisible remainder handling options */}
            {!calculation.isDivisible && calculation.totalPlayers >= config.playersPerTeam && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-amber-200">
                  <AlertTriangle size={15} className="text-amber-400 shrink-0 mt-0.5" />
                  <span>{calculation.warningText}</span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-white">
                    Handle {calculation.remainder} remaining player
                    {calculation.remainder === 1 ? '' : 's'}:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
                    {(
                      [
                        {
                          id: 'reserve',
                          title: 'Keep as Reserve Players',
                          desc: `${calculation.fullTeams} full teams + ${calculation.remainder} reserve`,
                        },
                        {
                          id: 'extra_team',
                          title: 'Create Partial Final Team',
                          desc: `Team ${String(calculation.fullTeams + 1).padStart(2, '0')} gets ${calculation.remainder} player${calculation.remainder === 1 ? '' : 's'}`,
                        },
                        {
                          id: 'balance',
                          title: 'Balance Across Teams',
                          desc:
                            config.playersPerTeam < 11
                              ? 'Distribute extra players evenly (+1 max)'
                              : 'Max 11/team reached (uses Reserve)',
                        },
                      ] as Array<{ id: RemainderStrategy; title: string; desc: string }>
                    ).map((opt) => {
                      const active = config.remainderStrategy === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateField('remainderStrategy', opt.id)}
                          className={`text-left rounded-xl border p-2.5 transition-all active:scale-[0.98] ${
                            active
                              ? 'border-[#D4AF37]/80 bg-black/50 text-white'
                              : 'border-white/[0.08] bg-black/25 text-slate-300 hover:border-white/20'
                          }`}
                        >
                          <div className="text-xs font-semibold text-[#F5D76E]">{opt.title}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {calculation.totalPlayers > 0 && calculation.totalPlayers < config.playersPerTeam && (
              <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 flex items-center gap-2 text-xs text-amber-200">
                <AlertTriangle size={15} className="text-amber-400 shrink-0" />
                <span>{calculation.warningText}</span>
              </div>
            )}
          </section>

          {/* STEP 5 — RUN LOTTERY */}
          <section className="apple-glass-gold rounded-2xl p-4 sm:p-6 space-y-3">
            {drawError && (
              <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300 flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0" />
                <span>{drawError}</span>
              </div>
            )}

            {isAdmin ? (
              <button
                type="button"
                disabled={!calculation.canRun || isDrawing}
                onClick={onRunLottery}
                className="w-full min-h-[52px] py-3.5 px-5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#05070E] font-display text-base sm:text-lg font-bold tracking-tight inline-flex items-center justify-center gap-2.5 transition-all active:scale-[0.99] shadow-lg shadow-[#D4AF37]/15"
              >
                <Shuffle size={19} strokeWidth={2.3} className={isDrawing ? 'animate-spin' : ''} />
                <span>{isDrawing ? 'Drawing...' : 'Run Lottery'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestAdminLogin}
                className="w-full min-h-[52px] py-3.5 px-5 rounded-xl border border-[#D4AF37]/50 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#F5D76E] font-display text-sm sm:text-base font-bold tracking-tight inline-flex items-center justify-center gap-2.5 transition-all"
              >
                <Lock size={17} />
                <span>Admin Sign In Required to Run Lottery</span>
              </button>
            )}

            <p className="text-center text-[11px] sm:text-xs text-slate-400">
              All {playerNames.length} players will be randomly shuffled with zero duplicates and zero silent omissions.
            </p>
          </section>

          {/* COMPACT TOURNAMENT MANAGEMENT TOOLS QUICK ACCESS */}
          {onSelectSection && (
            <section className="apple-glass rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
                <h3 className="font-display text-xs sm:text-sm font-semibold text-white">
                  Tournament Management Tools
                </h3>
                <span className="text-[11px] text-slate-400">ECC Suite</span>
              </div>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2">
                {TOURNAMENT_TOOLS.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => onSelectSection(tool.id)}
                      className="apple-subcard rounded-xl p-3 text-left hover:border-[#D4AF37]/40 hover:bg-white/[0.04] transition-all active:scale-[0.98] flex items-center justify-between gap-2 group"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white group-hover:text-[#F5D76E] transition-colors flex items-center gap-1.5 truncate">
                          <Icon size={13} className="text-[#D4AF37] shrink-0" />
                          <span className="truncate">{tool.title}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {tool.subtitle}
                        </div>
                      </div>
                      <ArrowRight
                        size={13}
                        className="text-slate-500 group-hover:text-[#F5D76E] shrink-0 transition-transform group-hover:translate-x-0.5"
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
