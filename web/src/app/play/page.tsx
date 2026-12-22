"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Connection,
  Keypair,
  PublicKey,
  SystemProgram,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import { getAccount, getAssociatedTokenAddressSync } from "@solana/spl-token";
import * as er from "@magicblock-labs/ephemeral-rollups-sdk";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import {
  DELEGATION_PROGRAM_ID,
  ER_RPC,
  ER_WS,
  HYDRA_EPHEMERAL_ID,
  L1_RPC,
  MAX_TICKS,
  MAX_WIDTH_BPS,
  MIN_HOLD_TICKS,
  MIN_WIDTH_BPS,
  PROGRAM_ID,
  SOL_USD_FEED,
  STAKE_PRESETS,
  STATUS_ACTIVE,
  STATUS_BREACHED,
  STATUS_CASHED_OUT,
  STATUS_SURVIVED,
  TEST_USDC_MINT,
  TICK_INTERVAL_SLOTS,
  TOKEN_PROGRAM_ID,
  explorerTxUrl,
} from "@/lib/constants";
import {
  DecodedRunState,
  PriceTick,
  concatBytes,
  decodeOddsTable,
  decodePlayerState,
  decodePythLazer,
  decodeRunState,
  deriveConfigPda,
  deriveOddsPda,
  derivePlayerStatePda,
  deriveRunPda,
  deriveVaultPda,
  ixDiscriminator,
  lookupMultBps,
  u16LE,
  u64LE,
} from "@/lib/protocol";
import { loadOrCreateBurner } from "@/lib/burner";
import { BrandMark } from "@/components/BrandMark";
import { LivePriceChart } from "@/components/LivePriceChart";
import { ProofDrawer, ProofTickRow, ProofTxLink } from "@/components/ProofDrawer";
import { ThemeToggle } from "@/components/ThemeToggle";

const WIDTH_CHOICES = [
  { bps: 2, label: "±2 bps (Climbs to 1.34×)" },
  { bps: 10, label: "Safe: returns your stake" },
] as const;
const UI_MAX_WIDTH_BPS = 10;

async function l1ProxyCall<T = unknown>(
  method: string,
  params: unknown[]
): Promise<T> {
  const doCall = async () => {
    const res = await fetch("/api/rpc/l1", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    });
    if (!res.ok) throw new Error(`PROXY_HTTP_${res.status}`);
    const json = await res.json();
    if (json.error) throw new Error(json.error.message || String(json.error));
    return json.result as T;
  };
  try {
    return await doCall();
  } catch {
    await new Promise((r) => setTimeout(r, 800));
    return await doCall();
  }
}

async function l1ProxyGetAccountBytes(pubkey: PublicKey): Promise<{
  owner: string;
  data: Uint8Array;
} | null> {
  const res = await l1ProxyCall<{
    value: { owner: string; data: [string, string] } | null;
  }>("getAccountInfo", [
    pubkey.toBase58(),
    { encoding: "base64", commitment: "confirmed" },
  ]);
  if (!res?.value?.data?.[0]) return null;
  return {
    owner: res.value.owner,
    data: Uint8Array.from(atob(res.value.data[0]), (c) => c.charCodeAt(0)),
  };
}

async function l1ProxyGetBalance(pubkey: PublicKey): Promise<number> {
  const res = await l1ProxyCall<{ value: number }>("getBalance", [
    pubkey.toBase58(),
    { commitment: "confirmed" },
  ]);
  return res?.value ?? 0;
}

async function l1ProxyGetLatestBlockhash(): Promise<string> {
  const res = await l1ProxyCall<{ value: { blockhash: string } }>(
    "getLatestBlockhash",
    [{ commitment: "confirmed" }]
  );
  return res.value.blockhash;
}

type Phase =
  | "idle"
  | "funding"
  | "starting"
  | "arming"
  | "active"
  | "cashing_out"
  | "settling"
  | "result";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function formatError(e: unknown): string {
  if (typeof e === "string") return e;
  if (e instanceof Error && e.message) return e.message;
  if (e && typeof e === "object") {
    try {
      const s = JSON.stringify(e);
      if (s && s !== "{}") return s.slice(0, 180);
    } catch {}
  }
  return "Transaction could not complete. Please retry.";
}

export default function PlayPage() {
  const [burner, setBurner] = useState<Keypair | null>(null);
  const [usdcBal, setUsdcBal] = useState<number | null>(null);
  const [oddsTable, setOddsTable] = useState<number[][] | null>(null);

  const [history, setHistory] = useState<PriceTick[]>([]);
  const [currentPrice, setCurrentPrice] = useState<number | null>(null);
  const [feedMode, setFeedMode] = useState<"ws" | "poll">("poll");
  const [priceAgeMs, setPriceAgeMs] = useState<number | null>(null);
  const [feedGapMs, setFeedGapMs] = useState<number | null>(null);

  const [widthBps, setWidthBps] = useState<number>(2);
  const [stakeUsdc, setStakeUsdc] = useState<number>(1);
  const [phase, setPhase] = useState<Phase>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [networkBusy, setNetworkBusy] = useState<boolean>(false);

  const [runPda, setRunPda] = useState<PublicKey | null>(null);
  const [runState, setRunState] = useState<DecodedRunState | null>(null);
  const [result, setResult] = useState<{
    status: number;
    payoutUsdc: number;
    stakeUsdc: number;
    ticks: number;
    settleSig: string | null;
  } | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [proofTicks, setProofTicks] = useState<ProofTickRow[]>([]);
  const [txLinks, setTxLinks] = useState<ProofTxLink[]>([]);

  const lastPubMsRef = useRef<number>(0);
  const lastUiPushRef = useRef<number>(0);
  const lastSeenTickRef = useRef<number>(0);
  const settlingRef = useRef<boolean>(false);
  const burnerRef = useRef<Keypair | null>(null);
  const didInitRef = useRef<boolean>(false);

  const l1ConnRef = useRef<Connection | null>(null);
  const erConnRef = useRef<Connection | null>(null);

  const getL1 = () => {
    if (!l1ConnRef.current)
      l1ConnRef.current = new Connection(L1_RPC, {
        commitment: "confirmed",
        disableRetryOnRateLimit: true,
      });
    return l1ConnRef.current;
  };
  const getEr = () => {
    if (!erConnRef.current)
      erConnRef.current = new Connection(ER_RPC, {
        commitment: "confirmed",
        disableRetryOnRateLimit: true,
      });
    return erConnRef.current;
  };

  const addTxLink = useCallback((label: string, sig: string, isEr = false) => {
    setTxLinks((prev) => {
      if (prev.some((x) => x.sig === sig)) return prev;
      const next = [{ label, sig, isEr }, ...prev];
      try {
        sessionStorage.setItem("kg_tx_links", JSON.stringify(next.slice(0, 30)));
      } catch {}
      return next;
    });
  }, []);

  const refreshBalance = useCallback(async (kp: Keypair) => {
    try {
      const ata = getAssociatedTokenAddressSync(TEST_USDC_MINT, kp.publicKey);
      const acct = await l1ProxyGetAccountBytes(ata);
      if (acct && acct.data.length >= 72) {
        const amt = new DataView(
          acct.data.buffer,
          acct.data.byteOffset,
          acct.data.byteLength
        ).getBigUint64(64, true);
        setUsdcBal(Number(amt) / 1e6);
      } else {
        setUsdcBal(0);
      }
      setNetworkBusy(false);
    } catch {
      setNetworkBusy(true);
    }
  }, []);

  const settleOnL1 = useCallback(
    async (pda: PublicKey, finalState: DecodedRunState) => {
      if (settlingRef.current) return;
      settlingRef.current = true;
      setPhase("settling");
      try {
        // Wait for RunState to return to L1 ownership
        const start = Date.now();
        let onL1 = false;
        while (Date.now() - start < 25_000) {
          try {
            const info = await l1ProxyGetAccountBytes(pda);
            if (info && info.owner === PROGRAM_ID.toBase58()) {
              onL1 = true;
              setNetworkBusy(false);
              break;
            }
          } catch {
            setNetworkBusy(true);
          }
          await sleep(1500);
        }
        if (!onL1) {
          throw new Error("RunState is still committing back to L1. Tap refresh.");
        }

        const resp = await fetch("/api/relay-settle", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ runPda: pda.toBase58() }),
        });
        const data = (await resp.json()) as {
          ok?: boolean;
          sig?: string;
          status?: number;
          payout?: string;
          error?: string;
        };
        if (!resp.ok || !data.ok) {
          throw new Error(data.error || "Settlement relay failed");
        }
        if (data.sig) addTxLink("settle_run", data.sig, false);
        const st = data.status ?? finalState.status;
        const pay = data.payout ? Number(data.payout) / 1e6 : Number(finalState.payout) / 1e6;
        setResult({
          status: st,
          payoutUsdc: pay,
          stakeUsdc: Number(finalState.stake) / 1e6,
          ticks: finalState.ticks,
          settleSig: data.sig ?? null,
        });
        setErrorMsg(null);
        setPhase("result");
        if (burnerRef.current) await refreshBalance(burnerRef.current);
      } catch (e) {
        setErrorMsg(formatError(e));
        setPhase("idle");
      } finally {
        settlingRef.current = false;
      }
    },
    [addTxLink, refreshBalance]
  );

  // Recover active run strictly from chain (reload / second tab / visibility change)
  const recoverFromChain = useCallback(
    async (kp: Keypair) => {
      try {
        const playerStatePda = derivePlayerStatePda(kp.publicKey);
        const pInfo = await l1ProxyGetAccountBytes(playerStatePda);
        if (!pInfo) return;
        const ps = decodePlayerState(pInfo.data);
        if (!ps || ps.activeRunId === 0n) return;

        const rPda = deriveRunPda(kp.publicKey, ps.activeRunId);
        // Check ER first, then L1 via cached proxy
        const erInfo = await getEr().getAccountInfo(rPda, "processed");
        if (erInfo && erInfo.data.length >= 183) {
          const rs = decodeRunState(erInfo.data);
          if (rs) {
            setRunPda(rPda);
            setRunState(rs);
            setWidthBps(Math.min(UI_MAX_WIDTH_BPS, rs.widthBps));
            if (rs.status === STATUS_ACTIVE) {
              setPhase("active");
            } else {
              await settleOnL1(rPda, rs);
            }
            return;
          }
        }
        const l1Info = await l1ProxyGetAccountBytes(rPda);
        if (l1Info && l1Info.owner === PROGRAM_ID.toBase58()) {
          const rs = decodeRunState(l1Info.data);
          if (rs && !rs.settled && rs.status !== STATUS_ACTIVE) {
            setRunPda(rPda);
            setRunState(rs);
            await settleOnL1(rPda, rs);
          }
        }
      } catch {
        // silent recovery failure; user can retry
      }
    },
    [settleOnL1]
  );

  // Initialize local burner key, odds table, balance, and recovery (runs once on mount)
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    const kp = loadOrCreateBurner();
    burnerRef.current = kp;
    setBurner(kp);
    try {
      const savedTx = sessionStorage.getItem("kg_tx_links");
      if (savedTx) setTxLinks(JSON.parse(savedTx));
    } catch {}
    refreshBalance(kp);
    recoverFromChain(kp);

    l1ProxyGetAccountBytes(deriveOddsPda())
      .then((info) => {
        if (info) setOddsTable(decodeOddsTable(info.data));
      })
      .catch(() => {});

    const onVis = () => {
      if (document.visibilityState === "visible") {
        refreshBalance(kp);
        recoverFromChain(kp);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [recoverFromChain, refreshBalance]);

  // Live SOL/USD feed from devnet-us (ER WebSocket with 100 ms poll fallback)
  useEffect(() => {
    let closed = false;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let ws: WebSocket | null = null;

    const pushTick = (tick: PriceTick) => {
      if (closed) return;
      const now = Date.now();
      if (now - lastUiPushRef.current < 180) return;
      lastUiPushRef.current = now;
      if (lastPubMsRef.current > 0 && tick.publishTimeMs > lastPubMsRef.current) {
        setFeedGapMs(tick.publishTimeMs - lastPubMsRef.current);
      }
      if (tick.publishTimeMs !== lastPubMsRef.current) {
        lastPubMsRef.current = tick.publishTimeMs;
        setCurrentPrice(tick.priceUsd);
        setPriceAgeMs(tick.ageMs);
        setHistory((prev) => {
          const next = [...prev, tick];
          return next.length > 90 ? next.slice(next.length - 90) : next;
        });
      }
    };

    const startPolling = () => {
      if (pollTimer || closed) return;
      setFeedMode("poll");
      const poll = async () => {
        try {
          const r = await fetch(ER_RPC, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: 1,
              method: "getAccountInfo",
              params: [SOL_USD_FEED.toBase58(), { encoding: "base64", commitment: "processed" }],
            }),
          }).then((x) => x.json());
          const b64: string | undefined = r?.result?.value?.data?.[0];
          if (b64) {
            const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
            const tick = decodePythLazer(bytes);
            if (tick) pushTick(tick);
          }
        } catch {
          // ignore transient poll glitch
        }
      };
      poll();
      pollTimer = setInterval(poll, 100);
    };

    try {
      ws = new WebSocket(ER_WS);
      const fallback = setTimeout(() => {
        if (lastPubMsRef.current === 0) startPolling();
      }, 2500);

      ws.onopen = () => {
        ws?.send(
          JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "accountSubscribe",
            params: [SOL_USD_FEED.toBase58(), { encoding: "base64", commitment: "processed" }],
          })
        );
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          const b64: string | undefined = msg?.params?.result?.value?.data?.[0];
          if (b64) {
            clearTimeout(fallback);
            setFeedMode("ws");
            if (pollTimer) {
              clearInterval(pollTimer);
              pollTimer = null;
            }
            const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
            const tick = decodePythLazer(bytes);
            if (tick) pushTick(tick);
          }
        } catch {
          // ignore non-notification message
        }
      };
      ws.onerror = () => startPolling();
      ws.onclose = () => {
        if (!closed) startPolling();
      };
    } catch {
      startPolling();
    }

    return () => {
      closed = true;
      if (pollTimer) clearInterval(pollTimer);
      try {
        ws?.close();
      } catch {}
    };
  }, []);

  // Poll active RunState on ER every 250 ms
  useEffect(() => {
    if (!runPda || (phase !== "active" && phase !== "cashing_out")) return;
    let stop = false;
    const pollRun = async () => {
      if (stop) return;
      try {
        const info = await getEr().getAccountInfo(runPda, "processed");
        if (info && info.data.length >= 183) {
          const rs = decodeRunState(info.data);
          if (rs) {
            setRunState(rs);
            if (rs.ticks > lastSeenTickRef.current) {
              lastSeenTickRef.current = rs.ticks;
              setProofTicks((prev) => [
                ...prev,
                {
                  tick: rs.ticks,
                  priceUsd: rs.lastPrice > 0n ? (Number(rs.lastPrice) / 1e8).toFixed(4) : "—",
                  slot: 0,
                  ms: rs.lastMs || Date.now(),
                },
              ]);
            }
            if (rs.status !== STATUS_ACTIVE) {
              stop = true;
              await settleOnL1(runPda, rs);
              return;
            }
          }
        } else if (!info) {
          // Already undelegated back to L1 — fetch final state via cached proxy
          const l1Info = await l1ProxyGetAccountBytes(runPda);
          if (l1Info && l1Info.owner === PROGRAM_ID.toBase58()) {
            const rs = decodeRunState(l1Info.data);
            if (rs && rs.status !== STATUS_ACTIVE) {
              stop = true;
              setRunState(rs);
              await settleOnL1(runPda, rs);
              return;
            }
          }
        }
      } catch {
        setNetworkBusy(true);
      }
    };
    const timer = setInterval(pollRun, 450);
    return () => {
      stop = true;
      clearInterval(timer);
    };
  }, [phase, runPda, settleOnL1]);

  async function ensureFunded(kp: Keypair) {
    setPhase("funding");
    const resp = await fetch("/api/faucet", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wallet: kp.publicKey.toBase58() }),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      error?: string;
      solSig?: string;
      usdcSig?: string;
    };
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || "Faucet failed");
    }
    if (data.solSig) addTxLink("faucet_sol", data.solSig, false);
    if (data.usdcSig) addTxLink("faucet_usdc", data.usdcSig, false);
    await refreshBalance(kp);
  }

  async function handleEnter() {
    if (!burner) return;
    setErrorMsg(null);
    setResult(null);
    setProofTicks([]);
    lastSeenTickRef.current = 0;

    try {
      const l1 = getL1();
      const solBal = await l1ProxyGetBalance(burner.publicKey);
      if (solBal < 10_000_000 || usdcBal === null || usdcBal < stakeUsdc) {
        await ensureFunded(burner);
      }

      setPhase("starting");
      const runId = BigInt(Date.now());
      const stakeBase = BigInt(stakeUsdc * 1_000_000);
      const rPda = deriveRunPda(burner.publicKey, runId);
      const playerStatePda = derivePlayerStatePda(burner.publicKey);
      const playerAta = getAssociatedTokenAddressSync(TEST_USDC_MINT, burner.publicKey);
      const bufPda = er.delegateBufferPdaFromDelegatedAccountAndOwnerProgram(rPda, PROGRAM_ID);
      const recPda = er.delegationRecordPdaFromDelegatedAccount(rPda);
      const metaPda = er.delegationMetadataPdaFromDelegatedAccount(rPda);

      const startDisc = await ixDiscriminator("start_run");
      const startIx = new TransactionInstruction({
        programId: PROGRAM_ID,
        keys: [
          { pubkey: burner.publicKey, isSigner: true, isWritable: true },
          { pubkey: burner.publicKey, isSigner: true, isWritable: false },
          { pubkey: deriveConfigPda(), isSigner: false, isWritable: true },
          { pubkey: deriveOddsPda(), isSigner: false, isWritable: false },
          { pubkey: playerStatePda, isSigner: false, isWritable: true },
          { pubkey: playerAta, isSigner: false, isWritable: true },
          { pubkey: deriveVaultPda(), isSigner: false, isWritable: true },
          { pubkey: rPda, isSigner: false, isWritable: true },
          { pubkey: PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: bufPda, isSigner: false, isWritable: true },
          { pubkey: recPda, isSigner: false, isWritable: true },
          { pubkey: metaPda, isSigner: false, isWritable: true },
          { pubkey: DELEGATION_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
        ],
        data: concatBytes(startDisc, u64LE(runId), u64LE(stakeBase), u16LE(widthBps)),
      });

      const startTx = new Transaction().add(startIx);
      startTx.feePayer = burner.publicKey;
      startTx.recentBlockhash = await l1ProxyGetLatestBlockhash();
      startTx.sign(burner);
      const startSig = await l1.sendRawTransaction(startTx.serialize(), { skipPreflight: false });
      await l1.confirmTransaction(startSig, "confirmed");
      addTxLink("start_run", startSig, false);
      setRunPda(rPda);

      // Wait briefly for devnet-us validator to pick up delegated account
      setPhase("arming");
      await sleep(1600);

      const seed = new Uint8Array(32);
      crypto.getRandomValues(seed);
      const [crankPda] = PublicKey.findProgramAddressSync(
        [Buffer.from("crank"), rPda.toBuffer(), seed],
        HYDRA_EPHEMERAL_ID
      );
      const armDisc = await ixDiscriminator("arm_run");
      const armIx = new TransactionInstruction({
        programId: PROGRAM_ID,
        keys: [
          { pubkey: burner.publicKey, isSigner: true, isWritable: false },
          { pubkey: rPda, isSigner: false, isWritable: true },
          { pubkey: deriveOddsPda(), isSigner: false, isWritable: false },
          { pubkey: SOL_USD_FEED, isSigner: false, isWritable: false },
          { pubkey: crankPda, isSigner: false, isWritable: true },
          { pubkey: er.EPHEMERAL_VAULT_ID, isSigner: false, isWritable: true },
          { pubkey: er.MAGIC_PROGRAM_ID, isSigner: false, isWritable: false },
          { pubkey: HYDRA_EPHEMERAL_ID, isSigner: false, isWritable: false },
        ],
        data: concatBytes(armDisc, seed, u64LE(TICK_INTERVAL_SLOTS)),
      });

      const erConn = getEr();
      const armTx = new Transaction().add(armIx);
      armTx.feePayer = burner.publicKey;
      armTx.recentBlockhash = (await erConn.getLatestBlockhash("confirmed")).blockhash;
      armTx.sign(burner);
      const armSig = await erConn.sendRawTransaction(armTx.serialize(), { skipPreflight: false });
      addTxLink("arm_run", armSig, true);
      setPhase("active");
      refreshBalance(burner);
    } catch (e) {
      setErrorMsg(formatError(e));
      setPhase("idle");
    }
  }

  async function handleCashOut() {
    if (!burner || !runPda) return;
    setErrorMsg(null);
    setPhase("cashing_out");
    try {
      const disc = await ixDiscriminator("cash_out");
      const ix = new TransactionInstruction({
        programId: PROGRAM_ID,
        keys: [
          { pubkey: burner.publicKey, isSigner: true, isWritable: false },
          { pubkey: runPda, isSigner: false, isWritable: true },
          { pubkey: SOL_USD_FEED, isSigner: false, isWritable: false },
          { pubkey: deriveOddsPda(), isSigner: false, isWritable: false },
          { pubkey: er.MAGIC_CONTEXT_ID, isSigner: false, isWritable: true },
          { pubkey: er.MAGIC_PROGRAM_ID, isSigner: false, isWritable: false },
        ],
        data: concatBytes(disc),
      });
      const erConn = getEr();
      const tx = new Transaction().add(ix);
      tx.feePayer = burner.publicKey;
      tx.recentBlockhash = (await erConn.getLatestBlockhash("confirmed")).blockhash;
      tx.sign(burner);
      const sig = await erConn.sendRawTransaction(tx.serialize(), { skipPreflight: false });
      addTxLink("cash_out", sig, true);
      // ER poller catches the terminal state & triggers L1 settle automatically
    } catch (e) {
      const msg = formatError(e);
      // Run already ended on-chain (breached/survived) — let poller show the Result card cleanly
      if (msg.includes("0x177a") || msg.includes("0x1780")) {
        setErrorMsg(null);
      } else {
        setErrorMsg(msg);
      }
      setPhase("active");
    }
  }

  const ticksNow = runState?.ticks ?? 0;
  const activeRun = phase === "active" || phase === "cashing_out";
  const breachedNow =
    (phase === "result" && result?.status === STATUS_BREACHED) ||
    (runState !== null && runState.status === STATUS_BREACHED);
  const canCashOut = activeRun && ticksNow >= MIN_HOLD_TICKS && phase !== "cashing_out";

  const liveMultBps = lookupMultBps(oddsTable, activeRun ? runState?.widthBps ?? widthBps : widthBps, Math.max(MIN_HOLD_TICKS, activeRun ? ticksNow : MAX_TICKS));
  const liveMult = liveMultBps / 10000;
  const netMult = liveMult * 0.92;
  const netMultDisplay = netMult >= 0.9998 && netMult < 1.0 ? 1.0 : netMult;
  const inPlayUsdc = stakeUsdc * 0.92;
  const estPayoutNum = inPlayUsdc * liveMult;
  const estPayout = estPayoutNum >= stakeUsdc - 0.0002 && estPayoutNum < stakeUsdc ? stakeUsdc.toFixed(2) : estPayoutNum.toFixed(2);

  return (
    <div className="port-grid relative min-h-screen overflow-x-hidden bg-canvas text-ink">
      <div className="ambient-hero-glow pointer-events-none fixed inset-0" aria-hidden="true" />
      <main className="relative mx-auto flex min-h-screen max-w-[1040px] flex-col overflow-x-hidden px-4 py-4 sm:px-6 sm:py-5">
      <header className="sticky top-4 z-40 mb-5 flex h-[60px] items-center justify-between gap-2 rounded-full border border-border bg-surface/85 px-2.5 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            aria-label="Back to home"
            className="btn-press edge inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-ink-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          </Link>
          <BrandMark
            badge="DEVNET"
            sub={usdcBal !== null ? `${usdcBal.toFixed(2)} USDC` : "…"}
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setDrawerOpen(true)}
            className="btn-press edge inline-flex h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-xs font-medium text-ink hover:bg-surface-elevated"
          >
            <Activity className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
            Proof
            {txLinks.length > 0 && (
              <span className="rounded-full bg-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent tabular-nums">
                {txLinks.length}
              </span>
            )}
          </button>
          <ThemeToggle />
        </div>
      </header>

      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-xs text-ink-muted">Keep the price between the lines.</p>
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {currentPrice !== null ? `$${currentPrice.toFixed(4)}` : "—"}
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
              <span className="animate-pulse-dot h-2 w-2 rounded-full bg-live" />
              SOL/USD · {feedMode === "ws" ? "ER live" : "100ms poll"}
            </span>
          </div>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-[11px] text-ink-muted">
            {activeRun ? `Tick ${ticksNow} / ${MAX_TICKS}` : `Max mult (±${widthBps} bps)`}
          </div>
          <div
            className={`text-2xl font-semibold ${
              breachedNow ? "text-breach" : activeRun ? "text-live" : "text-accent"
            }`}
          >
            {netMultDisplay.toFixed(2)}×
          </div>
        </div>
      </div>

      {/* Segmented 30-tick live progress bar */}
      <div className="mb-2.5 grid grid-cols-[repeat(30,minmax(0,1fr))] gap-[3px]" aria-hidden="true">
        {Array.from({ length: MAX_TICKS }).map((_, i) => {
          const filled = activeRun ? i < ticksNow : phase === "result" && i < (result?.ticks ?? 0);
          return (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-colors duration-200 ${
                filled
                  ? breachedNow
                    ? "bg-breach"
                    : "bg-live"
                  : "bg-surface-elevated"
              }`}
            />
          );
        })}
      </div>

      <LivePriceChart
        history={history}
        currentPrice={currentPrice}
        widthBps={widthBps}
        onWidthChange={setWidthBps}
        lockedCenter={activeRun && runState && runState.p0 > 0n ? Number(runState.p0) / 1e8 : null}
        lockedUpper={activeRun && runState && runState.upper > 0n ? Number(runState.upper) / 1e8 : null}
        lockedLower={activeRun && runState && runState.lower > 0n ? Number(runState.lower) / 1e8 : null}
        active={activeRun}
        breached={breachedNow}
        height={340}
        interactive={phase === "idle" || phase === "result"}
      />

      {networkBusy && !errorMsg && (
        <div className="mt-3 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-2.5 text-xs text-accent">
          network busy, retrying…
        </div>
      )}

      {errorMsg && (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-breach/30 bg-breach/10 px-4 py-3 text-xs text-breach">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {phase === "result" && result ? (
        <section className="mt-4 rounded-2xl border border-border bg-surface p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {result.status === STATUS_BREACHED ? (
                <ShieldAlert className="h-5 w-5 text-breach" />
              ) : (
                <CheckCircle2 className="h-5 w-5 text-live" />
              )}
              <div>
                <h2 className="text-base font-semibold">
                  {result.status === STATUS_BREACHED
                    ? "Rail Breached"
                    : result.status === STATUS_CASHED_OUT
                    ? "Cashed Out"
                    : "Survived 30 Ticks"}
                </h2>
                <p className="font-mono text-xs text-ink-muted tabular-nums">
                  {result.ticks} ticks · Stake {result.stakeUsdc.toFixed(2)} → Payout{" "}
                  {result.payoutUsdc.toFixed(2)} test-USDC
                </p>
              </div>
            </div>
            {result.settleSig && (
              <a
                href={explorerTxUrl(result.settleSig, false)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center gap-1 rounded-full border border-border px-3 text-xs font-medium hover:bg-surface-elevated"
              >
                L1 Tx <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <button
            onClick={() => {
              setPhase("idle");
              setRunState(null);
              setRunPda(null);
              setResult(null);
            }}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-full bg-accent text-sm font-semibold text-white transition-colors hover:bg-accent-hover"
          >
            Play Again
          </button>
        </section>
      ) : (
        <section className="edge mt-4 space-y-3 rounded-2xl bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {WIDTH_CHOICES.map((c) => (
                <button
                  key={c.bps}
                  disabled={activeRun || phase === "starting" || phase === "arming"}
                  onClick={() => setWidthBps(c.bps)}
                  className={`btn-press h-11 min-w-[44px] rounded-full px-4 text-xs font-semibold tabular-nums transition-colors ${
                    (c.bps === 2 && widthBps === 2) || (c.bps === 10 && widthBps > 2)
                      ? "bg-accent text-white"
                      : "border border-border bg-surface-elevated text-ink-muted hover:text-ink"
                  } disabled:opacity-50`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs text-ink-muted">Stake</span>
              {STAKE_PRESETS.map((s) => (
                <button
                  key={s}
                  disabled={activeRun || phase === "starting" || phase === "arming"}
                  onClick={() => setStakeUsdc(s)}
                  className={`h-11 min-w-[44px] rounded-full px-3 text-xs font-semibold tabular-nums transition-colors ${
                    stakeUsdc === s
                      ? "bg-ink text-canvas"
                      : "border border-border bg-surface-elevated text-ink-muted hover:text-ink"
                  } disabled:opacity-50`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl bg-surface-elevated px-3.5 py-2.5 text-xs">
            <span className="text-ink-muted">
              8% entry fee, built into the odds.
            </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              Cash Out now:{" "}
              <span className="text-lg">{estPayout}</span> test-USDC
            </span>
          </div>

          {activeRun ? (
            <button
              onClick={handleCashOut}
              disabled={!canCashOut}
              className="flex h-14 w-full items-center justify-center rounded-full bg-live text-base font-semibold text-white transition-opacity disabled:opacity-50"
            >
              {phase === "cashing_out"
                ? "Cashing out on ER…"
                : canCashOut
                ? `Cash Out · ${estPayout} test-USDC`
                : `Hold ${Math.max(0, MIN_HOLD_TICKS - ticksNow)} more tick${
                    MIN_HOLD_TICKS - ticksNow === 1 ? "" : "s"
                  }…`}
            </button>
          ) : (
            <button
              onClick={handleEnter}
              disabled={phase !== "idle" && phase !== "result"}
              className="btn-press cta-gradient flex h-14 w-full items-center justify-center gap-2 rounded-full text-base font-bold disabled:opacity-60"
            >
              {phase === "funding" ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" /> Funding demo key…
                </>
              ) : phase === "starting" ? (
                "Creating & delegating run on L1…"
              ) : phase === "arming" ? (
                "Arming Hydra crank on ER…"
              ) : phase === "settling" ? (
                "Settling payout on L1…"
              ) : (
                `Enter · ${stakeUsdc} test-USDC`
              )}
            </button>
          )}
        </section>
      )}

      <p className="mt-3 text-center text-[11px] text-ink-muted">
        DEVNET TEST USDC (play money) · 8% entry fee, built into the odds ·
        Autonomous 500 ms Hydra crank · Breaches checked once per tick.
      </p>

      <ProofDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        feedMode={feedMode}
        priceAgeMs={priceAgeMs}
        feedGapMs={feedGapMs}
        runPda={runPda?.toBase58() ?? null}
        ticks={proofTicks}
        txLinks={txLinks}
      />
      </main>
    </div>
  );
}
