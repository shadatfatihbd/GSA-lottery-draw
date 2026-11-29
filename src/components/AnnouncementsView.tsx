import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Edit3,
  Lock,
  Megaphone,
  Pin,
  Plus,
  Trash2,
} from 'lucide-react';
import { Announcement, AnnouncementPriority } from '../types/tournamentSystem';

interface AnnouncementsViewProps {
  announcements: Announcement[];
  isAdmin: boolean;
  isSyncing: boolean;
  onSaveAnnouncements: (next: Announcement[]) => Promise<void>;
  onRequestAdminLogin: () => void;
}

const PRIORITY_META: Record<
  AnnouncementPriority,
  { label: string; badgeClass: string; cardClass: string }
> = {
  urgent: {
    label: 'Urgent Notice',
    badgeClass: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
    cardClass: 'apple-glass-gold',
  },
  important: {
    label: 'Important',
    badgeClass: 'border-[#D4AF37]/45 bg-[#D4AF37]/10 text-[#F5D76E]',
    cardClass: 'apple-glass',
  },
  normal: {
    label: 'Announcement',
    badgeClass: 'border-white/15 bg-white/[0.05] text-slate-300',
    cardClass: 'apple-glass',
  },
};

export function AnnouncementsView({
  announcements,
  isAdmin,
  isSyncing,
  onSaveAnnouncements,
  onRequestAdminLogin,
}: AnnouncementsViewProps) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<AnnouncementPriority>('normal');
  const [pinned, setPinned] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const resetForm = () => {
    setTitle('');
    setMessage('');
    setPriority('normal');
    setPinned(false);
    setEditingId(null);
    setFormError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setFormError(null);

    const cleanTitle = title.trim();
    const cleanMessage = message.trim();
    if (!cleanTitle || !cleanMessage) {
      setFormError('Please provide both an announcement title and message.');
      return;
    }

    const now = new Date().toISOString();
    let nextList: Announcement[];
    if (editingId) {
      nextList = announcements.map((a) =>
        a.id === editingId
          ? {
              ...a,
              title: cleanTitle,
              message: cleanMessage,
              priority,
              pinned,
              updatedAt: now,
            }
          : a
      );
    } else {
      const created: Announcement = {
        id: `ann_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        message: cleanMessage,
        priority,
        pinned,
        createdAt: now,
        updatedAt: now,
        author: 'ECC Tournament Admin',
      };
      nextList = [created, ...announcements];
    }

    nextList.sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    await onSaveAnnouncements(nextList);
    resetForm();
  };

  const handleEdit = (item: Announcement) => {
    setEditingId(item.id);
    setTitle(item.title);
    setMessage(item.message);
    setPriority(item.priority);
    setPinned(Boolean(item.pinned));
    setFormError(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTogglePin = async (item: Announcement) => {
    if (!isAdmin) return;
    const next = announcements
      .map((a) =>
        a.id === item.id
          ? { ...a, pinned: !a.pinned, updatedAt: new Date().toISOString() }
          : a
      )
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
    await onSaveAnnouncements(next);
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) return;
    const next = announcements.filter((a) => a.id !== id);
    await onSaveAnnouncements(next);
    if (editingId === id) resetForm();
  };

  return (
    <div className="space-y-6 animate-page-enter">
      {/* Page Header */}
      <section className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-[#D4AF37]">
            ECC Sports Tournament Management · Ghopkhali Sports Arena
          </div>
          <h1 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
            Official Tournament Announcements
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-400">
            Schedule notices, match updates, weather alerts, and official arena circulars.
          </p>
        </div>

        {!isAdmin && (
          <button
            type="button"
            onClick={onRequestAdminLogin}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-medium text-slate-200 transition-colors self-start sm:self-auto"
          >
            <Lock size={13} className="text-[#D4AF37]" />
            <span>Read-Only · Admin Sign In to Post</span>
          </button>
        )}
      </section>

      {/* Admin Announcement Composer */}
      {isAdmin && (
        <section className="apple-glass-gold rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h2 className="font-display text-base sm:text-lg font-semibold text-white flex items-center gap-2">
              <Megaphone size={17} className="text-[#D4AF37]" />
              <span>{editingId ? 'Edit Announcement' : 'Publish New Announcement'}</span>
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-300 hover:text-white"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {formError && (
            <div className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200 flex items-center gap-2">
              <AlertCircle size={14} className="text-red-400 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Announcement Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Quarter-Final Reporting Time Updated"
                  className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as AnnouncementPriority)}
                  className="w-full min-h-[42px] rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-sm text-white focus:border-[#D4AF37]/80 focus:outline-none"
                >
                  <option value="normal">Standard Notice</option>
                  <option value="important">Important Update</option>
                  <option value="urgent">Urgent Alert</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Announcement Details
              </label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write official instructions for teams, captains, and spectators..."
                className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-[#D4AF37]/80 focus:outline-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={pinned}
                  onChange={(e) => setPinned(e.target.checked)}
                  className="h-4 w-4 accent-[#D4AF37]"
                />
                <span>Pin announcement to top & show highlight banner</span>
              </label>

              <button
                type="submit"
                disabled={isSyncing}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C14D] disabled:opacity-50 text-[#05070E] text-xs font-bold transition-all active:scale-[0.98]"
              >
                <Plus size={14} />
                <span>
                  {isSyncing
                    ? 'Saving...'
                    : editingId
                    ? 'Update Announcement'
                    : 'Publish Announcement'}
                </span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Published Announcements Feed */}
      {announcements.length === 0 ? (
        <section className="apple-glass rounded-2xl p-8 text-center space-y-3">
          <Bell size={30} className="mx-auto text-[#D4AF37]" />
          <h2 className="font-display text-lg font-semibold text-white">
            No Announcements Published Yet
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
            {isAdmin
              ? 'Use the composer above to publish official schedule notices or tournament circulars to Google Sheets.'
              : 'Check back here for official announcements, reporting times, and match updates from Ghopkhali Sports Arena.'}
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => {
            const meta = PRIORITY_META[item.priority] || PRIORITY_META.normal;
            return (
              <article
                key={item.id}
                className={`${meta.cardClass} rounded-2xl p-5 sm:p-6 space-y-3`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg border text-[11px] font-semibold ${meta.badgeClass}`}
                      >
                        {meta.label}
                      </span>
                      {item.pinned && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[11px] font-medium text-[#F5D76E]">
                          <Pin size={10} />
                          <span>Pinned</span>
                        </span>
                      )}
                      <span className="font-mono text-[11px] text-slate-400">
                        {new Date(item.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <h2 className="font-display text-base sm:text-lg font-semibold text-white">
                      {item.title}
                    </h2>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => handleTogglePin(item)}
                        title={item.pinned ? 'Unpin' : 'Pin to top'}
                        className={`p-2 rounded-xl border transition-colors ${
                          item.pinned
                            ? 'border-[#D4AF37]/50 bg-[#D4AF37]/15 text-[#F5D76E]'
                            : 'border-white/10 text-slate-400 hover:text-white'
                        }`}
                      >
                        <Pin size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => handleEdit(item)}
                        title="Edit announcement"
                        className="p-2 rounded-xl border border-white/10 text-slate-300 hover:text-white transition-colors"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={() => handleDelete(item.id)}
                        title="Delete announcement"
                        className="p-2 rounded-xl border border-white/10 text-slate-400 hover:border-red-500/50 hover:text-red-400 transition-colors"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-line leading-relaxed">
                  {item.message}
                </p>

                <div className="text-[11px] text-slate-500">
                  Posted by {item.author || 'ECC Tournament Admin'}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
