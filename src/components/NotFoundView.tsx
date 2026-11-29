import { ArrowLeft, Compass, Home, Trophy } from 'lucide-react';
import { resolvePublicAssetPath } from '../utils/router';

interface NotFoundViewProps {
  pathname: string;
  onGoHome: () => void;
  onGoTournament: () => void;
  onGoBack?: () => void;
}

export function NotFoundView({
  pathname,
  onGoHome,
  onGoTournament,
  onGoBack,
}: NotFoundViewProps) {
  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A192F]">
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-3 text-left"
          >
            <img
              src={resolvePublicAssetPath(
                '/assets/aistudio/file_000000009e448211a3f92a9de3b129d7_6ca79c76.png'
              )}
              alt="Elite Control Community of GSA Official Seal"
              className="w-10 h-10 rounded-full object-contain bg-white shrink-0"
            />
            <div>
              <div className="font-display text-sm sm:text-base font-bold text-[#0A192F]">
                Elite Control Community of GSA
              </div>
              <div className="text-[11px] text-slate-500">
                Ghopkhali Sports Arena
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onGoTournament}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#0A192F] hover:border-[#0A4DFF] hover:text-[#0A4DFF] transition-colors"
          >
            <Trophy size={14} />
            <span>Tournament Suite</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-16 bg-gradient-to-b from-[#F8FAFF] via-white to-white">
        <section className="max-w-lg w-full rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 text-center shadow-[0_18px_40px_-22px_rgba(10,25,47,0.16)] space-y-6">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 text-[#0A4DFF] flex items-center justify-center mx-auto">
            <Compass size={26} strokeWidth={1.6} />
          </div>

          <div className="space-y-2">
            <div className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#0A4DFF]">
              Error 404 · Route Not Found
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0A192F]">
              Page Not Found
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              The requested address{' '}
              <span className="font-mono text-xs text-[#0A192F] bg-slate-100 px-2 py-0.5 rounded">
                {pathname}
              </span>{' '}
              does not match any official ECC or Tournament Management page.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0A4DFF] hover:bg-[#0039CC] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              <Home size={15} />
              <span>Official ECC Home</span>
            </button>

            <button
              type="button"
              onClick={onGoTournament}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-[#0A4DFF] hover:text-[#0A4DFF] text-xs sm:text-sm font-semibold text-[#0A192F] transition-colors"
            >
              <Trophy size={15} />
              <span>Open Tournament</span>
            </button>

            <button
              type="button"
              onClick={() => (onGoBack ? onGoBack() : window.history.back())}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-slate-600 hover:text-[#0A192F] transition-colors"
            >
              <ArrowLeft size={14} />
              <span>Go Back</span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
