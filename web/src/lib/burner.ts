"use client";

import { Keypair } from "@solana/web3.js";

const STORAGE_KEY = "kg_demo_burner_v1";

export function loadOrCreateBurner(): Keypair {
  if (typeof window === "undefined") {
    return Keypair.generate();
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const bytes = JSON.parse(saved) as number[];
      if (Array.isArray(bytes) && bytes.length === 64) {
        return Keypair.fromSecretKey(Uint8Array.from(bytes));
      }
    }
  } catch {
    // ignore corrupt entry and regenerate
  }
  const kp = Keypair.generate();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}
