import { NextResponse } from "next/server";
import { Connection } from "@solana/web3.js";
import {
  ER_RPC,
  L1_RPC,
  PROGRAM_ID,
  SOL_USD_FEED,
  TEST_USDC_MINT,
  TICK_INTERVAL_MS,
  TICK_INTERVAL_SLOTS,
} from "@/lib/constants";
import { getSponsorKeypair } from "@/lib/relayer";

const LOW_RELAYER_LAMPORTS = 50_000_000; // 0.05 SOL pause threshold
const COST_PER_NEW_BURNER_LAMPORTS = 27_044_280; // 0.025 SOL + ~0.002039 ATA rent + 0.000005 settle fee

let cfgCache: { expiresAt: number; payload: Record<string, unknown> } | null = null;

export async function GET() {
  const now = Date.now();
  if (cfgCache && cfgCache.expiresAt > now) {
    return NextResponse.json(cfgCache.payload);
  }

  let relayerBalanceSol: number | null = null;
  let lowBalancePaused = false;
  let estimatedNewJudgesRemaining: number | null = null;
  let relayerPubkey: string | null = null;

  try {
    const sponsor = getSponsorKeypair();
    relayerPubkey = sponsor.publicKey.toBase58();
    const rpc = process.env.L1_RPC_SERVER_URL || L1_RPC;
    const conn = new Connection(rpc, { commitment: "confirmed", disableRetryOnRateLimit: true });
    const lamports = await conn.getBalance(sponsor.publicKey, "confirmed");
    relayerBalanceSol = Number((lamports / 1e9).toFixed(6));
    lowBalancePaused = lamports < LOW_RELAYER_LAMPORTS;
    estimatedNewJudgesRemaining = Math.max(
      0,
      Math.floor((lamports - LOW_RELAYER_LAMPORTS) / COST_PER_NEW_BURNER_LAMPORTS)
    );
  } catch {
    // non-fatal if env not configured
  }

  const payload = {
    programId: PROGRAM_ID.toBase58(),
    mint: TEST_USDC_MINT.toBase58(),
    solUsdFeed: SOL_USD_FEED.toBase58(),
    l1Rpc: L1_RPC,
    erRpc: ER_RPC,
    tickIntervalSlots: TICK_INTERVAL_SLOTS,
    tickIntervalMs: TICK_INTERVAL_MS,
    network: "devnet",
    relayerPubkey,
    relayerBalanceSol,
    lowBalancePaused,
    burnerTopUpSol: 0.025,
    estimatedNewJudgesRemaining,
  };
  cfgCache = { expiresAt: now + 5000, payload };
  return NextResponse.json(payload);
}
