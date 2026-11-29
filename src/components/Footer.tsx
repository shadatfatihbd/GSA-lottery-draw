export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/90 bg-[#080C16] px-4 sm:px-6 py-6">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-400">
        <div className="space-y-1">
          <div className="font-display text-sm font-semibold text-white tracking-wide">
            ECC Sports Tournament Management
          </div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Elite Control Community (ECC)</span>
            <span aria-hidden="true">·</span>
            <span>Hosted by Ghopkhali Sports Arena</span>
            <span aria-hidden="true">·</span>
            <span>Website Design by Shadat Fatih</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 sm:text-right">
          <span>PDF & Image Credit: Shadat Fatih</span>
        </div>
      </div>
    </footer>
  );
}
