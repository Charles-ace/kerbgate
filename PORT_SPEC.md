# PORT_SPEC.md — KERBGATE Clean-Room UI Port (Phase 2)

> Measurements derived solely from Phase 1 rendered screenshots (`1440px`, `768px`, `375px`). Zero reference code, markup, assets, or copy included.

---

## 1. Visual Tokens & Measurements

- **Canvas & Surfaces:**
  - Base background: `#07050A` (deep warm obsidian with faint square grid lines and subtle radial warm ambient glows behind hero, product headers, and final CTA).
  - Elevated card / section surface: `#100B0D`–`#140E11` (translucent dark surface with `1px` `rgba(255,255,255,0.09)` hairline border).
  - Footer band: `#060408` with `1px` top border `rgba(255,255,255,0.08)`.
- **Accent Hue Shift (Role & Contrast Preserved):**
  - Reference used electric violet → pink → warm peach gradient; **KERBGATE** shifts the hue to **Signal Vermilion → Ember → Warm Amber** while preserving identical luminance contrast and role:
    - Solid highlight accent (accented headline words, eyebrows, checkmarks, active borders): `#F97316` (hover `#FB923C`).
    - Secondary gold/amber trim (live-rail frame & proof highlights): `#F59E0B`.
    - Primary CTA gradient pill fill: linear gradient `#F97316 → #FB7185 → #FDBA74` with dark `#0D080A` bold label text and soft outer glow `0 0 28px rgba(249,115,22,0.32)`.
    - Secondary CTA pill fill: `rgba(18,13,18,0.85)` with `1px rgba(255,255,255,0.16)` border and `#FFFFFF` text.
    - Status semantics on `/play`: Emerald `#34D399` (active/settled/pass), Crimson `#F87171` (breached).
- **Text Colors:**
  - Primary heading: `#FFFFFF`
  - Body & nav links: `#C4BDC8`
  - Muted uppercase eyebrows & footer labels: `#918899`
- **Container, Spacing & Radius:**
  - Max content width: `1200px` centered (`px-5` mobile, `px-8` desktop).
  - Section vertical rhythm: `~80–112px` between major sections on desktop, `~56–72px` on mobile.
  - Floating top pill navbar: `max-width 1200px`, height `60px`, `border-radius: 9999px`, `16px` top/side inset, dark frosted glass (`rgba(12,9,14,0.80)` + `backdrop-filter: blur(18px)` + `1px rgba(255,255,255,0.10)` border).
  - Major showcase cards: `border-radius: 24px`, `padding: 40–56px` desktop / `24px` mobile, `1px` hairline border.
  - Logo / metric tiles: `border-radius: 14px`, height `~116px`, `1px` border.
  - Primary & secondary buttons: `border-radius: 9999px`, height `48–52px` (`38px` in desktop nav pill).
- **Type Scale (Geometric Sans Lookalike + Monospace Eyebrows):**
  - Display hero heading: `clamp(36px, 5vw, 70px)`, weight `700`, line-height `1.04`, tracking `-0.03em`.
  - Section heading: `clamp(30px, 3.6vw, 48px)`, weight `700`, line-height `1.08`, tracking `-0.025em`.
  - Card heading: `24–32px`, weight `600`, line-height `1.15`.
  - Body copy: `15–17px`, weight `400`, line-height `1.55`.
  - Eyebrow pill labels: `11px` uppercase, monospace, weight `600`, tracking `0.14em`, inside `rounded-full` bordered pill with leading accent dot.
- **Responsive Breakpoints:**
  - `1440px` desktop: split 2-column hero (`52% / 48%`), inline center nav links, `2×2` checklist, 2-column showcase card with `3×2` tile grid, `4×2` proof tile grid, 4-column footer.
  - `768px` tablet: centered stacked hero, compact pill nav (logo + CTA), single-column checklist with hairline dividers, stacked showcase card, `3`-column proof tile grid, wrapped footer.
  - `375px` mobile: centered stacked hero, full-width stacked CTA pills, pill nav with logo + CTA + circular menu button opening full-screen frosted vertical overlay menu.
- **Motion:**
  - Continuous slow horizontal ticker marquee (`~26s` linear infinite, paused on hover, disabled under `prefers-reduced-motion`).
  - Subtle shifting sheen sweep on primary gradient CTA pills.
  - `180ms` ease-out transitions on hover/focus/active press (`scale(0.97)`) and full-screen mobile menu overlay.

---

## 2. Approved Pages, Navigation & Section Structure

### Navigation (1 Floating Pill Nav Bar + 1 Footer)
- **Top Floating Pill Bar:**
  - Left: `KERBGATE` squircle mark (`K‖`) + wordmark.
  - Center (desktop only, hidden on `768px`, inside overlay menu on `375px`): `How It Works`, `Live Proof`, `Play`.
  - Right: Gradient pill CTA (`Play Now` on `/`, `Proof` drawer toggle on `/play`) + compact theme toggle / mobile menu toggle (`375px`).
- **Footer (4-column desktop / stacked mobile):**
  - Col 1 (wide): `KERBGATE` mark + one-line description (`Real-time Solana price corridor game powered by MagicBlock Ephemeral Rollups.`).
  - Col 2 `GAME`: Play Console (`/` → `/play`), Proof Drawer note.
  - Col 3 `VERIFY`: Program Explorer, GitHub (MIT).
  - Col 4 `HONESTY`: Devnet play-money notice, 500 ms tick sampling limit.
  - Bottom bar: `MIT Open Source · Devnet Only · Zero Analytics` left; Explorer/GitHub icon pills right.

### Page 1: `/` (Landing — Ported Section Cadence)
1. **Hero Section (`~820px` desktop, split `52% / 48%`):**
   - Left: Eyebrow pill (`• SOLANA BLITZ V11`), 4-line split headline (white + vermilion accent), concise subcopy, two pill CTAs (`Enter Game →` gradient + `Inspect Program` outline), inline 3-item checkmark trust strip (`500 ms Hydra Crank`, `On-chain Pyth Lazer`, `Single L1 Commit`).
   - Right: Framed **live interactive `SOL/USD` corridor showcase card** (replaces reference's framed collectible card with real glowing `devnet-us` price feed, draggable rails, and subtle tilted translucent card backs for identical depth & framing).
   - Bottom centered subtle `SCROLL` hairline indicator.
2. **Full-Width Telemetry Marquee Strip:**
   - Thin top/bottom bordered strip scrolling real measured facts (`500 MS HYDRA CRANK · 30/30 AUTONOMOUS TICKS · SINGLE COMMIT_AND_UNDELEGATE · ON-CHAIN PYTH LAZER · REGIME-SAFE ODDS · EV ≤ 0.92 · DEVNET TEST USDC · ZERO WALLET POPUPS`).
3. **Section Intro + Showcase Card 01 (`How It Works`):**
   - Centered pill eyebrow (`• ONE CORRIDOR`) + split heading (`One contract.` white / `Real enforcement.` vermilion).
   - Large `24px`-radius card: centered `01 · AUTONOMOUS CRANK · ZERO BACKEND` eyebrow, `"Set rails. Hands off. Settle on-chain."` heading, `2×2` checkmark grid, gradient pill CTA (`Open Console →`), and embedded visual diagram of the `arm_run → tick_run (×30) → commit_and_undelegate → settle_run` loop.
4. **Showcase Card 02 (`Live Proofs` — 2-col split + `3×2` grid):**
   - Left: `02 · VERIFIED EVIDENCE · DEVNET` eyebrow, `"Every tick. Every breach. Every payout."` heading, 4 hairline-separated checkmark bullets, outline pill CTA (`Inspect Program →`).
   - Right: Framed `3×2` grid of 6 real measured evidence tiles (`500 ms p50/p95`, `30/30 ticks`, `1 commit`, `1.4344× exact payout`, `0x1782 spoof blocked`, `27.3% vs 28.3% regime match`).
5. **Pre-Footer Glow CTA Card:**
   - Centered `24px`-radius card with top warm radial glow, `• READY ON DEVNET` pill, `"Play KERBGATE Now."` heading, 2-line subcopy, and `"Start a Run →"` gradient pill button.
6. **Stack / Infrastructure Tile Grid (`Built on Solana & MagicBlock`):**
   - Centered `• VERIFIED INFRASTRUCTURE` pill, `"Powered by real on-chain primitives."` heading, and `4×2` rounded dark tile grid (MagicBlock ER, Hydra Cranks, Pyth Lazer, Solana Devnet, Anchor 1.2.2, SPL Vault PDA, Vercel Proxy, MIT Source).
7. **Footer:** As specified above.

### Page 2: `/play` (Live Game Console — Built with Exact Port Tokens)
- Uses the exact same floating pill navbar, warm obsidian grid canvas, `24px`-radius cards, gradient pill primary button (`Enter · 1 test-USDC`), emerald live active state, crimson breach flash, segmented 30-tick bar, transparent fee row (`Stake 1.00, fee 0.08, in play 0.92`), large live `Cash Out now` payout readout, `±2..±10 bps` width pills (all `>= 44×44 px`), and frosted slide-over **Proof Drawer**.

---

## 3. Difference Plan (Only Allowed Differences)

| Allowed Difference | Change |
| --- | --- |
| Brand name & logo | `KERBGATE` with custom super-ellipse `K‖` dual-rail mark (no crescent, no sports motif). |
| All written copy | 100% original crypto/corridor game copy grounded in measured devnet evidence. |
| Visuals & icons | Live `devnet-us` `SOL/USD` canvas chart + thin-stroke Lucide icons + custom CSS tilted rail cards (zero cricket imagery, zero downloaded assets). |
| Font family | System geometric sans (`-apple-system, BlinkMacSystemFont, "SF Pro Display", Inter, system-ui, sans-serif`) + monospace (`"SF Mono", ui-monospace, Menlo, monospace`). |
| Accent hue | Signal Vermilion (`#F97316` → `#FB7185` → `#FDBA74`) replacing violet/purple/magenta, keeping identical dark contrast and CTA role. |

---

*Awaiting **GATE 2** approval before entering **Phase 3 (Build)**.*
