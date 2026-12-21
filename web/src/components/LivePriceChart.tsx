"use client";

import React, { useEffect, useRef, useState } from "react";
import type { PriceTick } from "@/lib/protocol";
import { MIN_WIDTH_BPS } from "@/lib/constants";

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
  height = 360,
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

  let minY = lower || 0;
  let maxY = upper || 0;
  for (const pt of history) {
    if (pt.priceUsd < minY || minY === 0) minY = pt.priceUsd;
    if (pt.priceUsd > maxY) maxY = pt.priceUsd;
  }
  const span = Math.max(maxY - minY, center * 0.0007, 0.01);
  const padY = span * 0.26;
  const yMin = minY - padY;
  const yMax = maxY + padY;

  const rightAxisW = 82;
  const plotW = Math.max(120, size.w - rightAxisW);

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
    const accent = isDark ? "#f97316" : "#e8501a";
    const liveCol = isDark ? "#34d399" : "#10b981";
    const breachCol = isDark ? "#f87171" : "#ef4444";
    const lineCol = isDark ? "#fafafa" : "#111113";
    const gridCol = isDark ? "rgba(255,255,255,0.055)" : "rgba(17,17,19,0.06)";
    const mutedText = isDark ? "rgba(161,161,170,0.72)" : "rgba(92,92,99,0.8)";
    const railCol = breached ? breachCol : active ? liveCol : accent;

    // Subtle horizontal grid + right-axis tick labels
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.font = '500 10px "SF Mono", ui-monospace, monospace';
    for (let i = 1; i <= 4; i++) {
      const y = (size.h / 5) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(plotW, y);
      ctx.stroke();
      const val = yToPrice(y);
      if (val > 0) {
        ctx.fillStyle = mutedText;
        ctx.fillText(`$${val.toFixed(4)}`, plotW + 8, y + 3.5);
      }
    }

    // Center reference line (P0 when active)
    if (center > 0) {
      const yC = priceToY(center);
      ctx.save();
      ctx.strokeStyle = isDark ? "rgba(255,255,255,0.12)" : "rgba(17,17,19,0.12)";
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.moveTo(0, yC);
      ctx.lineTo(plotW, yC);
      ctx.stroke();
      ctx.restore();
    }

    if (upper > 0 && lower > 0) {
      const yUp = priceToY(upper);
      const yLo = priceToY(lower);

      // Luminous safe corridor fill
      const corrGrad = ctx.createLinearGradient(0, yUp, 0, yLo);
      if (breached) {
        corrGrad.addColorStop(0, "rgba(248,113,113,0.16)");
        corrGrad.addColorStop(0.5, "rgba(248,113,113,0.04)");
        corrGrad.addColorStop(1, "rgba(248,113,113,0.16)");
      } else if (active) {
        corrGrad.addColorStop(0, "rgba(52,211,153,0.14)");
        corrGrad.addColorStop(0.5, "rgba(52,211,153,0.03)");
        corrGrad.addColorStop(1, "rgba(52,211,153,0.14)");
      } else {
        corrGrad.addColorStop(0, isDark ? "rgba(249,115,22,0.14)" : "rgba(232,80,26,0.11)");
        corrGrad.addColorStop(0.5, isDark ? "rgba(249,115,22,0.025)" : "rgba(232,80,26,0.02)");
        corrGrad.addColorStop(1, isDark ? "rgba(249,115,22,0.14)" : "rgba(232,80,26,0.11)");
      }
      ctx.fillStyle = corrGrad;
      ctx.fillRect(0, yUp, plotW, Math.max(0, yLo - yUp));

      // Upper & lower glowing rails
      ctx.save();
      ctx.strokeStyle = railCol;
      ctx.lineWidth = active ? 2 : 1.75;
      ctx.shadowColor = railCol;
      ctx.shadowBlur = isDark ? 8 : 0;
      ctx.setLineDash(active ? [] : [6, 5]);
      ctx.beginPath();
      ctx.moveTo(0, yUp);
      ctx.lineTo(plotW, yUp);
      ctx.moveTo(0, yLo);
      ctx.lineTo(plotW, yLo);
      ctx.stroke();
      ctx.restore();

      // Rail labels pinned left
      ctx.font = '600 10px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = railCol;
      ctx.fillText(`UPPER  $${upper.toFixed(4)}`, 12, Math.max(14, yUp - 7));
      ctx.fillText(`LOWER  $${lower.toFixed(4)}`, 12, Math.min(size.h - 7, yLo + 14));
    }

    // Live price curve + subtle luminous under-fill
    if (history.length >= 2) {
      const n = history.length;
      const pts = history.map((h, i) => ({
        x: (i / Math.max(n - 1, 1)) * (plotW - 14) + 6,
        y: priceToY(h.priceUsd),
      }));

      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[n - 1].x, size.h);
      ctx.lineTo(pts[0].x, size.h);
      ctx.closePath();
      const areaGrad = ctx.createLinearGradient(0, 0, 0, size.h);
      areaGrad.addColorStop(0, isDark ? "rgba(250,250,250,0.08)" : "rgba(17,17,19,0.06)");
      areaGrad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = areaGrad;
      ctx.fill();

      ctx.strokeStyle = lineCol;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();

      // Live head marker + right-axis price pill
      const last = history[n - 1];
      const lx = pts[n - 1].x;
      const ly = pts[n - 1].y;
      ctx.beginPath();
      ctx.arc(lx, ly, 4, 0, Math.PI * 2);
      ctx.fillStyle = railCol;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, ly, 10, 0, Math.PI * 2);
      ctx.strokeStyle = breached
        ? "rgba(248,113,113,0.32)"
        : active
        ? "rgba(52,211,153,0.32)"
        : "rgba(249,115,22,0.32)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Horizontal guide to axis pill
      const pillY = Math.max(12, Math.min(size.h - 12, ly));
      ctx.fillStyle = railCol;
      ctx.beginPath();
      ctx.roundRect(plotW + 4, pillY - 10, rightAxisW - 8, 20, 6);
      ctx.fill();
      ctx.font = '600 10px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = "#020202";
      ctx.fillText(`$${last.priceUsd.toFixed(4)}`, plotW + 10, pillY + 3.5);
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
      className={`edge relative w-full touch-none select-none overflow-hidden rounded-2xl bg-surface ${
        breached ? "edge-breach" : active ? "edge-live" : "edge-bright"
      }`}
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
            className="absolute inset-x-0 right-[84px] flex h-11 cursor-ns-resize items-center justify-end pr-2"
          >
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-accent/40 bg-surface/90 px-2.5 font-mono text-[10px] font-semibold text-accent shadow-sm backdrop-blur-sm">
              ⇅ ±{widthBps} bps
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
            className="absolute inset-x-0 right-[84px] flex h-11 cursor-ns-resize items-center justify-end pr-2"
          >
            <span className="inline-flex h-6 items-center gap-1 rounded-full border border-accent/40 bg-surface/90 px-2.5 font-mono text-[10px] font-semibold text-accent shadow-sm backdrop-blur-sm">
              ⇅ ±{widthBps} bps
            </span>
          </div>
        </>
      )}

      {!currentPrice && history.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center font-mono text-xs text-ink-muted">
          Connecting to devnet-us Pyth Lazer feed…
        </div>
      )}
    </div>
  );
}
