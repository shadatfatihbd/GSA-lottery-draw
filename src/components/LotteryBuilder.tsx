import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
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
  onChangeConfig: (next: TournamentConfig) => void;
  onChangePlayersText: (nextText: string) => void;
  onRunLottery: () => void;
}

export function LotteryBuilder({
  config,
  playersText,
  isDrawing,
  drawError,
  onChangeConfig,
  onChangePlayersText,
  onRunLottery,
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
    <div className="space-y-6">
      {/* Compact Hero Title */}
      <section className="border-b border-slate-800/90 pb-5">
        <div className="text-xs font-medium tracking-wider uppercase text-[#D4AF37]">
          ECC Sports Tournament Management · Hosted by Ghopkhali Sports Arena
        </div>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance">
          Automatic Random Sports Team Lottery
        </h1>
        <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
          Enter tournament details, paste your player list, select 2 to 11 players per team, and generate randomized teams instantly.
        </p>
      </section>

      {/* STEP 1 — TOURNAMENT INFORMATION */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white">
            Step 1 — Tournament Information
          </h2>
          <span className="font-mono text-xs text-slate-400">Details</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="tournament-name"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Tournament Name
            </label>
            <input
              id="tournament-name"
              type="text"
              value={config.tournamentName}
              onChange={(e) => updateField('tournamentName', e.target.value)}
              placeholder="e.g., GSA Football Challenge"
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="lottery-title"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Lottery Title (Optional)
            </label>
            <input
              id="lottery-title"
              type="text"
              value={config.lotteryTitle}
              onChange={(e) => updateField('lotteryTitle', e.target.value)}
              placeholder="e.g., Official Team Allocation Draw"
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Sport Name
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {SPORT_CATEGORIES.map((sport: SportCategory) => {
                const selected = config.sportCategory === sport;
                return (
                  <button
                    key={sport}
                    type="button"
                    onClick={() => updateField('sportCategory', sport)}
                    className={`px-3 py-2.5 rounded-md border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      selected
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                        : 'border-slate-800 bg-[#080D17] text-slate-300 hover:border-slate-700 hover:text-white'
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
                value={config.customSportName}
                onChange={(e) => updateField('customSportName', e.target.value)}
                placeholder="Enter custom sport name (e.g., Volleyball, Kabaddi, Tennis)"
                className="mt-3 w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            )}
          </div>
        </div>
      </section>

      {/* STEP 2 — PLAYER ENTRY */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              Step 2 — Player Entry
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Paste or type player names below. Each line automatically represents one player.
            </p>
          </div>
          <div className="font-mono text-sm font-bold text-[#F5D76E] tabular-nums whitespace-nowrap">
            Total Players: {playerNames.length}
          </div>
        </div>

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-xs font-medium text-[#F5D76E] transition-colors whitespace-nowrap"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
            >
              <Upload size={13} />
              <span>Import CSV / TXT</span>
            </button>

            <button
              type="button"
              onClick={() => setShowIndividualEditor((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                showIndividualEditor
                  ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#F5D76E]'
                  : 'border-slate-700 bg-[#080D17] hover:border-slate-600 text-slate-200'
              }`}
            >
              <Edit3 size={13} />
              <span>{showIndividualEditor ? 'Hide Name Editor' : 'Add / Edit Individual Names'}</span>
            </button>
          </div>

          {playerNames.length > 0 && (
            <button
              type="button"
              onClick={() => onChangePlayersText('')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-300 transition-colors whitespace-nowrap"
            >
              <Trash2 size={13} />
              <span>Clear All</span>
            </button>
          )}
        </div>

        {/* Large Player-Name Textarea */}
        <textarea
          rows={10}
          value={playersText}
          onChange={(e) => onChangePlayersText(e.target.value)}
          placeholder={
            'Shadat Fatih\nSohag Khan\nMusa Jomaddar\nAl Amin\nImran Raj\nSabbir Rahman\nMizan Gazi\nAfan\nBony Amin\nHasan Ali\nRifat\nRakib'
          }
          aria-label="Player names list, one player per line"
          className="w-full rounded-md border border-slate-700 bg-[#080D17] px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none leading-relaxed font-sans"
        />

        {duplicateNames.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} className="text-amber-400 shrink-0" />
              <span>
                Duplicate name{duplicateNames.length > 1 ? 's' : ''} found in list. You can keep them or remove duplicates automatically.
              </span>
            </div>
            <button
              type="button"
              onClick={handleRemoveDuplicates}
              className="px-3 py-1 rounded border border-amber-400/50 hover:bg-amber-500/20 font-semibold whitespace-nowrap self-start sm:self-auto"
            >
              Remove Duplicates
            </button>
          </div>
        )}

        {/* Optional Individual Name Editor */}
        {showIndividualEditor && (
          <div className="rounded-md border border-slate-800 bg-[#080D17] p-4 space-y-3">
            <form onSubmit={handleQuickAdd} className="flex gap-2">
              <input
                type="text"
                value={quickAddName}
                onChange={(e) => setQuickAddName(e.target.value)}
                placeholder="Add single player name..."
                className="flex-1 rounded-md border border-slate-700 bg-[#0B1220] px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-100 hover:bg-white text-[#060911] text-xs font-bold transition-colors whitespace-nowrap"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </form>

            {playerNames.length > 0 && (
              <div className="max-h-56 overflow-y-auto divide-y divide-slate-800/80 border border-slate-800 rounded-md">
                {playerNames.map((name, idx) => (
                  <div
                    key={`${idx}-${name}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
                          className="flex-1 rounded border border-[#D4AF37] bg-[#0B1220] px-2 py-1 text-xs text-white focus:outline-none"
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
                          className="px-2 py-1 rounded bg-[#D4AF37] text-[#060911] font-semibold"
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
                          className="px-2 py-1 rounded border border-slate-700 text-slate-300 hover:text-white"
                        >
                          Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemovePlayerAt(idx)}
                        className="px-2 py-1 rounded border border-slate-700 text-slate-400 hover:border-red-500 hover:text-red-400"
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

      {/* STEP 3 — SELECT TEAM SIZE (STRICT 2 TO 11) */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold text-white">
              Step 3 — Select Team Size
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose between 2 Players Per Team (minimum) and 11 Players Per Team (maximum).
            </p>
          </div>
          <span className="font-mono text-xs sm:text-sm font-semibold text-[#F5D76E] tabular-nums">
            {config.playersPerTeam} Players / Team
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {TEAM_SIZE_OPTIONS.map((size: TeamSize) => {
            const active = config.playersPerTeam === size;
            return (
              <button
                key={size}
                type="button"
                onClick={() => updateField('playersPerTeam', size)}
                className={`px-3 py-3 rounded-md border text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#D4AF37] bg-[#D4AF37] text-[#060911]'
                    : 'border-slate-800 bg-[#080D17] text-slate-200 hover:border-slate-600 hover:text-white'
                }`}
              >
                {size} Players Per Team
              </button>
            );
          })}
        </div>
      </section>

      {/* STEP 4 — AUTOMATIC TEAM CALCULATION */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="font-display text-base sm:text-lg font-bold text-white">
            Step 4 — Automatic Team Calculation
          </h2>
          <span className="font-mono text-xs text-slate-400">Auto-Calculated</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-md border border-slate-800 bg-[#080D17] p-4">
            <div className="text-xs text-slate-400">Total Players</div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {calculation.totalPlayers}
            </div>
          </div>
          <div className="rounded-md border border-slate-800 bg-[#080D17] p-4">
            <div className="text-xs text-slate-400">Team Size</div>
            <div className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
              {calculation.playersPerTeam} Players
            </div>
          </div>
          <div className="rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 p-4">
            <div className="text-xs text-[#F5D76E]">Automatically Generated Teams</div>
            <div className="mt-1 font-mono text-2xl font-bold text-[#F5D76E] tabular-nums">
              {calculation.resultingTeamsCount} Team
              {calculation.resultingTeamsCount === 1 ? '' : 's'}
            </div>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-sm text-slate-200">
          <CheckCircle2
            size={17}
            className={`shrink-0 mt-0.5 ${
              calculation.canRun ? 'text-emerald-400' : 'text-slate-500'
            }`}
          />
          <span>{calculation.summaryText}</span>
        </div>

        {/* Non-divisible remainder handling options */}
        {!calculation.isDivisible && calculation.totalPlayers >= config.playersPerTeam && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-4 space-y-3">
            <div className="flex items-start gap-2 text-xs sm:text-sm text-amber-200">
              <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
              <span>{calculation.warningText}</span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-white">
                Choose how to handle the {calculation.remainder} remaining player
                {calculation.remainder === 1 ? '' : 's'}:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                      className={`text-left rounded-md border p-3 transition-colors ${
                        active
                          ? 'border-[#D4AF37] bg-[#080D17] text-white'
                          : 'border-slate-800 bg-[#080D17]/70 text-slate-300 hover:border-slate-700'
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
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-center gap-2 text-xs text-amber-200">
            <AlertTriangle size={15} className="text-amber-400 shrink-0" />
            <span>{calculation.warningText}</span>
          </div>
        )}
      </section>

      {/* STEP 5 — RUN LOTTERY */}
      <section className="rounded-md border border-[#D4AF37]/40 bg-[#0B1220] p-5 sm:p-6 space-y-4">
        {drawError && (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-300 flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>{drawError}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!calculation.canRun || isDrawing}
          onClick={onRunLottery}
          className="w-full py-4 px-6 rounded-md bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-40 disabled:cursor-not-allowed text-[#060911] font-display text-base sm:text-lg font-extrabold tracking-wide uppercase inline-flex items-center justify-center gap-3 transition-colors"
        >
          <Shuffle size={20} strokeWidth={2.5} />
          <span>{isDrawing ? 'SHUFFLING PLAYERS & GENERATING TEAMS...' : 'RUN LOTTERY'}</span>
        </button>

        <p className="text-center text-xs text-slate-400">
          All {playerNames.length} players will be randomly shuffled with zero duplicates and zero silent omissions.
        </p>
      </section>
    </div>
  );
}
