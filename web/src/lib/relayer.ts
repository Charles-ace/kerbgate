import { Keypair } from "@solana/web3.js";

const rateMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxPerMin: number): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= maxPerMin) return false;
  entry.count += 1;
  return true;
}

export function getSponsorKeypair(): Keypair {
  const raw = process.env.SPONSOR_SECRET_KEY_JSON;
  if (!raw) {
    throw new Error("SPONSOR_SECRET_KEY_JSON is not configured on server.");
  }
  const arr = JSON.parse(raw) as number[];
  return Keypair.fromSecretKey(Uint8Array.from(arr));
}

export function getClientIp(req: Request): string {
  return (
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "unknown"
  );
}
