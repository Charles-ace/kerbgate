"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandMark } from "./BrandMark";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { href: "#how-it-works", label: "How It Works" },
  { href: "#live-proof", label: "Live Proof" },
  { href: "/play", label: "Play" },
] as const;

export function FloatingNav() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="fixed inset-x-0 top-4 z-50 px-4">
        <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between gap-2 rounded-full border border-border bg-surface/85 px-3 pl-4 shadow-2xl backdrop-blur-xl">
          <Link href="/" className="shrink-0">
            <BrandMark badge="" />
          </Link>

          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary">
            {NAV_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="whitespace-nowrap text-sm font-medium text-ink-muted transition-colors duration-150 hover:text-ink"
              >
                {l.label}
              </Link>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden sm:block">
              <ThemeToggle />
            </div>
            <Link
              href="/play"
              className="btn-press cta-gradient inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full px-5 text-xs font-bold tracking-tight"
            >
              Play Now
            </Link>
            <button
              onClick={() => setOpen((v) => !v)}
              aria-label={open ? "Close menu" : "Open menu"}
              className="btn-press inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-surface-elevated text-ink lg:hidden"
            >
              {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen frosted menu overlay (mobile & tablet) */}
      {open && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-canvas/95 px-6 backdrop-blur-2xl lg:hidden">
          {NAV_LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="text-2xl font-semibold tracking-tight text-ink transition-colors hover:text-accent"
            >
              {l.label}
            </Link>
          ))}
          <Link
            href="/play"
            onClick={() => setOpen(false)}
            className="btn-press cta-gradient mt-4 inline-flex h-12 w-full max-w-xs items-center justify-center whitespace-nowrap rounded-full text-sm font-bold"
          >
            Play Now
          </Link>
        </div>
      )}
    </>
  );
}
