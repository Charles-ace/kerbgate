"use client";

import { ExternalLink, X } from "lucide-react";
import { explorerAddrUrl, explorerTxUrl, PROGRAM_ID, SOL_USD_FEED } from "@/lib/constants";

export interface ProofTickRow {
  tick: number;
  priceUsd: string;
  slot: number;
  ms: number;
  sig?: string;
}

export interface ProofTxLink {
  label: string;
  sig: string;
  isEr?: boolean;
}

interface ProofDrawerProps {
  open: boolean;
  onClose: () => void;
  feedMode: "ws" | "poll";
  priceAgeMs: number | null;
  feedGapMs: number | null;
  runPda: string | null;
  ticks: ProofTickRow[];
  txLinks: ProofTxLink[];
}

export function ProofDrawer({
  open,
  onClose,
  feedMode,
  priceAgeMs,
  feedGapMs,
  runPda,
  ticks,
  txLinks,
}: ProofDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative flex h-full w-full max-w-md flex-col border-l border-border bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">On-Chain Proof Drawer</h2>
            <p className="text-xs text-ink-muted">
              Live devnet-us ER telemetry & verifiable signatures
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close proof drawer"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border text-ink-muted hover:text-ink"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-border bg-surface-elevated p-3">
              <div className="text-[11px] text-ink-muted">Feed mode</div>
              <div className="mt-1 font-mono text-xs font-semibold uppercase">
                {feedMode === "ws" ? "ER WS" : "100ms Poll"}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface-elevated p-3">
              <div className="text-[11px] text-ink-muted">Price age</div>
              <div className="mt-1 font-mono text-xs font-semibold tabular-nums">
                {priceAgeMs !== null ? `${priceAgeMs} ms` : "—"}
              </div>
            </div>
            <div className="rounded-xl border border-border bg-surface-elevated p-3">
              <div className="text-[11px] text-ink-muted">Last gap</div>
              <div className="mt-1 font-mono text-xs font-semibold tabular-nums">
                {feedGapMs !== null ? `${feedGapMs} ms` : "—"}
              </div>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <a
              href={explorerAddrUrl(PROGRAM_ID.toBase58())}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 hover:bg-surface-elevated"
            >
              <span className="text-ink-muted">Program ID</span>
              <span className="inline-flex items-center gap-1 font-mono">
                {PROGRAM_ID.toBase58().slice(0, 6)}…{PROGRAM_ID.toBase58().slice(-4)}
                <ExternalLink className="h-3 w-3" />
              </span>
            </a>
            <a
              href={explorerAddrUrl(SOL_USD_FEED.toBase58())}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 hover:bg-surface-elevated"
            >
              <span className="text-ink-muted">SOL/USD Pyth Lazer</span>
              <span className="inline-flex items-center gap-1 font-mono">
                {SOL_USD_FEED.toBase58().slice(0, 6)}…{SOL_USD_FEED.toBase58().slice(-4)}
                <ExternalLink className="h-3 w-3" />
              </span>
            </a>
            {runPda && (
              <a
                href={explorerAddrUrl(runPda)}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5 hover:bg-surface-elevated"
              >
                <span className="text-ink-muted">RunState PDA</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  {runPda.slice(0, 6)}…{runPda.slice(-4)}
                  <ExternalLink className="h-3 w-3" />
                </span>
              </a>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Transactions ({txLinks.length})
            </h3>
            {txLinks.length === 0 ? (
              <p className="text-xs text-ink-muted">
                Enter a run to populate live transaction links.
              </p>
            ) : (
              <div className="space-y-1.5">
                {txLinks.map((t, i) => (
                  <a
                    key={`${t.sig}-${i}`}
                    href={explorerTxUrl(t.sig, t.isEr)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-xl border border-border px-3 py-2 text-xs hover:bg-surface-elevated"
                  >
                    <span className="font-medium">
                      {t.label}{" "}
                      <span className="text-ink-muted">
                        ({t.isEr ? "ER" : "L1"})
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-ink-muted">
                      {t.sig.slice(0, 6)}…{t.sig.slice(-4)}
                      <ExternalLink className="h-3 w-3" />
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">
              Crank Ticks ({ticks.length})
            </h3>
            {ticks.length === 0 ? (
              <p className="text-xs text-ink-muted">
                Autonomous Hydra ticks will appear here in real time.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full text-left font-mono text-[11px] tabular-nums">
                  <thead className="bg-surface-elevated text-ink-muted">
                    <tr>
                      <th className="px-2.5 py-2">#</th>
                      <th className="px-2.5 py-2">Price</th>
                      <th className="px-2.5 py-2">Slot</th>
                      <th className="px-2.5 py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ticks.map((row) => (
                      <tr key={row.tick}>
                        <td className="px-2.5 py-1.5 font-semibold">{row.tick}</td>
                        <td className="px-2.5 py-1.5">${row.priceUsd}</td>
                        <td className="px-2.5 py-1.5 text-ink-muted">{row.slot}</td>
                        <td className="px-2.5 py-1.5 text-ink-muted">
                          {new Date(row.ms).toISOString().slice(11, 23)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <p className="rounded-xl bg-surface-elevated p-3 text-[11px] leading-relaxed text-ink-muted">
            Play-money stand-ins: DEVNET TEST USDC mint, house vault, and the
            rate-limited relayer funding your local demo burner key. Oracle reads,
            Hydra cranks (500 ms interval / 50 slots), rail breaches, and settlement
            transfers execute live on Solana devnet / MagicBlock ER. Breaches are
            detected once per 500 ms tick; a brief wick between ticks is not seen.
          </p>
        </div>
      </aside>
    </div>
  );
}
