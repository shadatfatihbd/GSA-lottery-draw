import { ChangeEvent, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  ClipboardPaste,
  Edit3,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { SAMPLE_PLAYER_NAMES } from '../constants/sports';
import { CapacityReport, Player } from '../types/tournament';
import {
  createNextPlayerCode,
  parseBulkPlayerNames,
  parsePlayersFromFileText,
} from '../utils/lotteryEngine';
import { ConfirmModal } from './ConfirmModal';

interface PlayersViewProps {
  players: Player[];
  capacity: CapacityReport;
  onChangePlayers: (players: Player[]) => void;
  onProceedToLottery: () => void;
}

export function PlayersView({
  players,
  capacity,
  onChangePlayers,
  onProceedToLottery,
}: PlayersViewProps) {
  const [singleName, setSingleName] = useState('');
  const [singleJersey, setSingleJersey] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editJersey, setEditJersey] = useState('');
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(null), 3500);
  };

  // Detect duplicate names (case-insensitive)
  const duplicateNamesSet = useMemo(() => {
    const counts = new Map<string, number>();
    players.forEach((p) => {
      const key = p.name.trim().toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    const dupes = new Set<string>();
    counts.forEach((count, key) => {
      if (count > 1) dupes.add(key);
    });
    return dupes;
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.playerCode.toLowerCase().includes(q) ||
        p.jerseyNumber.toLowerCase().includes(q)
    );
  }, [players, searchQuery]);

  const addPlayersBatch = (entries: Array<{ name: string; jerseyNumber?: string }>) => {
    const now = new Date().toISOString();
    const updated = [...players];
    let addedCount = 0;

    entries.forEach((entry) => {
      const cleanName = entry.name.trim();
      if (!cleanName) return;
      const code = createNextPlayerCode(updated);
      updated.push({
        id: `plr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        playerCode: code,
        name: cleanName,
        jerseyNumber: (entry.jerseyNumber || '').trim(),
        excluded: false,
        createdAt: now,
      });
      addedCount++;
    });

    if (addedCount > 0) {
      onChangePlayers(updated);
      notify(`Added ${addedCount} player${addedCount === 1 ? '' : 's'} to roster.`);
    }
  };

  const handleAddSingle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleName.trim()) return;
    addPlayersBatch([{ name: singleName, jerseyNumber: singleJersey }]);
    setSingleName('');
    setSingleJersey('');
  };

  const handleAddBulk = () => {
    const names = parseBulkPlayerNames(bulkText);
    if (names.length === 0) return;
    addPlayersBatch(names.map((name) => ({ name })));
    setBulkText('');
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setBulkText((prev) => (prev ? `${prev}\n${text}` : text));
        notify('Clipboard text pasted into bulk entry.');
      }
    } catch {
      notify('Clipboard read permission unavailable. Paste directly into the text box.');
    }
  };

  const handleFileImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parsePlayersFromFileText(text, file.name);
    if (parsed.length === 0) {
      notify('No valid player names found in the selected file.');
    } else {
      addPlayersBatch(parsed);
    }
    e.target.value = '';
  };

  const handleLoadSampleRoster = () => {
    const targetCount = Math.max(capacity.requiredPlayers, 20);
    const entries = Array.from({ length: targetCount }, (_, i) => {
      const base = SAMPLE_PLAYER_NAMES[i % SAMPLE_PLAYER_NAMES.length];
      const suffix = i >= SAMPLE_PLAYER_NAMES.length ? ` ${Math.floor(i / SAMPLE_PLAYER_NAMES.length) + 1}` : '';
      return {
        name: `${base}${suffix}`,
        jerseyNumber: String(i + 1),
      };
    });
    addPlayersBatch(entries);
  };

  const handleRemoveDuplicates = () => {
    const seen = new Set<string>();
    const deduped: Player[] = [];
    players.forEach((p) => {
      const key = p.name.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(p);
      }
    });
    const removed = players.length - deduped.length;
    onChangePlayers(deduped);
    notify(`Removed ${removed} duplicate player entr${removed === 1 ? 'y' : 'ies'}.`);
  };

  const startEdit = (player: Player) => {
    setEditingId(player.id);
    setEditName(player.name);
    setEditJersey(player.jerseyNumber);
  };

  const saveEdit = (id: string) => {
    if (!editName.trim()) return;
    onChangePlayers(
      players.map((p) =>
        p.id === id ? { ...p, name: editName.trim(), jerseyNumber: editJersey.trim() } : p
      )
    );
    setEditingId(null);
  };

  const toggleExcluded = (id: string) => {
    onChangePlayers(
      players.map((p) => (p.id === id ? { ...p, excluded: !p.excluded } : p))
    );
  };

  const deletePlayer = (id: string) => {
    onChangePlayers(players.filter((p) => p.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Player Management</h2>
          <p className="mt-1 text-sm text-slate-400">
            Register players individually, paste bulk rosters, or import CSV and TXT files.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleLoadSampleRoster}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-700 bg-[#0B1220] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
          >
            <Sparkles size={14} className="text-[#D4AF37]" />
            <span>Load Sample Roster</span>
          </button>
          <button
            type="button"
            onClick={onProceedToLottery}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <span>Proceed to Lottery</span>
          </button>
        </div>
      </div>

      {/* Registration Capacity Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="rounded-md border border-slate-800 bg-[#0B1220] p-4">
          <div className="text-xs text-slate-400">Total Registered</div>
          <div className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
            {capacity.totalRegistered}
          </div>
        </div>
        <div className="rounded-md border border-slate-800 bg-[#0B1220] p-4">
          <div className="text-xs text-slate-400">Eligible for Draw</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {capacity.eligibleCount}
          </div>
        </div>
        <div className="rounded-md border border-slate-800 bg-[#0B1220] p-4">
          <div className="text-xs text-slate-400">Required Players</div>
          <div className="mt-1 font-mono text-xl font-bold text-[#F5D76E] tabular-nums">
            {capacity.requiredPlayers}
          </div>
        </div>
        <div className="rounded-md border border-slate-800 bg-[#0B1220] p-4">
          <div className="text-xs text-slate-400">Excluded</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-300 tabular-nums">
            {capacity.excludedCount}
          </div>
        </div>
        <div className="rounded-md border border-slate-800 bg-[#0B1220] p-4 col-span-2 sm:col-span-1">
          <div className="text-xs text-slate-400">
            {capacity.shortfall > 0 ? 'Shortfall' : 'Surplus / Reserve'}
          </div>
          <div
            className={`mt-1 font-mono text-xl font-bold tabular-nums ${
              capacity.shortfall > 0 ? 'text-amber-400' : 'text-slate-200'
            }`}
          >
            {capacity.shortfall > 0 ? `-${capacity.shortfall}` : `+${capacity.surplus}`}
          </div>
        </div>
      </div>

      {statusNotice && (
        <div className="rounded-md border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-2.5 text-xs font-medium text-[#F5D76E]">
          {statusNotice}
        </div>
      )}

      {duplicateNamesSet.size > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-300">
          <div className="flex items-center gap-2">
            <AlertTriangle size={15} className="shrink-0" />
            <span>
              Duplicate player name{duplicateNamesSet.size > 1 ? 's' : ''} detected in the roster.
              Review highlighted rows or remove duplicates automatically.
            </span>
          </div>
          <button
            type="button"
            onClick={handleRemoveDuplicates}
            className="px-3 py-1.5 rounded border border-amber-400/50 hover:bg-amber-500/20 font-medium text-amber-200 whitespace-nowrap self-start sm:self-auto"
          >
            Remove Duplicates
          </button>
        </div>
      )}

      {/* Input Panels: Individual + Bulk & File Import */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Individual Add */}
        <form
          onSubmit={handleAddSingle}
          className="lg:col-span-5 rounded-md border border-slate-800 bg-[#0B1220] p-5 space-y-4"
        >
          <h3 className="font-display text-base font-semibold text-white">Add Individual Player</h3>
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Player Full Name
              </label>
              <input
                type="text"
                value={singleName}
                onChange={(e) => setSingleName(e.target.value)}
                placeholder="e.g., Shadat Fatih"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Jersey Number (Optional)
              </label>
              <input
                type="text"
                maxLength={4}
                value={singleJersey}
                onChange={(e) => setSingleJersey(e.target.value)}
                placeholder="e.g., 10"
                className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 font-mono text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#D4AF37] hover:bg-[#E2BF4C] text-[#060911] text-sm font-semibold transition-colors"
            >
              <Plus size={16} />
              <span>Add Player</span>
            </button>
          </div>

          <div className="pt-4 border-t border-slate-800 space-y-2">
            <div className="text-xs font-medium text-slate-300">Import from File (.CSV or .TXT)</div>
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
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs sm:text-sm font-medium text-slate-200 transition-colors"
            >
              <Upload size={15} className="text-[#D4AF37]" />
              <span>Upload CSV / TXT Player List</span>
            </button>
            <p className="text-[11px] text-slate-500">
              CSV supports Name, Jersey columns. TXT imports one player name per line.
            </p>
          </div>
        </form>

        {/* Bulk Add */}
        <div className="lg:col-span-7 rounded-md border border-slate-800 bg-[#0B1220] p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-white">
                Bulk Add / Paste Roster
              </h3>
              <button
                type="button"
                onClick={handlePasteClipboard}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-slate-700 bg-[#080D17] hover:border-slate-600 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
              >
                <ClipboardPaste size={13} />
                <span>Paste Clipboard</span>
              </button>
            </div>
            <textarea
              rows={7}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'Shadat\nSohag\nMusa\nAl Amin\nImran\nSabbir'}
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-3 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none font-sans leading-relaxed"
            />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <span className="text-xs text-slate-400">
              {parseBulkPlayerNames(bulkText).length} player line
              {parseBulkPlayerNames(bulkText).length === 1 ? '' : 's'} detected
            </span>
            <button
              type="button"
              onClick={handleAddBulk}
              disabled={parseBulkPlayerNames(bulkText).length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-slate-100 hover:bg-white disabled:opacity-40 disabled:cursor-not-allowed text-[#060911] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <Plus size={15} />
              <span>Add Bulk Players</span>
            </button>
          </div>
        </div>
      </div>

      {/* Registered Player Table */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 px-5 py-4 border-b border-slate-800">
          <h3 className="font-display text-base font-semibold text-white">
            Registered Player Roster ({players.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, ID, jersey..."
                className="w-full rounded-md border border-slate-700 bg-[#080D17] pl-8 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-[#D4AF37] focus:outline-none"
              />
            </div>
            {players.length > 0 && (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-300 transition-colors whitespace-nowrap"
              >
                <Trash2 size={13} />
                <span>Clear List</span>
              </button>
            )}
          </div>
        </div>

        {players.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm text-slate-300 font-medium">No players registered yet</p>
            <p className="text-xs text-slate-500">
              Add players individually, paste a multi-line list above, or upload a CSV / TXT file.
            </p>
          </div>
        ) : filteredPlayers.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No players match "{searchQuery}".
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080D17] text-xs font-medium text-slate-400">
                  <th className="px-5 py-3 w-12">#</th>
                  <th className="px-5 py-3">Player ID</th>
                  <th className="px-5 py-3">Player Name</th>
                  <th className="px-5 py-3">Jersey</th>
                  <th className="px-5 py-3">Draw Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredPlayers.map((player, index) => {
                  const isEditing = editingId === player.id;
                  const isDuplicate = duplicateNamesSet.has(player.name.trim().toLowerCase());

                  return (
                    <tr
                      key={player.id}
                      className={`transition-colors ${
                        player.excluded ? 'bg-slate-900/40 opacity-70' : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-500 tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {player.playerCode}
                      </td>
                      <td className="px-5 py-2.5">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="w-full max-w-xs rounded border border-[#D4AF37] bg-[#080D17] px-2.5 py-1 text-sm text-white focus:outline-none"
                          />
                        ) : (
                          <div className="flex items-center gap-2">
                            <span
                              className={`font-medium ${
                                player.excluded ? 'line-through text-slate-500' : 'text-white'
                              }`}
                            >
                              {player.name}
                            </span>
                            {isDuplicate && (
                              <span className="text-[11px] text-amber-400 font-medium">
                                (Duplicate)
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-300 tabular-nums">
                        {isEditing ? (
                          <input
                            type="text"
                            maxLength={4}
                            value={editJersey}
                            onChange={(e) => setEditJersey(e.target.value)}
                            className="w-20 rounded border border-[#D4AF37] bg-[#080D17] px-2 py-1 font-mono text-xs text-white focus:outline-none"
                          />
                        ) : player.jerseyNumber ? (
                          `#${player.jerseyNumber}`
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-xs whitespace-nowrap">
                        <span className={player.excluded ? 'text-amber-400' : 'text-emerald-400'}>
                          {player.excluded ? 'Excluded from Draw' : 'Eligible'}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                onClick={() => saveEdit(player.id)}
                                aria-label="Save player edit"
                                className="p-1.5 rounded border border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/15 transition-colors"
                              >
                                <Check size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                aria-label="Cancel edit"
                                className="p-1.5 rounded border border-slate-700 text-slate-400 hover:text-white transition-colors"
                              >
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleExcluded(player.id)}
                                title={player.excluded ? 'Include in Draw' : 'Exclude from Draw'}
                                aria-label={player.excluded ? 'Include in Draw' : 'Exclude from Draw'}
                                className="p-1.5 rounded border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white transition-colors"
                              >
                                {player.excluded ? <UserCheck size={14} /> : <Ban size={14} />}
                              </button>
                              <button
                                type="button"
                                onClick={() => startEdit(player)}
                                title="Edit Player"
                                aria-label="Edit Player"
                                className="p-1.5 rounded border border-slate-700 hover:border-[#D4AF37] text-slate-300 hover:text-[#D4AF37] transition-colors"
                              >
                                <Edit3 size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => deletePlayer(player.id)}
                                title="Delete Player"
                                aria-label="Delete Player"
                                className="p-1.5 rounded border border-slate-700 hover:border-red-500 text-slate-400 hover:text-red-400 transition-colors"
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmModal
        open={showClearConfirm}
        title="Clear All Registered Players?"
        description={`This will permanently remove all ${players.length} registered players from the active roster.`}
        confirmLabel="Clear Roster"
        destructive
        onConfirm={() => {
          onChangePlayers([]);
          setShowClearConfirm(false);
          notify('Player roster cleared.');
        }}
        onCancel={() => setShowClearConfirm(false)}
      />
    </div>
  );
}
