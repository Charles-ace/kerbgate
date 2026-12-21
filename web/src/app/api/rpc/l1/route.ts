import { NextResponse } from "next/server";

const ALLOWED_METHODS = new Set([
  "getAccountInfo",
  "getMultipleAccounts",
  "getBalance",
  "getLatestBlockhash",
  "getSignatureStatuses",
]);

const PRIMARY_RPC =
  process.env.L1_RPC_SERVER_URL || "https://rpc.magicblock.app/devnet";
const FALLBACK_RPC = "https://api.devnet.solana.com";
const CACHE_TTL_MS = 1000;

interface CacheEntry {
  expiresAt: number;
  body: string;
}

const cache = new Map<string, CacheEntry>();

export async function POST(req: Request) {
  try {
    const payload = (await req.json()) as {
      jsonrpc?: string;
      id?: string | number;
      method?: string;
      params?: unknown[];
    };

    if (!payload?.method || !ALLOWED_METHODS.has(payload.method)) {
      return NextResponse.json(
        { error: "Method not permitted on L1 read proxy." },
        { status: 403 }
      );
    }

    const cacheKey = `${payload.method}:${JSON.stringify(payload.params ?? [])}`;
    const now = Date.now();
    const hit = cache.get(cacheKey);
    if (hit && hit.expiresAt > now) {
      // Rewrite id to match caller while reusing cached result
      const parsed = JSON.parse(hit.body);
      parsed.id = payload.id ?? 1;
      return NextResponse.json(parsed, {
        headers: { "X-Proxy-Cache": "HIT" },
      });
    }

    const reqBody = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: payload.method,
      params: payload.params ?? [],
    });

    const tryUpstream = async (url: string) => {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: reqBody,
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) throw new Error(`HTTP_${res.status}`);
      const text = await res.text();
      return text;
    };

    let bodyText: string;
    try {
      bodyText = await tryUpstream(PRIMARY_RPC);
    } catch {
      bodyText = await tryUpstream(FALLBACK_RPC);
    }

    cache.set(cacheKey, { expiresAt: now + CACHE_TTL_MS, body: bodyText });
    if (cache.size > 400) {
      for (const [k, v] of cache) {
        if (v.expiresAt < now) cache.delete(k);
      }
    }

    const parsed = JSON.parse(bodyText);
    parsed.id = payload.id ?? 1;
    return NextResponse.json(parsed, {
      headers: { "X-Proxy-Cache": "MISS" },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { error: "network busy, retrying", detail: msg },
      { status: 503 }
    );
  }
}
