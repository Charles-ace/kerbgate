# REAL vs MOCKED — KERBGATE (Solana Blitz v11)

Every component is classified honestly so judges can verify what executes live on Solana / MagicBlock versus what is a play-money stand-in.

## REAL (Live on Solana Devnet & MagicBlock Ephemeral Rollups)

| Component | Evidence |
| --- | --- |
| Anchor program (`Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r`) | Deployed to devnet slot `535477109`, deploy tx `5Ty5aMLwwMBv3D3xYr2fJGJzVBhTXxqiyytBKqGEJW25fndXVd34tahRxQk6Nf2wqfsuuLMq2FpHH9pAd7XLA5H2`. Upgrade authority stays on offline deploy key `Azqxah1Ra2NPVNy2RPkmVpSKNwcXkn75oFxZMb9NTb1a`. |
| On-chain Pyth Lazer `SOL/USD` reads inside ER | Account `ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu` (144 bytes, owner `PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd`, discriminator `[234,161,14,36,172,239,15,232]`, exponent hardcoded `-8`). Checked in `arm_run`, `tick_run`, and `cash_out`. |
| Autonomous MagicBlock Hydra crank | `30/30` autonomous ticks fired at `interval_slots = 50` (`500 ms` p50 / `500 ms` p95 — used by the live game) and `30/30` at `interval_slots = 100` (`1000 ms` p50 / `1050 ms` p95) with zero local cranker and zero outside signers. |
| Rail breach detection & monotonic status | Natural live breach proven via script (`run=1797850787`, `status=2`, `payout=0`, `vaultDelta=+1000000`, `playerDelta=-1000000`, settle tx `5UrQEm67KbJYXCFWVq63u4rApFPSsGJHSWFecG7jVBavut15wv8G7idPrFjXjfhThXjyeJgWuxuUmZS4mcbeV4qK`) AND via browser UI (`±2 bps`, `8 ticks`, `Rail Breached`, `Payout 0.00`). |
| `cash_out` live oracle re-read (Test 4) | Proven live (`run=1797868276`): price `5751500117` dropped below `lower=5751996411` at tick `3`. `cash_out` tx `3c6pZzVQvpF6s6szxBcCFPSTR4UecGHTvi3kFUTVFZXhcMN5UGoigQV3mPnMyRWXU1nXzx3e4TBD893y3d6n7oS9` succeeded and resolved as **`status=2` (`BREACHED`), `payout=0`** (settle tx `52JTtfwwTRQETyrQegUscTyuWdpbJT5K93GdqPVHf8KZmozVufrdCYN3viQgvQXKFtLVW5MnToj9CDFJBe7viugr`). |
| Exact table payout `> 1.00x` (Test 7, prior table) | Proven live under the **earlier Round 2 scaled table** (`run=1797868274`, `w=2 bps`, `t=30`, `status=3`): `mult_bps[0][27]=14344` (`1.4344x`), `920_000 * 14344 / 10_000 = 1319648`. Settle tx `5xQnGPZNEHog9soW9HfNgC8KywPGmbRvWxMevKzrtBuZrsptJPomfsFXEajTpqVofUReMw3S56xbYMZkpSoJfUSK` moved vault `-1319648` and player `+1319648`. Current Round 3 fee-inclusive table tops out at `1.3418×` net (`14,585 bps`). `cash_out` takes zero payout argument from the client. |
| Single `commit_and_undelegate` per run | Verified `commit_refs_on_final_tick=1` on both `A1a` (`44366` CU) and `A1b` (`45866` CU). Zero `0xA0000000` errors. |
| Same-slot concurrent race | Concurrent `coA` + `coB` after tick `3` on `500 ms` cadence: `coA` won (`MZTNgpJEZns5KCGLDsKgJY5qi8zbadBYxFXvmDqtYTVbbGtSb2oMT5CNpYyTv1uimPbkAFavFBLY6PaentMWtGB`), `coB` rejected (`0x1780`), settle paid once (`24wgmbVFSByBnuQxm3eiRCwqn3UcGta2KZmJDbUYFCy5WwLNQxyLrLfpCzAhd8VFnccVySpuxtn7CiyQphKrA3em`), double settle rejected (`run already settled.`). |
| Rejection / integrity guards | Tested live and rejected: width `< 2` / `> 50`, stake `> 5`, second active run, non-Hydra `tick_run`, spoofed oracle (`0x1782`), early `cash_out < 3 ticks` (`0x177f`), double `cash_out` (`0x1780`), post-end `cash_out` (`0x177a`), double `settle_run` (`6014` / `0x177e`). **Exception (UNVERIFIED live):** `VaultInsufficient` (Test 6) is enforced in `programs/kerbgate/src/lib.rs` line 198, but was not triggered live against the funded `1,000+` test-USDC vault (would require 44 concurrent active wallets at `23` USDC max reserve/run). |
| Browser reload recovery | Reloading `/play` mid-run (`±20 bps`) recovered active `RunState` from chain (`Tick 29 / 30`) and settled on-chain (`3oDuqdVUkdTatZF72nyghrtwWanSNBAc7VZdzcgJZhHNzaiae4BhgBCvijpcoUGx8XbHfuyCu1rUwkMWmB7C4nZG`). **Not tested live (`UNVERIFIED`):** 10-run consecutive batch, simultaneous 2-tab test, and close-and-reopen after end. |

## MOCKED / STAND-IN (Labeled in UI & Docs)

| Component | Why / How it is labeled |
| --- | --- |
| `DEVNET TEST USDC` mint (`Y3oRAAqEQ1DP2tDZMnSkW65xNB3fwuGiKZga3oh9Ni5`) & house vault | Play money for $0 devnet testing. Badged `"DEVNET TEST USDC"` on landing and game pages. |
| Dedicated relayer keypair (`GLUimPpnLgcwDNwymhYQqbX4DX5uViyr7ggCZ3ZC5HhR`) | Separate from the deploy/upgrade-authority key (`Azqxah1R...`). Started with `1.000000` devnet SOL (live balance tracked on `/api/config`, currently `~0.8185 SOL`) and holds `MintTokens` authority on the play-money test-USDC mint only; cannot upgrade the program or touch `OddsTable`. |
| Server-side relayer (`/api/faucet`, `/api/relay-settle`) | Rate-limited in-memory (`8/min/IP` faucet, `20/min/IP` settle — note: serverless instances can reset per cold start). Verified returning HTTP `429` both locally and on the deployed URL `https://kerbgate.vercel.app`. |
| Local demo burner keypair | Generated client-side in `localStorage` for zero wallet popups. Labeled `"Demo Burner Key"` in the header. |
| Empirical `OddsTable` calibration | **Static** odds fitted on **two recorded windows of about 30 minutes each on Dec 21** (`34.31 min` morning `10:26–11:00Z`, `20,100` updates + `25.32 min` afternoon `16:27–16:52Z`, `7,531` updates; `3,861` train / `2,556` holdout `500 ms` windows), rescaled by `1 / 0.92` (`10,869 bps` flat cell = `0.999948×` stake, proven live: `999,948` payout on `1,000,000` stake, tx `4CcfgjG2HtgVE8GBYDofwTvKBKPvxboY1vsDNLNPt95H22YqSFxbtSXLpj9vgaVyqE5PWK9wvEpr3H6DXSizijKp`). Priced for the **calmest market seen** (`max EV = 0.999948 ≤ 1.0` across all 6 windows). In busy markets narrow corridors lose more often than the odds imply (measured combined EV at `2 bps` is about `0.62–0.67`), and a calm market can change that. Uploaded via `set_odds_table` (`K2k1SHeyNXNDwxjy71kW4eXeYNBvzKS5VtNK7u4X7tgv7cWtLxAEUyY1PkEfDaTTqithEwihZJjTm1C7ev1k8ky`). |

## Sampling & Naming Honesty

- **True tick interval:** The deployed game runs at **`500 ms` (`interval_slots = 50`)** on `devnet-us.magicblock.app`, matching the `500 ms` resampled bars used to fit `OddsTable`. Breaches are detected **once per tick**, not continuously between ticks; a brief wick between ticks is not seen.
- Stored exponent metadata on the devnet Pyth Lazer account reads `+8` (wrong sign); the program hardcodes `-8`.
- **Naming clearance scope:** `KERBGATE` clearance was web-search based (GitHub, CoinGecko, DeFiLlama, npm, crates.io, and web/USPTO/WIPO keyword searches), not a direct legal trademark registry filing query.
