# KERBGATE

**Keep the price between the lines.** A real-time Solana price corridor game powered by **MagicBlock Ephemeral Rollups**, autonomous **Hydra cranks**, and on-chain **Pyth Lazer** reads.

> Built for **Solana Blitz v11** (MagicBlock). Devnet only (`DEVNET TEST USDC` play money).
>
> **Demo Video:** [Watch on YouTube](https://youtu.be/ZgfB2rgBFBU) · [Direct MP4 in repo](KERBGATE_OneTake_Demo.mp4)
> **Live App:** [kerbgate.vercel.app](https://kerbgate.vercel.app)

## Why MagicBlock Is Essential

1. **Autonomous Hydra Crank (`eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf`):** Checks the player's upper and lower price rails every **500 ms** (`interval_slots = 50`) inside the Ephemeral Rollup — zero backend server, zero local cranker, zero player action.
2. **On-Chain Oracle Reads (`ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu`):** The Rust program reads live `SOL/USD` from the Pyth Lazer account during `arm_run`, `tick_run`, **and** `cash_out`. If a wick already breached a rail before the next crank tick fires, `cash_out` resolves as `BREACHED`.
3. **Single `commit_and_undelegate`:** All ticks run fee-free inside `devnet-us.magicblock.app`, then the program commits **once** back to Solana L1 (avoiding the `0xA0000000` commit limit) for permissionless SPL token settlement.

## Deployed Devnet Addresses

- **Program ID:** [`Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r`](https://explorer.solana.com/address/Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r?cluster=devnet)
- **Deploy Tx (L1 slot `535477109`):** [`5Ty5aMLwwMBv3D3xYr2fJGJzVBhTXxqiyytBKqGEJW25fndXVd34tahRxQk6Nf2wqfsuuLMq2FpHH9pAd7XLA5H2`](https://explorer.solana.com/tx/5Ty5aMLwwMBv3D3xYr2fJGJzVBhTXxqiyytBKqGEJW25fndXVd34tahRxQk6Nf2wqfsuuLMq2FpHH9pAd7XLA5H2?cluster=devnet)
- **Test-USDC Mint (play money):** `Y3oRAAqEQ1DP2tDZMnSkW65xNB3fwuGiKZga3oh9Ni5`
- **Hydra Ephemeral Program:** `eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf`
- **Pyth Lazer `SOL/USD` Feed:** `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` (hardcoded exponent `-8`)

## Measured Evidence (No Marketing Numbers)

### First Proof (`hydra_probe` Probe Program)
- **Probe Program:** [`3PSvcvnKvT9JmVdvMrRxyCxu91BBDcgBDFbUViWc9sa6`](https://explorer.solana.com/address/3PSvcvnKvT9JmVdvMrRxyCxu91BBDcgBDFbUViWc9sa6?cluster=devnet)
- **10/10 autonomous ticks** fired with zero local cranker and zero outside signers.
- **Final L1 commit/undelegate:** [`nQ97zNH4eTnwHLwCM6nyfEp6agvtcdhPkL8baTGj3UYs1GGacXhK7HtfWxKbTVXrm84v2RjffiNUuadWi4EkBVS`](https://explorer.solana.com/tx/nQ97zNH4eTnwHLwCM6nyfEp6agvtcdhPkL8baTGj3UYs1GGacXhK7HtfWxKbTVXrm84v2RjffiNUuadWi4EkBVS?cluster=devnet)

### Gate A — `kerbgate` Live Devnet Measurements
- **`interval_slots = 100` (30 ticks):** `30/30` fired, `p50 = 1000 ms`, `p95 = 1050 ms`, `slot_p50/p95 = 100/100`, `final_tick_cu = 44366`, `commit_refs = 1`.
- **`interval_slots = 50` (30 ticks):** `30/30` fired, **`p50 = 500 ms`, `p95 = 500 ms`**, `slot_p50/p95 = 50/50`, `final_tick_cu = 45866`, `commit_refs = 1`.
- **Natural live breach (`width = 2 bps`, `stake = 1 USDC`):** `run=1797850787`, `status=2`, `payout=0`, `vaultDelta=+1000000`, `playerDelta=-1000000`. Settle tx: [`5UrQEm67KbJYXCFWVq63u4rApFPSsGJHSWFecG7jVBavut15wv8G7idPrFjXjfhThXjyeJgWuxuUmZS4mcbeV4qK`](https://explorer.solana.com/tx/5UrQEm67KbJYXCFWVq63u4rApFPSsGJHSWFecG7jVBavut15wv8G7idPrFjXjfhThXjyeJgWuxuUmZS4mcbeV4qK?cluster=devnet).
- **Cash-out & token loop (`width = 50 bps`, `stake = 2 USDC`):** `co1` succeeded, `co2` double cash-out rejected (`0x1780`), `co3` post-end cash-out rejected (`0x177a`), double settle rejected (`AlreadySettled` `6014` / `0x177e`), `vaultDelta=+160000` (exact 8% fee under bootstrap `1.00x` table).

### Gate B — Rejection Tests
| Test | Result |
| --- | --- |
| Width `< 2` / `> 50` | PASS (rejected: `InvalidWidth`) |
| Stake `> 5` test-USDC | PASS (rejected: `InvalidStake`) |
| Second active run per wallet | PASS (rejected: `ActiveRunExists`) |
| Unauthorized direct `tick_run` | PASS (rejected: `Incorrect authority provided`) |
| Spoofed oracle account | PASS (rejected: `0x1782`) |
| Early `cash_out` (`< 3` ticks) | PASS (rejected: `0x177f`) |
| `cash_out` while price outside rails (Test 4) | PASS (resolved `status=2` `BREACHED`, `payout=0`, tx `3c6pZz...oS9`) |
| Exact payout `> 1.00x` (Test 7, prior table) | PASS (prior Round 2 table: `w=2, t=30` paid `1,319,648` = `920,000 * 14,344 / 10,000`, tx `5xQnGP...fUSK`; current table caps at `1.3418×` net) |
| Same-slot concurrent `cash_out` race | PASS (`coA` won `MZTNgp...WtGB`, `coB` rejected `0x1780`, 1 payout) |
| Double `cash_out` / post-end `cash_out` | PASS (rejected: `0x1780` / `0x177a`) |
| Double `settle_run` | PASS (rejected: `6014` / `0x177e`) |
| Vault insolvency (Test 6) | Code-enforced (`lib.rs:198`), not triggered live on 1,000+ USDC vault |
| Commit count per run | PASS (`1` commit on both `A1a` and `A1b`, no `0xA0000000`) |

### Empirical Odds Table & Regime-Safe Replay (Static Fee-Inclusive Table)
The odds are **static**, fitted on **two recorded windows of about 30 minutes each on Dec 21** (`34.31 min` morning `10:26–11:00Z`, `20,100` updates + `25.32 min` afternoon `16:27–16:52Z`, `7,531` updates; `3,861` train / `2,556` holdout `500 ms` windows), sampled identically to the program (`p0` at tick 0, `upper/lower = p0 ± floor(p0 * w / 10000)`).
- Every multiplier is **rescaled by `1 / 0.92`** (`10,869 bps` flat cell → `0.92 × 1.0869 = 0.999948 ≤ 1.0000`), so the `8%` entry fee is **built into the odds** and flat cells return virtually your exact stake (`999,948` base units on `1,000,000` stake, tx `4CcfgjG2HtgVE8GBYDofwTvKBKPvxboY1vsDNLNPt95H22YqSFxbtSXLpj9vgaVyqE5PWK9wvEpr3H6DXSizijKp`).
- Priced for the **calmest market seen** (`w=2 p30` `58.89%` morning vs `28.32%` afternoon — matching live afternoon `2 bps` runs: `3/11 = 27.3%`). **In busy markets narrow corridors lose more often than the odds imply (measured combined EV at `2 bps` is about `0.62–0.67`), and a calm market can change that.**
- **On-chain `set_odds_table` tx:** [`K2k1SHeyNXNDwxjy71kW4eXeYNBvzKS5VtNK7u4X7tgv7cWtLxAEUyY1PkEfDaTTqithEwihZJjTm1C7ev1k8ky`](https://explorer.solana.com/tx/K2k1SHeyNXNDwxjy71kW4eXeYNBvzKS5VtNK7u4X7tgv7cWtLxAEUyY1PkEfDaTTqithEwihZJjTm1C7ev1k8ky?cluster=devnet)
- **Max EV across ALL 6 windows (morning/afternoon/combined × train/holdout):** **`0.999948`** (`0` shaved cells).
- **`w=2 bps` (climbs ticks `11..30` net of fee):** `t=11 → 1.0094×`, `t=16 → 1.0793×`, `t=20 → 1.1382×`, `t=25 → 1.2268×`, `t=30 → 1.3418×`.
- **`w=3, 4, 6, 8, 10 bps`:** flat `10,869 bps` (`0.9999×` stake; `w=3` maps to on-chain bucket `4`).

## Honest Disclosure & Sampling Limits
See [REAL_VS_MOCKED.md](REAL_VS_MOCKED.md). The game runs at **500 ms tick granularity** (`interval_slots = 50`, matching the 500 ms odds table bars). Breaches are checked once per tick; a brief wick between ticks is not seen. `DEVNET TEST USDC` is play money.

## Local Development

```bash
cd web
cp .env.example .env.local
# Set SPONSOR_SECRET_KEY_JSON (server-only, never commit)
npm install
npm run dev
```

## License
MIT
