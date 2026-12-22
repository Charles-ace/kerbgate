"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ER_RPC, SOL_USD_FEED } from "@/lib/constants";
import { decodePythLazer, type PriceTick } from "@/lib/protocol";
import { LivePriceChart } from "./LivePriceChart";

export function HeroLiveChart() {
  const [history, setHistory] = useState<PriceTick[]>([]);
  const [widthBps, setWidthBps] = useState(4);
  const [price, setPrice] = useState<number | null>(null);
  const [ageMs, setAgeMs] = useState<number | null>(null);

  useEffect(() => {
    let stop = false;
    const poll = async () => {
      try {
        const r = await fetch(ER_RPC, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "getAccountInfo",
            params: [SOL_USD_FEED.toBase58(), { encoding: "base64", commitment: "processed" }],
          }),
        }).then((x) => x.json());
        const b64: string | undefined = r?.result?.value?.data?.[0];
        if (!b64 || stop) return;
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        const tick = decodePythLazer(bytes);
        if (!tick) return;
        setPrice(tick.priceUsd);
        setAgeMs(tick.ageMs);
        setHistory((prev) => {
          const next = [...prev, tick];
          return next.length > 48 ? next.slice(next.length - 48) : next;
        });
      } catch {
        // silent preview retry
      }
    };
    poll();
    const t = setInterval(poll, 750);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  return (
    <div className="edge edge-bright rounded-3xl bg-surface/90 p-3 shadow-2xl backdrop-blur-md sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className="animate-pulse-dot h-2 w-2 rounded-full bg-live" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            LIVE · SOL/USD · DEVNET-US ER
          </span>
        </div>
        <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
          <span className="text-ink-muted">
            age {ageMs !== null ? `${ageMs} ms` : "—"}
          </span>
          <span className="font-semibold text-ink">
            {price !== null ? `$${price.toFixed(4)}` : "—"}
          </span>
        </div>
      </div>

      <LivePriceChart
        history={history}
        currentPrice={price}
        widthBps={widthBps}
        onWidthChange={setWidthBps}
        height={250}
        interactive
      />

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-1.5">
          {[
            { bps: 2, label: "±2 bps (1.34×)" },
            { bps: 10, label: "Safe" },
          ].map((c) => (
            <button
              key={c.bps}
              onClick={() => setWidthBps(c.bps)}
              className={`btn-press h-9 rounded-full px-3 font-mono text-[11px] font-semibold tabular-nums ${
                (c.bps === 2 && widthBps === 2) || (c.bps === 10 && widthBps > 2)
                  ? "bg-accent text-white"
                  : "border border-border bg-surface-elevated text-ink-muted hover:text-ink"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
        <Link
          href="/play"
          className="btn-press inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-5 text-xs font-semibold text-canvas hover:opacity-90"
        >
          Play this corridor
          <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
        </Link>
      </div>
    </div>
  );
}
