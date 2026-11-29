export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/90 bg-[#080C16] px-4 sm:px-6 lg:px-8 py-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-400">
        <div className="space-y-1">
          <div className="font-display text-sm font-semibold text-white tracking-wide">
            Automatic Sports Lottery Generator
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-400">
            <span>Hosted by Ghopkhali Sports Arena</span>
            <span aria-hidden="true">·</span>
            <span>Website Developer: Shadat Fatih</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400 sm:text-right">
          <span>PDF Credit: Shadat Fatih</span>
          <span aria-hidden="true">·</span>
          <span>Image Credit: Shadat Fatih</span>
        </div>
      </div>
    </footer>
  );
}
