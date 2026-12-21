import { PublicKey } from "@solana/web3.js";
import {
  CONFIG_SEED,
  ODDS_SEED,
  PLAYER_SEED,
  PRICE_OFFSET,
  PRICE_UPDATE_V3_DISC,
  POSTED_SLOT_OFFSET,
  PROGRAM_ID,
  PUBLISH_TIME_MS_OFFSET,
  RUN_SEED,
  VAULT_AUTH_SEED,
  VAULT_SEED,
  WIDTH_BUCKETS_BPS,
} from "./constants";

export interface PriceTick {
  priceRaw: bigint;
  priceUsd: number;
  postedSlot: bigint;
  publishTimeMs: number;
  receivedAtMs: number;
  ageMs: number;
}

export function decodePythLazer(data: Uint8Array): PriceTick | null {
  if (data.length < 141) return null;
  for (let i = 0; i < 8; i++) {
    if (data[i] !== PRICE_UPDATE_V3_DISC[i]) return null;
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const priceRaw = view.getBigInt64(PRICE_OFFSET, true);
  const postedSlot = view.getBigUint64(POSTED_SLOT_OFFSET, true);
  const publishTimeMs = Number(view.getBigInt64(PUBLISH_TIME_MS_OFFSET, true));
  const now = Date.now();
  return {
    priceRaw,
    priceUsd: Number(priceRaw) / 1e8, // Hardcoded -8 exponent
    postedSlot,
    publishTimeMs,
    receivedAtMs: now,
    ageMs: Math.max(0, now - publishTimeMs),
  };
}

export function u64LE(v: bigint | number): Uint8Array {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(v), true);
  return b;
}

export function u16LE(v: number): Uint8Array {
  const b = new Uint8Array(2);
  new DataView(b.buffer).setUint16(0, v, true);
  return b;
}

export async function ixDiscriminator(name: string): Promise<Uint8Array> {
  const enc = new TextEncoder().encode(`global:${name}`);
  const hash = await crypto.subtle.digest("SHA-256", enc);
  return new Uint8Array(hash).slice(0, 8);
}

export function concatBytes(...parts: Uint8Array[]): Buffer {
  const total = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return Buffer.from(out);
}

export function deriveConfigPda(): PublicKey {
  return PublicKey.findProgramAddressSync([CONFIG_SEED], PROGRAM_ID)[0];
}
export function deriveOddsPda(): PublicKey {
  return PublicKey.findProgramAddressSync([ODDS_SEED], PROGRAM_ID)[0];
}
export function deriveVaultAuthPda(): PublicKey {
  return PublicKey.findProgramAddressSync([VAULT_AUTH_SEED], PROGRAM_ID)[0];
}
export function deriveVaultPda(): PublicKey {
  return PublicKey.findProgramAddressSync([VAULT_SEED], PROGRAM_ID)[0];
}
export function derivePlayerStatePda(player: PublicKey): PublicKey {
  return PublicKey.findProgramAddressSync(
    [PLAYER_SEED, player.toBuffer()],
    PROGRAM_ID
  )[0];
}
export function deriveRunPda(player: PublicKey, runId: bigint | number): PublicKey {
  return PublicKey.findProgramAddressSync(
    [RUN_SEED, player.toBuffer(), u64LE(runId)],
    PROGRAM_ID
  )[0];
}

export interface DecodedRunState {
  player: string;
  runId: string;
  status: number;
  settled: boolean;
  stake: bigint;
  fee: bigint;
  netStake: bigint;
  reserved: bigint;
  widthBps: number;
  p0: bigint;
  upper: bigint;
  lower: bigint;
  ticks: number;
  maxTicks: number;
  lastPrice: bigint;
  lastMs: number;
  payout: bigint;
  crank: string;
  startedAt: number;
  endedAt: number;
  bump: number;
}

export function decodeRunState(data: Uint8Array): DecodedRunState | null {
  if (data.length < 183) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8;
  const player = new PublicKey(data.slice(o, o + 32)).toBase58();
  o += 32;
  const runId = view.getBigUint64(o, true).toString();
  o += 8;
  const status = view.getUint8(o);
  o += 1;
  const settled = view.getUint8(o) !== 0;
  o += 1;
  const stake = view.getBigUint64(o, true);
  o += 8;
  const fee = view.getBigUint64(o, true);
  o += 8;
  const netStake = view.getBigUint64(o, true);
  o += 8;
  const reserved = view.getBigUint64(o, true);
  o += 8;
  const widthBps = view.getUint16(o, true);
  o += 2;
  const p0 = view.getBigInt64(o, true);
  o += 8;
  const upper = view.getBigInt64(o, true);
  o += 8;
  const lower = view.getBigInt64(o, true);
  o += 8;
  const ticks = view.getUint8(o);
  o += 1;
  const maxTicks = view.getUint8(o);
  o += 1;
  const lastPrice = view.getBigInt64(o, true);
  o += 8;
  const lastMs = Number(view.getBigInt64(o, true));
  o += 8;
  const payout = view.getBigUint64(o, true);
  o += 8;
  const crank = new PublicKey(data.slice(o, o + 32)).toBase58();
  o += 32;
  const startedAt = Number(view.getBigInt64(o, true));
  o += 8;
  const endedAt = Number(view.getBigInt64(o, true));
  o += 8;
  const bump = view.getUint8(o);
  return {
    player,
    runId,
    status,
    settled,
    stake,
    fee,
    netStake,
    reserved,
    widthBps,
    p0,
    upper,
    lower,
    ticks,
    maxTicks,
    lastPrice,
    lastMs,
    payout,
    crank,
    startedAt,
    endedAt,
    bump,
  };
}

export function decodePlayerState(
  data: Uint8Array
): { player: string; activeRunId: bigint; lastEndTs: number } | null {
  if (data.length < 56) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const player = new PublicKey(data.slice(8, 40)).toBase58();
  const activeRunId = view.getBigUint64(40, true);
  const lastEndTs = Number(view.getBigInt64(48, true));
  return { player, activeRunId, lastEndTs };
}

export function decodeOddsTable(data: Uint8Array): number[][] | null {
  // 8 disc + 32 authority + 9*2 widths + 9*28*2 mult_bps + 1 bump = 563 bytes
  if (data.length < 562) return null;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 8 + 32 + 18;
  const table: number[][] = [];
  for (let wi = 0; wi < 9; wi++) {
    const row: number[] = [];
    for (let ti = 0; ti < 28; ti++) {
      row.push(view.getUint16(o, true));
      o += 2;
    }
    table.push(row);
  }
  return table;
}

export function lookupMultBps(
  table: number[][] | null,
  widthBps: number,
  ticks: number
): number {
  if (!table || ticks < 3) return 10_000;
  let wi = 0;
  for (let i = 0; i < WIDTH_BUCKETS_BPS.length; i++) {
    if (widthBps <= WIDTH_BUCKETS_BPS[i]) {
      wi = i;
      break;
    }
    wi = i;
  }
  const ti = Math.max(0, Math.min(27, ticks - 3));
  return table[wi]?.[ti] ?? 10_000;
}
