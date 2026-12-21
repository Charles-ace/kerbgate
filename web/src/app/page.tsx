import Link from "next/link";
import {
  ArrowRight,
  Check,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  Layers,
  Lock,
  ShieldCheck,
  Timer,
  Zap,
} from "lucide-react";
import { BrandMark } from "@/components/BrandMark";
import { FloatingNav } from "@/components/FloatingNav";
import { HeroLiveChart } from "@/components/HeroLiveChart";

const MARQUEE_ITEMS = [
  "500 MS HYDRA CRANK",
  "30 / 30 AUTONOMOUS TICKS",
  "SINGLE COMMIT_AND_UNDELEGATE",
  "ON-CHAIN PYTH LAZER",
  "REGIME-SAFE ODDS",
  "EV ≤ 0.92",
  "DEVNET TEST USDC",
  "ZERO WALLET POPUPS",
];

const CARD_ONE_CHECKS = [
  "Autonomous Hydra crank checks both rails every 500 ms",
  "Zero local cranker, zero backend server, zero popups",
  "Single commit_and_undelegate avoids 0xA0000000",
  "Permissionless L1 settlement straight from vault PDA",
];

const LOOP_STEPS = [
  { label: "arm_run", sub: "Reads P0 on ER" },
  { label: "tick_run ×30", sub: "Every 50 slots" },
  { label: "commit_once", sub: "PDA-signed exit" },
  { label: "settle_run", sub: "Exact SPL payout" },
];

const CARD_TWO_CHECKS = [
  "Cash Out re-reads the oracle and catches live wicks",
  "Spoofed oracle accounts rejected with error 0x1782",
  "Double Cash Out & double settle rejected on-chain",
  "Regime-safe odds capped across morning & afternoon data",
];

const PROOF_TILES = [
  { k: "CRANK GAP", v: "500 ms", sub: "p50 / p95 measured" },
  { k: "AUTONOMY", v: "30 / 30", sub: "Zero local cranker" },
  { k: "L1 COMMITS", v: "1 commit", sub: "45,866 CU final tick" },
  { k: "EXACT PAYOUT", v: "1.4344×", sub: "w=2, t=30 verified" },
  { k: "SPOOF GUARD", v: "0x1782", sub: "Oracle check failed" },
  { k: "REGIME MATCH", v: "27.3%", sub: "vs 28.3% afternoon" },
];

const INFRA_TILES = [
  { name: "MagicBlock ER", note: "devnet-us v2.0", icon: Layers },
  { name: "Hydra Cranks", note: "50-slot cadence", icon: Timer },
  { name: "Pyth Lazer", note: "SOL/USD feed", icon: Cpu },
  { name: "Solana Devnet", note: "L1 settlement", icon: Zap },
  { name: "Anchor 1.2.2", note: "Pure SPL CPI", icon: Code2 },
  { name: "SPL Vault PDA", note: "Exact payout", icon: ShieldCheck },
  { name: "Cached Proxy", note: "1s read cache", icon: Database },
  { name: "MIT Source", note: "Public & audited", icon: Lock },
];

export default function LandingPage() {
  return (
    <div className="port-grid relative min-h-screen overflow-x-hidden bg-canvas text-ink">
      <FloatingNav />

      {/* 1. Split Hero (~820px desktop, 52/48 split, centered tablet/mobile) */}
      <section className="relative flex min-h-[820px] items-center px-5 pb-16 pt-28 sm:px-8">
        <div className="ambient-hero-glow pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid w-full max-w-[1200px] items-center gap-12 lg:grid-cols-12">
          <div className="flex flex-col items-center text-center lg:col-span-6 lg:items-start lg:text-left">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#120d14]/80 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted backdrop-blur">
              <span className="animate-pulse-dot h-2 w-2 rounded-full bg-accent" />
              Solana Blitz v11
            </span>

            <h1 className="mt-6 text-[36px] font-bold leading-[1.04] tracking-[-0.03em] sm:text-[48px] lg:text-[68px]">
              Keep the price
              <span className="block">between the</span>
              <span className="block text-accent">rails on</span>
              <span className="block text-accent">Solana.</span>
            </h1>

            <p className="mt-6 max-w-[460px] text-[15px] leading-[1.55] text-ink-muted sm:text-[17px]">
              Drag two price rails around live SOL/USD. An autonomous MagicBlock
              Hydra crank enforces every 500 ms tick on-chain — zero wallet
              popups, zero fees per tick, real devnet settlement.
            </p>

            <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link
                href="/play"
                className="btn-press cta-gradient inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full px-7 text-sm font-bold sm:w-auto"
              >
                Enter Game
                <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
              </Link>
              <a
                href="https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet"
                target="_blank"
                rel="noreferrer"
                className="btn-press inline-flex h-[52px] w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-[#120d14]/85 px-7 text-sm font-semibold text-white hover:bg-surface-elevated sm:w-auto"
              >
                Inspect Program
                <ExternalLink className="h-3.5 w-3.5 opacity-75" />
              </a>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-ink-muted lg:justify-start">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
                500 ms Hydra Crank
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
                On-chain Pyth Lazer
              </span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
                Single L1 Commit
              </span>
            </div>
          </div>

          {/* Right: Framed live SOL/USD showcase card with tilted depth backs */}
          <div className="relative mx-auto w-full max-w-[540px] lg:col-span-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-3 -rotate-3 rounded-[28px] border border-amber-500/20 bg-[#140d10]/70"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-2 rotate-2 rounded-[28px] border border-orange-500/20 bg-[#120b0f]/75"
            />
            <div className="relative">
              <HeroLiveChart />
            </div>
          </div>
        </div>

        {/* Bottom centered SCROLL hairline */}
        <div className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 lg:flex" aria-hidden="true">
          <span className="font-mono text-[10px] tracking-[0.22em] text-ink-muted/70">
            SCROLL
          </span>
          <span className="h-7 w-px bg-gradient-to-b from-white/30 to-transparent" />
        </div>
      </section>

      {/* 2. Continuous Telemetry Marquee Strip */}
      <div className="marquee-wrap overflow-hidden border-y border-white/10 bg-[#0b070c]/85 py-3.5">
        <div className="marquee-track items-center gap-8 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, i) => (
            <span key={i} className="inline-flex items-center gap-8 whitespace-nowrap">
              <span>{item}</span>
              <span className="h-1.5 w-1.5 rounded-full bg-accent/70" />
            </span>
          ))}
        </div>
      </div>

      {/* 3. Section Intro + Showcase Card 01 (How It Works) */}
      <section id="how-it-works" className="mx-auto max-w-[1200px] px-5 py-20 sm:px-8 lg:py-28">
        <div className="mb-12 flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#120d14]/80 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            One Corridor
          </span>
          <h2 className="mt-5 text-[30px] font-bold leading-[1.08] tracking-[-0.025em] sm:text-[46px]">
            One contract.
            <span className="block text-accent">Real enforcement.</span>
          </h2>
        </div>

        <div className="edge rounded-[24px] bg-surface p-6 sm:p-12 lg:p-14">
          <div className="flex flex-col items-center text-center">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-400">
              01 · AUTONOMOUS CRANK · ZERO BACKEND
            </span>
            <h3 className="mt-3 max-w-2xl text-[24px] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[34px]">
              Set rails. Hands off. Settle on-chain.
            </h3>

            <div className="mt-8 grid w-full max-w-3xl gap-3 text-left sm:grid-cols-2">
              {CARD_ONE_CHECKS.map((text) => (
                <div
                  key={text}
                  className="flex items-start gap-2.5 border-b border-white/[0.06] pb-3 text-sm text-ink-muted sm:border-0 sm:pb-0"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={2.5} />
                  <span>{text}</span>
                </div>
              ))}
            </div>

            <Link
              href="/play"
              className="btn-press cta-gradient mt-8 inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-full px-7 text-sm font-bold sm:w-auto"
            >
              Open Console
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
            </Link>
          </div>

          {/* Embedded lifecycle stage showcase */}
          <div className="mt-12 grid gap-3 rounded-2xl border border-white/10 bg-[#09060b] p-4 sm:grid-cols-2 lg:grid-cols-4">
            {LOOP_STEPS.map((st, i) => (
              <div
                key={st.label}
                className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-surface-elevated p-4"
              >
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-accent">
                  Stage 0{i + 1}
                </span>
                <div className="mt-3 font-mono text-sm font-semibold text-white">
                  {st.label}
                </div>
                <div className="mt-1 text-xs text-ink-muted">{st.sub}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Showcase Card 02 (Live Proofs — 2-col split + 3x2 grid) */}
      <section id="live-proof" className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-8 lg:pb-28">
        <div className="edge grid items-center gap-10 rounded-[24px] bg-surface p-6 sm:p-12 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-5">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
              02 · VERIFIED EVIDENCE · DEVNET
            </span>
            <h3 className="mt-3 text-[26px] font-semibold leading-[1.12] tracking-[-0.02em] sm:text-[34px]">
              Every tick. Every breach. Every payout.
            </h3>

            <div className="mt-6 divide-y divide-white/[0.08]">
              {CARD_TWO_CHECKS.map((text) => (
                <div key={text} className="flex items-start gap-2.5 py-3 text-sm text-ink-muted">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-live" strokeWidth={2.5} />
                  <span>{text}</span>
                </div>
              ))}
            </div>

            <a
              href="https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet"
              target="_blank"
              rel="noreferrer"
              className="btn-press mt-7 inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-[#120d14] px-7 text-sm font-semibold text-white hover:bg-surface-elevated sm:w-auto"
            >
              Inspect Program
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#09060b] p-4 sm:grid-cols-3 lg:col-span-7">
            {PROOF_TILES.map((t) => (
              <div
                key={t.k}
                className="flex min-h-[116px] flex-col justify-between rounded-[14px] border border-white/[0.09] bg-surface-elevated p-4"
              >
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest text-ink-muted">
                  {t.k}
                </span>
                <div>
                  <div className="font-mono text-xl font-bold tabular-nums text-white">
                    {t.v}
                  </div>
                  <div className="mt-0.5 text-[11px] text-ink-muted">{t.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Pre-Footer Radial Glow CTA Card */}
      <section className="mx-auto max-w-[1200px] px-5 pb-20 sm:px-8 lg:pb-28">
        <div className="edge relative overflow-hidden rounded-[24px] bg-surface px-6 py-16 text-center sm:px-12 sm:py-20">
          <div className="ambient-card-glow pointer-events-none absolute inset-0" aria-hidden="true" />
          <div className="relative flex flex-col items-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#120d14]/85 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-live" />
              Ready on Devnet
            </span>
            <h2 className="mt-5 text-[32px] font-bold leading-[1.08] tracking-[-0.025em] sm:text-[48px]">
              Play KERBGATE Now.
            </h2>
            <p className="mt-4 max-w-md text-[15px] leading-relaxed text-ink-muted">
              Fresh browser, zero wallet setup, play-money DEVNET TEST USDC.
              Drag two rails and watch the Hydra crank run live.
            </p>
            <Link
              href="/play"
              className="btn-press cta-gradient mt-8 inline-flex h-[52px] items-center gap-2 rounded-full px-8 text-sm font-bold"
            >
              Start a Run
              <ArrowRight className="h-4 w-4" strokeWidth={2.25} />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. 4x2 Infrastructure Tile Grid */}
      <section className="mx-auto max-w-[1200px] px-5 pb-24 sm:px-8">
        <div className="mb-10 flex flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-[#120d14]/80 px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" />
            Verified Infrastructure
          </span>
          <h2 className="mt-5 text-[28px] font-bold tracking-[-0.025em] sm:text-[42px]">
            Powered by real on-chain primitives.
          </h2>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {INFRA_TILES.map(({ name, note, icon: Icon }) => (
            <div
              key={name}
              className="flex h-[116px] flex-col items-center justify-center gap-2 rounded-[14px] border border-white/[0.08] bg-surface px-4 text-center transition-colors hover:border-white/20 hover:bg-surface-elevated"
            >
              <Icon className="h-5 w-5 text-accent" strokeWidth={1.75} />
              <div className="text-sm font-semibold text-white">{name}</div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                {note}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 7. 4-Column Footer */}
      <footer className="border-t border-white/[0.08] bg-[#060408]">
        <div className="mx-auto max-w-[1200px] px-5 py-14 sm:px-8">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <BrandMark badge="DEVNET" />
              <p className="mt-4 max-w-xs text-sm leading-relaxed text-ink-muted">
                Real-time Solana price corridor game powered by MagicBlock
                Ephemeral Rollups and autonomous 500 ms Hydra cranks.
              </p>
            </div>
            <div className="lg:col-span-2">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Game
              </div>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-muted">
                <li><Link href="/play" className="hover:text-white">Play Console</Link></li>
                <li><a href="#how-it-works" className="hover:text-white">How It Works</a></li>
              </ul>
            </div>
            <div className="lg:col-span-2">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Verify
              </div>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-muted">
                <li>
                  <a
                    href="https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white"
                  >
                    Program Explorer
                  </a>
                </li>
                <li>
                  <a
                    href="https://github.com/Charles-ace/kerbgate"
                    target="_blank"
                    rel="noreferrer"
                    className="hover:text-white"
                  >
                    GitHub (MIT)
                  </a>
                </li>
              </ul>
            </div>
            <div className="lg:col-span-3">
              <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                Honesty
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                DEVNET TEST USDC is play money. Breaches are checked once per
                500 ms tick; brief sub-tick wicks are not seen.
              </p>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6 font-mono text-[11px] text-ink-muted">
            <span>MIT Open Source · Devnet Only · Zero Analytics</span>
            <span className="tabular-nums">PROG Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
