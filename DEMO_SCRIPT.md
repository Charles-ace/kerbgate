# DEMO SCRIPT — KERBGATE (3:00 Spoken Pitch)

> Target length: **2:45 – 2:55** (hard limit 3:00). Speak naturally, show live browser + real Explorer links, keep hands visibly off the mouse during the planned tight-rail breach.

---

### [0:00 – 0:20] HOOK (Tight Rails Breach → Cash Out → Explorer)
- Start directly on `/play` with the live `SOL/USD` chart already moving.
- *"Keep the price between the lines. That's the entire game."*
- Show the transparent entry readout: `8% entry fee, built into the odds.`
- Leave width at **`±2 bps (Climbs to 1.34×)`**, tap **Enter**, and **take your hands off the mouse**.
- Watch the autonomous Hydra crank shatter the run live on camera (`Rail Breached · Payout 0.00`). *(Note: `±2 bps` breaches ~`72%` of the time in busy markets, ~`41%` in calm markets — you may need a quick retake if it survives all 30 ticks.)*
- Now tap **Play Again**, pick **`Safe: returns your stake`**, tap **Enter**, wait 3 ticks, tap **Cash Out** — it pays back **`1.00 test-USDC`** (exact stake minus `0.000052` rounding), and click **L1 Tx** to open Solana Explorer.
- *"Zero wallet popups, zero fees per tick, real devnet settlement."*

### [0:20 – 1:10] WHY MAGICBLOCK IS ESSENTIAL (Not a Normal Web App)
- *"You could fake this UI with a WebSocket and a backend server — and any backend could lie about a price wick or go down mid-run."*
- *"In KERBGATE, three things only work because of MagicBlock:"*
  1. **Autonomous Hydra crank (`eHyd5BU8...`):** Checks the price rails every **500 milliseconds** (`50` slots) inside the Ephemeral Rollup — zero local cranker, zero backend, zero player action.
  2. **On-chain Pyth Lazer oracle reads (`ENYwebBT...`):** The Rust program reads live `SOL/USD` inside `arm_run`, `tick_run`, AND `cash_out`. If you try to cash out after a wick the next tick hasn't seen yet, `cash_out` catches it and marks you **BREACHED**.
  3. **Single `commit_and_undelegate`:** All 30 ticks run at zero fee inside the ER, then the program commits **once** back to Solana L1 — avoiding the `0xA0000000` commit limit — and permissionless `settle_run` pays out the exact on-chain multiplier.

### [1:10 – 1:55] PROOF DRAWER & MATH
- Open the **Proof Drawer**.
- Show: live feed mode (`ER WS` / `100ms Poll`), measured `price age`, `last gap`, clickable `Program ID`, `SOL/USD Pyth Lazer`, `RunState PDA`, transaction links (`start_run`, `arm_run`, `cash_out` / `settle_run`), and the live **Crank Ticks** table.
- *"We didn't invent multipliers. We fitted them on recorded live devnet-us SOL/USD data (34+ minutes plus our Round 2 window), checked them on a held-out slice, scaled every multiplier above 1.0x down 10 percent, and added an 8 percent entry fee openly shown before you enter."*

### [1:55 – 2:45] HONEST STAND-INS & CLOSE
- *"To be completely honest about what is stand-in on devnet: the `DEVNET TEST USDC` mint is play money, the dedicated relayer keypair (separate from the deploy key) funds your local demo burner key so you need zero wallet setup, and breaches are checked once per 500 ms tick — not continuously between ticks."*
- *"Everything else — the Hydra cranks, the oracle reads, the rail breaches, the single commit, and the L1 settlement — is 100% live on Solana devnet. Try it yourself in a fresh browser — no wallet, no sign-up."*
