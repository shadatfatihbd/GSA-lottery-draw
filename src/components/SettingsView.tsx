import { useState } from 'react';
import { Check, Download, RotateCcw, Trash2 } from 'lucide-react';
import { AppSettings } from '../types/tournament';
import { exportFullBackupJson } from '../utils/storage';
import { ConfirmModal } from './ConfirmModal';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (settings: AppSettings) => void;
  onClearAllData: () => void;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onClearAllData,
}: SettingsViewProps) {
  const [savedNotice, setSavedNotice] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleField = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    onUpdateSettings({ ...settings, [key]: value });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleDownloadBackup = () => {
    const json = exportFullBackupJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ghopkhali-sports-lottery-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Application Settings</h2>
          <p className="mt-1 text-sm text-slate-400">
            Configure defaults, lottery animation pacing, and local storage backups.
          </p>
        </div>
        {savedNotice && (
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
            <Check size={14} />
            <span>Saved automatically</span>
          </div>
        )}
      </div>

      {/* General & Lottery Preferences */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-5">
        <h3 className="font-display text-base font-semibold text-white border-b border-slate-800 pb-3">
          Organizer & Lottery Engine Defaults
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Default Host / Organizer Name
            </label>
            <input
              type="text"
              value={settings.defaultOrganizer}
              onChange={(e) => handleField('defaultOrganizer', e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Default Team Naming Mode
            </label>
            <select
              value={settings.defaultTeamNamingMode}
              onChange={(e) =>
                handleField('defaultTeamNamingMode', e.target.value as 'numeric' | 'arena')
              }
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="numeric">Numeric (Team 01, Team 02, ...)</option>
              <option value="arena">Arena Sports Presets (Arena Lions, Warriors, ...)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Lottery Reveal Animation Speed
            </label>
            <select
              value={settings.animationSpeed}
              onChange={(e) =>
                handleField(
                  'animationSpeed',
                  e.target.value as 'normal' | 'fast' | 'instant'
                )
              }
              className="w-full rounded-md border border-slate-700 bg-[#080D17] px-3.5 py-2.5 text-sm text-white focus:border-[#D4AF37] focus:outline-none"
            >
              <option value="normal">Ceremonial Stage (1.9s)</option>
              <option value="fast">Fast Reveal (0.9s)</option>
              <option value="instant">Instant Allocation (No Delay)</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-start gap-3 rounded-md border border-slate-800 bg-[#080D17] p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.confirmBeforeRedraw}
              onChange={(e) => handleField('confirmBeforeRedraw', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#D4AF37]"
            />
            <div>
              <div className="text-xs font-semibold text-white">
                Confirm Before Re-Drawing Active Lottery
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Displays a confirmation dialog before overwriting an active draw.
              </div>
            </div>
          </label>

          <label className="flex items-start gap-3 rounded-md border border-slate-800 bg-[#080D17] p-3.5 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.autoSaveHistory}
              onChange={(e) => handleField('autoSaveHistory', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#D4AF37]"
            />
            <div>
              <div className="text-xs font-semibold text-white">
                Automatically Save Every Generated Draw to History
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Keeps a persistent local storage record of all draws for future PDF/PNG exports.
              </div>
            </div>
          </label>
        </div>
      </section>

      {/* Data & Backup Management */}
      <section className="rounded-md border border-slate-800 bg-[#0B1220] p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-white border-b border-slate-800 pb-3">
          Local Storage & Backup Management
        </h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          All tournament setups, player rosters, draw results, and history are stored locally in your browser without external APIs or paid services.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-700 bg-[#080D17] hover:border-[#D4AF37]/50 text-xs font-medium text-slate-200 transition-colors"
          >
            <Download size={14} className="text-[#D4AF37]" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 text-xs font-medium text-red-300 transition-colors"
          >
            <Trash2 size={14} />
            <span>Reset All Local Data</span>
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset All Local Data?"
        description="This will erase all saved tournaments, registered players, lottery history, and custom settings from this browser."
        confirmLabel="Reset Everything"
        destructive
        onConfirm={() => {
          onClearAllData();
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
}
