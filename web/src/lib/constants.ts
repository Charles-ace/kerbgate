import { PublicKey } from "@solana/web3.js";

export const PROGRAM_ID = new PublicKey(
  process.env.NEXT_PUBLIC_PROGRAM_ID ||
    "Ceq5roCoHwWDWmMtGMeDKgvnLwpe3EiRrPuaNCYMiD6r"
);
export const TEST_USDC_MINT = new PublicKey(
  process.env.NEXT_PUBLIC_TEST_USDC_MINT ||
    "Y3oRAAqEQ1DP2tDZMnSkW65xNB3fwuGiKZga3oh9Ni5"
);
export const L1_RPC =
  process.env.NEXT_PUBLIC_L1_RPC || "https://rpc.magicblock.app/devnet";
export const ER_RPC =
  process.env.NEXT_PUBLIC_ER_RPC || "https://devnet-us.magicblock.app";
export const ER_WS =
  process.env.NEXT_PUBLIC_ER_WS || "wss://devnet-us.magicblock.app";

export const HYDRA_EPHEMERAL_ID = new PublicKey(
  "eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf"
);
export const DELEGATION_PROGRAM_ID = new PublicKey(
  "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh"
);
export const SOL_USD_FEED = new PublicKey(
  "ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu"
);
export const PYTH_LAZER_PROGRAM_ID = new PublicKey(
  "PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd"
);
export const TOKEN_PROGRAM_ID = new PublicKey(
  "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA"
);

export const PRICE_UPDATE_V3_DISC = [234, 161, 14, 36, 172, 239, 15, 232];
export const PRICE_OFFSET = 73;
export const POSTED_SLOT_OFFSET = 125;
export const PUBLISH_TIME_MS_OFFSET = 133;

export const CONFIG_SEED = Buffer.from("config");
export const VAULT_SEED = Buffer.from("vault");
export const VAULT_AUTH_SEED = Buffer.from("vault_auth");
export const ODDS_SEED = Buffer.from("odds_table");
export const PLAYER_SEED = Buffer.from("player");
export const RUN_SEED = Buffer.from("run");

export const MIN_WIDTH_BPS = 2;
export const MAX_WIDTH_BPS = 50;
export const MIN_HOLD_TICKS = 3;
export const MAX_TICKS = 30;
export const TICK_INTERVAL_SLOTS = 50; // Measured: 500 ms p50 / 500 ms p95 on devnet-us
export const TICK_INTERVAL_MS = 500;
export const FEE_BPS = 800; // 8%
export const STAKE_PRESETS = [1, 2, 5] as const;

export const STATUS_ACTIVE = 0;
export const STATUS_CASHED_OUT = 1;
export const STATUS_BREACHED = 2;
export const STATUS_SURVIVED = 3;

export const WIDTH_BUCKETS_BPS = [2, 4, 6, 8, 10, 15, 20, 30, 50] as const;

export function explorerTxUrl(sig: string, isEr = false): string {
  if (isEr) {
    return `https://explorer.solana.com/tx/${sig}?cluster=custom&customUrl=${encodeURIComponent(ER_RPC)}`;
  }
  return `https://explorer.solana.com/tx/${sig}?cluster=devnet`;
}

export function explorerAddrUrl(addr: string): string {
  return `https://explorer.solana.com/address/${addr}?cluster=devnet`;
}
