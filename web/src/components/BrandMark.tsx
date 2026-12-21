export function BrandMark({
  badge = "DEVNET · TEST USDC",
  sub,
}: {
  badge?: string;
  sub?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[24%] bg-gradient-to-br from-orange-400 via-orange-600 to-red-700 p-[1px] shadow-lg shadow-orange-500/20 ring-1 ring-white/15">
        <div className="flex h-full w-full items-center justify-center rounded-[22%] bg-[#020202]">
          <span className="font-mono text-[11px] font-bold tracking-tighter text-white">
            K‖
          </span>
        </div>
      </div>
      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tracking-[0.04em] text-ink">
            KERBGATE
          </span>
          {badge && (
            <span className="hidden rounded border border-border bg-surface-elevated px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-ink-muted sm:inline">
              {badge}
            </span>
          )}
        </div>
        {sub && (
          <span className="mt-1 font-mono text-[10px] tracking-wider text-ink-muted">
            {sub}
          </span>
        )}
      </div>
    </div>
  );
}
