import Link from "next/link";
import { ArrowRight, ShieldCheck, Timer, Zap } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-5 py-6 sm:px-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" />
          <span className="text-sm font-semibold tracking-[0.08em]">KERBGATE</span>
          <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-ink-muted">
            DEVNET TEST USDC
          </span>
        </div>
        <ThemeToggle />
      </header>

      <section className="my-auto py-16 sm:py-24">
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-accent">
          Solana Blitz v11 · MagicBlock Ephemeral Rollups
        </p>
        <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.03em] sm:text-6xl">
          Keep the price between the lines.
        </h1>
        <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
          Drag two price rails around live SOL/USD. An autonomous Hydra crank
          checks the corridor every 500 ms inside an Ephemeral Rollup — zero server,
          zero popups, real devnet settlement.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Link
            href="/play"
            className="inline-flex h-12 items-center gap-2 rounded-full bg-accent px-7 text-sm font-semibold text-white transition-colors duration-200 ease-apple-out hover:bg-accent-hover"
          >
            Enter Game
            <ArrowRight className="h-4 w-4" strokeWidth={2} />
          </Link>
          <a
            href="https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-12 items-center rounded-full border border-border bg-surface px-6 text-sm font-medium text-ink transition-colors duration-200 ease-apple-out hover:bg-surface-elevated"
          >
            Inspect Program
          </a>
        </div>

        <div className="mt-14 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <Timer className="h-4 w-4 text-accent" strokeWidth={1.75} />
            <div className="mt-3 text-2xl font-semibold tabular-nums">500 ms</div>
            <div className="mt-1 text-xs text-ink-muted">
              Measured Hydra crank p50/p95 gap on devnet-us (30/30 autonomous ticks).
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <Zap className="h-4 w-4 text-accent" strokeWidth={1.75} />
            <div className="mt-3 text-2xl font-semibold tabular-nums">1 commit</div>
            <div className="mt-1 text-xs text-ink-muted">
              Single commit_and_undelegate per run back to Solana L1 settlement.
            </div>
          </div>
          <div className="rounded-2xl border border-border bg-surface p-5">
            <ShieldCheck className="h-4 w-4 text-accent" strokeWidth={1.75} />
            <div className="mt-3 text-2xl font-semibold tabular-nums">On-chain</div>
            <div className="mt-1 text-xs text-ink-muted">
              Pyth Lazer reads enforced in Rust; client cannot fake prices or payouts.
            </div>
          </div>
        </div>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-5 text-xs text-ink-muted">
        <span>Devnet only · Play money (DEVNET TEST USDC) · Zero analytics</span>
        <span>MIT Open Source</span>
      </footer>
    </main>
  );
}
