import Link from "next/link";
import {
  ArrowRight,
  Cpu,
  Database,
  ExternalLink,
  Layers,
  ShieldCheck,
  Timer,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { HeroLiveChart } from "@/components/HeroLiveChart";
import { ThemeToggle } from "@/components/ThemeToggle";

const EVIDENCE = [
  {
    title: "500 ms Hydra Crank",
    caption:
      "Autonomous on-chain crank checks both rails every 50 slots on devnet-us. Zero backend server, zero local cranker.",
    metric: "30/30 TICKS",
    icon: Timer,
  },
  {
    title: "Live Pyth Lazer Read",
    caption:
      "Rust reads SOL/USD inside arm_run, tick_run, and cash_out. A wick before Cash Out resolves BREACHED.",
    metric: "ON-CHAIN",
    icon: Cpu,
  },
  {
    title: "Single L1 Commit",
    caption:
      "All 30 ticks execute fee-free inside the Ephemeral Rollup, then commit_and_undelegate lands once on Solana.",
    metric: "1 COMMIT",
    icon: Layers,
  },
  {
    title: "Regime-Safe Odds",
    caption:
      "Fitted across morning & afternoon recordings (59.6 min total), priced to the calmest regime minus 10% + 8% fee.",
    metric: "EV ≤ 0.92",
    icon: Database,
  },
  {
    title: "Exact SPL Settlement",
    caption:
      "Permissionless settle_run pays directly from the vault PDA. Client cannot request a higher payout.",
    metric: "VERIFIED",
    icon: ShieldCheck,
  },
] as const;

const STEPS = [
  { n: "01", title: "Drag the rails", body: "Set a ±2 to ±10 bps corridor around live SOL/USD. See the exact 8% fee before entering." },
  { n: "02", title: "Stake & delegate", body: "One tap stakes DEVNET TEST USDC into the vault PDA and delegates your run to devnet-us." },
  { n: "03", title: "Hands off", body: "The Hydra crank checks your rails every 500 ms for up to 30 ticks. Touch a line and it shatters." },
  { n: "04", title: "Cash out or survive", body: "After 3 ticks, Cash Out re-reads the oracle and commits once back to Solana L1 settlement." },
] as const;

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* 8-layer stepped progressive blur behind sticky header */}
      <div className="top-blur" aria-hidden="true">
        <div />
        <div />
        <div />
        <div />
        <div />
      </div>

      {/* Subtle top radial grid */}
      <div className="hero-grid pointer-events-none fixed inset-x-0 top-0 h-[560px]" aria-hidden="true" />

      <header className="sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <BrandMark badge="DEVNET · TEST USDC" sub="MAGICBLOCK ER + HYDRA" />
          <div className="flex items-center gap-2.5">
            <Link
              href="/play"
              className="btn-press hidden h-10 items-center gap-1.5 rounded-full bg-accent px-5 text-xs font-semibold text-white hover:bg-accent-hover sm:inline-flex"
            >
              Launch Console
              <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
        {/* Stage 2 & 3: Problem vs Finish Line Hero + Live Interactive Product Teaser */}
        <section className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/80 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-accent backdrop-blur">
              <span className="animate-pulse-dot h-1.5 w-1.5 rounded-full bg-accent" />
              Solana Blitz v11 · Autonomous Crank Game
            </span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.03] tracking-[-0.035em] text-ink sm:text-[54px]">
              Backends can lie about a wick.
              <span className="mt-1 block text-ink-muted">
                The crank can&apos;t.
              </span>
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-ink-muted sm:text-base">
              Keep the price between the lines. Drag two rails around live
              SOL/USD, enter with play-money test USDC, and let a MagicBlock
              Hydra crank enforce every 500 ms tick on-chain — zero wallet
              popups, zero fees per tick.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/play"
                className="btn-press inline-flex h-12 items-center gap-2 rounded-full bg-accent px-7 text-sm font-semibold text-white shadow-lg shadow-orange-500/20 hover:bg-accent-hover"
              >
                Enter Game
                <ArrowRight className="h-4 w-4" strokeWidth={2} />
              </Link>
              <a
                href="https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet"
                target="_blank"
                rel="noreferrer"
                className="btn-press edge inline-flex h-12 items-center gap-1.5 rounded-full bg-surface px-6 text-sm font-medium text-ink hover:bg-surface-elevated"
              >
                Inspect Program
                <ExternalLink className="h-3.5 w-3.5 text-ink-muted" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-6">
            <HeroLiveChart />
          </div>
        </section>

        {/* Stage 4: Invariant Proof Grid (Evidence, Not Vibes) */}
        <section className="mt-20">
          <div className="mb-6 flex flex-col items-start gap-1.5 sm:items-center sm:text-center">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-live">
              EVIDENCE, NOT VIBES
            </span>
            <h2 className="text-2xl font-semibold tracking-[-0.02em] text-ink sm:text-3xl">
              What every run proves
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {EVIDENCE.map(({ title, caption, metric, icon: Icon }) => (
              <div
                key={title}
                className="edge group flex flex-col justify-between gap-4 rounded-2xl bg-surface p-5 transition-colors duration-200 hover:bg-surface-elevated"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-elevated text-ink-muted transition-colors group-hover:text-accent">
                    <Icon className="h-4 w-4" strokeWidth={1.75} />
                  </div>
                  <span className="font-mono text-[10px] font-semibold tabular-nums text-ink-muted">
                    {metric}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold tracking-tight text-ink">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                    {caption}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Stage 6: 4-Step Goal Loop */}
        <section className="mt-20">
          <div className="mb-6">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
              HOW IT WORKS
            </span>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.02em] text-ink">
              One loop, zero hidden mechanics
            </h2>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => (
              <div
                key={s.n}
                className="edge rounded-2xl bg-surface p-5"
              >
                <span className="font-mono text-[11px] font-semibold tabular-nums text-accent">
                  {s.n}
                </span>
                <h3 className="mt-2 text-sm font-semibold text-ink">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
                  {s.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Stage 7: Hardline Honesty Receipt Footer */}
        <section className="edge mt-16 rounded-2xl bg-surface p-5 sm:p-6">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted">
            HONEST STAND-INS &amp; LIMITS
          </span>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-muted">
            <strong className="text-ink">DEVNET TEST USDC</strong> is play money
            funded by a rate-limited relayer holding only mint authority (separate
            from the offline deploy key). Your browser uses a local{" "}
            <strong className="text-ink">Demo Burner Key</strong> with zero
            wallet popups. Breaches are checked once per{" "}
            <strong className="text-ink">500 ms tick</strong> — brief sub-tick
            wicks are not detected.
          </p>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 font-mono text-[11px] text-ink-muted sm:px-8">
          <a
            href="https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet"
            target="_blank"
            rel="noreferrer"
            className="hover:text-ink"
          >
            PROG Ceq5ro…iD6r
          </a>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/Charles-ace/kerbgate"
              target="_blank"
              rel="noreferrer"
              className="hover:text-ink"
            >
              GitHub (MIT)
            </a>
            <span>Devnet only · Zero analytics</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
