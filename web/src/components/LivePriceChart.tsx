"use client";

import React, { useEffect, useRef, useState } from "react";
import type { PriceTick } from "@/lib/protocol";
import { MAX_WIDTH_BPS, MIN_WIDTH_BPS } from "@/lib/constants";

interface LivePriceChartProps {
  history: PriceTick[];
  currentPrice: number | null;
  widthBps: number;
  onWidthChange?: (nextBps: number) => void;
  lockedCenter?: number | null;
  lockedUpper?: number | null;
  lockedLower?: number | null;
  active?: boolean;
  breached?: boolean;
  height?: number;
  interactive?: boolean;
}

export function LivePriceChart({
  history,
  currentPrice,
  widthBps,
  onWidthChange,
  lockedCenter,
  lockedUpper,
  lockedLower,
  active = false,
  breached = false,
  height = 340,
  interactive = true,
}: LivePriceChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draggingRef = useRef<"upper" | "lower" | null>(null);
  const UI_MAX_WIDTH_BPS = 10;
  const [size, setSize] = useState({ w: 640, h: height });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (r && r.width > 0) setSize({ w: Math.floor(r.width), h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [height]);

  const center =
    lockedCenter && lockedCenter > 0
      ? lockedCenter
      : currentPrice && currentPrice > 0
      ? currentPrice
      : history.length
      ? history[history.length - 1].priceUsd
      : 0;

  const upper =
    lockedUpper && lockedUpper > 0
      ? lockedUpper
      : center > 0
      ? center * (1 + widthBps / 10000)
      : 0;
  const lower =
    lockedLower && lockedLower > 0
      ? lockedLower
      : center > 0
      ? center * (1 - widthBps / 10000)
      : 0;

  // Dynamic Y-range encompassing rails and recent prices with breathing room
  let minY = lower || 0;
  let maxY = upper || 0;
  for (const pt of history) {
    if (pt.priceUsd < minY || minY === 0) minY = pt.priceUsd;
    if (pt.priceUsd > maxY) maxY = pt.priceUsd;
  }
  const span = Math.max(maxY - minY, center * 0.0008, 0.01);
  const padY = span * 0.28;
  const yMin = minY - padY;
  const yMax = maxY + padY;

  const priceToY = (p: number) =>
    size.h - ((p - yMin) / Math.max(yMax - yMin, 1e-9)) * size.h;
  const yToPrice = (y: number) =>
    yMin + ((size.h - y) / Math.max(size.h, 1)) * (yMax - yMin);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size.w * dpr;
    canvas.height = size.h * dpr;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);

    const isDark = document.documentElement.classList.contains("dark");
    const accent = isDark ? "#ff6229" : "#e8501a";
    const liveCol = isDark ? "#22c55e" : "#15803d";
    const breachCol = isDark ? "#ef4444" : "#dc2626";
    const lineCol = isDark ? "#f5f5f2" : "#111113";
    const gridCol = isDark ? "rgba(255,255,255,0.06)" : "rgba(17,17,19,0.06)";
    const railCol = breached ? breachCol : active ? liveCol : accent;

    // Subtle horizontal gridlines
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    for (let i = 1; i <= 4; i++) {
      const y = (size.h / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size.w, y);
      ctx.stroke();
    }

    if (upper > 0 && lower > 0) {
      const yUp = priceToY(upper);
      const yLo = priceToY(lower);

      // Safe corridor tint
      ctx.fillStyle = breached
        ? isDark
          ? "rgba(239,68,68,0.12)"
          : "rgba(220,38,38,0.08)"
        : active
        ? isDark
          ? "rgba(34,197,94,0.08)"
          : "rgba(21,128,61,0.06)"
        : isDark
        ? "rgba(255,98,41,0.07)"
        : "rgba(232,80,26,0.06)";
      ctx.fillRect(0, yUp, size.w, Math.max(0, yLo - yUp));

      // Upper & lower rails
      ctx.save();
      ctx.strokeStyle = railCol;
      ctx.lineWidth = active ? 2 : 1.75;
      ctx.setLineDash(active ? [] : [6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, yUp);
      ctx.lineTo(size.w, yUp);
      ctx.moveTo(0, yLo);
      ctx.lineTo(size.w, yLo);
      ctx.stroke();
      ctx.restore();

      // Rail labels
      ctx.font = '600 11px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = railCol;
      ctx.fillText(`$${upper.toFixed(4)}`, 12, Math.max(14, yUp - 6));
      ctx.fillText(`$${lower.toFixed(4)}`, 12, Math.min(size.h - 6, yLo + 14));
    }

    // Live price curve
    if (history.length >= 2) {
      const n = history.length;
      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = (i / Math.max(n - 1, 1)) * (size.w - 48) + 8;
        const y = priceToY(history[i].priceUsd);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Live head dot
      const last = history[n - 1];
      const lx = size.w - 40;
      const ly = priceToY(last.priceUsd);
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = breached ? breachCol : active ? liveCol : accent;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, ly, 9, 0, Math.PI * 2);
      ctx.strokeStyle = breached
        ? "rgba(220,38,38,0.28)"
        : active
        ? "rgba(21,128,61,0.28)"
        : "rgba(232,80,26,0.28)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });

  function updateFromPointer(clientY: number) {
    if (!interactive || active || !onWidthChange || !wrapRef.current || center <= 0)
      return;
    const rect = wrapRef.current.getBoundingClientRect();
    const y = Math.max(0, Math.min(size.h, clientY - rect.top));
    const p = yToPrice(y);
    const bps = Math.round((Math.abs(p - center) / center) * 10000);
    onWidthChange(Math.max(MIN_WIDTH_BPS, Math.min(UI_MAX_WIDTH_BPS, bps)));
  }

  const yUpPx = upper > 0 ? Math.max(0, Math.min(size.h, priceToY(upper))) : 0;
  const yLoPx = lower > 0 ? Math.max(0, Math.min(size.h, priceToY(lower))) : 0;

  return (
    <div
      ref={wrapRef}
      style={{ height }}
      className="relative w-full touch-none select-none overflow-hidden rounded-2xl border border-border bg-surface"
      onPointerMove={(e) => {
        if (draggingRef.current) updateFromPointer(e.clientY);
      }}
      onPointerUp={() => {
        draggingRef.current = null;
      }}
      onPointerCancel={() => {
        draggingRef.current = null;
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {breached && (
        <div className="animate-breach-flash pointer-events-none absolute inset-0 bg-breach" />
      )}

      {interactive && !active && upper > 0 && lower > 0 && (
        <>
          <div
            role="slider"
            aria-label="Upper price rail"
            aria-valuemin={MIN_WIDTH_BPS}
            aria-valuemax={UI_MAX_WIDTH_BPS}
            aria-valuenow={widthBps}
            style={{ top: yUpPx - 22 }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              draggingRef.current = "upper";
            }}
            className="absolute inset-x-0 flex h-11 cursor-ns-resize items-center justify-end pr-3"
          >
            <span className="inline-flex h-6 items-center rounded-full border border-accent/40 bg-surface px-2.5 text-[11px] font-semibold text-accent shadow-sm">
              Drag ±{widthBps} bps
            </span>
          </div>

          <div
            role="slider"
            aria-label="Lower price rail"
            aria-valuemin={MIN_WIDTH_BPS}
            aria-valuemax={UI_MAX_WIDTH_BPS}
            aria-valuenow={widthBps}
            style={{ top: yLoPx - 22 }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              draggingRef.current = "lower";
            }}
            className="absolute inset-x-0 flex h-11 cursor-ns-resize items-center justify-end pr-3"
          >
            <span className="inline-flex h-6 items-center rounded-full border border-accent/40 bg-surface px-2.5 text-[11px] font-semibold text-accent shadow-sm">
              Drag ±{widthBps} bps
            </span>
          </div>
        </>
      )}

      {!currentPrice && history.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center text-sm text-ink-muted">
          Connecting to devnet-us Pyth Lazer feed…
        </div>
      )}
    </div>
  );
}
