use anchor_lang::prelude::*;
use anchor_lang::solana_program::instruction::{AccountMeta, Instruction};
use anchor_lang::solana_program::program::{invoke, invoke_signed};
use anchor_lang::solana_program::sysvar::SysvarId;
use anchor_lang::system_program::{create_account, CreateAccount};
use ephemeral_rollups_sdk::anchor::ephemeral;
use ephemeral_rollups_sdk::consts::{
    DELEGATION_PROGRAM_ID, MAGIC_ACCOUNT_VAULT_ID, MAGIC_CONTEXT_ID, MAGIC_PROGRAM_ID,
};
use ephemeral_rollups_sdk::cpi::{delegate_account, DelegateAccounts, DelegateConfig};
use ephemeral_rollups_sdk::crank::hydra::{
    ephemeral as hydra_cpi, find_ephemeral_crank_pda, require_hydra_crank, CreateArgs,
};
use ephemeral_rollups_sdk::ephem::MagicIntentBundleBuilder;
use ephemeral_rollups_sdk::ephemeral_accounts::rent as ephemeral_rent;
use hydra_api::instruction::{SchedMeta, ScheduledIx};
use hydra_api::state::{crank_account_size, region_len_for};

declare_id!("Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r");

pub const CONFIG_SEED: &[u8] = b"config";
pub const VAULT_SEED: &[u8] = b"vault";
pub const VAULT_AUTH_SEED: &[u8] = b"vault_auth";
pub const ODDS_SEED: &[u8] = b"odds_table";
pub const PLAYER_SEED: &[u8] = b"player";
pub const RUN_SEED: &[u8] = b"run";

pub const TOKEN_PROGRAM_ID: Pubkey = pubkey!("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");

// devnet-us validator 2.0 (matches ephemeral-rollups-sdk 0.20.1)
pub const DEVNET_US_VALIDATOR: Pubkey = pubkey!("MUS3hc9TCw4cGC12vHNoYcCGzJG1txjgQLZWVoeNHNd");

// Pyth Lazer pricing oracle program & SOL/USD feed (verified 2026-12-21)
pub const PRICE_ORACLE_PROGRAM_ID: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
pub const SOL_USD_FEED: Pubkey = pubkey!("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
pub const PRICE_UPDATE_V3_DISC: [u8; 8] = [234, 161, 14, 36, 172, 239, 15, 232];
pub const PRICE_OFFSET: usize = 73;
pub const PUBLISH_TIME_MS_OFFSET: usize = 133;
// Note: stored exponent on this account has the wrong sign (+8); scale is hardcoded to -8.

pub const MAX_PRICE_AGE_MS: i128 = 2_500;
pub const MAX_FUTURE_SKEW_MS: i128 = 5_000;

pub const MIN_WIDTH_BPS: u16 = 2;
pub const MAX_WIDTH_BPS: u16 = 50;
pub const MAX_STAKE: u64 = 5_000_000; // 5 test-USDC (6 decimals)
pub const FEE_BPS: u16 = 800; // 8% entry fee kept by vault
pub const MIN_HOLD_TICKS: u8 = 3;
pub const MAX_TICKS: u8 = 30;
pub const MAX_MULT_BPS: u64 = 50_000; // 5.00x cap (10_000 = 1.00x)
pub const COOLDOWN_SECS: i64 = 3;
pub const EXTRA_CRANK_RENT_BUFFER: u64 = 1_500_000;

// 9 width buckets (exact bps thresholds) x 28 hold ticks (t = 3..=30)
pub const NUM_WIDTH_BUCKETS: usize = 9;
pub const NUM_HOLD_BUCKETS: usize = 28;
pub const WIDTH_BUCKETS_BPS: [u16; NUM_WIDTH_BUCKETS] = [2, 4, 6, 8, 10, 15, 20, 30, 50];

pub const STATUS_ACTIVE: u8 = 0;
pub const STATUS_CASHED_OUT: u8 = 1;
pub const STATUS_BREACHED: u8 = 2;
pub const STATUS_SURVIVED: u8 = 3;

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct StartRunArgs {
    pub run_id: u64,
    pub stake: u64,
    pub width_bps: u16,
}

#[derive(AnchorSerialize, AnchorDeserialize)]
pub struct ArmRunArgs {
    pub seed: [u8; 32],
    pub interval_slots: u64,
}

#[ephemeral]
#[program]
pub mod kerbgate {
    use super::*;

    /// Initialize global game config, house vault, and initial odds table on L1.
    pub fn initialize(ctx: Context<Initialize>) -> Result<()> {
        let vault_space: usize = 165;
        let rent_lamports = ctx.accounts.rent.minimum_balance(vault_space);
        let vault_seeds: &[&[u8]] = &[VAULT_SEED, &[ctx.bumps.vault]];
        create_account(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.key(),
                CreateAccount {
                    from: ctx.accounts.authority.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                },
                &[vault_seeds],
            ),
            rent_lamports,
            vault_space as u64,
            &ctx.accounts.token_program.key(),
        )?;
        spl_init_account3(
            &ctx.accounts.token_program.to_account_info(),
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.mint.to_account_info(),
            &ctx.accounts.vault_auth.key(),
        )?;

        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.mint = ctx.accounts.mint.key();
        config.vault = ctx.accounts.vault.key();
        config.fee_bps = FEE_BPS;
        config.min_hold_ticks = MIN_HOLD_TICKS;
        config.max_ticks = MAX_TICKS;
        config.max_stake = MAX_STAKE;
        config.cooldown_secs = COOLDOWN_SECS;
        config.total_reserved = 0;
        config.total_runs = 0;
        config.bump = ctx.bumps.config;

        let odds = &mut ctx.accounts.odds_table;
        odds.authority = ctx.accounts.authority.key();
        odds.widths_bps = WIDTH_BUCKETS_BPS;
        // Conservative bootstrap table (1.00x everywhere until Gate B empirical recording fits table).
        odds.mult_bps = [[10_000u16; NUM_HOLD_BUCKETS]; NUM_WIDTH_BUCKETS];
        odds.bump = ctx.bumps.odds_table;
        Ok(())
    }

    /// Authority updates the on-chain empirical multiplier table (each entry clamped 10_000..=50_000).
    pub fn set_odds_table(
        ctx: Context<SetOddsTable>,
        mult_bps: [[u16; NUM_HOLD_BUCKETS]; NUM_WIDTH_BUCKETS],
    ) -> Result<()> {
        for row in mult_bps.iter() {
            for &val in row.iter() {
                require!(val >= 10_000 && val <= MAX_MULT_BPS as u16, KerbError::InvalidOdds);
            }
        }
        ctx.accounts.odds_table.mult_bps = mult_bps;
        Ok(())
    }

    /// Start a run on L1: validate anti-farm & vault solvency, transfer stake to vault,
    /// create RunState PDA funded with ephemeral crank rent, and delegate it to devnet-us.
    pub fn start_run(ctx: Context<StartRun>, args: StartRunArgs) -> Result<()> {
        require!(
            args.width_bps >= MIN_WIDTH_BPS && args.width_bps <= MAX_WIDTH_BPS,
            KerbError::InvalidWidth
        );
        require!(
            args.stake > 0 && args.stake <= ctx.accounts.config.max_stake,
            KerbError::InvalidStake
        );

        let now = Clock::get()?.unix_timestamp;
        let player_key = ctx.accounts.player.key();
        let player_state = &mut ctx.accounts.player_state;
        if player_state.player == Pubkey::default() {
            player_state.player = player_key;
            player_state.active_run_id = 0;
            player_state.last_end_ts = 0;
            player_state.bump = ctx.bumps.player_state;
        }
        require!(player_state.active_run_id == 0, KerbError::ActiveRunExists);
        if player_state.last_end_ts > 0 {
            require!(
                now.saturating_sub(player_state.last_end_ts) >= ctx.accounts.config.cooldown_secs,
                KerbError::CooldownActive
            );
        }

        // Integer math only (u128)
        let fee = ((args.stake as u128) * (ctx.accounts.config.fee_bps as u128) / 10_000u128) as u64;
        let net_stake = args.stake.checked_sub(fee).ok_or(KerbError::MathOverflow)?;
        let reserved = ((net_stake as u128) * (MAX_MULT_BPS as u128) / 10_000u128) as u64;

        let (pa_mint, pa_owner, _) = spl_read_token_account(&ctx.accounts.player_ata.to_account_info())?;
        require!(pa_owner == player_key, KerbError::Unauthorized);
        require!(pa_mint == ctx.accounts.config.mint, KerbError::WrongMint);
        let (v_mint, _, _) = spl_read_token_account(&ctx.accounts.vault.to_account_info())?;
        require!(v_mint == ctx.accounts.config.mint, KerbError::WrongMint);

        // Transfer player stake into house vault FIRST, then check solvency against total reserved.
        spl_transfer(
            &ctx.accounts.token_program.to_account_info(),
            &ctx.accounts.player_ata.to_account_info(),
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.player.to_account_info(),
            args.stake,
            &[],
        )?;
        let (_, _, vault_amount) = spl_read_token_account(&ctx.accounts.vault.to_account_info())?;

        let new_reserved = ctx
            .accounts
            .config
            .total_reserved
            .checked_add(reserved)
            .ok_or(KerbError::MathOverflow)?;
        require!(
            vault_amount >= new_reserved,
            KerbError::VaultInsufficient
        );

        ctx.accounts.config.total_reserved = new_reserved;
        ctx.accounts.config.total_runs = ctx.accounts.config.total_runs.saturating_add(1);
        player_state.active_run_id = args.run_id;

        // Derive RunState PDA and create manually so Anchor does not re-serialize post-delegation.
        let run_id_bytes = args.run_id.to_le_bytes();
        let (expected_run, run_bump) =
            Pubkey::find_program_address(&[RUN_SEED, player_key.as_ref(), &run_id_bytes], ctx.program_id);
        let run_info = ctx.accounts.run_state.to_account_info();
        require_keys_eq!(run_info.key(), expected_run, KerbError::BadRunSeeds);

        let space = 8 + RunState::INIT_SPACE;
        let (metas, data) = scheduled_tick(&expected_run, &ctx.accounts.odds_table.key());
        let needed_lamports =
            Rent::get()?.minimum_balance(space) + crank_rent(&metas, &data) + EXTRA_CRANK_RENT_BUFFER;

        create_account(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.key(),
                CreateAccount {
                    from: ctx.accounts.payer.to_account_info(),
                    to: run_info.clone(),
                },
                &[&[RUN_SEED, player_key.as_ref(), &run_id_bytes, &[run_bump]]],
            ),
            needed_lamports,
            space as u64,
            ctx.program_id,
        )?;

        {
            let run = RunState {
                player: player_key,
                run_id: args.run_id,
                status: STATUS_ACTIVE,
                settled: false,
                stake: args.stake,
                fee,
                net_stake,
                reserved,
                width_bps: args.width_bps,
                p0: 0,
                upper: 0,
                lower: 0,
                ticks: 0,
                max_ticks: ctx.accounts.config.max_ticks,
                last_price: 0,
                last_ms: 0,
                payout: 0,
                crank: Pubkey::default(),
                started_at: now,
                ended_at: 0,
                bump: run_bump,
            };
            let mut dst = run_info.try_borrow_mut_data()?;
            let mut writer: &mut [u8] = &mut dst;
            run.try_serialize(&mut writer)?;
        }

        delegate_account(
            DelegateAccounts {
                payer: &ctx.accounts.payer.to_account_info(),
                pda: &run_info,
                owner_program: &ctx.accounts.owner_program.to_account_info(),
                buffer: &ctx.accounts.buffer.to_account_info(),
                delegation_record: &ctx.accounts.delegation_record.to_account_info(),
                delegation_metadata: &ctx.accounts.delegation_metadata.to_account_info(),
                delegation_program: &ctx.accounts.delegation_program.to_account_info(),
                system_program: &ctx.accounts.system_program.to_account_info(),
            },
            &[RUN_SEED, player_key.as_ref(), &run_id_bytes],
            DelegateConfig {
                validator: Some(DEVNET_US_VALIDATOR),
                ..Default::default()
            },
        )?;

        msg!(
            "start_run ok run={} player={} stake={} fee={} net={} width={} reserved={}",
            args.run_id,
            player_key,
            args.stake,
            fee,
            net_stake,
            args.width_bps,
            reserved
        );
        Ok(())
    }

    /// Arm the run on ER (devnet-us): reads live P0 from Pyth Lazer inside ER,
    /// sets integer rails, and schedules Hydra crank (zero signer metas).
    pub fn arm_run(ctx: Context<ArmRun>, args: ArmRunArgs) -> Result<()> {
        require!(
            args.interval_slots == 50,
            KerbError::InvalidInterval
        );
        let run = &mut ctx.accounts.run_state;
        require!(run.status == STATUS_ACTIVE, KerbError::RunNotActive);
        require!(run.p0 == 0, KerbError::AlreadyArmed);
        require_keys_eq!(run.player, ctx.accounts.player.key(), KerbError::Unauthorized);

        let (p0, pub_ms) = read_sol_usd(&ctx.accounts.sol_usd_feed)?;
        let delta = ((p0 as u128) * (run.width_bps as u128) / 10_000u128) as i64;
        require!(delta > 0, KerbError::MathOverflow);
        let upper = p0.checked_add(delta).ok_or(KerbError::MathOverflow)?;
        let lower = p0.checked_sub(delta).ok_or(KerbError::MathOverflow)?;

        let seed = args.seed;
        let run_key = run.key();
        let (expected_crank, _) = find_ephemeral_crank_pda(&run_key.to_bytes(), &seed);
        require_keys_eq!(
            ctx.accounts.crank.key(),
            Pubkey::new_from_array(expected_crank.to_bytes()),
            KerbError::BadCrankPda
        );

        let run_id_bytes = run.run_id.to_le_bytes();
        let (metas, data) = scheduled_tick(&run_key, &ctx.accounts.odds_table.key());
        let start_slot = Clock::get()?.slot + args.interval_slots;

        hydra_cpi::create(
            &run.to_account_info(),
            &ctx.accounts.crank.to_account_info(),
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.magic_program.to_account_info(),
            &CreateArgs {
                seed,
                authority: ctx.accounts.player.key().to_bytes(),
                start_slot,
                interval_slots: args.interval_slots,
                remaining: run.max_ticks as u64,
                priority_tip: 0,
                cu_limit: 0,
                scheduled: &[ScheduledIx {
                    program_id: crate::ID.to_bytes(),
                    metas: &metas,
                    data: &data,
                }],
            },
            &[&[RUN_SEED, run.player.as_ref(), &run_id_bytes, &[run.bump]]],
        )?;

        run.p0 = p0;
        run.upper = upper;
        run.lower = lower;
        run.last_price = p0;
        run.last_ms = pub_ms;
        run.crank = ctx.accounts.crank.key();
        msg!(
            "arm_run ok p0={} lower={} upper={} start_slot={} interval={}",
            p0,
            lower,
            upper,
            start_slot,
            args.interval_slots
        );
        Ok(())
    }

    /// Autonomous Hydra tick (ER, zero signers). Checks rails against live Pyth Lazer.
    /// Commits ONCE via commit_and_undelegate on BREACHED or SURVIVED (tick max_ticks).
    pub fn tick_run(ctx: Context<TickRun>) -> Result<()> {
        let run_info = ctx.accounts.run_state.to_account_info();
        require_keys_eq!(*run_info.owner, *ctx.program_id, KerbError::Unauthorized);
        let mut run = {
            let data = run_info.try_borrow_data()?;
            RunState::try_deserialize(&mut &data[..])?
        };
        let (expected_run, _) = Pubkey::find_program_address(
            &[RUN_SEED, run.player.as_ref(), &run.run_id.to_le_bytes()],
            ctx.program_id,
        );
        require_keys_eq!(run_info.key(), expected_run, KerbError::BadRunSeeds);

        // Authenticate caller via Instructions sysvar (position 0 of our crank).
        require_hydra_crank(
            &ctx.accounts.instructions_sysvar.to_account_info(),
            &run.crank,
            0,
        )?;

        // Monotonic status: any tick on non-Active run is a clean no-op (never commits twice).
        if run.status != STATUS_ACTIVE || run.p0 == 0 {
            msg!("tick_run noop status={}", run.status);
            return Ok(());
        }

        let (price, pub_ms) = read_sol_usd(&ctx.accounts.sol_usd_feed)?;
        // Enforce minimum spacing between ticks (allows jitter on the 50-slot / 500 ms cadence).
        if run.last_ms > 0 && pub_ms < run.last_ms.saturating_add(350) {
            msg!("tick_run too_early prev_ms={} cur_ms={}", run.last_ms, pub_ms);
            return Ok(());
        }
        let now = Clock::get()?.unix_timestamp;
        run.last_price = price;
        run.last_ms = pub_ms;

        let mut should_commit = false;
        if price <= run.lower || price >= run.upper {
            run.status = STATUS_BREACHED;
            run.payout = 0;
            run.ended_at = now;
            should_commit = true;
            msg!(
                "tick_run BREACHED tick={} price={} lower={} upper={} ms={}",
                run.ticks,
                price,
                run.lower,
                run.upper,
                pub_ms
            );
        } else {
            run.ticks = run.ticks.saturating_add(1);
            if run.ticks >= run.max_ticks {
                let mult_bps = lookup_mult_bps(&ctx.accounts.odds_table, run.width_bps, run.ticks);
                run.payout = ((run.net_stake as u128) * (mult_bps as u128) / 10_000u128) as u64;
                run.status = STATUS_SURVIVED;
                run.ended_at = now;
                should_commit = true;
                msg!(
                    "tick_run SURVIVED tick={} price={} mult_bps={} payout={} ms={}",
                    run.ticks,
                    price,
                    mult_bps,
                    run.payout,
                    pub_ms
                );
            } else {
                msg!("tick_run ok tick={} price={} ms={}", run.ticks, price, pub_ms);
            }
        }

        let run_id_bytes = run.run_id.to_le_bytes();
        let player_bytes = run.player.to_bytes();
        let bump = run.bump;
        {
            let mut dst = run_info.try_borrow_mut_data()?;
            let mut writer: &mut [u8] = &mut dst;
            run.try_serialize(&mut writer)?;
        }

        if should_commit {
            MagicIntentBundleBuilder::new(
                run_info.clone(),
                ctx.accounts.magic_context.to_account_info(),
                ctx.accounts.magic_program.to_account_info(),
            )
            .commit_and_undelegate(&[run_info])
            .build_and_invoke_signed(&[&[RUN_SEED, &player_bytes, &run_id_bytes, &[bump]]])?;
            msg!("tick_run commit_and_undelegate status={}", run.status);
        }

        Ok(())
    }

    /// Player cash out (ER). Re-reads live Pyth Lazer: if already outside rails, marks BREACHED.
    /// Otherwise requires ticks >= MIN_HOLD_TICKS (3). Commits ONCE via commit_and_undelegate.
    pub fn cash_out(ctx: Context<CashOut>) -> Result<()> {
        let run_info = ctx.accounts.run_state.to_account_info();
        require_keys_eq!(*run_info.owner, *ctx.program_id, KerbError::Unauthorized);
        let mut run = {
            let data = run_info.try_borrow_data()?;
            RunState::try_deserialize(&mut &data[..])?
        };
        let (expected_run, _) = Pubkey::find_program_address(
            &[RUN_SEED, run.player.as_ref(), &run.run_id.to_le_bytes()],
            ctx.program_id,
        );
        require_keys_eq!(run_info.key(), expected_run, KerbError::BadRunSeeds);

        require_keys_eq!(run.player, ctx.accounts.player.key(), KerbError::Unauthorized);
        require!(run.status == STATUS_ACTIVE, KerbError::RunNotActive);
        require!(run.p0 > 0, KerbError::NotArmed);

        let (price, pub_ms) = read_sol_usd(&ctx.accounts.sol_usd_feed)?;
        let now = Clock::get()?.unix_timestamp;
        run.last_price = price;
        run.last_ms = pub_ms;

        if price <= run.lower || price >= run.upper {
            // Live wick outside rails beats cash out -> BREACHED, payout = 0
            run.status = STATUS_BREACHED;
            run.payout = 0;
            run.ended_at = now;
            msg!(
                "cash_out BREACHED_ON_READ tick={} price={} lower={} upper={}",
                run.ticks,
                price,
                run.lower,
                run.upper
            );
        } else {
            require!(run.ticks >= MIN_HOLD_TICKS, KerbError::MinHoldNotMet);
            let mult_bps = lookup_mult_bps(&ctx.accounts.odds_table, run.width_bps, run.ticks);
            run.payout = ((run.net_stake as u128) * (mult_bps as u128) / 10_000u128) as u64;
            run.status = STATUS_CASHED_OUT;
            run.ended_at = now;
            msg!(
                "cash_out CASHED_OUT tick={} price={} mult_bps={} payout={}",
                run.ticks,
                price,
                mult_bps,
                run.payout
            );
        }

        let run_id_bytes = run.run_id.to_le_bytes();
        let player_bytes = run.player.to_bytes();
        let bump = run.bump;
        {
            let mut dst = run_info.try_borrow_mut_data()?;
            let mut writer: &mut [u8] = &mut dst;
            run.try_serialize(&mut writer)?;
        }

        MagicIntentBundleBuilder::new(
            run_info.clone(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        )
        .commit_and_undelegate(&[run_info])
        .build_and_invoke_signed(&[&[RUN_SEED, &player_bytes, &run_id_bytes, &[bump]]])?;
        msg!("cash_out commit_and_undelegate status={}", run.status);
        Ok(())
    }

    /// Permissionless L1 settlement after commit_and_undelegate returns RunState to crate::ID.
    pub fn settle_run(ctx: Context<SettleRun>) -> Result<()> {
        let run = &mut ctx.accounts.run_state;
        require!(run.status != STATUS_ACTIVE, KerbError::RunStillActive);
        require!(!run.settled, KerbError::AlreadySettled);

        run.settled = true;
        let config = &mut ctx.accounts.config;
        config.total_reserved = config.total_reserved.saturating_sub(run.reserved);

        let player_state = &mut ctx.accounts.player_state;
        if player_state.active_run_id == run.run_id {
            player_state.active_run_id = 0;
        }
        player_state.last_end_ts = Clock::get()?.unix_timestamp;

        let (pa_mint, pa_owner, _) = spl_read_token_account(&ctx.accounts.player_ata.to_account_info())?;
        require!(pa_owner == run.player, KerbError::Unauthorized);
        require!(pa_mint == ctx.accounts.config.mint, KerbError::WrongMint);
        let (v_mint, _, _) = spl_read_token_account(&ctx.accounts.vault.to_account_info())?;
        require!(v_mint == ctx.accounts.config.mint, KerbError::WrongMint);

        if run.payout > 0 {
            let auth_bump = ctx.bumps.vault_auth;
            spl_transfer(
                &ctx.accounts.token_program.to_account_info(),
                &ctx.accounts.vault.to_account_info(),
                &ctx.accounts.player_ata.to_account_info(),
                &ctx.accounts.vault_auth.to_account_info(),
                run.payout,
                &[&[VAULT_AUTH_SEED, &[auth_bump]]],
            )?;
        }

        msg!(
            "settle_run ok run={} status={} payout={}",
            run.run_id,
            run.status,
            run.payout
        );
        Ok(())
    }
}

fn read_sol_usd(feed: &AccountInfo) -> Result<(i64, i64)> {
    require_keys_eq!(feed.key(), SOL_USD_FEED, KerbError::WrongFeedKey);
    require_keys_eq!(*feed.owner, PRICE_ORACLE_PROGRAM_ID, KerbError::WrongFeedOwner);

    let data = feed.try_borrow_data()?;
    require!(data.len() >= 141, KerbError::FeedTooShort);
    require!(
        data[0..8] == PRICE_UPDATE_V3_DISC,
        KerbError::WrongFeedDiscriminator
    );

    let price = i64::from_le_bytes(
        data[PRICE_OFFSET..PRICE_OFFSET + 8]
            .try_into()
            .map_err(|_| error!(KerbError::FeedDecode))?,
    );
    let pub_ms = i64::from_le_bytes(
        data[PUBLISH_TIME_MS_OFFSET..PUBLISH_TIME_MS_OFFSET + 8]
            .try_into()
            .map_err(|_| error!(KerbError::FeedDecode))?,
    );
    require!(price > 0 && pub_ms > 0, KerbError::InvalidPrice);

    let clock_ms = (Clock::get()?.unix_timestamp as i128) * 1000i128;
    let age_ms = clock_ms - (pub_ms as i128);
    require!(age_ms <= MAX_PRICE_AGE_MS, KerbError::StalePrice);
    require!(age_ms >= -MAX_FUTURE_SKEW_MS, KerbError::StalePrice);

    Ok((price, pub_ms))
}

/// Conservative lookup: maps width_bps to the highest bucket <= width_bps (never overpays wider rails),
/// and ticks clamped to 3..=30.
fn lookup_mult_bps(table: &OddsTable, width_bps: u16, ticks: u8) -> u64 {
    let mut wi = NUM_WIDTH_BUCKETS - 1;
    for (i, &w) in table.widths_bps.iter().enumerate() {
        if width_bps <= w {
            wi = i;
            break;
        }
    }
    let t = ticks.clamp(MIN_HOLD_TICKS, MAX_TICKS);
    let ti = (t - MIN_HOLD_TICKS) as usize;
    table.mult_bps[wi][ti] as u64
}

/// Scheduled Hydra instruction metadata: ZERO signer metas.
fn scheduled_tick(run_state: &Pubkey, odds_table: &Pubkey) -> ([SchedMeta; 6], Vec<u8>) {
    (
        [
            SchedMeta::writable(run_state.to_bytes()),
            SchedMeta::readonly(Instructions::id().to_bytes()),
            SchedMeta::readonly(SOL_USD_FEED.to_bytes()),
            SchedMeta::readonly(odds_table.to_bytes()),
            SchedMeta::writable(MAGIC_CONTEXT_ID.to_bytes()),
            SchedMeta::readonly(MAGIC_PROGRAM_ID.to_bytes()),
        ],
        anchor_lang::InstructionData::data(&crate::instruction::TickRun {}),
    )
}

fn crank_rent(metas: &[SchedMeta], data: &[u8]) -> u64 {
    ephemeral_rent(crank_account_size(region_len_for(metas.len(), data.len())) as u32)
}

#[account]
#[derive(InitSpace)]
pub struct GameConfig {
    pub authority: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub fee_bps: u16,
    pub min_hold_ticks: u8,
    pub max_ticks: u8,
    pub max_stake: u64,
    pub cooldown_secs: i64,
    pub total_reserved: u64,
    pub total_runs: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct OddsTable {
    pub authority: Pubkey,
    pub widths_bps: [u16; NUM_WIDTH_BUCKETS],
    pub mult_bps: [[u16; NUM_HOLD_BUCKETS]; NUM_WIDTH_BUCKETS],
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct PlayerState {
    pub player: Pubkey,
    pub active_run_id: u64,
    pub last_end_ts: i64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct RunState {
    pub player: Pubkey,
    pub run_id: u64,
    pub status: u8,
    pub settled: bool,
    pub stake: u64,
    pub fee: u64,
    pub net_stake: u64,
    pub reserved: u64,
    pub width_bps: u16,
    pub p0: i64,
    pub upper: i64,
    pub lower: i64,
    pub ticks: u8,
    pub max_ticks: u8,
    pub last_price: i64,
    pub last_ms: i64,
    pub payout: u64,
    pub crank: Pubkey,
    pub started_at: i64,
    pub ended_at: i64,
    pub bump: u8,
}

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: SPL Token Mint validated by token_program::initialize_account3.
    pub mint: UncheckedAccount<'info>,
    #[account(
        init,
        payer = authority,
        space = 8 + GameConfig::INIT_SPACE,
        seeds = [CONFIG_SEED],
        bump
    )]
    pub config: Account<'info, GameConfig>,
    #[account(
        init,
        payer = authority,
        space = 8 + OddsTable::INIT_SPACE,
        seeds = [ODDS_SEED],
        bump
    )]
    pub odds_table: Account<'info, OddsTable>,
    /// CHECK: PDA authority over vault token account.
    #[account(seeds = [VAULT_AUTH_SEED], bump)]
    pub vault_auth: UncheckedAccount<'info>,
    /// CHECK: created & initialized as SPL Token account in initialize handler.
    #[account(
        mut,
        seeds = [VAULT_SEED],
        bump
    )]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: SPL Token Program.
    #[account(address = TOKEN_PROGRAM_ID)]
    pub token_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct SetOddsTable<'info> {
    #[account(address = config.authority)]
    pub authority: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, GameConfig>,
    #[account(mut, seeds = [ODDS_SEED], bump = odds_table.bump)]
    pub odds_table: Account<'info, OddsTable>,
}

#[derive(Accounts)]
#[instruction(args: StartRunArgs)]
pub struct StartRun<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    pub player: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, GameConfig>,
    #[account(seeds = [ODDS_SEED], bump = odds_table.bump)]
    pub odds_table: Account<'info, OddsTable>,
    #[account(
        init_if_needed,
        payer = payer,
        space = 8 + PlayerState::INIT_SPACE,
        seeds = [PLAYER_SEED, player.key().as_ref()],
        bump
    )]
    pub player_state: Account<'info, PlayerState>,
    /// CHECK: SPL Token account verified in handler (owner, len, mint, token owner).
    #[account(mut)]
    pub player_ata: UncheckedAccount<'info>,
    /// CHECK: House vault SPL Token account verified in handler.
    #[account(mut, address = config.vault)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: Created & delegated manually in handler.
    #[account(mut)]
    pub run_state: UncheckedAccount<'info>,
    /// CHECK: This program.
    #[account(address = crate::ID)]
    pub owner_program: UncheckedAccount<'info>,
    /// CHECK: Delegation buffer PDA.
    #[account(mut)]
    pub buffer: UncheckedAccount<'info>,
    /// CHECK: Delegation record PDA.
    #[account(mut)]
    pub delegation_record: UncheckedAccount<'info>,
    /// CHECK: Delegation metadata PDA.
    #[account(mut)]
    pub delegation_metadata: UncheckedAccount<'info>,
    /// CHECK: MagicBlock Delegation Program.
    #[account(address = DELEGATION_PROGRAM_ID)]
    pub delegation_program: UncheckedAccount<'info>,
    /// CHECK: SPL Token Program.
    #[account(address = TOKEN_PROGRAM_ID)]
    pub token_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ArmRun<'info> {
    pub player: Signer<'info>,
    #[account(mut, seeds = [RUN_SEED, player.key().as_ref(), &run_state.run_id.to_le_bytes()], bump = run_state.bump)]
    pub run_state: Account<'info, RunState>,
    /// CHECK: Read-only L1 OddsTable PDA.
    #[account(seeds = [ODDS_SEED], bump)]
    pub odds_table: UncheckedAccount<'info>,
    /// CHECK: Pyth Lazer SOL/USD feed (readonly).
    pub sol_usd_feed: UncheckedAccount<'info>,
    /// CHECK: Hydra crank PDA.
    #[account(mut)]
    pub crank: UncheckedAccount<'info>,
    /// CHECK: Magic rent vault.
    #[account(mut, address = MAGIC_ACCOUNT_VAULT_ID)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: Magic program.
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: Hydra ephemeral program.
    #[account(address = hydra_api::ephemeral::ID)]
    pub hydra_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct TickRun<'info> {
    /// CHECK: Manually decoded/encoded so borrow drops before PDA-signed commit CPI.
    #[account(mut)]
    pub run_state: UncheckedAccount<'info>,
    /// CHECK: Instructions sysvar.
    #[account(address = Instructions::id())]
    pub instructions_sysvar: UncheckedAccount<'info>,
    /// CHECK: Pyth Lazer SOL/USD feed.
    pub sol_usd_feed: UncheckedAccount<'info>,
    /// CHECK: Read-only OddsTable PDA.
    #[account(seeds = [ODDS_SEED], bump)]
    pub odds_table: Account<'info, OddsTable>,
    /// CHECK: Magic context.
    #[account(mut, address = MAGIC_CONTEXT_ID)]
    pub magic_context: UncheckedAccount<'info>,
    /// CHECK: Magic program.
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct CashOut<'info> {
    pub player: Signer<'info>,
    /// CHECK: Manually decoded/encoded so borrow drops before PDA-signed commit CPI.
    #[account(mut)]
    pub run_state: UncheckedAccount<'info>,
    /// CHECK: Pyth Lazer SOL/USD feed.
    pub sol_usd_feed: UncheckedAccount<'info>,
    /// CHECK: Read-only OddsTable PDA.
    #[account(seeds = [ODDS_SEED], bump)]
    pub odds_table: Account<'info, OddsTable>,
    /// CHECK: Magic context.
    #[account(mut, address = MAGIC_CONTEXT_ID)]
    pub magic_context: UncheckedAccount<'info>,
    /// CHECK: Magic program.
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct SettleRun<'info> {
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Account<'info, GameConfig>,
    #[account(mut, seeds = [RUN_SEED, run_state.player.as_ref(), &run_state.run_id.to_le_bytes()], bump = run_state.bump)]
    pub run_state: Account<'info, RunState>,
    #[account(mut, seeds = [PLAYER_SEED, run_state.player.as_ref()], bump = player_state.bump)]
    pub player_state: Account<'info, PlayerState>,
    /// CHECK: PDA authority over vault token account.
    #[account(seeds = [VAULT_AUTH_SEED], bump)]
    pub vault_auth: UncheckedAccount<'info>,
    /// CHECK: House vault SPL Token account verified in handler.
    #[account(mut, address = config.vault)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: Player SPL Token account verified in handler.
    #[account(mut)]
    pub player_ata: UncheckedAccount<'info>,
    /// CHECK: SPL Token Program.
    #[account(address = TOKEN_PROGRAM_ID)]
    pub token_program: UncheckedAccount<'info>,
}

fn spl_read_token_account(info: &AccountInfo) -> Result<(Pubkey, Pubkey, u64)> {
    require!(info.owner == &TOKEN_PROGRAM_ID, KerbError::InvalidTokenAccount);
    let data = info.try_borrow_data()?;
    require!(data.len() == 165, KerbError::InvalidTokenAccount);
    let mint = Pubkey::try_from(&data[0..32]).map_err(|_| error!(KerbError::InvalidTokenAccount))?;
    let owner = Pubkey::try_from(&data[32..64]).map_err(|_| error!(KerbError::InvalidTokenAccount))?;
    let amount = u64::from_le_bytes(
        data[64..72].try_into().map_err(|_| error!(KerbError::InvalidTokenAccount))?,
    );
    Ok((mint, owner, amount))
}

fn spl_init_account3<'info>(
    token_program: &AccountInfo<'info>,
    account: &AccountInfo<'info>,
    mint: &AccountInfo<'info>,
    authority: &Pubkey,
) -> Result<()> {
    let mut data = Vec::with_capacity(33);
    data.push(18u8); // InitializeAccount3
    data.extend_from_slice(authority.as_ref());
    let ix = Instruction {
        program_id: TOKEN_PROGRAM_ID,
        accounts: vec![
            AccountMeta::new(*account.key, false),
            AccountMeta::new_readonly(*mint.key, false),
        ],
        data,
    };
    invoke(&ix, &[account.clone(), mint.clone(), token_program.clone()])?;
    Ok(())
}

fn spl_transfer<'info>(
    token_program: &AccountInfo<'info>,
    from: &AccountInfo<'info>,
    to: &AccountInfo<'info>,
    authority: &AccountInfo<'info>,
    amount: u64,
    signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    let mut data = Vec::with_capacity(9);
    data.push(3u8); // Transfer
    data.extend_from_slice(&amount.to_le_bytes());
    let ix = Instruction {
        program_id: TOKEN_PROGRAM_ID,
        accounts: vec![
            AccountMeta::new(*from.key, false),
            AccountMeta::new(*to.key, false),
            AccountMeta::new_readonly(*authority.key, true),
        ],
        data,
    };
    if signer_seeds.is_empty() {
        invoke(&ix, &[from.clone(), to.clone(), authority.clone(), token_program.clone()])?;
    } else {
        invoke_signed(
            &ix,
            &[from.clone(), to.clone(), authority.clone(), token_program.clone()],
            signer_seeds,
        )?;
    }
    Ok(())
}

#[error_code]
pub enum KerbError {
    #[msg("invalid SPL token account")]
    InvalidTokenAccount,
    #[msg("width_bps must be between 2 and 50")]
    InvalidWidth,
    #[msg("stake must be between 1 and max_stake")]
    InvalidStake,
    #[msg("player already has an active run")]
    ActiveRunExists,
    #[msg("cooldown between runs is still active")]
    CooldownActive,
    #[msg("vault cannot cover worst-case payout across all active runs")]
    VaultInsufficient,
    #[msg("math overflow")]
    MathOverflow,
    #[msg("bad run PDA seeds")]
    BadRunSeeds,
    #[msg("bad hydra crank PDA")]
    BadCrankPda,
    #[msg("invalid interval_slots")]
    InvalidInterval,
    #[msg("run is not active")]
    RunNotActive,
    #[msg("run is still active")]
    RunStillActive,
    #[msg("run already armed")]
    AlreadyArmed,
    #[msg("run not yet armed")]
    NotArmed,
    #[msg("run already settled")]
    AlreadySettled,
    #[msg("minimum hold of 3 ticks not met")]
    MinHoldNotMet,
    #[msg("unauthorized caller")]
    Unauthorized,
    #[msg("wrong token mint")]
    WrongMint,
    #[msg("wrong SOL/USD feed key")]
    WrongFeedKey,
    #[msg("wrong SOL/USD feed owner")]
    WrongFeedOwner,
    #[msg("feed account too short")]
    FeedTooShort,
    #[msg("wrong PriceUpdateV3 discriminator")]
    WrongFeedDiscriminator,
    #[msg("feed byte decode error")]
    FeedDecode,
    #[msg("invalid oracle price")]
    InvalidPrice,
    #[msg("oracle price is stale")]
    StalePrice,
    #[msg("invalid odds multiplier")]
    InvalidOdds,
}
