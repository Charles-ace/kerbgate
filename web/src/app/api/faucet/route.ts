import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import {
  getOrCreateAssociatedTokenAccount,
  mintTo,
  getAccount,
} from "@solana/spl-token";
import { L1_RPC, TEST_USDC_MINT } from "@/lib/constants";
import { checkRateLimit, getClientIp, getSponsorKeypair } from "@/lib/relayer";

const TARGET_SOL_LAMPORTS = 8_000_000; // 0.008 devnet SOL (measured 0.005997 SOL/run + 33% margin)
const TARGET_USDC_BASE = 10_000_000n; // 10 devnet test-USDC
const LOW_RELAYER_LAMPORTS = 50_000_000; // 0.05 SOL safety floor

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`faucet:ip:${ip}`, 8)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Try again in a minute." },
        { status: 429 }
      );
    }

    const body = (await req.json()) as { wallet?: string };
    if (!body?.wallet) {
      return NextResponse.json({ error: "Missing wallet" }, { status: 400 });
    }
    let player: PublicKey;
    try {
      player = new PublicKey(body.wallet);
    } catch {
      return NextResponse.json({ error: "Invalid wallet pubkey" }, { status: 400 });
    }

    if (!checkRateLimit(`faucet:pk:${player.toBase58()}`, 4)) {
      return NextResponse.json(
        { error: "Wallet faucet limit reached. Try again in a minute." },
        { status: 429 }
      );
    }

    const sponsor = getSponsorKeypair();
    const rpc = process.env.L1_RPC_SERVER_URL || L1_RPC;
    const conn = new Connection(rpc, { commitment: "confirmed", disableRetryOnRateLimit: true });

    const sponsorBal = await conn.getBalance(sponsor.publicKey, "confirmed");
    if (sponsorBal < LOW_RELAYER_LAMPORTS) {
      return NextResponse.json(
        { error: "demo funding is paused, please try later", paused: true },
        { status: 503 }
      );
    }

    let solSig: string | null = null;
    let usdcSig: string | null = null;

    const currentSol = await conn.getBalance(player, "confirmed");
    if (currentSol < 6_500_000) {
      const topUp = TARGET_SOL_LAMPORTS - currentSol;
      const tx = new Transaction().add(
        SystemProgram.transfer({
          fromPubkey: sponsor.publicKey,
          toPubkey: player,
          lamports: Math.max(1_000_000, topUp),
        })
      );
      solSig = await sendAndConfirmTransaction(conn, tx, [sponsor], {
        commitment: "confirmed",
      });
    }

    const ata = await getOrCreateAssociatedTokenAccount(
      conn,
      sponsor,
      TEST_USDC_MINT,
      player
    );
    const currentUsdc = (await getAccount(conn, ata.address)).amount;
    if (currentUsdc < 5_000_000n) {
      const mintAmt = TARGET_USDC_BASE - currentUsdc;
      usdcSig = await mintTo(
        conn,
        sponsor,
        TEST_USDC_MINT,
        ata.address,
        sponsor,
        mintAmt
      );
    }

    return NextResponse.json({
      ok: true,
      ata: ata.address.toBase58(),
      solFunded: Boolean(solSig),
      usdcFunded: Boolean(usdcSig),
      solSig,
      usdcSig,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
