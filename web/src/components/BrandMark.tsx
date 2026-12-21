export function BrandMark({
  badge = "DEVNET · TEST USDC",
  sub,
}: {
  badge?: string;
  sub?: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[24%] border border-white/15 bg-[#07050a] p-1.5 shadow-lg shadow-orange-500/15">
        <img
          src="/kerbgate-logo.png"
          alt="KERBGATE"
          className="h-full w-full object-contain"
        />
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
