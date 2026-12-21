import { NextResponse } from "next/server";
import {
  Connection,
  PublicKey,
  Transaction,
  TransactionInstruction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { L1_RPC, PROGRAM_ID, TEST_USDC_MINT, TOKEN_PROGRAM_ID } from "@/lib/constants";
import {
  concatBytes,
  decodeRunState,
  deriveConfigPda,
  derivePlayerStatePda,
  deriveVaultAuthPda,
  deriveVaultPda,
  ixDiscriminator,
} from "@/lib/protocol";
import { checkRateLimit, getClientIp, getSponsorKeypair } from "@/lib/relayer";

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    if (!checkRateLimit(`settle:ip:${ip}`, 20)) {
      return NextResponse.json({ error: "Rate limit exceeded." }, { status: 429 });
    }

    const body = (await req.json()) as { runPda?: string };
    if (!body?.runPda) {
      return NextResponse.json({ error: "Missing runPda" }, { status: 400 });
    }
    const runPda = new PublicKey(body.runPda);
    const conn = new Connection(L1_RPC, "confirmed");
    const info = await conn.getAccountInfo(runPda, "processed");
    if (!info) {
      return NextResponse.json({ error: "RunState not found on L1" }, { status: 404 });
    }
    if (!info.owner.equals(PROGRAM_ID)) {
      return NextResponse.json(
        { error: "RunState still delegated on ER", pending: true },
        { status: 409 }
      );
    }

    const run = decodeRunState(info.data);
    if (!run) {
      return NextResponse.json({ error: "Invalid RunState data" }, { status: 400 });
    }
    if (run.settled) {
      return NextResponse.json({ ok: true, alreadySettled: true, status: run.status, payout: run.payout.toString() });
    }
    if (run.status === 0) {
      return NextResponse.json({ error: "Run still active", pending: true }, { status: 409 });
    }

    const sponsor = getSponsorKeypair();
    const player = new PublicKey(run.player);
    const playerAta = getAssociatedTokenAddressSync(TEST_USDC_MINT, player);
    const disc = await ixDiscriminator("settle_run");

    const ix = new TransactionInstruction({
      programId: PROGRAM_ID,
      keys: [
        { pubkey: deriveConfigPda(), isSigner: false, isWritable: true },
        { pubkey: runPda, isSigner: false, isWritable: true },
        { pubkey: derivePlayerStatePda(player), isSigner: false, isWritable: true },
        { pubkey: deriveVaultAuthPda(), isSigner: false, isWritable: false },
        { pubkey: deriveVaultPda(), isSigner: false, isWritable: true },
        { pubkey: playerAta, isSigner: false, isWritable: true },
        { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      ],
      data: concatBytes(disc),
    });

    const sig = await sendAndConfirmTransaction(conn, new Transaction().add(ix), [sponsor], {
      commitment: "confirmed",
    });
    return NextResponse.json({
      ok: true,
      sig,
      status: run.status,
      payout: run.payout.toString(),
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
