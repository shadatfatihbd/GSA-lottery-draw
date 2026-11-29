import { FormEvent, useEffect, useState } from 'react';
import { AlertTriangle, Lock, LogIn, ShieldCheck, X } from 'lucide-react';
import { AdminSession, loginAdmin } from '../services/gasApi';

interface AdminLoginModalProps {
  open: boolean;
  sessionNotice?: string | null;
  onClose: () => void;
  onLoginSuccess: (session: AdminSession) => void;
}

export function AdminLoginModal({
  open,
  sessionNotice,
  onClose,
  onLoginSuccess,
}: AdminLoginModalProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, submitting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg(null);

    if (!password.trim()) {
      setErrorMsg('Please enter the administrator password.');
      return;
    }

    setSubmitting(true);
    try {
      const session = await loginAdmin(username, password);
      setPassword('');
      onLoginSuccess(session);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to authenticate with backend.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-login-title"
    >
      <div className="apple-glass-gold w-full max-w-md rounded-2xl overflow-hidden animate-page-enter">
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} className="text-[#F5D76E]" />
            </div>
            <div className="min-w-0">
              <h2
                id="admin-login-title"
                className="font-display text-base sm:text-lg font-semibold text-white truncate"
              >
                ECC Admin Sign In
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Verified by Google Apps Script Backend
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close admin sign in"
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors disabled:opacity-40"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">
          {sessionNotice && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              <span>{sessionNotice}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200 flex items-start gap-2">
              <AlertTriangle size={14} className="text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="admin-username"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Admin Username (Optional if password-only)
            </label>
            <input
              id="admin-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., admin"
              disabled={submitting}
              className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-medium text-slate-300 mb-1.5"
            >
              Admin Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter backend admin password"
                disabled={submitting}
                required
                className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none transition-colors"
              />
              <Lock
                size={15}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Public visitors have read-only access. Sign in as administrator to manage players, run lotteries, edit fixtures, enter scores, post announcements, and save settings.
          </p>

          <div className="pt-1 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 min-h-[42px] rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-50 text-[#05070E] text-xs font-bold transition-all active:scale-[0.98]"
            >
              <LogIn size={14} />
              <span>{submitting ? 'Verifying...' : 'Sign In as Admin'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
