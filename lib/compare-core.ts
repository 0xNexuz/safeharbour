import { divideSeries, multiplySeries, rank, replayAsset, replayCash } from "./replay";
import type { Point } from "./types";

export interface CompareRow {
  currency: string;
  name: string;
  /** Change in the local price of one US dollar over the window. Positive = the currency weakened. */
  dollarMovePct: number | null;
  winner: string | null;
  winnerLabel: string | null;
  returns: { key: string; label: string; returnPct: number; bestAheadPct: number; bestAheadDate: string | null }[];
  error: string | null;
}

export interface CompareResult {
  available: boolean;
  note: string;
  window: { start: string; end: string } | null;
  rows: CompareRow[];
}

export const USD_ASSETS = [
  { key: "USDT", cmcId: 825, label: "USDT", kind: "stablecoin" as const },
  { key: "PAXG", cmcId: 4705, label: "Gold (PAXG)", kind: "gold" as const },
  { key: "BTC", cmcId: 1, label: "Bitcoin", kind: "crypto" as const },
];

/** Pure core, exported for tests: one currency's row from USD series and that currency's USDT price. */
export function compareRow(code: string, name: string, usd: Record<string, Point[]>, usdtLocal: Point[]): CompareRow {
  // FX rate = local price of USDT divided by USD price of USDT, so a USDT wobble does not leak into the rate.
  const fx = divideSeries(usdtLocal, usd.USDT);
  if (fx.length < 30) return { currency: code, name, dollarMovePct: null, winner: null, winnerLabel: null, returns: [], error: "Not enough overlapping data." };
  const start = fx[0][0];
  const dates = fx.map(([d]) => d);
  const results = [replayCash(dates, 100, start, code)];
  for (const a of USD_ASSETS) {
    results.push(replayAsset(a.key, a.label, a.kind, multiplySeries(usd[a.key], fx), 100, start));
  }
  const ranked = rank(results);
  return {
    currency: code,
    name,
    dollarMovePct: Math.round((fx[fx.length - 1][1] / fx[0][1] - 1) * 1000) / 10,
    winner: ranked[0].key,
    winnerLabel: ranked[0].key === "CASH" ? "Local cash" : ranked[0].label,
    returns: results.filter((r) => r.key !== "CASH").map((r) => ({ key: r.key, label: r.label, returnPct: r.returnPct, bestAheadPct: r.bestAheadPct, bestAheadDate: r.bestAheadDate })),
    error: null,
  };
}

